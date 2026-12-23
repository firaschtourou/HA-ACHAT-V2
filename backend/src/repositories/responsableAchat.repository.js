const pool = require("../config/database");
const notificationsRepository = require("./notifications.repository");

/* =========================================================
   HELPERS
========================================================= */

const createRepositoryError = (message, statusCode = 400) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

const toPositiveId = (value, label = "Identifiant") => {
    const id = Number(value);

    if (!Number.isSafeInteger(id) || id <= 0) {
        throw createRepositoryError(`${label} invalide.`);
    }

    return id;
};

const normalizeEmail = (value) =>
    String(value || "").trim().toLowerCase();

const normalizeMessageId = (value) =>
    String(value || "")
        .trim()
        .replace(/^<+|>+$/g, "")
        .toLowerCase();

const normalizeText = (value, maxLength = 2000) => {
    if (value === null || value === undefined) return null;

    const result = String(value).trim().slice(0, maxLength);
    return result || null;
};

const rollbackSafely = async (client, context = "Repository") => {
    try {
        await client.query("ROLLBACK");
    } catch (error) {
        console.error(`[${context}] Erreur rollback :`, error.message);
    }
};

/* =========================================================
   DASHBOARD
========================================================= */

const getDashboard = async () => {
    const [
        statisticsResult,
        dailyActivityResult,
        requestsResult,
        consultationsResult,
        quotesResult,
        handlingsResult,
    ] = await Promise.all([
        // 1. Statistiques générales
        pool.query(`
            SELECT
                (
                    SELECT COUNT(*)::int
                    FROM requests
                    WHERE UPPER(BTRIM(status)) = 'APPROUVEE'
                ) AS "totalApprovedRequests",

                (
                    SELECT COUNT(*)::int
                    FROM supplier_consultations
                    WHERE UPPER(BTRIM(status))
                        NOT IN ('TERMINEE', 'ANNULEE')
                ) AS "activeConsultations",

                (
                    SELECT COUNT(*)::int
                    FROM supplier_quotes
                ) AS "totalQuotes",

                (
                    SELECT COUNT(*)::int
                    FROM supplier_consultations
                    WHERE UPPER(BTRIM(status)) = 'TERMINEE'
                ) AS "completedConsultations",

                (
                    SELECT COUNT(*)::int
                    FROM purchase_order_handlings
                    WHERE UPPER(BTRIM(status)) = 'PRISE_EN_CHARGE'
                ) AS "totalHandledGroups",

                (
                    SELECT COUNT(*)::int
                    FROM purchase_order_item_receipts
                    WHERE UPPER(BTRIM(status)) = 'EN_ATTENTE'
                ) AS "pendingReceipts",

                (
                    SELECT COUNT(*)::int
                    FROM purchase_order_item_receipts
                    WHERE UPPER(BTRIM(status)) = 'PARTIELLEMENT_LIVRE'
                ) AS "partialReceipts",

                (
                    SELECT COUNT(*)::int
                    FROM purchase_order_item_receipts
                    WHERE UPPER(BTRIM(status)) = 'LIVRE'
                ) AS "completedReceipts"
        `),

        // 2. Activité des 30 derniers jours
        pool.query(`
            WITH days AS (
                SELECT generate_series(
                    CURRENT_DATE - INTERVAL '29 days',
                    CURRENT_DATE,
                    INTERVAL '1 day'
                )::date AS day
            ),

            request_activity AS (
                SELECT
                    created_at::date AS day,
                    COUNT(*)::int AS total
                FROM requests
                WHERE created_at >= CURRENT_DATE - INTERVAL '29 days'
                  AND created_at < CURRENT_DATE + INTERVAL '1 day'
                GROUP BY created_at::date
            ),

            consultation_activity AS (
                SELECT
                    created_at::date AS day,
                    COUNT(*)::int AS total
                FROM supplier_consultations
                WHERE created_at >= CURRENT_DATE - INTERVAL '29 days'
                  AND created_at < CURRENT_DATE + INTERVAL '1 day'
                GROUP BY created_at::date
            ),

            quote_activity AS (
                SELECT
                    received_at::date AS day,
                    COUNT(*)::int AS total
                FROM supplier_quotes
                WHERE received_at >= CURRENT_DATE - INTERVAL '29 days'
                  AND received_at < CURRENT_DATE + INTERVAL '1 day'
                GROUP BY received_at::date
            ),

            handling_activity AS (
                SELECT
                    confirmed_at::date AS day,
                    COUNT(*)::int AS total
                FROM purchase_order_handlings
                WHERE UPPER(BTRIM(status)) = 'PRISE_EN_CHARGE'
                  AND confirmed_at >= CURRENT_DATE - INTERVAL '29 days'
                  AND confirmed_at < CURRENT_DATE + INTERVAL '1 day'
                GROUP BY confirmed_at::date
            )

            SELECT
                TO_CHAR(days.day, 'YYYY-MM-DD') AS date,
                COALESCE(request_activity.total, 0)::int AS requests,
                COALESCE(consultation_activity.total, 0)::int AS consultations,
                COALESCE(quote_activity.total, 0)::int AS quotes,
                COALESCE(handling_activity.total, 0)::int AS handlings

            FROM days

            LEFT JOIN request_activity
                ON request_activity.day = days.day

            LEFT JOIN consultation_activity
                ON consultation_activity.day = days.day

            LEFT JOIN quote_activity
                ON quote_activity.day = days.day

            LEFT JOIN handling_activity
                ON handling_activity.day = days.day

            ORDER BY days.day ASC
        `),

        // 3. Demandes approuvées récentes
        pool.query(`
            SELECT
                r.id,
                r.request_number,
                r.title,
                r.description,
                r.priority,
                r.status,
                r.created_at,
                r.department_id,
                d.name AS department_name,
                u.first_name AS requester_first_name,
                u.last_name AS requester_last_name

            FROM requests r

            LEFT JOIN departments d
                ON d.id = r.department_id

            LEFT JOIN users u
                ON u.id = r.user_id

            WHERE UPPER(BTRIM(r.status)) = 'APPROUVEE'

            ORDER BY
                r.created_at DESC NULLS LAST,
                r.id DESC

            LIMIT 5
        `),

        // 4. Consultations récentes
        pool.query(`
            SELECT
                sc.id,
                sc.consultation_number,
                sc.request_id,
                sc.status,
                sc.notes,
                sc.created_at,
                r.request_number,
                r.title AS request_title

            FROM supplier_consultations sc

            LEFT JOIN requests r
                ON r.id = sc.request_id

            ORDER BY
                sc.created_at DESC NULLS LAST,
                sc.id DESC

            LIMIT 5
        `),

        // 5. Devis récents
        pool.query(`
            SELECT
                sq.id,
                sq.quote_number,
                sq.quote_date,
                sq.valid_until,
                sq.currency,
                sq.total_amount,
                sq.status,
                sq.received_at,
                sq.created_at,

                scs.id AS consultation_supplier_id,

                s.id AS supplier_id,
                s.name AS supplier_name,
                s.email AS supplier_email,

                sc.id AS consultation_id,
                sc.consultation_number,

                r.id AS request_id,
                r.request_number,
                r.title AS request_title

            FROM supplier_quotes sq

            INNER JOIN supplier_consultation_suppliers scs
                ON scs.id = sq.consultation_supplier_id

            INNER JOIN suppliers s
                ON s.id = scs.supplier_id

            INNER JOIN supplier_consultations sc
                ON sc.id = scs.consultation_id

            INNER JOIN requests r
                ON r.id = sc.request_id

            ORDER BY
                sq.received_at DESC NULLS LAST,
                sq.id DESC

            LIMIT 5
        `),

        // 6. Prises en charge récentes
        pool.query(`
            SELECT
                ph.id,
                ph.request_id,
                ph.supplier_id,
                ph.status,
                ph.confirmed_by,
                ph.confirmed_at,
                ph.created_at,
                ph.updated_at,

                r.request_number,
                r.title AS request_title,

                s.name AS supplier_name,

                u.first_name AS confirmed_by_first_name,
                u.last_name AS confirmed_by_last_name,

                COUNT(DISTINCT pir.id)::int AS receipt_items_count,

                COALESCE(
                    SUM(pir.ordered_quantity),
                    0
                )::int AS ordered_quantity,

                COALESCE(
                    SUM(pir.received_quantity),
                    0
                )::int AS received_quantity

            FROM purchase_order_handlings ph

            INNER JOIN requests r
                ON r.id = ph.request_id

            INNER JOIN suppliers s
                ON s.id = ph.supplier_id

            LEFT JOIN users u
                ON u.id = ph.confirmed_by

            LEFT JOIN supplier_consultations sc
                ON sc.request_id = ph.request_id

            LEFT JOIN supplier_consultation_suppliers scs
                ON scs.consultation_id = sc.id
               AND scs.supplier_id = ph.supplier_id

            LEFT JOIN supplier_quotes sq
                ON sq.consultation_supplier_id = scs.id

            LEFT JOIN manager_quote_extracted_item_selections m
                ON m.quote_id = sq.id

            LEFT JOIN purchase_order_item_receipts pir
                ON pir.selection_id = m.id

            WHERE UPPER(BTRIM(ph.status)) = 'PRISE_EN_CHARGE'

            GROUP BY
                ph.id,
                r.id,
                s.id,
                u.id

            ORDER BY
                ph.confirmed_at DESC NULLS LAST,
                ph.id DESC

            LIMIT 5
        `),
    ]);

    const recentHandlings = handlingsResult.rows;

    return {
        statistics: statisticsResult.rows[0] || {},
        dailyActivity: dailyActivityResult.rows,
        recentRequests: requestsResult.rows,
        recentConsultations: consultationsResult.rows,
        recentQuotes: quotesResult.rows,

        // Nouveau nom métier
        recentHandlings,

        // Compatibilité temporaire avec l'ancien frontend.
        // Ces éléments représentent des prises en charge,
        // et non des bons de commande envoyés.
        recentPurchaseOrders: recentHandlings,
    };
};

/* =========================================================
   DEMANDES
========================================================= */

const getApprovedRequests = async () => {
    const result = await pool.query(`
        SELECT
            r.id,
            r.request_number,
            r.title,
            r.description,
            r.priority,
            r.status,
            r.created_at,
            r.department_id,

            d.name AS department_name,

            u.first_name AS requester_first_name,
            u.last_name AS requester_last_name,

            COUNT(ri.id)::int AS item_count,
            COALESCE(SUM(ri.quantity), 0)::int AS total_quantity

        FROM requests r

        LEFT JOIN departments d
            ON d.id = r.department_id

        LEFT JOIN users u
            ON u.id = r.user_id

        LEFT JOIN request_items ri
            ON ri.request_id = r.id

        WHERE UPPER(BTRIM(r.status)) = 'APPROUVEE'

        GROUP BY
            r.id,
            d.name,
            u.first_name,
            u.last_name

        ORDER BY
            r.created_at DESC NULLS LAST,
            r.id DESC
    `);

    return result.rows;
};

const getRequestDetails = async (requestId) => {
    const id = toPositiveId(requestId, "Identifiant de la demande");

    const requestResult = await pool.query(
        `
        SELECT
            r.id,
            r.request_number,
            r.title,
            r.description,
            r.priority,
            r.status,
            r.created_at,
            r.updated_at,
            r.department_id,

            d.name AS department_name,

            u.first_name AS requester_first_name,
            u.last_name AS requester_last_name

        FROM requests r

        LEFT JOIN departments d
            ON d.id = r.department_id

        LEFT JOIN users u
            ON u.id = r.user_id

        WHERE r.id = $1
        `,
        [id]
    );

    if (!requestResult.rows.length) return null;

    const itemsResult = await pool.query(
        `
        SELECT
            ri.id,
            ri.request_id,
            ri.article_name,
            ri.resource_id,
            ri.resource_category_id,
            ri.quantity,
            ri.note,
            ri.priority,

            ri.beneficiary_department_id,
            bd.name AS beneficiary_department_name,

            ri.beneficiary_user_id,

            rc.name AS category_name,
            res.name AS resource_name

        FROM request_items ri

        LEFT JOIN departments bd
            ON bd.id = ri.beneficiary_department_id

        LEFT JOIN resource_categories rc
            ON rc.id = ri.resource_category_id

        LEFT JOIN resources res
            ON res.id = ri.resource_id

        WHERE ri.request_id = $1

        ORDER BY ri.id ASC
        `,
        [id]
    );

    return {
        ...requestResult.rows[0],
        items: itemsResult.rows,
    };
};

/* =========================================================
   FOURNISSEURS
========================================================= */

const getActiveSuppliers = async () => {
    const result = await pool.query(`
        SELECT
            s.id,
            s.name,
            s.email,
            s.phone,
            s.address,
            s.tax_identifier

        FROM suppliers s

        WHERE s.status = TRUE

        ORDER BY s.name ASC, s.id ASC
    `);

    return result.rows;
};

const getActiveSuppliersForRequest = async (requestId) => {
    const id = toPositiveId(requestId, "Identifiant de la demande");

    const result = await pool.query(
        `
        SELECT
            s.id,
            s.name,
            s.email,
            s.phone,
            s.address,
            s.tax_identifier

        FROM suppliers s

        WHERE s.status = TRUE
          AND s.email IS NOT NULL
          AND BTRIM(s.email) <> ''

          AND EXISTS (
              SELECT 1
              FROM supplier_resource_categories src

              INNER JOIN request_items ri
                  ON ri.resource_category_id = src.resource_category_id

              WHERE src.supplier_id = s.id
                AND ri.request_id = $1
          )

        ORDER BY s.name ASC, s.id ASC
        `,
        [id]
    );

    return result.rows;
};

/* =========================================================
   CONSULTATIONS
========================================================= */

const getConsultations = async () => {
    const result = await pool.query(`
        SELECT
            sc.id,
            sc.consultation_number,
            sc.request_id,
            sc.status,
            sc.notes,
            sc.created_at,

            r.request_number,
            r.title AS request_title,

            COUNT(DISTINCT scs.id)::int AS supplier_count,
            COUNT(DISTINCT sq.id)::int AS quote_count

        FROM supplier_consultations sc

        INNER JOIN requests r
            ON r.id = sc.request_id

        LEFT JOIN supplier_consultation_suppliers scs
            ON scs.consultation_id = sc.id

        LEFT JOIN supplier_quotes sq
            ON sq.consultation_supplier_id = scs.id

        GROUP BY
            sc.id,
            r.request_number,
            r.title

        ORDER BY
            sc.created_at DESC NULLS LAST,
            sc.id DESC
    `);

    return result.rows;
};

const getConsultationDetails = async (consultationId) => {
    const id = toPositiveId(
        consultationId,
        "Identifiant de la consultation"
    );

    const consultationResult = await pool.query(
        `
        SELECT
            sc.*,
            r.request_number,
            r.title AS request_title,
            r.status AS request_status

        FROM supplier_consultations sc

        INNER JOIN requests r
            ON r.id = sc.request_id

        WHERE sc.id = $1
        `,
        [id]
    );

    if (!consultationResult.rows.length) return null;

    const [suppliersResult, requestItemsResult] = await Promise.all([
        pool.query(
            `
            SELECT
                scs.id AS consultation_supplier_id,
                scs.supplier_id,
                scs.email_to,

                scs.email_status,
                scs.email_sent_at,
                scs.last_attempt_at,
                scs.attempts,
                scs.last_error,

                scs.delivery_status,
                scs.message_id,
                scs.delivery_error,
                scs.delivery_checked_at,
                scs.bounce_received_at,

                scs.response_status,

                s.name AS supplier_name,
                s.email AS supplier_email,
                s.phone AS supplier_phone,

                COUNT(sq.id)::int AS quote_count

            FROM supplier_consultation_suppliers scs

            INNER JOIN suppliers s
                ON s.id = scs.supplier_id

            LEFT JOIN supplier_quotes sq
                ON sq.consultation_supplier_id = scs.id

            WHERE scs.consultation_id = $1

            GROUP BY scs.id, s.id

            ORDER BY s.name ASC, scs.id ASC
            `,
            [id]
        ),

        pool.query(
            `
            SELECT
                ri.id,
                ri.request_id,
                ri.article_name,
                ri.resource_id,
                ri.resource_category_id,
                ri.quantity,
                ri.note,
                ri.priority,
                ri.beneficiary_department_id,
                ri.beneficiary_user_id,

                rc.name AS category_name,
                res.name AS resource_name

            FROM supplier_consultations sc

            INNER JOIN request_items ri
                ON ri.request_id = sc.request_id

            LEFT JOIN resource_categories rc
                ON rc.id = ri.resource_category_id

            LEFT JOIN resources res
                ON res.id = ri.resource_id

            WHERE sc.id = $1

            ORDER BY ri.id ASC
            `,
            [id]
        ),
    ]);

    return {
        ...consultationResult.rows[0],
        suppliers: suppliersResult.rows,
        items: requestItemsResult.rows,
    };
};

const createConsultation = async ({
    requestId,
    supplierIds,
    consultationNumber,
    createdBy,
    notes,
}) => {
    const parsedRequestId = toPositiveId(
        requestId,
        "Identifiant de la demande"
    );

    const parsedCreatedBy = toPositiveId(
        createdBy,
        "Utilisateur créateur"
    );

    if (
        !Array.isArray(supplierIds) ||
        supplierIds.length === 0
    ) {
        throw createRepositoryError(
            "Veuillez sélectionner au moins un fournisseur valide."
        );
    }

    const normalizedSupplierIds = supplierIds.map((id) =>
        toPositiveId(id, "Identifiant du fournisseur")
    );

    const uniqueSupplierIds = [...new Set(normalizedSupplierIds)];

    if (uniqueSupplierIds.length !== normalizedSupplierIds.length) {
        throw createRepositoryError(
            "La liste contient des fournisseurs en double."
        );
    }

    const normalizedConsultationNumber = normalizeText(
        consultationNumber,
        100
    );

    if (!normalizedConsultationNumber) {
        throw createRepositoryError(
            "Le numéro de consultation est obligatoire."
        );
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const requestResult = await client.query(
            `
            SELECT id, status
            FROM requests
            WHERE id = $1
            FOR UPDATE
            `,
            [parsedRequestId]
        );

        if (!requestResult.rows.length) {
            throw createRepositoryError("Demande introuvable.", 404);
        }

        if (
            String(requestResult.rows[0].status || "")
                .trim()
                .toUpperCase() !== "APPROUVEE"
        ) {
            throw createRepositoryError(
                "Seules les demandes approuvées peuvent être consultées.",
                409
            );
        }

        const itemResult = await client.query(
            `
            SELECT
                COUNT(*)::int AS item_count,
                COUNT(resource_category_id)::int AS categorized_item_count
            FROM request_items
            WHERE request_id = $1
            `,
            [parsedRequestId]
        );

        if (itemResult.rows[0].item_count === 0) {
            throw createRepositoryError(
                "Cette demande ne contient aucun article.",
                409
            );
        }

        if (itemResult.rows[0].categorized_item_count === 0) {
            throw createRepositoryError(
                "Aucune catégorie n'est définie pour les articles de cette demande.",
                409
            );
        }

        const existingResult = await client.query(
            `
            SELECT id
            FROM supplier_consultations
            WHERE request_id = $1
            LIMIT 1
            `,
            [parsedRequestId]
        );

        if (existingResult.rows.length) {
            throw createRepositoryError(
                "Une consultation existe déjà pour cette demande.",
                409
            );
        }

        const suppliersResult = await client.query(
            `
            SELECT
                s.id,
                s.name,
                s.email

            FROM suppliers s

            WHERE s.id = ANY($1::bigint[])
              AND s.status = TRUE
              AND s.email IS NOT NULL
              AND BTRIM(s.email) <> ''

              AND EXISTS (
                  SELECT 1
                  FROM supplier_resource_categories src

                  INNER JOIN request_items ri
                      ON ri.resource_category_id =
                         src.resource_category_id

                  WHERE src.supplier_id = s.id
                    AND ri.request_id = $2
              )

            ORDER BY s.name ASC, s.id ASC
            `,
            [uniqueSupplierIds, parsedRequestId]
        );

        if (suppliersResult.rows.length !== uniqueSupplierIds.length) {
            throw createRepositoryError(
                "Un ou plusieurs fournisseurs sont inactifs, introuvables, sans email ou incompatibles avec les catégories de la demande."
            );
        }

        const consultationResult = await client.query(
            `
            INSERT INTO supplier_consultations (
                request_id,
                consultation_number,
                status,
                created_by,
                notes
            )
            VALUES ($1, $2, 'PREPARATION', $3, $4)
            RETURNING *
            `,
            [
                parsedRequestId,
                normalizedConsultationNumber,
                parsedCreatedBy,
                normalizeText(notes),
            ]
        );

        const consultation = consultationResult.rows[0];

        // Insertion groupée : évite une requête par fournisseur.
        await client.query(
            `
            INSERT INTO supplier_consultation_suppliers (
                consultation_id,
                supplier_id,
                email_to,
                email_status,
                response_status
            )
            SELECT
                $1,
                supplier.id,
                supplier.email,
                'EN_ATTENTE',
                'EN_ATTENTE'
            FROM suppliers supplier
            WHERE supplier.id = ANY($2::bigint[])
            `,
            [
                consultation.id,
                uniqueSupplierIds,
            ]
        );

        const updateRequestResult = await client.query(
            `
            UPDATE requests
            SET
                status = 'EN_DEVIS',
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $1
              AND UPPER(BTRIM(status)) = 'APPROUVEE'
            RETURNING id, request_number, status
            `,
            [parsedRequestId]
        );

        if (!updateRequestResult.rows.length) {
            throw createRepositoryError(
                "La demande n'est plus approuvée. Actualisez la page.",
                409
            );
        }

        await client.query("COMMIT");

        return {
            ...consultation,
            request: updateRequestResult.rows[0],
            emailSent: false,
        };
    } catch (error) {
        await rollbackSafely(client, "Consultation");

        if (error.code === "23505") {
            throw createRepositoryError(
                "Une consultation existe déjà ou le numéro est déjà utilisé.",
                409
            );
        }

        throw error;
    } finally {
        client.release();
    }
};

/* =========================================================
   DEVIS
========================================================= */

const createQuote = async ({
    consultationId,
    consultationSupplierId,
    quoteNumber,
    quoteDate,
    validUntil,
    currency,
    notes,
    createdBy,
    items,
}) => {
    const parsedConsultationId = toPositiveId(
        consultationId,
        "Identifiant de la consultation"
    );

    const parsedConsultationSupplierId = toPositiveId(
        consultationSupplierId,
        "Identifiant du fournisseur"
    );

    const parsedCreatedBy = toPositiveId(
        createdBy,
        "Utilisateur créateur"
    );

    if (!Array.isArray(items) || items.length === 0) {
        throw createRepositoryError(
            "Le devis doit contenir au moins un article."
        );
    }

    const normalizedItems = items.map((item) => {
        const requestItemId = toPositiveId(
            item.requestItemId,
            "Identifiant de l'article"
        );

        const quantity = Number(item.quantity);
        const unitPrice = Number(item.unitPrice);

        if (
            !Number.isSafeInteger(quantity) ||
            quantity <= 0
        ) {
            throw createRepositoryError(
                "La quantité d'un article doit être un entier positif."
            );
        }

        if (
            !Number.isFinite(unitPrice) ||
            unitPrice < 0 ||
            unitPrice > 999999999
        ) {
            throw createRepositoryError(
                "Le prix unitaire d'un article est invalide."
            );
        }

        return {
            requestItemId,
            quantity,
            unitPrice,
            notes: normalizeText(item.notes, 1000),
        };
    });

    const requestItemIds = normalizedItems.map(
        (item) => item.requestItemId
    );

    if (new Set(requestItemIds).size !== requestItemIds.length) {
        throw createRepositoryError(
            "Un article ne peut pas apparaître plusieurs fois dans le même devis."
        );
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const contextResult = await client.query(
            `
            SELECT
                sc.id AS consultation_id,
                sc.request_id,
                sc.status AS consultation_status,
                scs.id AS consultation_supplier_id

            FROM supplier_consultations sc

            INNER JOIN supplier_consultation_suppliers scs
                ON scs.consultation_id = sc.id

            WHERE sc.id = $1
              AND scs.id = $2

            FOR UPDATE OF sc, scs
            `,
            [
                parsedConsultationId,
                parsedConsultationSupplierId,
            ]
        );

        if (!contextResult.rows.length) {
            throw createRepositoryError(
                "Le fournisseur n'appartient pas à cette consultation.",
                404
            );
        }

        const context = contextResult.rows[0];

        if (
            ["TERMINEE", "ANNULEE"].includes(
                String(context.consultation_status).toUpperCase()
            )
        ) {
            throw createRepositoryError(
                "Impossible d'ajouter un devis à une consultation terminée ou annulée.",
                409
            );
        }

        const requestItemsResult = await client.query(
            `
            SELECT id
            FROM request_items
            WHERE request_id = $1
              AND id = ANY($2::bigint[])
            `,
            [context.request_id, requestItemIds]
        );

        if (requestItemsResult.rows.length !== requestItemIds.length) {
            throw createRepositoryError(
                "Un ou plusieurs articles ne font pas partie de la demande."
            );
        }

        // Calcul décimal côté PostgreSQL pour éviter les erreurs
        // de précision du calcul monétaire en JavaScript.
        const totalResult = await client.query(
            `
            SELECT COALESCE(
                SUM(
                    quantity::numeric * unit_price::numeric
                ),
                0
            )::numeric(20, 3) AS total_amount
            FROM UNNEST(
                $1::integer[],
                $2::numeric[]
            ) AS items(quantity, unit_price)
            `,
            [
                normalizedItems.map((item) => item.quantity),
                normalizedItems.map((item) => item.unitPrice),
            ]
        );

        const totalAmount = totalResult.rows[0].total_amount;

        const quoteResult = await client.query(
            `
            INSERT INTO supplier_quotes (
                consultation_supplier_id,
                quote_number,
                quote_date,
                valid_until,
                currency,
                total_amount,
                status,
                notes,
                received_at,
                created_by
            )
            VALUES (
                $1, $2, $3, $4, $5, $6,
                'RECU', $7, CURRENT_TIMESTAMP, $8
            )
            RETURNING *
            `,
            [
                parsedConsultationSupplierId,
                normalizeText(quoteNumber, 100),
                quoteDate || null,
                validUntil || null,
                normalizeText(currency || "TND", 10).toUpperCase(),
                totalAmount,
                normalizeText(notes),
                parsedCreatedBy,
            ]
        );

        const quote = quoteResult.rows[0];

        // Insertion groupée des lignes du devis.
        await client.query(
            `
            INSERT INTO supplier_quote_items (
                quote_id,
                request_item_id,
                quantity,
                unit_price,
                notes
            )
            SELECT
                $1,
                item.request_item_id,
                item.quantity,
                item.unit_price,
                item.notes
            FROM UNNEST(
                $2::bigint[],
                $3::integer[],
                $4::numeric[],
                $5::text[]
            ) AS item(
                request_item_id,
                quantity,
                unit_price,
                notes
            )
            `,
            [
                quote.id,
                normalizedItems.map((item) => item.requestItemId),
                normalizedItems.map((item) => item.quantity),
                normalizedItems.map((item) => item.unitPrice),
                normalizedItems.map((item) => item.notes),
            ]
        );

        await client.query(
            `
            UPDATE supplier_consultation_suppliers
            SET
                response_status = 'DEVIS_RECU',
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $1
            `,
            [parsedConsultationSupplierId]
        );

        await client.query(
            `
            UPDATE supplier_consultations
            SET
                status = 'EN_COURS',
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $1
              AND status IN ('PREPARATION', 'ENVOYEE', 'EN_COURS')
            `,
            [parsedConsultationId]
        );

        await client.query("COMMIT");

        return quote;
    } catch (error) {
        await rollbackSafely(client, "Création devis");

        if (error.code === "23505") {
            throw createRepositoryError(
                "Ce devis existe déjà.",
                409
            );
        }

        throw error;
    } finally {
        client.release();
    }
};

const getQuotes = async (consultationId) => {
    const id = toPositiveId(
        consultationId,
        "Identifiant de la consultation"
    );

    const result = await pool.query(
        `
        SELECT
            sq.*,
            scs.supplier_id,
            s.name AS supplier_name,
            scs.email_to

        FROM supplier_quotes sq

        INNER JOIN supplier_consultation_suppliers scs
            ON scs.id = sq.consultation_supplier_id

        INNER JOIN suppliers s
            ON s.id = scs.supplier_id

        WHERE scs.consultation_id = $1

        ORDER BY
            sq.created_at DESC NULLS LAST,
            sq.id DESC
        `,
        [id]
    );

    return result.rows;
};

const getQuoteComparison = async (consultationId) => {
    const id = toPositiveId(
        consultationId,
        "Identifiant de la consultation"
    );

    const result = await pool.query(
        `
        SELECT
            ri.id AS request_item_id,
            ri.quantity AS requested_quantity,
            ri.note AS request_item_note,

            rc.name AS category_name,
            res.name AS resource_name,

            sq.id AS quote_id,
            sq.quote_number,
            sq.currency,
            sq.status AS quote_status,

            s.id AS supplier_id,
            s.name AS supplier_name,

            sqi.quantity AS quoted_quantity,
            sqi.unit_price,
            sqi.total_price

        FROM supplier_consultations sc

        INNER JOIN request_items ri
            ON ri.request_id = sc.request_id

        LEFT JOIN resource_categories rc
            ON rc.id = ri.resource_category_id

        LEFT JOIN resources res
            ON res.id = ri.resource_id

        LEFT JOIN supplier_consultation_suppliers scs
            ON scs.consultation_id = sc.id

        LEFT JOIN suppliers s
            ON s.id = scs.supplier_id

        LEFT JOIN supplier_quotes sq
            ON sq.consultation_supplier_id = scs.id
           AND sq.status <> 'REJETE'

        LEFT JOIN supplier_quote_items sqi
            ON sqi.quote_id = sq.id
           AND sqi.request_item_id = ri.id

        WHERE sc.id = $1

        ORDER BY ri.id ASC, s.name ASC
        `,
        [id]
    );

    return result.rows;
};

const uploadQuoteAttachments = async ({
    consultationId,
    quoteId,
    files,
    uploadedBy,
}) => {
    const parsedConsultationId = toPositiveId(
        consultationId,
        "Identifiant de la consultation"
    );

    const parsedQuoteId = toPositiveId(
        quoteId,
        "Identifiant du devis"
    );

    const parsedUploadedBy = uploadedBy
        ? toPositiveId(uploadedBy, "Utilisateur")
        : null;

    if (!Array.isArray(files) || files.length === 0) {
        throw createRepositoryError(
            "Veuillez sélectionner au moins un fichier."
        );
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const quoteResult = await client.query(
            `
            SELECT sq.id
            FROM supplier_quotes sq

            INNER JOIN supplier_consultation_suppliers scs
                ON scs.id = sq.consultation_supplier_id

            WHERE sq.id = $1
              AND scs.consultation_id = $2

            FOR UPDATE OF sq
            `,
            [parsedQuoteId, parsedConsultationId]
        );

        if (!quoteResult.rows.length) {
            throw createRepositoryError(
                "Le devis n'existe pas ou n'appartient pas à cette consultation.",
                404
            );
        }

        const values = [];
        const placeholders = [];

        files.forEach((file, index) => {
            if (!file.filename || !file.originalname) {
                throw createRepositoryError(
                    "Un fichier reçu par le serveur est incomplet."
                );
            }

            const offset = index * 7;

            values.push(
                parsedQuoteId,
                normalizeText(file.originalname, 255),
                file.filename,
                `uploads/quotes/${file.filename}`,
                file.mimetype || null,
                Number(file.size) || 0,
                parsedUploadedBy
            );

            placeholders.push(
                `($${offset + 1}, $${offset + 2}, $${offset + 3},
                  $${offset + 4}, $${offset + 5}, $${offset + 6},
                  $${offset + 7}, CURRENT_TIMESTAMP)`
            );
        });

        const result = await client.query(
            `
            INSERT INTO supplier_quote_attachments (
                quote_id,
                original_filename,
                stored_filename,
                storage_path,
                mime_type,
                size_bytes,
                uploaded_by,
                created_at
            )
            VALUES ${placeholders.join(", ")}
            RETURNING
                id,
                quote_id,
                original_filename,
                stored_filename,
                storage_path,
                mime_type,
                size_bytes,
                uploaded_by,
                created_at
            `,
            values
        );

        await client.query("COMMIT");

        return result.rows;
    } catch (error) {
        await rollbackSafely(client, "Pièces jointes devis");
        throw error;
    } finally {
        client.release();
    }
};

/* =========================================================
   DEMANDES POUR CONSULTATION / DEVIS
========================================================= */

const getRequestsForQuotes = async () => {
    const result = await pool.query(`
        SELECT
            r.id AS request_id,
            r.request_number,
            r.title AS request_title,
            r.status AS request_status,
            r.created_at AS request_created_at,
            r.updated_at AS request_updated_at,

            d.name AS department_name,

            u.first_name AS requester_first_name,
            u.last_name AS requester_last_name,

            sc.id AS consultation_id,
            sc.consultation_number,
            sc.status AS consultation_status,
            sc.created_at AS consultation_created_at,

            scs.id AS consultation_supplier_id,
            scs.supplier_id,
            s.name AS supplier_name,
            scs.email_to,
            scs.email_status,
            scs.email_sent_at,
            scs.response_status,

            sq.id AS quote_id,
            sq.quote_number,
            sq.status AS quote_status,
            sq.received_at AS quote_received_at,

            COALESCE((
                SELECT json_agg(
                    json_build_object(
                        'id', a.id,
                        'quote_id', a.quote_id,
                        'original_filename', a.original_filename,
                        'stored_filename', a.stored_filename,
                        'storage_path', a.storage_path,
                        'mime_type', a.mime_type,
                        'size_bytes', a.size_bytes,
                        'created_at', a.created_at
                    )
                    ORDER BY a.created_at DESC, a.id DESC
                )
                FROM supplier_quote_attachments a
                WHERE a.quote_id = sq.id
            ), '[]'::json) AS quote_attachments

        FROM requests r

        LEFT JOIN departments d
            ON d.id = r.department_id

        LEFT JOIN users u
            ON u.id = r.user_id

        LEFT JOIN supplier_consultations sc
            ON sc.request_id = r.id

        LEFT JOIN supplier_consultation_suppliers scs
            ON scs.consultation_id = sc.id

        LEFT JOIN suppliers s
            ON s.id = scs.supplier_id

        LEFT JOIN supplier_quotes sq
            ON sq.consultation_supplier_id = scs.id

        WHERE UPPER(BTRIM(r.status))
            IN ('EN_DEVIS', 'DEVIS_RECU')

        ORDER BY
            r.created_at DESC NULLS LAST,
            r.id DESC,
            scs.id ASC,
            sq.id DESC
    `);

    return result.rows;
};

/* =========================================================
   RÉCEPTION DES DEVIS FOURNISSEURS
========================================================= */

const receiveSupplierQuote = async ({
    consultationId,
    consultationSupplierId,
    files,
    quoteNumber,
    uploadedBy,
}) => {
    const parsedConsultationId = toPositiveId(
        consultationId,
        "Identifiant de la consultation"
    );

    const parsedConsultationSupplierId = toPositiveId(
        consultationSupplierId,
        "Identifiant du fournisseur"
    );

    const parsedUploadedBy = uploadedBy
        ? toPositiveId(uploadedBy, "Utilisateur")
        : null;

    if (!Array.isArray(files) || files.length === 0) {
        throw createRepositoryError(
            "Veuillez sélectionner au moins un fichier."
        );
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const contextResult = await client.query(
            `
            SELECT
                sc.id AS consultation_id,
                sc.request_id,
                sc.status AS consultation_status,
                scs.id AS consultation_supplier_id

            FROM supplier_consultations sc

            INNER JOIN supplier_consultation_suppliers scs
                ON scs.consultation_id = sc.id

            WHERE sc.id = $1
              AND scs.id = $2

            FOR UPDATE OF scs
            `,
            [
                parsedConsultationId,
                parsedConsultationSupplierId,
            ]
        );

        if (!contextResult.rows.length) {
            throw createRepositoryError(
                "La consultation ou l'association fournisseur est introuvable.",
                404
            );
        }

        const context = contextResult.rows[0];

        if (
            ["TERMINEE", "ANNULEE"].includes(
                String(context.consultation_status).toUpperCase()
            )
        ) {
            throw createRepositoryError(
                "Impossible d'ajouter des fichiers à une consultation terminée ou annulée.",
                409
            );
        }

        const existingQuoteResult = await client.query(
            `
            SELECT *
            FROM supplier_quotes
            WHERE consultation_supplier_id = $1
            ORDER BY created_at DESC NULLS LAST, id DESC
            LIMIT 1
            FOR UPDATE
            `,
            [parsedConsultationSupplierId]
        );

        let quote;
        let quoteCreated = false;

        if (existingQuoteResult.rows.length) {
            quote = existingQuoteResult.rows[0];
        } else {
            const quoteResult = await client.query(
                `
                INSERT INTO supplier_quotes (
                    consultation_supplier_id,
                    quote_number,
                    quote_date,
                    valid_until,
                    currency,
                    total_amount,
                    status,
                    notes,
                    received_at,
                    created_by
                )
                VALUES (
                    $1, $2, CURRENT_DATE, NULL, 'TND', 0,
                    'RECU', $3, CURRENT_TIMESTAMP, $4
                )
                RETURNING *
                `,
                [
                    parsedConsultationSupplierId,
                    normalizeText(quoteNumber, 100),
                    `Devis reçu par téléversement (${files.length} fichier(s)).`,
                    parsedUploadedBy,
                ]
            );

            quote = quoteResult.rows[0];
            quoteCreated = true;
        }

        const values = [];
        const placeholders = [];

        files.forEach((file, index) => {
            if (!file.filename || !file.path || !file.originalname) {
                throw createRepositoryError(
                    "Un fichier reçu par le serveur est incomplet."
                );
            }

            const offset = index * 7;

            values.push(
                quote.id,
                normalizeText(file.originalname, 255),
                file.filename,
                `uploads/quotes/${file.filename}`,
                file.mimetype || null,
                Number(file.size) || 0,
                parsedUploadedBy
            );

            placeholders.push(
                `($${offset + 1}, $${offset + 2}, $${offset + 3},
                  $${offset + 4}, $${offset + 5}, $${offset + 6},
                  $${offset + 7}, CURRENT_TIMESTAMP)`
            );
        });

        const attachmentsResult = await client.query(
            `
            INSERT INTO supplier_quote_attachments (
                quote_id,
                original_filename,
                stored_filename,
                storage_path,
                mime_type,
                size_bytes,
                uploaded_by,
                created_at
            )
            VALUES ${placeholders.join(", ")}
            RETURNING
                id,
                quote_id,
                original_filename,
                stored_filename,
                storage_path,
                mime_type,
                size_bytes,
                uploaded_by,
                created_at
            `,
            values
        );

        await client.query(
            `
            UPDATE supplier_consultation_suppliers
            SET
                response_status = 'DEVIS_RECU',
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $1
              AND consultation_id = $2
            `,
            [
                parsedConsultationSupplierId,
                parsedConsultationId,
            ]
        );

        await client.query(
            `
            UPDATE supplier_consultations
            SET
                status = CASE
                    WHEN UPPER(BTRIM(status))
                        IN ('PREPARATION', 'ENVOYEE')
                    THEN 'EN_COURS'
                    ELSE status
                END,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $1
            `,
            [parsedConsultationId]
        );

        await client.query(
            `
            UPDATE requests
            SET
                status = 'DEVIS_RECU',
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $1
              AND UPPER(BTRIM(status))
                  IN ('EN_DEVIS', 'DEVIS_RECU')
            `,
            [context.request_id]
        );

        await client.query("COMMIT");

        return {
            quote,
            attachments: attachmentsResult.rows,
            quoteCreated,
            consultationId: parsedConsultationId,
            consultationSupplierId: parsedConsultationSupplierId,
            requestId: Number(context.request_id),
            filesCount: attachmentsResult.rows.length,
        };
    } catch (error) {
        await rollbackSafely(client, "Réception devis");
        throw error;
    } finally {
        client.release();
    }
};

/* =========================================================
   ARTICLES SÉLECTIONNÉS PAR LE MANAGER
========================================================= */

const getSelectedArticles = async () => {
    const result = await pool.query(`
        SELECT
            m.id AS selection_id,
            m.selected_quantity,
            m.created_at AS selection_created_at,

            r.id AS request_id,
            r.request_number,
            r.title AS request_title,
            r.status AS request_status,

            sc.id AS consultation_id,
            sc.consultation_number,

            sq.id AS quote_id,
            sq.quote_number,
            sq.status AS quote_status,
            sq.currency,
            sq.total_amount,

            s.id AS supplier_id,
            s.name AS supplier_name,

            ei.id AS extracted_item_id,
            ei.line_number,
            ei.supplier_reference,
            ei.designation AS selected_article,
            ei.quantity AS extracted_quantity,
            ei.unit_price_ht,
            ei.unit_price_ttc,
            ei.line_total_ht,
            ei.line_total_ttc,
            ei.matching_status,

            e.id AS extraction_id,
            e.status AS extraction_status,

            COALESCE(ph.status, 'EN_ATTENTE') AS handling_status,
            ph.confirmed_at AS handling_confirmed_at,
            ph.confirmed_by AS handling_confirmed_by

        FROM manager_quote_extracted_item_selections m

        INNER JOIN supplier_quotes sq
            ON sq.id = m.quote_id

        INNER JOIN supplier_quote_extracted_items ei
            ON ei.id = m.extracted_item_id

        INNER JOIN supplier_quote_extractions e
            ON e.id = ei.extraction_id

        INNER JOIN supplier_quote_attachments a
            ON a.id = e.attachment_id
           AND a.quote_id = sq.id

        INNER JOIN supplier_consultation_suppliers scs
            ON scs.id = sq.consultation_supplier_id

        INNER JOIN suppliers s
            ON s.id = scs.supplier_id

        INNER JOIN supplier_consultations sc
            ON sc.id = scs.consultation_id

        INNER JOIN requests r
            ON r.id = sc.request_id

        LEFT JOIN purchase_order_handlings ph
            ON ph.request_id = r.id
           AND ph.supplier_id = s.id

        ORDER BY
            m.created_at DESC NULLS LAST,
            r.created_at DESC NULLS LAST,
            sq.id DESC,
            ei.line_number ASC
    `);

    return result.rows;
};

/* =========================================================
   EMAILS DES CONSULTATIONS FOURNISSEURS
   Cette partie est conservée.
========================================================= */

const getConsultationEmailContext = async (consultationId) => {
    const id = toPositiveId(
        consultationId,
        "Identifiant de la consultation"
    );

    const result = await pool.query(
        `
        SELECT
            sc.id AS consultation_id,
            sc.consultation_number,
            sc.status AS consultation_status,

            r.id AS request_id,
            r.request_number,
            r.title AS request_title,
            r.description AS request_description

        FROM supplier_consultations sc

        INNER JOIN requests r
            ON r.id = sc.request_id

        WHERE sc.id = $1
        `,
        [id]
    );

    if (!result.rows.length) return null;

    const itemsResult = await pool.query(
        `
        SELECT
            ri.id,
            ri.article_name,
            ri.quantity,
            ri.priority,
            ri.note,

            rc.name AS category_name,
            res.name AS resource_name

        FROM supplier_consultations sc

        INNER JOIN request_items ri
            ON ri.request_id = sc.request_id

        LEFT JOIN resource_categories rc
            ON rc.id = ri.resource_category_id

        LEFT JOIN resources res
            ON res.id = ri.resource_id

        WHERE sc.id = $1

        ORDER BY ri.id ASC
        `,
        [id]
    );

    return {
        ...result.rows[0],
        items: itemsResult.rows,
    };
};

const getConsultationEmailSuppliers = async (consultationId) => {
    const id = toPositiveId(
        consultationId,
        "Identifiant de la consultation"
    );

    const result = await pool.query(
        `
        SELECT
            scs.id AS consultation_supplier_id,
            scs.supplier_id,

            BTRIM(scs.email_to) AS email_to,

            UPPER(BTRIM(scs.email_status)) AS email_status,

            UPPER(BTRIM(
                COALESCE(scs.delivery_status, 'NON_CONFIRME')
            )) AS delivery_status,

            scs.message_id,
            scs.delivery_error,
            scs.delivery_checked_at,
            scs.bounce_received_at,

            scs.attempts,
            scs.last_attempt_at,
            scs.last_error,
            scs.email_sent_at,

            s.name AS supplier_name

        FROM supplier_consultation_suppliers scs

        INNER JOIN suppliers s
            ON s.id = scs.supplier_id

        WHERE scs.consultation_id = $1

        ORDER BY s.name ASC, scs.id ASC
        `,
        [id]
    );

    return result.rows;
};

const startSupplierEmailAttempt = async (
    consultationId,
    consultationSupplierId
) => {
    const consultationIdValue = toPositiveId(
        consultationId,
        "Identifiant de la consultation"
    );

    const supplierIdValue = toPositiveId(
        consultationSupplierId,
        "Identifiant du fournisseur"
    );

    const result = await pool.query(
        `
        UPDATE supplier_consultation_suppliers
        SET
            email_status = 'EN_COURS',
            delivery_status = 'NON_CONFIRME',
            message_id = NULL,
            last_error = NULL,
            delivery_error = NULL,
            delivery_checked_at = NULL,
            bounce_received_at = NULL,
            attempts = COALESCE(attempts, 0) + 1,
            last_attempt_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP

        WHERE id = $1
          AND consultation_id = $2
          AND UPPER(BTRIM(
              COALESCE(email_status, 'EN_ATTENTE')
          )) IN ('EN_ATTENTE', 'ECHEC')

        RETURNING
            id,
            consultation_id,
            supplier_id,
            email_to,
            email_status,
            delivery_status,
            attempts,
            last_attempt_at
        `,
        [supplierIdValue, consultationIdValue]
    );

    return result.rows[0] || null;
};

const finishSupplierEmailAttempt = async (
    consultationId,
    consultationSupplierId,
    success,
    errorMessage = null,
    messageId = null
) => {
    const parsedConsultationId = toPositiveId(
        consultationId,
        "Identifiant de la consultation"
    );

    const parsedSupplierId = toPositiveId(
        consultationSupplierId,
        "Identifiant du fournisseur"
    );

    if (success && !normalizeMessageId(messageId)) {
        throw createRepositoryError(
            "Le Message-ID est obligatoire pour un envoi accepté."
        );
    }

    const normalizedMessageId = success
        ? String(messageId).trim()
        : null;

    const normalizedError = normalizeText(errorMessage);

    const result = await pool.query(
        `
        UPDATE supplier_consultation_suppliers
        SET
            email_status = $3,

            email_sent_at = CASE
                WHEN $4::boolean
                    THEN CURRENT_TIMESTAMP
                ELSE email_sent_at
            END,

            message_id = CASE
                WHEN $4::boolean THEN $5
                ELSE NULL
            END,

            last_error = CASE
                WHEN $4::boolean THEN NULL
                ELSE $6
            END,

            delivery_status = CASE
                WHEN $4::boolean THEN 'NON_CONFIRME'
                ELSE 'ECHEC'
            END,

            delivery_error = CASE
                WHEN $4::boolean THEN NULL
                ELSE $6
            END,

            delivery_checked_at = NULL,
            bounce_received_at = NULL,
            updated_at = CURRENT_TIMESTAMP

        WHERE id = $1
          AND consultation_id = $2
          AND UPPER(BTRIM(email_status)) = 'EN_COURS'

        RETURNING
            id,
            consultation_id,
            supplier_id,
            email_to,
            email_status,
            email_sent_at,
            message_id,
            last_error,
            delivery_status,
            delivery_error,
            delivery_checked_at,
            attempts
        `,
        [
            parsedSupplierId,
            parsedConsultationId,
            success ? "ENVOYE" : "ECHEC",
            Boolean(success),
            normalizedMessageId,
            normalizedError,
        ]
    );

    if (!result.rows.length) {
        throw createRepositoryError(
            "Aucune tentative EN_COURS correspondante n'a été trouvée.",
            409
        );
    }

    return result.rows[0];
};

const updateSupplierDeliveryStatus = async ({
    messageId,
    recipientEmail,
    deliveryStatus = "ECHEC",
    errorMessage = null,
}) => {
    const normalizedStatus = String(deliveryStatus || "")
        .trim()
        .toUpperCase();

    if (normalizedStatus !== "ECHEC") {
        throw createRepositoryError(
            "Cette fonction accepte uniquement une preuve de non-livraison."
        );
    }

    const normalizedId = normalizeMessageId(messageId);
    const normalizedRecipient = normalizeEmail(recipientEmail);

    if (!normalizedId || !normalizedRecipient) {
        throw createRepositoryError(
            "Le Message-ID et l'adresse email du destinataire sont obligatoires."
        );
    }

    const normalizedError = normalizeText(errorMessage) ||
        "Une notification de non-livraison a été détectée.";

    const result = await pool.query(
        `
        UPDATE supplier_consultation_suppliers
        SET
            delivery_status = 'ECHEC',
            delivery_error = $3,
            delivery_checked_at = CURRENT_TIMESTAMP,
            bounce_received_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP

        WHERE LOWER(
            REGEXP_REPLACE(
                BTRIM(COALESCE(message_id, '')),
                '[<>]',
                '',
                'g'
            )
        ) = $1

          AND LOWER(BTRIM(COALESCE(email_to, ''))) = $2

          AND UPPER(BTRIM(email_status)) = 'ENVOYE'

          AND UPPER(BTRIM(
              COALESCE(delivery_status, 'NON_CONFIRME')
          )) <> 'ECHEC'

        RETURNING
            id,
            consultation_id,
            supplier_id,
            email_to,
            email_status,
            message_id,
            delivery_status,
            delivery_error,
            delivery_checked_at,
            bounce_received_at
        `,
        [
            normalizedId,
            normalizedRecipient,
            normalizedError,
        ]
    );

    return result.rows[0] || null;
};

const updateSupplierDeliveryStatusByMessageId = async ({
    messageId,
    recipientEmail,
    deliveryStatus = "ECHEC",
    errorMessage = null,
}) => {
    if (
        String(deliveryStatus || "").trim().toUpperCase() !== "ECHEC"
    ) {
        throw createRepositoryError(
            "Cette fonction est réservée aux échecs de livraison."
        );
    }

    return updateSupplierDeliveryStatus({
        messageId,
        recipientEmail,
        deliveryStatus: "ECHEC",
        errorMessage,
    });
};

const markSupplierDeliveryChecked = async (
    consultationId,
    consultationSupplierId
) => {
    const parsedConsultationId = toPositiveId(
        consultationId,
        "Identifiant de la consultation"
    );

    const parsedSupplierId = toPositiveId(
        consultationSupplierId,
        "Identifiant du fournisseur"
    );

    const result = await pool.query(
        `
        UPDATE supplier_consultation_suppliers
        SET
            delivery_checked_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP

        WHERE id = $1
          AND consultation_id = $2
          AND UPPER(BTRIM(email_status)) = 'ENVOYE'
          AND message_id IS NOT NULL
          AND BTRIM(message_id) <> ''

          AND UPPER(BTRIM(
              COALESCE(delivery_status, 'NON_CONFIRME')
          )) = 'NON_CONFIRME'

        RETURNING
            id,
            consultation_id,
            supplier_id,
            email_to,
            email_status,
            message_id,
            delivery_status,
            delivery_checked_at
        `,
        [parsedSupplierId, parsedConsultationId]
    );

    return result.rows[0] || null;
};

/* =========================================================
   PRISE EN CHARGE DES ARTICLES
========================================================= */

/**
 * Confirme la prise en charge des articles sélectionnés.
 *
 * Cette opération ne signifie PAS qu'un bon de commande externe
 * a été envoyé au fournisseur.
 *
 * Elle :
 * - vérifie les articles sélectionnés par le Manager ;
 * - enregistre la prise en charge ;
 * - initialise les fiches de réception ;
 * - préserve les quantités déjà réceptionnées ;
 * - n'envoie aucun email.
 */
const confirmSelectedArticlesHandling = async ({
    requestId,
    supplierId,
    confirmedBy,
}) => {
    const parsedRequestId = toPositiveId(
        requestId,
        "Identifiant de la demande"
    );

    const parsedSupplierId = toPositiveId(
        supplierId,
        "Identifiant du fournisseur"
    );

    const parsedUserId = toPositiveId(
        confirmedBy,
        "Utilisateur responsable de la confirmation"
    );

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // 1. Verrouillage logique partagé avec le Manager.
        // La clé doit être strictement identique à celle utilisée
        // dans acquirePurchaseOrderScopeLock du repository Manager.
        // Verrou partagé avec le repository Manager
        await client.query(
            `
            SELECT pg_advisory_xact_lock(
                hashtextextended($1::text, 0)
            )
            `,
            [
                `purchase-order:${parsedRequestId}:${parsedSupplierId}`,
            ]
        );

        // 2. Vérifier la demande.
        const requestResult = await client.query(
            `
            SELECT id, status
            FROM requests
            WHERE id = $1
            FOR UPDATE
            `,
            [parsedRequestId]
        );

        if (!requestResult.rows.length) {
            throw createRepositoryError(
                "Demande introuvable.",
                404
            );
        }

        // 3. Vérifier que le fournisseur est associé
        // à la consultation de cette demande.
        const supplierResult = await client.query(
            `
            SELECT scs.id
            FROM supplier_consultations sc

            INNER JOIN supplier_consultation_suppliers scs
                ON scs.consultation_id = sc.id

            INNER JOIN suppliers s
                ON s.id = scs.supplier_id

            WHERE sc.request_id = $1
              AND scs.supplier_id = $2

            LIMIT 1
            `,
            [parsedRequestId, parsedSupplierId]
        );

        if (!supplierResult.rows.length) {
            throw createRepositoryError(
                "Ce fournisseur n'est pas associé à la consultation de cette demande.",
                404
            );
        }

        // 4. Vérifier les articles sélectionnés.
        const selectedResult = await client.query(
            `
            SELECT
                m.id AS selection_id,
                m.selected_quantity

            FROM manager_quote_extracted_item_selections m

            INNER JOIN supplier_quotes sq
                ON sq.id = m.quote_id

            INNER JOIN supplier_consultation_suppliers scs
                ON scs.id = sq.consultation_supplier_id

            INNER JOIN supplier_consultations sc
                ON sc.id = scs.consultation_id

            INNER JOIN supplier_quote_extracted_items ei
                ON ei.id = m.extracted_item_id

            INNER JOIN supplier_quote_extractions e
                ON e.id = ei.extraction_id

            INNER JOIN supplier_quote_attachments a
                ON a.id = e.attachment_id
               AND a.quote_id = sq.id

            WHERE sc.request_id = $1
              AND scs.supplier_id = $2
              AND m.selected_quantity > 0

            ORDER BY m.id ASC

            FOR UPDATE OF m
            `,
            [parsedRequestId, parsedSupplierId]
        );

        if (!selectedResult.rows.length) {
            throw createRepositoryError(
                "Aucun article sélectionné pour cette demande et ce fournisseur.",
                409
            );
        }

        // 5. Enregistrer la prise en charge.
        // Une confirmation répétée ne modifie pas la date initiale
        // ni l'utilisateur de la première confirmation.
        const handlingResult = await client.query(
            `
            INSERT INTO purchase_order_handlings (
                request_id,
                supplier_id,
                status,
                confirmed_by,
                confirmed_at,
                created_at
            )
            VALUES (
                $1,
                $2,
                'PRISE_EN_CHARGE',
                $3,
                CURRENT_TIMESTAMP,
                CURRENT_TIMESTAMP
            )

            ON CONFLICT (request_id, supplier_id)

            DO UPDATE SET
                status = 'PRISE_EN_CHARGE',

                confirmed_by = COALESCE(
                    purchase_order_handlings.confirmed_by,
                    EXCLUDED.confirmed_by
                ),

                confirmed_at = COALESCE(
                    purchase_order_handlings.confirmed_at,
                    CURRENT_TIMESTAMP
                )

            RETURNING *
            `,
            [
                parsedRequestId,
                parsedSupplierId,
                parsedUserId,
            ]
        );

        // 6. Initialiser les fiches de réception.
        // ON CONFLICT ne réinitialise jamais les réceptions existantes.
        await client.query(
            `
            INSERT INTO purchase_order_item_receipts (
                selection_id,
                purchase_order_email_log_id,
                ordered_quantity,
                received_quantity,
                status,
                created_at,
                updated_at
            )
            SELECT
                m.id,
                NULL,
                m.selected_quantity,
                0,
                'EN_ATTENTE',
                CURRENT_TIMESTAMP,
                CURRENT_TIMESTAMP

            FROM manager_quote_extracted_item_selections m

            INNER JOIN supplier_quotes sq
                ON sq.id = m.quote_id

            INNER JOIN supplier_consultation_suppliers scs
                ON scs.id = sq.consultation_supplier_id

            INNER JOIN supplier_consultations sc
                ON sc.id = scs.consultation_id

            INNER JOIN supplier_quote_extracted_items ei
                ON ei.id = m.extracted_item_id

            INNER JOIN supplier_quote_extractions e
                ON e.id = ei.extraction_id

            INNER JOIN supplier_quote_attachments a
                ON a.id = e.attachment_id
               AND a.quote_id = sq.id

            WHERE sc.request_id = $1
              AND scs.supplier_id = $2
              AND m.selected_quantity > 0

            ON CONFLICT (selection_id) DO NOTHING
            `,
            [parsedRequestId, parsedSupplierId]
        );

        await client.query("COMMIT");

        return {
            ...handlingResult.rows[0],
            selectedItemsCount: selectedResult.rows.length,
        };
    } catch (error) {
        await rollbackSafely(client, "Prise en charge");
        throw error;
    } finally {
        client.release();
    }
};

/* =========================================================
   SUIVI DES RÉCEPTIONS
========================================================= */

const getPurchaseOrderReceiptItems = async ({
    requestId = null,
    employeeId = null,
} = {}) => {
    const parsedRequestId = requestId
        ? toPositiveId(requestId, "Identifiant de la demande")
        : null;

    const parsedEmployeeId = employeeId
        ? toPositiveId(employeeId, "Identifiant de l'employé")
        : null;

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // 1. Initialiser les fiches manquantes.
        await client.query(
            `
            INSERT INTO purchase_order_item_receipts (
                selection_id,
                purchase_order_email_log_id,
                ordered_quantity,
                received_quantity,
                status,
                created_at,
                updated_at
            )
            SELECT
                m.id,
                NULL,
                m.selected_quantity,
                0,
                'EN_ATTENTE',
                CURRENT_TIMESTAMP,
                CURRENT_TIMESTAMP

            FROM manager_quote_extracted_item_selections m

            INNER JOIN supplier_quotes sq
                ON sq.id = m.quote_id

            INNER JOIN supplier_quote_extracted_items ei
                ON ei.id = m.extracted_item_id

            INNER JOIN supplier_quote_extractions e
                ON e.id = ei.extraction_id

            INNER JOIN supplier_quote_attachments a
                ON a.id = e.attachment_id
               AND a.quote_id = sq.id

            INNER JOIN supplier_consultation_suppliers scs
                ON scs.id = sq.consultation_supplier_id

            INNER JOIN supplier_consultations sc
                ON sc.id = scs.consultation_id

            INNER JOIN purchase_order_handlings ph
                ON ph.request_id = sc.request_id
               AND ph.supplier_id = scs.supplier_id

            INNER JOIN requests r
                ON r.id = sc.request_id

            WHERE UPPER(BTRIM(CAST(ph.status AS TEXT))) = 'PRISE_EN_CHARGE'
              AND m.selected_quantity > 0
              AND ($1::bigint IS NULL OR r.id = $1)
              AND ($2::bigint IS NULL OR r.user_id = $2)

            ON CONFLICT (selection_id) DO NOTHING
            `,
            [parsedRequestId, parsedEmployeeId]
        );

        // 2. Récupérer les réceptions.
        const result = await client.query(
            `
            SELECT
                pir.id AS receipt_id,
                pir.selection_id,

                pir.ordered_quantity,
                pir.received_quantity,

                (
                    pir.ordered_quantity - pir.received_quantity
                ) AS remaining_quantity,

                pir.status AS receipt_status,
                pir.last_received_at,
                pir.created_at AS receipt_created_at,
                pir.updated_at AS receipt_updated_at,

                m.selected_quantity,

                r.id AS request_id,
                r.request_number,
                r.title AS request_title,
                r.user_id AS employee_id,

                employee.first_name AS employee_first_name,
                employee.last_name AS employee_last_name,

                ph.id AS handling_id,
                ph.status AS handling_status,
                ph.confirmed_at AS handling_confirmed_at,

                s.id AS supplier_id,
                s.name AS supplier_name,

                sq.id AS quote_id,
                sq.quote_number,
                sq.currency,

                ei.id AS extracted_item_id,
                ei.line_number,
                ei.supplier_reference,
                ei.designation AS article_name,
                ei.unit_price_ht,
                ei.unit_price_ttc,
                ei.line_total_ht,
                ei.line_total_ttc

            FROM purchase_order_item_receipts pir

            INNER JOIN manager_quote_extracted_item_selections m
                ON m.id = pir.selection_id

            INNER JOIN supplier_quotes sq
                ON sq.id = m.quote_id

            INNER JOIN supplier_quote_extracted_items ei
                ON ei.id = m.extracted_item_id

            INNER JOIN supplier_consultation_suppliers scs
                ON scs.id = sq.consultation_supplier_id

            INNER JOIN supplier_consultations sc
                ON sc.id = scs.consultation_id

            INNER JOIN purchase_order_handlings ph
                ON ph.request_id = sc.request_id
               AND ph.supplier_id = scs.supplier_id

            INNER JOIN requests r
                ON r.id = sc.request_id

            INNER JOIN users employee
                ON employee.id = r.user_id

            INNER JOIN suppliers s
                ON s.id = scs.supplier_id

            WHERE UPPER(BTRIM(CAST(ph.status AS TEXT))) = 'PRISE_EN_CHARGE'
              AND ($1::bigint IS NULL OR r.id = $1)
              AND ($2::bigint IS NULL OR r.user_id = $2)

            ORDER BY
                r.created_at DESC NULLS LAST,
                r.id DESC,
                s.name ASC,
                pir.id ASC
            `,
            [parsedRequestId, parsedEmployeeId]
        );

        await client.query("COMMIT");

        return result.rows;
    } catch (error) {
        await rollbackSafely(client, "Liste des réceptions");
        throw error;
    } finally {
        client.release();
    }
};

const receivePurchaseOrderItem = async ({
    receiptId,
    quantityReceived,
    note = null,
    receivedBy,
}) => {
    const parsedReceiptId = toPositiveId(
        receiptId,
        "Identifiant de réception"
    );

    const parsedQuantity = Number(quantityReceived);

    // Une réception est exprimée en unités entières.
    if (
        !Number.isSafeInteger(parsedQuantity) ||
        parsedQuantity <= 0
    ) {
        throw createRepositoryError(
            "La quantité reçue doit être un entier supérieur à zéro."
        );
    }

    const parsedUserId = toPositiveId(
        receivedBy,
        "Utilisateur responsable de la réception"
    );

    const normalizedNote = normalizeText(note);

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // 1. Verrouiller la réception et sa prise en charge.
        const receiptResult = await client.query(
            `
            SELECT
                pir.id,
                pir.selection_id,
                pir.ordered_quantity,
                pir.received_quantity,
                pir.status,

                ph.id AS handling_id,
                ph.status AS handling_status,

                sc.request_id,
                scs.supplier_id,

                r.request_number,
                r.title AS request_title,
                r.user_id AS employee_id,

                ei.designation AS article_name,

                CASE
                    WHEN manager.id IS NOT NULL
                    AND UPPER(
                            BTRIM(CAST(manager.status AS TEXT))
                        ) IN ('TRUE', 'ACTIVE')
                    THEN manager.id
                    ELSE NULL
                END AS manager_id

            FROM purchase_order_item_receipts pir

            INNER JOIN manager_quote_extracted_item_selections m
                ON m.id = pir.selection_id

            INNER JOIN supplier_quotes sq
                ON sq.id = m.quote_id

            INNER JOIN supplier_consultation_suppliers scs
                ON scs.id = sq.consultation_supplier_id

            INNER JOIN supplier_consultations sc
                ON sc.id = scs.consultation_id

            INNER JOIN purchase_order_handlings ph
                ON ph.request_id = sc.request_id
            AND ph.supplier_id = scs.supplier_id

            INNER JOIN requests r
                ON r.id = sc.request_id

            INNER JOIN supplier_quote_extracted_items ei
                ON ei.id = m.extracted_item_id

            LEFT JOIN departments d
                ON d.id = r.department_id

            LEFT JOIN users manager
                ON manager.id = d.manager_id
            AND UPPER(
                    BTRIM(CAST(manager.role AS TEXT))
            ) = 'MANAGER'

            WHERE pir.id = $1

            FOR UPDATE OF pir, ph
            `,
            [parsedReceiptId]
        );

        if (!receiptResult.rows.length) {
            throw createRepositoryError(
                "Article introuvable dans le suivi des réceptions.",
                404
            );
        }

        const receipt = receiptResult.rows[0];

        if (
            String(receipt.handling_status || "")
                .trim()
                .toUpperCase() !== "PRISE_EN_CHARGE"
        ) {
            throw createRepositoryError(
                "La prise en charge de cet article n'est pas confirmée.",
                409
            );
        }

        const orderedQuantity = Number(receipt.ordered_quantity);
        const receivedQuantity = Number(receipt.received_quantity);

        const remainingQuantity =
            orderedQuantity - receivedQuantity;

        if (
            !Number.isSafeInteger(orderedQuantity) ||
            !Number.isSafeInteger(receivedQuantity) ||
            remainingQuantity < 0
        ) {
            throw createRepositoryError(
                "Les quantités enregistrées dans la fiche de réception sont incohérentes.",
                409
            );
        }

        if (parsedQuantity > remainingQuantity) {
            throw createRepositoryError(
                `Quantité trop élevée. Il reste seulement ${remainingQuantity} unité(s) à réceptionner.`
            );
        }

        // 2. Mettre à jour la quantité cumulée.
        const updateResult = await client.query(
            `
            UPDATE purchase_order_item_receipts

            SET
                received_quantity = received_quantity + $2,

                status = CASE
                    WHEN received_quantity + $2 >= ordered_quantity
                        THEN 'LIVRE'
                    WHEN received_quantity + $2 > 0
                        THEN 'PARTIELLEMENT_LIVRE'
                    ELSE 'EN_ATTENTE'
                END,

                last_received_at = CURRENT_TIMESTAMP,
                updated_by = $3,
                updated_at = CURRENT_TIMESTAMP

            WHERE id = $1
              AND received_quantity + $2 <= ordered_quantity

            RETURNING
                id,
                selection_id,
                ordered_quantity,
                received_quantity,
                ordered_quantity - received_quantity
                    AS remaining_quantity,
                status,
                last_received_at,
                updated_at
            `,
            [
                parsedReceiptId,
                parsedQuantity,
                parsedUserId,
            ]
        );

        if (!updateResult.rows.length) {
            throw createRepositoryError(
                "La réception n'a pas pu être enregistrée. Vérifiez la quantité restante.",
                409
            );
        }

        // 3. Enregistrer l'historique dans la même transaction.
        // 3. Enregistrer l'historique dans la même transaction.
const historyResult = await client.query(
    `
    INSERT INTO purchase_order_receipt_history (
        receipt_id,
        quantity_received,
        note,
        received_by,
        received_at
    )
    VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
    RETURNING *
    `,
    [
        parsedReceiptId,
        parsedQuantity,
        normalizedNote,
        parsedUserId,
    ]
);

// 4. Préparer les informations de notification.
const isFullyReceived =
    Number(updateResult.rows[0].remaining_quantity) === 0;

const articleName =
    receipt.article_name || "Article";

const requestNumber =
    receipt.request_number || `#${receipt.request_id}`;

const requestTitle =
    receipt.request_title || "Demande d'achat";

const notificationTitle = isFullyReceived
    ? "Article entièrement réceptionné"
    : "Réception partielle d'un article";

const notificationMessage =
    `${articleName} — demande ${requestNumber} (${requestTitle}). ` +
    `${parsedQuantity} unité(s) reçue(s) lors de cette opération. ` +
    `Total réceptionné : ${updateResult.rows[0].received_quantity}/` +
    `${updateResult.rows[0].ordered_quantity}.`;

// 5. Identifier les destinataires sans doublons.
const recipientIds = [
    receipt.manager_id,
    receipt.employee_id,
]
    .map(Number)
    .filter(
        (id, index, array) =>
            Number.isSafeInteger(id) &&
            id > 0 &&
            array.indexOf(id) === index
    );

// 6. Créer les notifications dans la même transaction.
for (const userId of recipientIds) {
    await notificationsRepository.createNotification(
        client,
        {
            userId,
            title: notificationTitle,
            message: notificationMessage,
            type: "ACHAT",
        }
    );
}

// 7. Valider l'ensemble de l'opération.
await client.query("COMMIT");

        return {
            receipt: updateResult.rows[0],
            history: historyResult.rows[0],
        };
    } catch (error) {
        await rollbackSafely(client, "Réception article");
        throw error;
    } finally {
        client.release();
    }
};

const getPurchaseOrderReceiptHistory = async (receiptId) => {
    const id = toPositiveId(
        receiptId,
        "Identifiant de réception"
    );

    const result = await pool.query(
        `
        SELECT
            h.id,
            h.receipt_id,
            h.quantity_received,
            h.note,
            h.received_at,

            u.id AS received_by,
            u.first_name AS received_by_first_name,
            u.last_name AS received_by_last_name

        FROM purchase_order_receipt_history h

        LEFT JOIN users u
            ON u.id = h.received_by

        WHERE h.receipt_id = $1

        ORDER BY
            h.received_at DESC,
            h.id DESC
        `,
        [id]
    );

    return result.rows;
};
/* =========================================================
   AUTOMATISATION : FOURNISSEURS SANS RÉPONSE APRÈS 2 MOIS
========================================================= */

const markExpiredSupplierConsultationsAsNoResponse = async () => {
    const result = await pool.query(`
        UPDATE supplier_consultation_suppliers

        SET
            response_status = 'SANS_REPONSE',
            updated_at = CURRENT_TIMESTAMP

        WHERE UPPER(BTRIM(response_status)) = 'EN_ATTENTE'

          -- L'email doit avoir été envoyé avec succès
          AND UPPER(BTRIM(email_status)) = 'ENVOYE'

          -- La date d'envoi doit exister
          AND email_sent_at IS NOT NULL

          -- Deux mois calendaires ou plus
          AND email_sent_at <=
              CURRENT_TIMESTAMP - INTERVAL '2 months'

          -- Exclure les emails non délivrés
          AND UPPER(BTRIM(
              COALESCE(delivery_status, 'NON_CONFIRME')
          )) <> 'ECHEC'

        RETURNING
            id,
            consultation_id,
            supplier_id,
            email_to,
            email_sent_at,
            response_status,
            updated_at
    `);

    return {
        success: true,
        updatedCount: result.rowCount,
        suppliers: result.rows,
    };
};

const getRequestNotificationContext = async (requestId) => {
    const parsedRequestId = toPositiveId(
        requestId,
        "Identifiant de demande"
    );

    const result = await pool.query(
        `
        SELECT
            r.id AS request_id,
            r.request_number,
            r.title AS request_title,
            r.user_id AS employee_id,
            CASE
                WHEN manager.id IS NOT NULL
                 AND UPPER(TRIM(CAST(manager.status AS TEXT)))
                     IN ('TRUE', 'ACTIVE')
                THEN manager.id
                ELSE NULL
            END AS manager_id
        FROM requests r
        LEFT JOIN departments d
            ON d.id = r.department_id
        LEFT JOIN users manager
            ON manager.id = d.manager_id
           AND UPPER(TRIM(CAST(manager.role AS TEXT))) = 'MANAGER'
        WHERE r.id = $1
        LIMIT 1
        `,
        [parsedRequestId]
    );

    return result.rows[0] || null;
};


/* =========================================================
   EXPORTS
========================================================= */

module.exports = {
    // Dashboard
    getDashboard,

    // Demandes
    getApprovedRequests,
    getRequestDetails,
    getRequestsForQuotes,

    // Fournisseurs
    getActiveSuppliers,
    getActiveSuppliersForRequest,

    // Consultations
    getConsultations,
    getConsultationDetails,
    createConsultation,

    // Devis
    createQuote,
    getQuotes,
    getQuoteComparison,
    uploadQuoteAttachments,
    receiveSupplierQuote,

    // Articles sélectionnés par le Manager
    getSelectedArticles,

    // Emails des consultations fournisseurs
    getConsultationEmailContext,
    getConsultationEmailSuppliers,
    startSupplierEmailAttempt,
    finishSupplierEmailAttempt,
    updateSupplierDeliveryStatus,
    updateSupplierDeliveryStatusByMessageId,
    markSupplierDeliveryChecked,

    // Prise en charge interne
    confirmSelectedArticlesHandling,

    // Réception des articles
    getPurchaseOrderReceiptItems,
    receivePurchaseOrderItem,
    getPurchaseOrderReceiptHistory,

    // Automatisation des fournisseurs sans réponse
    markExpiredSupplierConsultationsAsNoResponse,

    getRequestNotificationContext,
};





















