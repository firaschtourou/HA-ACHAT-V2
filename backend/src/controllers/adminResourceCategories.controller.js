
"use strict";

const pool = require("../config/database");

// -----------------------------------------------------------------------------
// ADMIN RESOURCE CATEGORIES CONTROLLER
// Architecture : Many-to-Many
// resource_categories <-> department_resource_categories <-> departments
// -----------------------------------------------------------------------------

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;
const MAX_NAME_LENGTH = 150;
const MAX_DESCRIPTION_LENGTH = 5000;
const MAX_DEPARTMENTS = 100;

// -----------------------------------------------------------------------------
// Réponses HTTP
// -----------------------------------------------------------------------------

function sendSuccess(res, message, data = null, statusCode = 200, meta = null) {
    const response = { success: true, message };

    if (data !== null) response.data = data;
    if (meta !== null) response.meta = meta;

    return res.status(statusCode).json(response);
}

function sendError(res, message, statusCode = 500, details = null) {
    const response = { success: false, message };

    if (details !== null) response.details = details;

    return res.status(statusCode).json(response);
}

// -----------------------------------------------------------------------------
// Validation
// -----------------------------------------------------------------------------

function parseId(value) {
    if (typeof value !== "string" && typeof value !== "number") {
        return null;
    }

    const id = String(value).trim();

    if (!/^[1-9]\d*$/.test(id)) return null;
    if (id.length > 19) return null;

    if (
        id.length === 19 &&
        id.localeCompare("9223372036854775807") > 0
    ) {
        return null;
    }

    return id;
}

function parseBoolean(value) {
    if (value === true || value === "true" || value === "1") {
        return true;
    }

    if (value === false || value === "false" || value === "0") {
        return false;
    }

    return null;
}

function validateText(value, fieldName, maxLength, required = false) {
    if (value === undefined) {
        return required
            ? { valid: false, message: `${fieldName} est obligatoire.` }
            : { valid: true, value: undefined };
    }

    if (value === null && !required) {
        return { valid: true, value: null };
    }

    if (typeof value !== "string") {
        return {
            valid: false,
            message: `${fieldName} doit être une chaîne de caractères.`,
        };
    }

    const normalized = value.trim();

    if (required && !normalized) {
        return {
            valid: false,
            message: `${fieldName} est obligatoire.`,
        };
    }

    if (normalized.length > maxLength) {
        return {
            valid: false,
            message: `${fieldName} ne doit pas dépasser ${maxLength} caractères.`,
        };
    }

    return { valid: true, value: normalized };
}

function getPagination(query) {
    const requestedPage = Number.parseInt(query.page, 10);
    const requestedLimit = Number.parseInt(query.limit, 10);

    const page =
        Number.isInteger(requestedPage) && requestedPage > 0
            ? requestedPage
            : DEFAULT_PAGE;

    const limit =
        Number.isInteger(requestedLimit) && requestedLimit > 0
            ? Math.min(requestedLimit, MAX_LIMIT)
            : DEFAULT_LIMIT;

    return {
        page,
        limit,
        offset: (page - 1) * limit,
    };
}

/**
 * Accepte :
 * department_ids: [1, 2, 3]
 *
 * Compatibilité temporaire :
 * department_id: 1
 */
function parseDepartmentIds(body) {
    let rawIds;

    if (Object.prototype.hasOwnProperty.call(body, "department_ids")) {
        rawIds = body.department_ids;

        if (!Array.isArray(rawIds)) {
            return {
                valid: false,
                message: "department_ids doit être un tableau.",
            };
        }
    } else if (Object.prototype.hasOwnProperty.call(body, "department_id")) {
        rawIds = [body.department_id];
    } else {
        return {
            valid: false,
            message: "Au moins un département doit être sélectionné.",
        };
    }

    if (rawIds.length === 0) {
        return {
            valid: false,
            message: "Sélectionne au moins un département.",
        };
    }

    if (rawIds.length > MAX_DEPARTMENTS) {
        return {
            valid: false,
            message: `Tu ne peux pas associer plus de ${MAX_DEPARTMENTS} départements.`,
        };
    }

    const ids = [];

    for (const rawId of rawIds) {
        const id = parseId(rawId);

        if (!id) {
            return {
                valid: false,
                message: "Un identifiant de département est invalide.",
            };
        }

        ids.push(id);
    }

    const uniqueIds = [...new Set(ids)];

    return {
        valid: true,
        value: uniqueIds,
    };
}

// -----------------------------------------------------------------------------
// Départements
// -----------------------------------------------------------------------------

async function validateDepartments(client, departmentIds) {
    const result = await client.query(
        `
            SELECT id
            FROM departments
            WHERE id = ANY($1::bigint[])
        `,
        [departmentIds]
    );

    if (result.rowCount !== departmentIds.length) {
        return false;
    }

    return true;
}

/**
 * Remplace toutes les associations d'une catégorie.
 * À appeler uniquement dans une transaction.
 */
async function synchronizeCategoryDepartments(
    client,
    categoryId,
    departmentIds
) {
    await client.query(
        `
            DELETE FROM department_resource_categories
            WHERE category_id = $1
        `,
        [categoryId]
    );

    await client.query(
        `
            INSERT INTO department_resource_categories (
                department_id,
                category_id,
                created_at
            )
            SELECT
                department_id,
                $1,
                NOW()
            FROM UNNEST($2::bigint[]) AS department_id
        `,
        [categoryId, departmentIds]
    );
}

// -----------------------------------------------------------------------------
// Catégorie : récupération
// -----------------------------------------------------------------------------

async function findCategoryById(client, categoryId, lock = false) {
    const result = await client.query(
        `
            SELECT
                rc.id,
                rc.name,
                rc.description,
                rc.status,
                rc.created_at,
                rc.updated_at
            FROM resource_categories rc
            WHERE rc.id = $1
            ${lock ? "FOR UPDATE" : ""}
            LIMIT 1
        `,
        [categoryId]
    );

    return result.rows[0] || null;
}

/**
 * Retourne une catégorie avec ses départements.
 *
 * department_id et department_name sont conservés temporairement
 * pour faciliter la transition de l'ancien frontend.
 */
async function getCategoryDetails(client, categoryId) {
    const result = await client.query(
        `
            SELECT
                rc.id,
                rc.name,
                rc.description,
                rc.status,

                COALESCE(dept.departments, '[]'::json) AS departments,

                COALESCE(dept.department_ids, ARRAY[]::bigint[])
                    AS department_ids,

                dept.department_id,
                dept.department_name,

                rc.created_at,
                rc.updated_at,

                (
                    SELECT COUNT(*)::int
                    FROM resources r
                    WHERE r.category_id = rc.id
                ) AS resources_count,

                (
                    SELECT COUNT(DISTINCT src.supplier_id)::int
                    FROM supplier_resource_categories src
                    WHERE src.resource_category_id = rc.id
                ) AS suppliers_count,

                (
                    SELECT COUNT(*)::int
                    FROM request_items ri
                    WHERE ri.resource_category_id = rc.id
                ) AS request_items_count

            FROM resource_categories rc

            LEFT JOIN LATERAL (
                SELECT
                    JSON_AGG(
                        JSON_BUILD_OBJECT(
                            'id', d.id,
                            'name', d.name
                        )
                        ORDER BY d.name ASC, d.id ASC
                    ) AS departments,

                    ARRAY_AGG(
                        d.id
                        ORDER BY d.name ASC, d.id ASC
                    ) AS department_ids,

                    (ARRAY_AGG(
                        d.id
                        ORDER BY d.name ASC, d.id ASC
                    ))[1] AS department_id,

                    (ARRAY_AGG(
                        d.name
                        ORDER BY d.name ASC, d.id ASC
                    ))[1] AS department_name

                FROM department_resource_categories drc

                INNER JOIN departments d
                    ON d.id = drc.department_id

                WHERE drc.category_id = rc.id
            ) dept ON TRUE

            WHERE rc.id = $1
            LIMIT 1
        `,
        [categoryId]
    );

    return result.rows[0] || null;
}

// -----------------------------------------------------------------------------
// Erreurs PostgreSQL
// -----------------------------------------------------------------------------

function handleDatabaseError(res, error, operation) {
    console.error(`[ResourceCategories] ${operation}:`, error);

    if (error.code === "23505") {
        return sendError(
            res,
            "Une association ou une donnée identique existe déjà.",
            409
        );
    }

    if (error.code === "23503") {
        return sendError(
            res,
            "Opération impossible : une relation avec une autre donnée existe.",
            409
        );
    }

    if (error.code === "23502") {
        return sendError(res, "Un champ obligatoire est manquant.", 400);
    }

    if (error.code === "22P02") {
        return sendError(res, "Une valeur fournie est invalide.", 400);
    }

    return sendError(
        res,
        "Une erreur interne est survenue. Réessaie ultérieurement.",
        500
    );
}

// -----------------------------------------------------------------------------
// GET /api/admin/resource-categories
// Liste, recherche, filtres et pagination
// -----------------------------------------------------------------------------

async function getAllResourceCategories(req, res) {
    try {
        const { page, limit, offset } = getPagination(req.query);

        const conditions = [];
        const values = [];

        const addCondition = (sql, value) => {
            values.push(value);
            conditions.push(sql.replace("?", `$${values.length}`));
        };

        // Recherche par nom ou description.
        if (req.query.search !== undefined) {
            if (typeof req.query.search !== "string") {
                return sendError(res, "Le paramètre search est invalide.", 400);
            }

            const search = req.query.search.trim();

            if (search.length > 200) {
                return sendError(
                    res,
                    "La recherche ne doit pas dépasser 200 caractères.",
                    400
                );
            }

            if (search) {
                values.push(`%${search}%`);
                const first = values.length;

                values.push(`%${search}%`);
                const second = values.length;

                conditions.push(
                    `(rc.name ILIKE $${first} OR COALESCE(rc.description, '') ILIKE $${second})`
                );
            }
        }

        // Filtre département via la table de liaison.
        if (req.query.department_id !== undefined) {
            const departmentId = parseId(
                String(req.query.department_id)
            );

            if (!departmentId) {
                return sendError(res, "department_id est invalide.", 400);
            }

            addCondition(
                `
                    EXISTS (
                        SELECT 1
                        FROM department_resource_categories drc_filter
                        WHERE drc_filter.category_id = rc.id
                          AND drc_filter.department_id = ?
                    )
                `,
                departmentId
            );
        }

        // Filtre statut.
        if (req.query.status !== undefined) {
            const status = parseBoolean(req.query.status);

            if (status === null) {
                return sendError(
                    res,
                    "Le filtre status doit être true ou false.",
                    400
                );
            }

            addCondition("rc.status = ?", status);
        }

        const whereClause = conditions.length
            ? `WHERE ${conditions.join(" AND ")}`
            : "";

        const countResult = await pool.query(
            `
                SELECT COUNT(*)::text AS total
                FROM resource_categories rc
                ${whereClause}
            `,
            values
        );

        const total = Number.parseInt(countResult.rows[0].total, 10) || 0;

        const dataValues = [...values, limit, offset];

        const categoriesResult = await pool.query(
            `
                SELECT
                    rc.id,
                    rc.name,
                    rc.description,
                    rc.status,

                    COALESCE(dept.departments, '[]'::json)
                        AS departments,

                    COALESCE(dept.department_ids, ARRAY[]::bigint[])
                        AS department_ids,

                    dept.department_id,
                    dept.department_name,

                    rc.created_at,
                    rc.updated_at,

                    (
                        SELECT COUNT(*)::int
                        FROM resources r
                        WHERE r.category_id = rc.id
                    ) AS resources_count,

                    (
                        SELECT COUNT(DISTINCT src.supplier_id)::int
                        FROM supplier_resource_categories src
                        WHERE src.resource_category_id = rc.id
                    ) AS suppliers_count,

                    (
                        SELECT COUNT(*)::int
                        FROM request_items ri
                        WHERE ri.resource_category_id = rc.id
                    ) AS request_items_count

                FROM resource_categories rc

                LEFT JOIN LATERAL (
                    SELECT
                        JSON_AGG(
                            JSON_BUILD_OBJECT(
                                'id', d.id,
                                'name', d.name
                            )
                            ORDER BY d.name ASC, d.id ASC
                        ) AS departments,

                        ARRAY_AGG(
                            d.id
                            ORDER BY d.name ASC, d.id ASC
                        ) AS department_ids,

                        (ARRAY_AGG(
                            d.id
                            ORDER BY d.name ASC, d.id ASC
                        ))[1] AS department_id,

                        (ARRAY_AGG(
                            d.name
                            ORDER BY d.name ASC, d.id ASC
                        ))[1] AS department_name

                    FROM department_resource_categories drc

                    INNER JOIN departments d
                        ON d.id = drc.department_id

                    WHERE drc.category_id = rc.id
                ) dept ON TRUE

                ${whereClause}

                ORDER BY rc.created_at DESC NULLS LAST, rc.id DESC

                LIMIT $${values.length + 1}
                OFFSET $${values.length + 2}
            `,
            dataValues
        );

        return sendSuccess(
            res,
            "Catégories récupérées avec succès.",
            categoriesResult.rows,
            200,
            {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            }
        );
    } catch (error) {
        return handleDatabaseError(
            res,
            error,
            "getAllResourceCategories"
        );
    }
}

// -----------------------------------------------------------------------------
// GET /api/admin/resource-categories/:id
// Détail
// -----------------------------------------------------------------------------

async function getResourceCategoryById(req, res) {
    const categoryId = parseId(req.params.id);

    if (!categoryId) {
        return sendError(res, "Identifiant de catégorie invalide.", 400);
    }

    try {
        const category = await getCategoryDetails(pool, categoryId);

        if (!category) {
            return sendError(res, "Catégorie introuvable.", 404);
        }

        return sendSuccess(
            res,
            "Catégorie récupérée avec succès.",
            category
        );
    } catch (error) {
        return handleDatabaseError(
            res,
            error,
            "getResourceCategoryById"
        );
    }
}

// -----------------------------------------------------------------------------
// POST /api/admin/resource-categories
// Création
// -----------------------------------------------------------------------------

async function createResourceCategory(req, res) {
    const body = req.body || {};

    const nameResult = validateText(
        body.name,
        "Le nom",
        MAX_NAME_LENGTH,
        true
    );

    if (!nameResult.valid) {
        return sendError(res, nameResult.message, 400);
    }

    const descriptionResult = validateText(
        body.description,
        "La description",
        MAX_DESCRIPTION_LENGTH
    );

    if (!descriptionResult.valid) {
        return sendError(res, descriptionResult.message, 400);
    }

    const departmentsResult = parseDepartmentIds(body);

    if (!departmentsResult.valid) {
        return sendError(res, departmentsResult.message, 400);
    }

    const departmentIds = departmentsResult.value;

    let status = true;

    if (body.status !== undefined) {
        status = parseBoolean(body.status);

        if (status === null) {
            return sendError(res, "Le statut doit être true ou false.", 400);
        }
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const departmentsValid = await validateDepartments(
            client,
            departmentIds
        );

        if (!departmentsValid) {
            await client.query("ROLLBACK");

            return sendError(
                res,
                "Un ou plusieurs départements sélectionnés n'existent pas.",
                400
            );
        }

        // La catégorie est créée indépendamment des départements.
        // department_id historique reste NULL pendant la transition.
        const result = await client.query(
            `
                INSERT INTO resource_categories (
                    name,
                    description,
                    status,
                    department_id,
                    created_at,
                    updated_at
                )
                VALUES ($1, $2, $3, NULL, NOW(), NOW())
                RETURNING id
            `,
            [
                nameResult.value,
                descriptionResult.value ?? null,
                status,
            ]
        );

        const categoryId = result.rows[0].id;

        await synchronizeCategoryDepartments(
            client,
            categoryId,
            departmentIds
        );

        const category = await getCategoryDetails(client, categoryId);

        await client.query("COMMIT");

        return sendSuccess(
            res,
            "Catégorie créée avec succès.",
            category,
            201
        );
    } catch (error) {
        try {
            await client.query("ROLLBACK");
        } catch (rollbackError) {
            console.error("[ResourceCategories] rollback:", rollbackError);
        }

        return handleDatabaseError(
            res,
            error,
            "createResourceCategory"
        );
    } finally {
        client.release();
    }
}

// -----------------------------------------------------------------------------
// PUT /api/admin/resource-categories/:id
// Modification
// -----------------------------------------------------------------------------

async function updateResourceCategory(req, res) {
    const categoryId = parseId(req.params.id);

    if (!categoryId) {
        return sendError(res, "Identifiant de catégorie invalide.", 400);
    }

    const body = req.body || {};

    const allowedFields = [
        "name",
        "description",
        "department_ids",
        "department_id",
        "status",
    ];

    const providedFields = allowedFields.filter((field) =>
        Object.prototype.hasOwnProperty.call(body, field)
    );

    if (providedFields.length === 0) {
        return sendError(
            res,
            "Fournis au moins un champ à modifier.",
            400
        );
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const currentCategory = await findCategoryById(
            client,
            categoryId,
            true
        );

        if (!currentCategory) {
            await client.query("ROLLBACK");
            return sendError(res, "Catégorie introuvable.", 404);
        }

        const updates = [];
        const values = [];

        const addUpdate = (column, value) => {
            values.push(value);
            updates.push(`${column} = $${values.length}`);
        };

        // Nom.
        if (Object.prototype.hasOwnProperty.call(body, "name")) {
            const result = validateText(
                body.name,
                "Le nom",
                MAX_NAME_LENGTH,
                true
            );

            if (!result.valid) {
                await client.query("ROLLBACK");
                return sendError(res, result.message, 400);
            }

            addUpdate("name", result.value);
        }

        // Description.
        if (Object.prototype.hasOwnProperty.call(body, "description")) {
            const result = validateText(
                body.description,
                "La description",
                MAX_DESCRIPTION_LENGTH
            );

            if (!result.valid) {
                await client.query("ROLLBACK");
                return sendError(res, result.message, 400);
            }

            addUpdate("description", result.value ?? null);
        }

        // Départements : remplacement complet des associations.
        if (
            Object.prototype.hasOwnProperty.call(body, "department_ids") ||
            Object.prototype.hasOwnProperty.call(body, "department_id")
        ) {
            const departmentsResult = parseDepartmentIds(body);

            if (!departmentsResult.valid) {
                await client.query("ROLLBACK");

                return sendError(
                    res,
                    departmentsResult.message,
                    400
                );
            }

            const departmentIds = departmentsResult.value;

            const departmentsValid = await validateDepartments(
                client,
                departmentIds
            );

            if (!departmentsValid) {
                await client.query("ROLLBACK");

                return sendError(
                    res,
                    "Un ou plusieurs départements sélectionnés n'existent pas.",
                    400
                );
            }

            await synchronizeCategoryDepartments(
                client,
                categoryId,
                departmentIds
            );
        }

        // Statut.
        if (Object.prototype.hasOwnProperty.call(body, "status")) {
            const status = parseBoolean(body.status);

            if (status === null) {
                await client.query("ROLLBACK");
                return sendError(
                    res,
                    "Le statut doit être true ou false.",
                    400
                );
            }

            addUpdate("status", status);
        }

        // Date de modification.
        addUpdate("updated_at", new Date());

        values.push(categoryId);

        await client.query(
            `
                UPDATE resource_categories
                SET ${updates.join(", ")}
                WHERE id = $${values.length}
            `,
            values
        );

        const category = await getCategoryDetails(client, categoryId);

        await client.query("COMMIT");

        return sendSuccess(
            res,
            "Catégorie modifiée avec succès.",
            category
        );
    } catch (error) {
        try {
            await client.query("ROLLBACK");
        } catch (rollbackError) {
            console.error("[ResourceCategories] rollback:", rollbackError);
        }

        return handleDatabaseError(
            res,
            error,
            "updateResourceCategory"
        );
    } finally {
        client.release();
    }
}

// -----------------------------------------------------------------------------
// PATCH /api/admin/resource-categories/:id/status
// Activation / désactivation
// -----------------------------------------------------------------------------

async function updateResourceCategoryStatus(req, res) {
    const categoryId = parseId(req.params.id);

    if (!categoryId) {
        return sendError(res, "Identifiant de catégorie invalide.", 400);
    }

    if (
        !req.body ||
        !Object.prototype.hasOwnProperty.call(req.body, "status")
    ) {
        return sendError(
            res,
            "Le champ status est obligatoire et doit être true ou false.",
            400
        );
    }

    const status = parseBoolean(req.body.status);

    if (status === null) {
        return sendError(res, "Le statut doit être true ou false.", 400);
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const result = await client.query(
            `
                UPDATE resource_categories
                SET status = $1, updated_at = NOW()
                WHERE id = $2
                RETURNING id
            `,
            [status, categoryId]
        );

        if (result.rowCount === 0) {
            await client.query("ROLLBACK");
            return sendError(res, "Catégorie introuvable.", 404);
        }

        const category = await getCategoryDetails(client, categoryId);

        await client.query("COMMIT");

        return sendSuccess(
            res,
            status
                ? "Catégorie activée avec succès."
                : "Catégorie désactivée avec succès.",
            category
        );
    } catch (error) {
        try {
            await client.query("ROLLBACK");
        } catch (rollbackError) {
            console.error("[ResourceCategories] rollback:", rollbackError);
        }

        return handleDatabaseError(
            res,
            error,
            "updateResourceCategoryStatus"
        );
    } finally {
        client.release();
    }
}

// -----------------------------------------------------------------------------
// DELETE /api/admin/resource-categories/:id
// Suppression sécurisée
// -----------------------------------------------------------------------------

async function deleteResourceCategory(req, res) {
    const categoryId = parseId(req.params.id);

    if (!categoryId) {
        return sendError(res, "Identifiant de catégorie invalide.", 400);
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const category = await findCategoryById(
            client,
            categoryId,
            true
        );

        if (!category) {
            await client.query("ROLLBACK");
            return sendError(res, "Catégorie introuvable.", 404);
        }

        const dependenciesResult = await client.query(
            `
                SELECT
                    (
                        SELECT COUNT(*)::int
                        FROM resources
                        WHERE category_id = $1
                    ) AS resources_count,

                    (
                        SELECT COUNT(DISTINCT supplier_id)::int
                        FROM supplier_resource_categories
                        WHERE resource_category_id = $1
                    ) AS suppliers_count,

                    (
                        SELECT COUNT(*)::int
                        FROM request_items
                        WHERE resource_category_id = $1
                    ) AS request_items_count
            `,
            [categoryId]
        );

        const dependencies = dependenciesResult.rows[0];

        const resourcesCount = dependencies.resources_count;
        const suppliersCount = dependencies.suppliers_count;
        const requestItemsCount = dependencies.request_items_count;

        if (
            resourcesCount > 0 ||
            suppliersCount > 0 ||
            requestItemsCount > 0
        ) {
            await client.query("ROLLBACK");

            return sendError(
                res,
                "Cette catégorie ne peut pas être supprimée car elle est encore utilisée.",
                409,
                {
                    resources_count: resourcesCount,
                    suppliers_count: suppliersCount,
                    request_items_count: requestItemsCount,
                    suggestion:
                        "Désactive la catégorie ou vérifie ses utilisations avant de la supprimer.",
                }
            );
        }

        // Supprimer d'abord les associations Many-to-Many.
        await client.query(
            `
                DELETE FROM department_resource_categories
                WHERE category_id = $1
            `,
            [categoryId]
        );

        await client.query(
            `
                DELETE FROM resource_categories
                WHERE id = $1
            `,
            [categoryId]
        );

        await client.query("COMMIT");

        return sendSuccess(
            res,
            "Catégorie supprimée avec succès.",
            { id: categoryId }
        );
    } catch (error) {
        try {
            await client.query("ROLLBACK");
        } catch (rollbackError) {
            console.error("[ResourceCategories] rollback:", rollbackError);
        }

        return handleDatabaseError(
            res,
            error,
            "deleteResourceCategory"
        );
    } finally {
        client.release();
    }
}

// -----------------------------------------------------------------------------
// GET /api/admin/resource-categories/:id/suppliers
// Fournisseurs associés à une catégorie
// -----------------------------------------------------------------------------

async function getCategorySuppliers(req, res) {
    const categoryId = parseId(req.params.id);

    if (!categoryId) {
        return sendError(res, "Identifiant de catégorie invalide.", 400);
    }

    try {
        const category = await pool.query(
            `
                SELECT id, name
                FROM resource_categories
                WHERE id = $1
                LIMIT 1
            `,
            [categoryId]
        );

        if (category.rowCount === 0) {
            return sendError(res, "Catégorie introuvable.", 404);
        }

        const result = await pool.query(
            `
                SELECT
                    s.id,
                    s.name,
                    s.email,
                    s.phone,
                    s.address,
                    s.tax_identifier,
                    s.status,
                    src.created_at AS associated_at
                FROM supplier_resource_categories src
                INNER JOIN suppliers s
                    ON s.id = src.supplier_id
                WHERE src.resource_category_id = $1
                ORDER BY s.name ASC, s.id ASC
            `,
            [categoryId]
        );

        return sendSuccess(
            res,
            "Fournisseurs associés récupérés avec succès.",
            {
                category: category.rows[0],
                suppliers: result.rows,
                total: result.rowCount,
            }
        );
    } catch (error) {
        return handleDatabaseError(
            res,
            error,
            "getCategorySuppliers"
        );
    }
}

// -----------------------------------------------------------------------------
// Exports
// -----------------------------------------------------------------------------

module.exports = {
    getAllResourceCategories,
    getResourceCategoryById,
    createResourceCategory,
    updateResourceCategory,
    updateResourceCategoryStatus,
    deleteResourceCategory,
    getCategorySuppliers,
};
