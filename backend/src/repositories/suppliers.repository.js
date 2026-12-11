
"use strict";

const pool = require("../config/database");

/*
|--------------------------------------------------------------------------
| Constantes
|--------------------------------------------------------------------------
*/

const SUPPLIER_FIELDS = {
    name: "name",
    email: "email",
    phone: "phone",
    address: "address",
    taxIdentifier: "tax_identifier",
};

/*
|--------------------------------------------------------------------------
| Erreurs du repository
|--------------------------------------------------------------------------
*/

const createRepositoryError = (message, statusCode, code) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    error.code = code;
    return error;
};

/*
|--------------------------------------------------------------------------
| Requête commune : fournisseur + catégories
|--------------------------------------------------------------------------
*/

const SELECT_SUPPLIER = `
    SELECT
        s.id,
        s.name,
        s.email,
        s.phone,
        s.address,
        s.tax_identifier AS "taxIdentifier",
        s.status,
        s.created_at AS "createdAt",
        s.updated_at AS "updatedAt",
        COALESCE(
            (
                SELECT json_agg(
                    category_data.category
                    ORDER BY
                        category_data.category_name,
                        category_data.category_id
                )
                FROM (
                    SELECT DISTINCT ON (rc.id)
                        rc.id AS category_id,
                        rc.name AS category_name,
                        json_build_object(
                            'id', rc.id,
                            'name', rc.name,
                            'status', rc.status
                        ) AS category
                    FROM supplier_resource_categories AS src
                    INNER JOIN resource_categories AS rc
                        ON rc.id = src.resource_category_id
                    WHERE src.supplier_id = s.id
                    ORDER BY rc.id
                ) AS category_data
            ),
            '[]'::json
        ) AS categories
    FROM suppliers AS s
`;

/*
|--------------------------------------------------------------------------
| Transactions
|--------------------------------------------------------------------------
*/

const withTransaction = async (callback) => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const result = await callback(client);

        await client.query("COMMIT");
        return result;
    } catch (error) {
        try {
            await client.query("ROLLBACK");
        } catch (rollbackError) {
            error.rollbackError = rollbackError;
        }

        throw error;
    } finally {
        client.release();
    }
};

/*
|--------------------------------------------------------------------------
| Normalisation des IDs de catégories
|--------------------------------------------------------------------------
*/

const normalizeCategoryIds = (categoryIds) => {
    if (categoryIds === undefined || categoryIds === null) {
        return [];
    }

    if (!Array.isArray(categoryIds)) {
        throw createRepositoryError(
            "Les catégories doivent être envoyées sous forme de tableau.",
            400,
            "INVALID_CATEGORY_IDS"
        );
    }

    const ids = categoryIds.map((value) =>
        String(value).trim()
    );

    for (const id of ids) {
        if (!/^[1-9]\d*$/.test(id)) {
            throw createRepositoryError(
                "Un identifiant de catégorie est invalide.",
                400,
                "INVALID_CATEGORY_ID"
            );
        }
    }

    return [...new Set(ids)];
};

/*
|--------------------------------------------------------------------------
| Validation des catégories obligatoires
|--------------------------------------------------------------------------
*/

const requireCategories = (categoryIds) => {
    if (categoryIds.length === 0) {
        throw createRepositoryError(
            "Sélectionnez au moins une catégorie de ressource.",
            400,
            "SUPPLIER_CATEGORY_REQUIRED"
        );
    }
};

/*
|--------------------------------------------------------------------------
| Liste des fournisseurs avec pagination et filtres
|--------------------------------------------------------------------------
*/

const findAll = async ({
    page = 1,
    limit = 20,
    offset = 0,
    search,
    status,
} = {}) => {
    const conditions = [];
    const values = [];

    const normalizedSearch =
        typeof search === "string" ? search.trim() : "";

    if (normalizedSearch) {
        values.push(`%${normalizedSearch}%`);
        const index = values.length;

        conditions.push(`
            (
                s.name ILIKE $${index}
                OR COALESCE(s.email, '') ILIKE $${index}
                OR COALESCE(s.phone, '') ILIKE $${index}
                OR COALESCE(s.tax_identifier, '') ILIKE $${index}
            )
        `);
    }

    if (status !== undefined && status !== null) {
        values.push(status);
        conditions.push(`s.status = $${values.length}`);
    }

    const whereClause = conditions.length
        ? `WHERE ${conditions.join(" AND ")}`
        : "";

    const countResult = await pool.query(
        `
        SELECT COUNT(*)::int AS total
        FROM suppliers AS s
        ${whereClause}
        `,
        values
    );

    const total = Number(countResult.rows[0]?.total || 0);

    const listValues = [...values, limit, offset];
    const limitIndex = listValues.length - 1;
    const offsetIndex = listValues.length;

    const result = await pool.query(
        `
        ${SELECT_SUPPLIER}
        ${whereClause}
        ORDER BY s.id DESC
        LIMIT $${limitIndex}
        OFFSET $${offsetIndex}
        `,
        listValues
    );

    return {
        rows: result.rows,
        total,
        page,
        limit,
    };
};

/*
|--------------------------------------------------------------------------
| Recherche d'un fournisseur par ID
|--------------------------------------------------------------------------
*/

const findById = async (id) => {
    const result = await pool.query(
        `
        ${SELECT_SUPPLIER}
        WHERE s.id = $1
        `,
        [id]
    );

    return result.rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Recherche des doublons
|--------------------------------------------------------------------------
| Le nom et l'e-mail sont comparés sans tenir compte
| des majuscules et des espaces en début/fin.
|--------------------------------------------------------------------------
*/

const findDuplicate = async ({
    name,
    email,
    excludeId = null,
}) => {
    const conditions = [];
    const values = [];

    if (typeof name === "string" && name.trim()) {
        values.push(name.trim());

        conditions.push(
            `LOWER(BTRIM(name)) = LOWER(BTRIM($${values.length}))`
        );
    }

    if (typeof email === "string" && email.trim()) {
        values.push(email.trim());

        conditions.push(
            `LOWER(BTRIM(email)) = LOWER(BTRIM($${values.length}))`
        );
    }

    if (conditions.length === 0) {
        return null;
    }

    let query = `
        SELECT id, name, email
        FROM suppliers
        WHERE (${conditions.join(" OR ")})
    `;

    if (excludeId !== null && excludeId !== undefined) {
        values.push(excludeId);
        query += ` AND id <> $${values.length}`;
    }

    query += " ORDER BY id ASC LIMIT 1";

    const result = await pool.query(query, values);

    return result.rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Vérification des catégories
|--------------------------------------------------------------------------
| Toutes les catégories doivent exister et être actives.
|--------------------------------------------------------------------------
*/

const validateCategories = async (client, categoryIds) => {
    if (categoryIds.length === 0) {
        return;
    }

    const result = await client.query(
        `
        SELECT id, status
        FROM resource_categories
        WHERE id = ANY($1::bigint[])
        `,
        [categoryIds]
    );

    if (result.rows.length !== categoryIds.length) {
        throw createRepositoryError(
            "Une ou plusieurs catégories sont introuvables.",
            400,
            "CATEGORY_NOT_FOUND"
        );
    }

    const hasInactiveCategory = result.rows.some(
        (category) => category.status !== true
    );

    if (hasInactiveCategory) {
        throw createRepositoryError(
            "Une catégorie désactivée ne peut pas être associée.",
            400,
            "INACTIVE_CATEGORY"
        );
    }
};

/*
|--------------------------------------------------------------------------
| Remplacement des catégories d'un fournisseur
|--------------------------------------------------------------------------
*/

const replaceCategories = async (
    client,
    supplierId,
    categoryIds
) => {
    const ids = normalizeCategoryIds(categoryIds);

    requireCategories(ids);
    await validateCategories(client, ids);

    await client.query(
        `
        DELETE FROM supplier_resource_categories
        WHERE supplier_id = $1
        `,
        [supplierId]
    );

    await client.query(
        `
        INSERT INTO supplier_resource_categories (
            supplier_id,
            resource_category_id
        )
        SELECT $1, selected.category_id
        FROM unnest($2::bigint[]) AS selected(category_id)
        `,
        [supplierId, ids]
    );
};

/*
|--------------------------------------------------------------------------
| Création d'un fournisseur
|--------------------------------------------------------------------------
*/

const create = async (data) => {
    const categoryIds = normalizeCategoryIds(data.categoryIds);

    requireCategories(categoryIds);

    return withTransaction(async (client) => {
        await validateCategories(client, categoryIds);

        const result = await client.query(
            `
            INSERT INTO suppliers (
                name,
                email,
                phone,
                address,
                tax_identifier
            )
            VALUES ($1, $2, $3, $4, $5)
            RETURNING id
            `,
            [
                data.name,
                data.email || null,
                data.phone || null,
                data.address || null,
                data.taxIdentifier || null,
            ]
        );

        const supplierId = result.rows[0].id;

        await replaceCategories(
            client,
            supplierId,
            categoryIds
        );

        const supplierResult = await client.query(
            `
            ${SELECT_SUPPLIER}
            WHERE s.id = $1
            `,
            [supplierId]
        );

        return supplierResult.rows[0];
    });
};

/*
|--------------------------------------------------------------------------
| Modification d'un fournisseur
|--------------------------------------------------------------------------
| Si categoryIds est fourni, les catégories sont remplacées.
| Si categoryIds est absent, les associations sont conservées.
|--------------------------------------------------------------------------
*/

const update = async (id, data) => {
    return withTransaction(async (client) => {
        const fieldsToUpdate = [];
        const values = [];

        for (const [key, column] of Object.entries(SUPPLIER_FIELDS)) {
            if (!Object.prototype.hasOwnProperty.call(data, key)) {
                continue;
            }

            values.push(data[key]);
            fieldsToUpdate.push(`${column} = $${values.length}`);
        }

        if (fieldsToUpdate.length > 0) {
            values.push(id);

            const updateResult = await client.query(
                `
                UPDATE suppliers
                SET ${fieldsToUpdate.join(", ")},
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = $${values.length}
                RETURNING id
                `,
                values
            );

            if (updateResult.rowCount === 0) {
                return null;
            }
        } else {
            const existsResult = await client.query(
                `
                SELECT id
                FROM suppliers
                WHERE id = $1
                `,
                [id]
            );

            if (existsResult.rowCount === 0) {
                return null;
            }
        }

        if (
            Object.prototype.hasOwnProperty.call(
                data,
                "categoryIds"
            )
        ) {
            await replaceCategories(
                client,
                id,
                data.categoryIds
            );
        }

        const result = await client.query(
            `
            ${SELECT_SUPPLIER}
            WHERE s.id = $1
            `,
            [id]
        );

        return result.rows[0] || null;
    });
};

/*
|--------------------------------------------------------------------------
| Activation / désactivation
|--------------------------------------------------------------------------
*/

const setStatus = async (id, status) => {
    const result = await pool.query(
        `
        UPDATE suppliers
        SET status = $2,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
        RETURNING
            id,
            name,
            email,
            phone,
            address,
            tax_identifier AS "taxIdentifier",
            status,
            created_at AS "createdAt",
            updated_at AS "updatedAt"
        `,
        [id, status]
    );

    return result.rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Suppression sécurisée d'un fournisseur
|--------------------------------------------------------------------------
| La suppression des associations de catégories et celle du
| fournisseur sont effectuées dans une transaction.
|
| Si une autre table référence encore ce fournisseur avec une
| contrainte FK restrictive, PostgreSQL refuse la suppression
| et la transaction est annulée.
|--------------------------------------------------------------------------
*/

/*
|--------------------------------------------------------------------------
| Suppression sécurisée d'un fournisseur
|--------------------------------------------------------------------------
| - Vérifie que le fournisseur existe.
| - Refuse la suppression s'il est lié à une consultation.
| - Conserve les données historiques.
| - Traduit les contraintes FK en erreur HTTP 409.
| - Utilise une transaction pour annuler toute suppression
|   partielle en cas d'erreur.
|--------------------------------------------------------------------------
*/

const remove = async (id) => {
    return withTransaction(async (client) => {
        const existingResult = await client.query(
            `
            SELECT id
            FROM suppliers
            WHERE id = $1
            FOR UPDATE
            `,
            [id]
        );

        if (existingResult.rowCount === 0) {
            return null;
        }

        // Vérification explicite des consultations liées.
        const consultationResult = await client.query(
            `
            SELECT 1
            FROM supplier_consultation_suppliers
            WHERE supplier_id = $1
            LIMIT 1
            `,
            [id]
        );

        if (consultationResult.rowCount > 0) {
            throw createRepositoryError(
                "Ce fournisseur est associé à une ou plusieurs consultations. Désactivez-le pour conserver l'historique.",
                409,
                "SUPPLIER_IN_USE"
            );
        }

        // Supprimer les associations de catégories uniquement
        // si la suppression du fournisseur peut continuer.
        await client.query(
            `
            DELETE FROM supplier_resource_categories
            WHERE supplier_id = $1
            `,
            [id]
        );

        try {
            const deleteResult = await client.query(
                `
                DELETE FROM suppliers
                WHERE id = $1
                RETURNING id
                `,
                [id]
            );

            if (deleteResult.rowCount === 0) {
                return null;
            }

            return {
                id: deleteResult.rows[0].id,
                deleted: true,
            };
        } catch (error) {
            // 23503 : foreign_key_violation
            // 23001 : restrict_violation
            if (
                error.code === "23503" ||
                error.code === "23001"
            ) {
                throw createRepositoryError(
                    "Impossible de supprimer ce fournisseur, car il est encore référencé par des consultations ou d'autres données historiques. Désactivez-le plutôt que de le supprimer.",
                    409,
                    "SUPPLIER_IN_USE"
                );
            }

            throw error;
        }
    });
};
/*
|--------------------------------------------------------------------------
| Catégories actives
|--------------------------------------------------------------------------
*/

const findActiveCategories = async () => {
    const result = await pool.query(
        `
        SELECT
            rc.id,
            rc.name,
            rc.status,
            rc.department_id AS "departmentId",
            d.name AS "departmentName"
        FROM resource_categories AS rc
        LEFT JOIN departments AS d
            ON d.id = rc.department_id
        WHERE rc.status = TRUE
        ORDER BY
            d.name ASC NULLS LAST,
            rc.name ASC,
            rc.id ASC
        `
    );

    return result.rows;
};

/*
|--------------------------------------------------------------------------
| Fournisseurs éligibles pour une demande
|--------------------------------------------------------------------------
| Un fournisseur est éligible s'il est actif et associé à au
| moins une catégorie d'un article de cette demande.
|--------------------------------------------------------------------------
*/

const findEligibleForRequest = async (requestId) => {
    const result = await pool.query(
        `
        ${SELECT_SUPPLIER}
        WHERE s.status = TRUE
          AND EXISTS (
              SELECT 1
              FROM supplier_resource_categories AS src
              INNER JOIN request_items AS ri
                  ON ri.resource_category_id =
                     src.resource_category_id
              WHERE src.supplier_id = s.id
                AND ri.request_id = $1
                AND ri.resource_category_id IS NOT NULL
          )
        ORDER BY s.name ASC, s.id ASC
        `,
        [requestId]
    );

    return result.rows;
};

/*
|--------------------------------------------------------------------------
| IDs des fournisseurs éligibles sélectionnés
|--------------------------------------------------------------------------
*/

const findEligibleSupplierIds = async (
    requestId,
    supplierIds
) => {
    if (!Array.isArray(supplierIds) || supplierIds.length === 0) {
        return [];
    }

    const ids = [...new Set(supplierIds.map(String))];

    if (ids.some((id) => !/^[1-9]\d*$/.test(id))) {
        throw createRepositoryError(
            "Un identifiant de fournisseur est invalide.",
            400,
            "INVALID_SUPPLIER_ID"
        );
    }

    const result = await pool.query(
        `
        SELECT s.id
        FROM suppliers AS s
        WHERE s.status = TRUE
          AND s.id = ANY($2::bigint[])
          AND EXISTS (
              SELECT 1
              FROM supplier_resource_categories AS src
              INNER JOIN request_items AS ri
                  ON ri.resource_category_id =
                     src.resource_category_id
              WHERE src.supplier_id = s.id
                AND ri.request_id = $1
                AND ri.resource_category_id IS NOT NULL
          )
        ORDER BY s.id ASC
        `,
        [requestId, ids]
    );

    return result.rows.map((row) => String(row.id));
};

/*
|--------------------------------------------------------------------------
| Exports
|--------------------------------------------------------------------------
*/

module.exports = {
    findAll,
    findById,
    findDuplicate,
    create,
    update,
    setStatus,
    remove,
    findActiveCategories,
    findEligibleForRequest,
    findEligibleSupplierIds,
};
