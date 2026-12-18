const findActiveEmployee = async (db, userId) => {
    const query = `
        SELECT
            u.id,
            u.first_name,
            u.last_name,
            u.email,
            u.role,
            u.department_id,
            u.status AS user_status,
            d.name AS department_name,
            d.status AS department_status,
            d.manager_id,
            m.role AS manager_role,
            m.status AS manager_status
        FROM users u
        LEFT JOIN departments d
            ON d.id = u.department_id
        LEFT JOIN users m
            ON m.id = d.manager_id
        WHERE u.id = $1
        LIMIT 1
    `;

    const { rows } = await db.query(query, [userId]);
    return rows[0] || null;
};

const findActiveBeneficiaryForDepartment = async (
    db,
    beneficiaryUserId,
    departmentId
) => {
    const query = `
        SELECT
            u.id,
            u.first_name,
            u.last_name,
            u.email,
            u.role,
            u.department_id,
            u.status AS user_status,
            d.name AS department_name,
            d.status AS department_status
        FROM users u
        INNER JOIN departments d
            ON d.id = u.department_id
        WHERE u.id = $1
          AND u.department_id = $2
          AND u.status = TRUE
          AND d.status = TRUE
        LIMIT 1
    `;

    const { rows } = await db.query(query, [
        beneficiaryUserId,
        departmentId,
    ]);

    return rows[0] || null;
};

const createRequest = async (db, data) => {
    const query = `
        INSERT INTO requests (
            request_number,
            user_id,
            department_id,
            title,
            description,
            priority,
            status,
            created_at,
            updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
        RETURNING
            id,
            request_number,
            user_id,
            department_id,
            title,
            description,
            priority,
            status,
            created_at,
            updated_at
    `;

    const values = [
        data.requestNumber,
        data.userId,
        data.departmentId,
        data.title,
        data.description,
        data.priority,
        "EN_ATTENTE",
    ];

    const { rows } = await db.query(query, values);
    return rows[0];
};


const createRequestItem = async (db, data) => {
    const query = `
        INSERT INTO request_items (
            request_id,
            article_name,
            resource_category_id,
            resource_id,
            quantity,
            priority,
            note,
            beneficiary_department_id,
            beneficiary_user_id,
            created_at
        )
        VALUES (
            $1, $2, $3, NULL, $4, $5, $6, $7, $8, NOW()
        )
        RETURNING
            id,
            request_id,
            article_name,
            resource_category_id,
            resource_id,
            quantity,
            priority,
            note,
            beneficiary_department_id,
            beneficiary_user_id,
            created_at
    `;

    const values = [
        data.requestId,
        data.articleName,
        data.resourceCategoryId,
        data.quantity,
        data.priority || "MOYENNE",
        data.note ?? null,
        data.beneficiaryDepartmentId,
        data.beneficiaryUserId ?? null,
    ];

    const { rows } = await db.query(query, values);

    return rows[0] ?? null;
};


const createStatusHistory = async (db, data) => {
    const query = `
        INSERT INTO request_status_history (
            request_id,
            old_status,
            new_status,
            changed_by,
            comment,
            created_at
        )
        VALUES ($1, NULL, $2, $3, $4, NOW())
        RETURNING *
    `;

    const values = [
        data.requestId,
        "EN_ATTENTE",
        data.userId,
        "Demande créée par l'employé.",
    ];

    const { rows } = await db.query(query, values);
    return rows[0];
};


const createNotification = async (db, data) => {
  const query = `
    INSERT INTO notifications (
      user_id,
      title,
      message,
      type,
      is_read,
      created_at
    )
    VALUES ($1, $2, $3, $4, FALSE, NOW())
    RETURNING
      id,
      user_id,
      title,
      message,
      type,
      is_read,
      created_at
  `;

  const values = [
    data.userId,
    data.title,
    data.message,
    "DEMANDE",
  ];

  const { rows } = await db.query(query, values);

  return rows[0];
};







const findRequestsByEmployee = async (
    db,
    userId,
    limit,
    offset,
    status = "ALL"
) => {
    /* =====================================================
     * 1. VALIDATION ET NORMALISATION
     * =================================================== */

    const normalizedUserId = Number(userId);
    const normalizedLimit = Number(limit);
    const normalizedOffset = Number(offset);

    if (
        !Number.isSafeInteger(normalizedUserId) ||
        normalizedUserId <= 0
    ) {
        throw new Error("Identifiant employé invalide.");
    }

    if (
        !Number.isSafeInteger(normalizedLimit) ||
        normalizedLimit < 1 ||
        normalizedLimit > 100
    ) {
        throw new Error("Limite de pagination invalide.");
    }

    if (
        !Number.isSafeInteger(normalizedOffset) ||
        normalizedOffset < 0
    ) {
        throw new Error("Décalage de pagination invalide.");
    }

    const normalizedStatus = String(status || "ALL")
        .trim()
        .toUpperCase();

    const allowedStatuses = new Set([
        "ALL",
        "EN_ATTENTE",
        "EN_REVISION",
        "CORRIGER",
        "EN_DEVIS",
        "DEVIS_RECU",
        "LIVREE",
        "APPROUVEE",
        "ACHAT",
        "EN_COURS",
    ]);

    if (!allowedStatuses.has(normalizedStatus)) {
        throw new Error("Le statut demandé est invalide.");
    }

    /* =====================================================
     * 2. CONDITIONS DE FILTRAGE
     * =================================================== */

    const statusCondition = `
        (
            $2 = 'ALL'
            OR UPPER(BTRIM(r.status)) = $2
        )
    `;

    /* =====================================================
     * 3. RÉCUPÉRATION DES DEMANDES
     * =================================================== */

    const query = `
        SELECT
            r.id,
            r.request_number,
            r.title,
            r.description,
            r.priority,
            r.status,
            r.department_id,
            r.created_at,
            r.updated_at,

            COALESCE(
                item_summary.item_count,
                0
            )::INTEGER AS item_count,

            COALESCE(
                item_summary.items,
                '[]'::json
            ) AS items,

            COALESCE(
                item_summary.categories,
                ''
            ) AS categories,

            COALESCE(
                item_summary.beneficiary_departments,
                ''
            ) AS beneficiary_departments

        FROM requests r

        LEFT JOIN LATERAL (
            SELECT
                COUNT(*)::INTEGER AS item_count,

                COALESCE(
                    json_agg(
                        json_build_object(
                            'id', ri.id,
                            'article_name', ri.article_name,
                            'resource_category_id',
                                ri.resource_category_id,
                            'category_name', rc.name,
                            'resource_id', ri.resource_id,
                            'resource_name', res.name,
                            'quantity', ri.quantity,
                            'priority', ri.priority,
                            'note', ri.note,
                            'beneficiary_department_id',
                                ri.beneficiary_department_id,
                            'beneficiary_department_name',
                                bd.name
                        )
                        ORDER BY ri.id ASC
                    ),
                    '[]'::json
                ) AS items,

                COALESCE(
                    string_agg(
                        DISTINCT rc.name,
                        ', ' ORDER BY rc.name
                    ),
                    ''
                ) AS categories,

                COALESCE(
                    string_agg(
                        DISTINCT bd.name,
                        ', ' ORDER BY bd.name
                    ) FILTER (
                        WHERE bd.name IS NOT NULL
                    ),
                    ''
                ) AS beneficiary_departments

            FROM request_items ri

            INNER JOIN resource_categories rc
                ON rc.id = ri.resource_category_id

            LEFT JOIN resources res
                ON res.id = ri.resource_id

            LEFT JOIN departments bd
                ON bd.id = ri.beneficiary_department_id

            WHERE ri.request_id = r.id

        ) item_summary ON TRUE

        WHERE r.user_id = $1
          AND ${statusCondition}

        ORDER BY
            r.created_at DESC,
            r.id DESC

        LIMIT $3
        OFFSET $4
    `;

    /* =====================================================
     * 4. COMPTAGE DES RÉSULTATS
     * =================================================== */

    const countQuery = `
        SELECT
            COUNT(*)::INTEGER AS total

        FROM requests r

        WHERE r.user_id = $1
          AND (
              $2 = 'ALL'
              OR UPPER(BTRIM(r.status)) = $2
          )
    `;

    /* =====================================================
     * 5. EXÉCUTION DES REQUÊTES
     * =================================================== */

    const values = [
        normalizedUserId,
        normalizedStatus,
        normalizedLimit,
        normalizedOffset,
    ];

    const countValues = [
        normalizedUserId,
        normalizedStatus,
    ];

    const [requestsResult, countResult] = await Promise.all([
        db.query(query, values),
        db.query(countQuery, countValues),
    ]);

    /* =====================================================
     * 6. RÉSULTAT
     * =================================================== */

    return {
        items: requestsResult.rows,
        total: Number(countResult.rows[0]?.total ?? 0),
    };
};




const findRequestDetailsByEmployee = async (
    db,
    userId,
    requestId
) => {
    const requestQuery = `
        SELECT
            r.id,
            r.request_number,
            r.user_id,
            r.department_id,
            r.title,
            r.description,
            r.priority,
            r.status,
            r.created_at,
            r.updated_at,
            d.name AS department_name
        FROM requests r
        LEFT JOIN departments d
            ON d.id = r.department_id
        WHERE r.id = $1
          AND r.user_id = $2
        LIMIT 1
    `;

    const requestResult = await db.query(requestQuery, [
        requestId,
        userId,
    ]);

    if (requestResult.rows.length === 0) {
        return null;
    }

    const itemQuery = `
        SELECT
            ri.id,
            ri.article_name,
            ri.resource_category_id,
            rc.name AS category_name,
            ri.resource_id,
            res.name AS resource_name,
            ri.quantity,

            -- Priorité individuelle de chaque article
            ri.priority,

            ri.note,
            ri.beneficiary_department_id,
            bd.name AS beneficiary_department_name,
            ri.beneficiary_user_id,
            bu.first_name AS beneficiary_first_name,
            bu.last_name AS beneficiary_last_name,
            bu.email AS beneficiary_email,
            ri.created_at

        FROM request_items ri

        INNER JOIN resource_categories rc
            ON rc.id = ri.resource_category_id

        LEFT JOIN resources res
            ON res.id = ri.resource_id

        LEFT JOIN departments bd
            ON bd.id = ri.beneficiary_department_id

        LEFT JOIN users bu
            ON bu.id = ri.beneficiary_user_id

        WHERE ri.request_id = $1

        ORDER BY ri.id ASC
    `;

    const historyQuery = `
        SELECT
            h.id,
            h.old_status,
            h.new_status,
            h.comment,
            h.created_at,
            h.changed_by,
            u.first_name AS changed_by_first_name,
            u.last_name AS changed_by_last_name
        FROM request_status_history h
        LEFT JOIN users u
            ON u.id = h.changed_by
        WHERE h.request_id = $1
        ORDER BY h.created_at ASC, h.id ASC
    `;

    const [itemsResult, historyResult] = await Promise.all([
        db.query(itemQuery, [requestId]),
        db.query(historyQuery, [requestId]),
    ]);

    return {
        ...requestResult.rows[0],
        items: itemsResult.rows,
        history: historyResult.rows,
    };
};

const findRequestForUpdate = async (db, userId, requestId) => {
    const query = `
        SELECT
            r.id,
            r.request_number,
            r.user_id,
            r.department_id,
            r.title,
            r.description,
            r.priority,
            r.status
        FROM requests r
        WHERE r.id = $1
          AND r.user_id = $2
        FOR UPDATE
    `;

    const { rows } = await db.query(query, [requestId, userId]);
    return rows[0] || null;
};

const findRequestItemsForUpdate = async (db, requestId) => {
    const query = `
        SELECT
            id,
            request_id,
            article_name,
            resource_category_id,
            quantity,
            priority,
            note,
            beneficiary_department_id,
            beneficiary_user_id
        FROM request_items
        WHERE request_id = $1
        ORDER BY id ASC
        FOR UPDATE
    `;

    const { rows } = await db.query(query, [requestId]);

    return rows;
};

const updateRequest = async (db, data) => {
    const query = `
        UPDATE requests
        SET
            title = $1,
            description = $2,
            priority = $3,
            updated_at = NOW()
        WHERE id = $4
          AND user_id = $5
          AND status IN ('EN_ATTENTE', 'EN_REVISION')
        RETURNING
            id,
            request_number,
            user_id,
            department_id,
            title,
            description,
            priority,
            status,
            created_at,
            updated_at
    `;

    const values = [
        data.title,
        data.description,
        data.priority,
        data.requestId,
        data.userId,
    ];

    const { rows } = await db.query(query, values);
    return rows[0] || null;
};



const updateRequestItem = async (db, data) => {
    const query = `
        UPDATE request_items
        SET
            article_name = $3,
            resource_category_id = $4,
            quantity = $5,
            priority = $6,
            note = $7,
            beneficiary_department_id = $8,
            beneficiary_user_id = $9
        WHERE request_id = $1
          AND id = $2
        RETURNING
            id,
            request_id,
            article_name,
            resource_category_id,
            resource_id,
            quantity,
            priority,
            note,
            beneficiary_department_id,
            beneficiary_user_id,
            created_at
    `;

    const values = [
        data.requestId,
        data.itemId,
        data.articleName,
        data.resourceCategoryId,
        data.quantity,
        data.priority || "MOYENNE",
        data.note ?? null,
        data.beneficiaryDepartmentId,
        data.beneficiaryUserId ?? null,
    ];

    const { rows } = await db.query(query, values);

    return rows[0] ?? null;
};


const deleteRequestItem = async (db, requestId, itemId) => {
    // 1. Supprimer les associations des bénéficiaires.
    await db.query(
        `
        DELETE FROM request_item_beneficiaries
        WHERE request_item_id = $1
          AND EXISTS (
              SELECT 1
              FROM request_items ri
              WHERE ri.id = $1
                AND ri.request_id = $2
          )
        `,
        [itemId, requestId]
    );

    // 2. Supprimer l'article.
    const query = `
        DELETE FROM request_items
        WHERE request_id = $1
          AND id = $2
        RETURNING id
    `;

    const { rows } = await db.query(query, [
        requestId,
        itemId
    ]);

    return rows[0] || null;
};



const deleteRequestItems = async (db, requestId) => {
    await db.query(
        "DELETE FROM request_items WHERE request_id = $1",
        [requestId]
    );
};

const deleteRequestHistory = async (db, requestId) => {
    await db.query(
        "DELETE FROM request_status_history WHERE request_id = $1",
        [requestId]
    );
};

const deleteRequest = async (db, userId, requestId) => {
    const query = `
        DELETE FROM requests
        WHERE id = $1
          AND user_id = $2
          AND status = 'EN_ATTENTE'
        RETURNING id
    `;

    const { rows } = await db.query(query, [requestId, userId]);
    return rows[0] || null;
};
/**
 * Récupère les statistiques et les demandes récentes
 * d'un employé dans une seule requête SQL.
 */
const findEmployeeDashboard = async (db, userId) => {
    const query = `
        SELECT
            u.id AS employee_id,
            u.first_name,
            u.last_name,
            u.email,
            u.role,
            u.department_id,
            d.name AS department_name,

            stats.total_requests,
            stats.pending_requests,
            stats.approved_requests,
            stats.completed_requests,

            COALESCE(recent.requests, '[]'::json) AS recent_requests

        FROM users u

        LEFT JOIN departments d
            ON d.id = u.department_id

        CROSS JOIN LATERAL (
            SELECT
                COUNT(*)::INTEGER AS total_requests,

                COUNT(*) FILTER (
                    WHERE UPPER(r.status) IN (
                        'EN_ATTENTE',
                        'SUBMITTED',
                        'UNDER_IT_REVIEW',
                        'MODIFICATION_REQUESTED',
                        'MODIFICATION_DEMANDEE',
                        'EN_REVISION',
                        'EN_COURS',
                        'PURCHASE_PENDING',
                        'ACHAT_EN_ATTENTE',
                        'PURCHASING',
                        'EN_ACHAT',
                        'ORDERED',
                        'COMMANDEE',
                        'RECEIVED',
                        'RECUE'
                    )
                )::INTEGER AS pending_requests,

                COUNT(*) FILTER (
                    WHERE UPPER(r.status) IN (
                        'IT_APPROVED',
                        'APPROUVEE',
                        'APPROUVÉE',
                        'APPROVED',
                        'PURCHASE_PENDING',
                        'ACHAT_EN_ATTENTE',
                        'PURCHASING',
                        'EN_ACHAT',
                        'ORDERED',
                        'COMMANDEE',
                        'RECEIVED',
                        'RECUE',
                        'DELIVERED',
                        'LIVREE',
                        'LIVRÉE',
                        'COMPLETED',
                        'TERMINEE',
                        'TERMINÉE'
                    )
                )::INTEGER AS approved_requests,

                COUNT(*) FILTER (
                    WHERE UPPER(r.status) IN (
                        'COMPLETED',
                        'TERMINEE',
                        'TERMINÉE'
                    )
                )::INTEGER AS completed_requests

            FROM requests r
            WHERE r.user_id = u.id
        ) stats

        CROSS JOIN LATERAL (
            SELECT
                json_agg(
                    recent_row.request_data
                    ORDER BY recent_row.created_at DESC,
                             recent_row.id DESC
                ) AS requests
            FROM (
                SELECT
                    r.id,
                    r.request_number,
                    r.title,
                    r.description,
                    r.priority,
                    r.status,
                    r.created_at,
                    r.updated_at,

                    (
                        SELECT rc.name
                        FROM request_items ri
                        JOIN resource_categories rc
                            ON rc.id = ri.resource_category_id
                        WHERE ri.request_id = r.id
                        ORDER BY ri.id ASC
                        LIMIT 1
                    ) AS category,

                    r.created_at AS sort_created_at,
                    r.id AS sort_id,

                    json_build_object(
                        'id', r.id,
                        'request_number', r.request_number,
                        'title', r.title,
                        'description', r.description,
                        'priority', r.priority,
                        'status', r.status,
                        'category', (
                            SELECT rc.name
                            FROM request_items ri
                            JOIN resource_categories rc
                                ON rc.id = ri.resource_category_id
                            WHERE ri.request_id = r.id
                            ORDER BY ri.id ASC
                            LIMIT 1
                        ),
                        'created_at', r.created_at,
                        'updated_at', r.updated_at
                    ) AS request_data

                FROM requests r
                WHERE r.user_id = u.id
                ORDER BY r.created_at DESC, r.id DESC
                LIMIT 4
            ) recent_row
        ) recent

        WHERE u.id = $1
          AND u.status = TRUE
        LIMIT 1
    `;

    const { rows } = await db.query(query, [userId]);

    return rows[0] || null;
};

const getEmployeeDashboard = async (db, employeeId) => {
    const query = `
        WITH employee_requests AS (
            SELECT
                r.id,
                r.request_number,
                r.title,
                r.description,
                r.priority,
                r.status,
                r.created_at,
                r.updated_at,
                COALESCE(
                    (
                        SELECT rc.name
                        FROM request_items ri
                        JOIN resource_categories rc
                            ON rc.id = ri.resource_category_id
                        WHERE ri.request_id = r.id
                        ORDER BY ri.id ASC
                        LIMIT 1
                    ),
                    r.title
                ) AS category
            FROM requests r
            WHERE r.user_id = $1
        ),
        stats AS (
            SELECT
                COUNT(*)::int AS total,

                COUNT(*) FILTER (
                    WHERE UPPER(status) IN (
                        'EN_ATTENTE',
                        'EN_REVISION',
                        'EN_COURS'
                    )
                )::int AS pending,

                COUNT(*) FILTER (
                    WHERE UPPER(status) IN (
                        'APPROUVEE',
                        'ACHAT',
                        'LIVREE'
                    )
                )::int AS approved,

                COUNT(*) FILTER (
                    WHERE UPPER(status) = 'LIVREE'
                )::int AS completed

            FROM employee_requests
        ),
        recent AS (
            SELECT COALESCE(
                json_agg(
                    item
                    ORDER BY item.created_at DESC, item.id DESC
                ),
                '[]'::json
            ) AS recent_requests
            FROM (
                SELECT
                    id,
                    request_number,
                    title,
                    category,
                    status,
                    priority,
                    created_at,
                    updated_at
                FROM employee_requests
                ORDER BY created_at DESC, id DESC
                LIMIT 5
            ) item
        )
        SELECT
            stats.total,
            stats.pending,
            stats.approved,
            stats.completed,
            recent.recent_requests
        FROM stats
        CROSS JOIN recent;
    `;

    const { rows } = await db.query(query, [employeeId]);

    return rows[0] || {
        total: 0,
        pending: 0,
        approved: 0,
        completed: 0,
        recent_requests: [],
    };
};


const findActiveBeneficiariesByDepartment = async (
    db,
    departmentId
) => {
    const query = `
        SELECT
            u.id,
            u.first_name,
            u.last_name,
            u.email,
            u.role,
            u.department_id
        FROM users u
        INNER JOIN departments d
            ON d.id = u.department_id
        WHERE u.department_id = $1
          AND u.status = TRUE
          AND d.status = TRUE
        ORDER BY u.last_name ASC, u.first_name ASC, u.id ASC
    `;

    const { rows } = await db.query(query, [departmentId]);

    return rows;
};

const refreshRequestSummary = async (db, requestId) => {
    const query = `
        UPDATE requests
        SET updated_at = NOW()
        WHERE id = $1
        RETURNING
            id,
            title,
            description,
            updated_at
    `;

    const { rows } = await db.query(query, [requestId]);

    return rows[0] || null;
};


const createRequestItemBeneficiaries = async (
    db,
    requestItemId,
    beneficiaryUserIds
) => {
    if (
        !Array.isArray(beneficiaryUserIds) ||
        beneficiaryUserIds.length === 0
    ) {
        throw new Error(
            "Un article doit avoir au moins un bénéficiaire."
        );
    }

    const uniqueIds = [...new Set(beneficiaryUserIds.map(Number))];

    if (uniqueIds.length !== beneficiaryUserIds.length) {
        throw new Error(
            "Un même bénéficiaire ne peut pas être ajouté plusieurs fois."
        );
    }

    const query = `
        INSERT INTO request_item_beneficiaries (
            request_item_id,
            beneficiary_user_id
        )
        SELECT $1, beneficiary_id
        FROM unnest($2::BIGINT[]) AS beneficiary_id
        RETURNING
            id,
            request_item_id,
            beneficiary_user_id,
            created_at
    `;

    const { rows } = await db.query(query, [
        requestItemId,
        uniqueIds,
    ]);

    return rows;
};


const syncRequestItemBeneficiaries = async (
    db,
    itemId,
    beneficiaryUserIds
) => {
    if (
        !Number.isSafeInteger(Number(itemId)) ||
        Number(itemId) <= 0 ||
        !Array.isArray(beneficiaryUserIds) ||
        beneficiaryUserIds.length === 0
    ) {
        throw new Error("Paramètres des bénéficiaires invalides.");
    }

    const ids = beneficiaryUserIds.map(Number);

    if (
        ids.some((id) => !Number.isSafeInteger(id) || id <= 0) ||
        new Set(ids).size !== ids.length
    ) {
        throw new Error("La liste des bénéficiaires est invalide.");
    }

    // Remplacer les associations dans la transaction en cours.
    await db.query(
        `DELETE FROM request_item_beneficiaries
         WHERE request_item_id = $1`,
        [itemId]
    );

    await db.query(
        `INSERT INTO request_item_beneficiaries
            (request_item_id, beneficiary_user_id)
         SELECT $1, unnest($2::bigint[])`,
        [itemId, ids]
    );
};


const updateRequestStatus = async (db, requestId, oldStatus, newStatus) => {
    const query = `
        UPDATE requests
        SET
            status = $3,
            updated_at = NOW()
        WHERE id = $1
          AND status = $2
        RETURNING
            id,
            status,
            updated_at
    `;

    const { rows } = await db.query(query, [
        requestId,
        oldStatus,
        newStatus,
    ]);

    return rows[0] || null;
};


const createRequestStatusHistory = async (db, data) => {
    const query = `
        INSERT INTO request_status_history (
            request_id,
            old_status,
            new_status,
            changed_by,
            comment,
            created_at
        )
        VALUES ($1, $2, $3, $4, $5, NOW())
        RETURNING *
    `;

    const values = [
        data.requestId,
        data.oldStatus,
        data.newStatus,
        data.userId,
        data.comment ?? null,
    ];

    const { rows } = await db.query(query, values);

    return rows[0] || null;
};


/**
 * Récupère les articles pris en charge et leurs réceptions
 * appartenant exclusivement à un employé.
 *
 * IMPORTANT :
 * - La source principale est purchase_order_handlings.
 * - L'envoi d'un email n'est PAS obligatoire pour afficher
 *   une fiche de réception.
 * - Les fiches sont liées aux sélections du Manager.
 * - Les informations d'email sont facultatives.
 * - L'employé est identifié exclusivement par requests.user_id.
 * - L'historique des réceptions est conservé.
 */
const findPurchaseOrderReceiptsByEmployee = async (
    db,
    employeeId
) => {
    const query = `
        SELECT
            /* =========================================
               FICHE DE RECEPTION
            ========================================= */

            pir.id AS receipt_id,
            pir.selection_id,
            pir.purchase_order_email_log_id,

            pir.ordered_quantity,
            pir.received_quantity,

            (
                pir.ordered_quantity - pir.received_quantity
            ) AS remaining_quantity,

            pir.status AS receipt_status,
            pir.last_received_at,
            pir.created_at AS receipt_created_at,
            pir.updated_at AS receipt_updated_at,

            /* =========================================
               SELECTION MANAGER
            ========================================= */

            m.selected_quantity,

            /* =========================================
               DEMANDE
            ========================================= */

            r.id AS request_id,
            r.request_number,
            r.title AS request_title,
            r.status AS request_status,
            r.created_at AS request_created_at,

            r.user_id AS employee_id,
            employee.first_name AS employee_first_name,
            employee.last_name AS employee_last_name,

            /* =========================================
               FOURNISSEUR
            ========================================= */

            s.id AS supplier_id,
            s.name AS supplier_name,

            /* =========================================
               INFORMATIONS EMAIL FACULTATIVES
            ========================================= */

            pol.id AS email_log_id,
            pol.email AS purchase_order_email,
            pol.status AS purchase_order_status,
            pol.sent_at AS purchase_order_sent_at,

            /* =========================================
               DEVIS
            ========================================= */

            sq.id AS quote_id,
            sq.quote_number,
            sq.currency,

            /* =========================================
               ARTICLE EXTRAIT
            ========================================= */

            ei.id AS extracted_item_id,
            ei.line_number,
            ei.supplier_reference,
            ei.designation AS article_name,

            ei.unit_price_ht,
            ei.unit_price_ttc,
            ei.line_total_ht,
            ei.line_total_ttc,

            /* =========================================
               HISTORIQUE RECEPTION
            ========================================= */

            COALESCE(
                history.receipt_history,
                '[]'::json
            ) AS receipt_history

        FROM purchase_order_handlings ph

        /* =============================================
           DEMANDE ET EMPLOYE
        ============================================= */

        INNER JOIN requests r
            ON r.id = ph.request_id

        INNER JOIN users employee
            ON employee.id = r.user_id

        /* =============================================
           FOURNISSEUR
        ============================================= */

        INNER JOIN suppliers s
            ON s.id = ph.supplier_id

        /* =============================================
           CONSULTATION FOURNISSEUR
        ============================================= */

        INNER JOIN supplier_consultations sc
            ON sc.request_id = r.id

        INNER JOIN supplier_consultation_suppliers scs
            ON scs.consultation_id = sc.id
           AND scs.supplier_id = ph.supplier_id

        /* =============================================
           DEVIS
        ============================================= */

        INNER JOIN supplier_quotes sq
            ON sq.consultation_supplier_id = scs.id

        /* =============================================
           SELECTIONS MANAGER
        ============================================= */

        INNER JOIN manager_quote_extracted_item_selections m
            ON m.quote_id = sq.id

        INNER JOIN supplier_quote_extracted_items ei
            ON ei.id = m.extracted_item_id

        INNER JOIN supplier_quote_extractions e
            ON e.id = ei.extraction_id

        INNER JOIN supplier_quote_attachments a
            ON a.id = e.attachment_id
           AND a.quote_id = sq.id

        /* =============================================
           FICHE DE RECEPTION
        ============================================= */

        INNER JOIN purchase_order_item_receipts pir
            ON pir.selection_id = m.id

        /* =============================================
           EMAIL FACULTATIF

           Si la fiche possède déjà un email associé,
           on le privilégie.

           Sinon, on cherche le dernier email ENVOYE
           du même fournisseur pour cette demande.

           L'absence d'email ne bloque jamais la réception.
        ============================================= */

        LEFT JOIN LATERAL (
            SELECT
                candidate.id,
                candidate.email,
                candidate.status,
                candidate.sent_at

            FROM purchase_order_email_logs candidate

            WHERE candidate.request_id = r.id
              AND candidate.supplier_id = ph.supplier_id
              AND UPPER(BTRIM(candidate.status)) = 'ENVOYE'

            ORDER BY
                (
                    candidate.id = pir.purchase_order_email_log_id
                ) DESC,
                candidate.sent_at DESC NULLS LAST,
                candidate.id DESC

            LIMIT 1
        ) pol ON TRUE

        /* =============================================
           HISTORIQUE DES RECEPTIONS
        ============================================= */

        LEFT JOIN LATERAL (
            SELECT
                json_agg(
                    json_build_object(
                        'id', h.id,
                        'receipt_id', h.receipt_id,
                        'quantity_received', h.quantity_received,
                        'note', h.note,
                        'received_at', h.received_at,
                        'received_by', h.received_by,
                        'received_by_first_name',
                            receiver.first_name,
                        'received_by_last_name',
                            receiver.last_name
                    )
                    ORDER BY
                        h.received_at DESC,
                        h.id DESC
                ) AS receipt_history

            FROM purchase_order_receipt_history h

            LEFT JOIN users receiver
                ON receiver.id = h.received_by

            WHERE h.receipt_id = pir.id

        ) history ON TRUE

        /* =============================================
           SECURITE ET FILTRES
        ============================================= */

        WHERE r.user_id = $1

          AND UPPER(BTRIM(ph.status)) = 'PRISE_EN_CHARGE'

          AND m.selected_quantity > 0

        /* =============================================
           TRI
        ============================================= */

        ORDER BY
            r.created_at DESC,
            r.id DESC,
            s.name ASC,
            ei.line_number ASC NULLS LAST,
            pir.id ASC
    `;

    const { rows } = await db.query(query, [employeeId]);

    return rows;
};


const updateRequestGeneralInfo = async (db, data) => {
    const query = `
        UPDATE requests
        SET
            title = $1,
            description = $2,
            updated_at = NOW()
        WHERE id = $3
          AND user_id = $4
          AND status IN ('EN_ATTENTE', 'EN_REVISION')
        RETURNING
            id,
            request_number,
            user_id,
            department_id,
            title,
            description,
            priority,
            status,
            created_at,
            updated_at
    `;

    const values = [
        data.title,
        data.description,
        data.requestId,
        data.userId,
    ];

    const { rows } = await db.query(query, values);

    return rows[0] || null;
};
/**
 * Récupère les catégories actives associées à un département.
 * Relation Many-to-Many :
 * resource_categories <-> department_resource_categories <-> departments
 */
const findActiveCategoriesByDepartment = async (
    db,
    departmentId
) => {
    const query = `
        SELECT
            rc.id,
            rc.name,
            rc.description,
            rc.status
        FROM resource_categories rc

        INNER JOIN department_resource_categories drc
            ON drc.category_id = rc.id

        INNER JOIN departments d
            ON d.id = drc.department_id

        WHERE drc.department_id = $1
          AND rc.status = TRUE
          AND d.status = TRUE

        ORDER BY rc.name ASC, rc.id ASC
    `;

    const { rows } = await db.query(query, [departmentId]);

    return rows;
};

module.exports = {
    findActiveEmployee,
    createRequest,
    createRequestItem,
    createStatusHistory,
    createNotification,
    findRequestsByEmployee,
    findRequestDetailsByEmployee,
     findRequestForUpdate,
    findRequestItemsForUpdate,
    updateRequest,
    updateRequestItem,
    deleteRequestItems,
    deleteRequestHistory,
    deleteRequest,
    findEmployeeDashboard,
    getEmployeeDashboard,
    findActiveBeneficiaryForDepartment,
    findActiveBeneficiariesByDepartment,
    deleteRequestItem,
    refreshRequestSummary,
    createRequestItemBeneficiaries,
    syncRequestItemBeneficiaries,
    updateRequestStatus,
    createRequestStatusHistory,
    findPurchaseOrderReceiptsByEmployee,
    updateRequestGeneralInfo,
    findActiveCategoriesByDepartment,

};
