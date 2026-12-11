

const findActiveManager = async (db, userId) => {
    const query = `
        SELECT
            u.id,
            u.first_name,
            u.last_name,
            u.email,
            u.role,
            u.status AS user_status,

            d.id AS department_id,
            d.name AS department_name,
            d.status AS department_status

        FROM users u

        INNER JOIN departments d
            ON d.manager_id = u.id

        WHERE u.id = $1

          AND UPPER(TRIM(CAST(u.role AS TEXT))) = 'MANAGER'

          AND (
              u.status = TRUE
              OR UPPER(TRIM(CAST(u.status AS TEXT))) = 'ACTIVE'
          )

          AND (
              d.status = TRUE
              OR UPPER(TRIM(CAST(d.status AS TEXT))) = 'ACTIVE'
          )

        ORDER BY d.id ASC

        LIMIT 1
    `;

    const { rows } = await db.query(query, [userId]);

    return rows[0] || null;
};



const findRequestsByDepartment = async (
    db,
    departmentId,
    {
        limit = 20,
        offset = 0,
        status = null,
        priority = null,
        search = null,
    } = {}
) => {
    const safeLimit = Math.min(
        Math.max(Number.parseInt(limit, 10) || 20, 1),
        100
    );

    const safeOffset = Math.max(
        Number.parseInt(offset, 10) || 0,
        0
    );

    const normalizedStatus = normalizeRequestStatus(status);

    const values = [departmentId];
    const conditions = [
        "r.department_id = $1"
    ];

    if (normalizedStatus) {
        values.push(normalizedStatus);
        conditions.push(
            `r.status = $${values.length}`
        );
    }

    if (priority) {
        const normalizedPriority = String(priority)
            .trim()
            .toUpperCase();

        values.push(normalizedPriority);

        conditions.push(
            `r.priority = $${values.length}`
        );
    }

    if (typeof search === "string" && search.trim()) {
        values.push(`%${search.trim()}%`);

        const index = values.length;

        conditions.push(`
            (
                r.request_number ILIKE $${index}
                OR r.title ILIKE $${index}
                OR CONCAT_WS(
                    ' ',
                    employee.first_name,
                    employee.last_name
                ) ILIKE $${index}
            )
        `);
    }

    const whereClause = conditions.join(" AND ");

    const countQuery = `
        SELECT COUNT(*)::INTEGER AS total

        FROM requests r

        INNER JOIN users employee
            ON employee.id = r.user_id

        WHERE ${whereClause}
    `;

    const countResult = await db.query(
        countQuery,
        values
    );

    const total = Number(
        countResult.rows[0]?.total || 0
    );

    const dataValues = [
        ...values,
        safeLimit,
        safeOffset
    ];

    const limitIndex = dataValues.length - 1;
    const offsetIndex = dataValues.length;

    const dataQuery = `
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

            employee.first_name AS employee_first_name,
            employee.last_name AS employee_last_name,
            employee.email AS employee_email,

            CONCAT_WS(
                ' ',
                employee.first_name,
                employee.last_name
            ) AS employee_name,

            d.name AS department_name,
            d.code AS department_code,

            COALESCE(
                item_totals.total_quantity,
                0
            )::INTEGER AS total_quantity

        FROM requests r

        INNER JOIN users employee
            ON employee.id = r.user_id

        INNER JOIN departments d
            ON d.id = r.department_id

        LEFT JOIN (
            SELECT
                request_id,
                SUM(quantity) AS total_quantity

            FROM request_items

            GROUP BY request_id
        ) item_totals
            ON item_totals.request_id = r.id

        WHERE ${whereClause}

        ORDER BY
            r.created_at DESC,
            r.id DESC

        LIMIT $${limitIndex}
        OFFSET $${offsetIndex}
    `;

    const { rows } = await db.query(
        dataQuery,
        dataValues
    );

    return {
        items: rows,
        total,
        limit: safeLimit,
        offset: safeOffset
    };
};


const findRequestByIdAndDepartment = async (
    db,
    requestId,
    departmentId,
    { forUpdate = false } = {}
) => {
    const query = `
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
            u.first_name AS employee_first_name,
            u.last_name AS employee_last_name,
            u.email AS employee_email,
            u.position AS employee_position,
            d.name AS department_name
        FROM requests r
        INNER JOIN users u ON u.id = r.user_id
        LEFT JOIN departments d ON d.id = r.department_id
        WHERE r.id = $1
          AND r.department_id = $2
        LIMIT 1
        ${forUpdate ? "FOR UPDATE OF r" : ""}
    `;

    const { rows } = await db.query(query, [
        requestId,
        departmentId,
    ]);

    return rows[0] || null;
};


const findRequestItems = async (db, requestId) => {
    const query = `
        SELECT
            ri.id,
            ri.request_id,
            ri.resource_category_id,
            rc.name AS category_name,

            ri.resource_id,
            COALESCE(
                NULLIF(ri.article_name, ''),
                res.name,
                rc.name
            ) AS resource_name,
            ri.article_name,

            ri.quantity,
            ri.priority,
            ri.note,
            ri.created_at,

            ri.beneficiary_department_id,
            dept.name AS beneficiary_department_name,

            ri.beneficiary_user_id,

            COALESCE(
                beneficiaries.beneficiary_name,
                ''
            ) AS beneficiary_name,

            COALESCE(
                beneficiaries.beneficiaries,
                '[]'::jsonb
            ) AS beneficiaries

        FROM request_items ri

        INNER JOIN resource_categories rc
            ON rc.id = ri.resource_category_id

        LEFT JOIN resources res
            ON res.id = ri.resource_id

        LEFT JOIN departments dept
            ON dept.id = ri.beneficiary_department_id

        LEFT JOIN LATERAL (
            SELECT
                STRING_AGG(
                    b.first_name || ' ' || b.last_name,
                    ', ' ORDER BY b.first_name, b.last_name
                ) AS beneficiary_name,

                JSONB_AGG(
                    JSONB_BUILD_OBJECT(
                        'id', b.id,
                        'first_name', b.first_name,
                        'last_name', b.last_name,
                        'full_name',
                            TRIM(b.first_name || ' ' || b.last_name),
                        'email', b.email,
                        'department_id', b.department_id
                    )
                    ORDER BY b.first_name, b.last_name
                ) AS beneficiaries

            FROM (
                SELECT DISTINCT
                    u.id,
                    u.first_name,
                    u.last_name,
                    u.email,
                    u.department_id
                FROM users u
                WHERE u.id = ri.beneficiary_user_id

                UNION

                SELECT DISTINCT
                    u.id,
                    u.first_name,
                    u.last_name,
                    u.email,
                    u.department_id
                FROM request_item_beneficiaries rib
                INNER JOIN users u
                    ON u.id = rib.beneficiary_user_id
                WHERE rib.request_item_id = ri.id
            ) b
        ) beneficiaries ON TRUE

        WHERE ri.request_id = $1

        ORDER BY ri.id ASC
    `;

    const { rows } = await db.query(query, [requestId]);

    return rows;
};


const findRequestHistory = async (db, requestId) => {
    const query = `
        SELECT
            h.id,
            h.old_status,
            h.new_status,
            h.comment,
            h.created_at,
            h.changed_by,
            u.first_name AS changed_by_first_name,
            u.last_name AS changed_by_last_name,
            u.role AS changed_by_role
        FROM request_status_history h
        LEFT JOIN users u ON u.id = h.changed_by
        WHERE h.request_id = $1
        ORDER BY h.created_at ASC, h.id ASC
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
          AND department_id = $5
        RETURNING *
    `;

    const { rows } = await db.query(query, [
        data.title,
        data.description,
        data.priority,
        data.requestId,
        data.departmentId,
    ]);

    return rows[0] || null;
};

const updateRequestQuantity = async (
    db,
    requestId,
    quantity
) => {
    const query = `
        UPDATE request_items
        SET quantity = $1
        WHERE id = (
            SELECT id
            FROM request_items
            WHERE request_id = $2
            ORDER BY id ASC
            LIMIT 1
        )
        RETURNING id, request_id, quantity, resource_category_id, note
    `;

    const { rows } = await db.query(query, [
        quantity,
        requestId,
    ]);

    return rows[0] || null;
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
        VALUES ($1, $2, $3, $4, $5, NOW())
        RETURNING *
    `;

    const { rows } = await db.query(query, [
        data.requestId,
        data.oldStatus,
        data.newStatus,
        data.userId,
        data.comment || null,
    ]);

    return rows[0];
};

const updateRequestStatus = async (db, data) => {
    const query = `
        UPDATE requests
        SET status = $1, updated_at = NOW()
        WHERE id = $2
          AND department_id = $3
          AND status = $4
        RETURNING *
    `;

    const { rows } = await db.query(query, [
        data.newStatus,
        data.requestId,
        data.departmentId,
        data.oldStatus,
    ]);

    return rows[0] || null;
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
        RETURNING *
    `;

    const { rows } = await db.query(query, [
        data.userId,
        data.title,
        data.message,
        data.type || "DEMANDE",
    ]);

    return rows[0];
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

const deleteRequest = async (db, requestId, departmentId) => {
    const query = `
        DELETE FROM requests
        WHERE id = $1
          AND department_id = $2
          AND status <> 'EN_REVISION'
        RETURNING id, request_number, user_id
    `;

    const { rows } = await db.query(query, [
        requestId,
        departmentId,
    ]);

    return rows[0] || null;
};



const getDashboardStatistics = async (db, departmentId) => {
    const query = `
        SELECT
            /* =========================================
               DEMANDES APPROUVÉES
            ========================================= */

            (
                SELECT COUNT(*)::INTEGER
                FROM requests r
                WHERE r.department_id = $1
                  AND UPPER(TRIM(r.status)) = 'APPROUVEE'
            ) AS total_approved_requests,

            /* =========================================
               CONSULTATIONS EN COURS
            ========================================= */

            (
                SELECT COUNT(DISTINCT sc.id)::INTEGER

                FROM supplier_consultations sc

                INNER JOIN requests r
                    ON r.id = sc.request_id

                WHERE r.department_id = $1

                  AND UPPER(TRIM(sc.status)) NOT IN (
                      'TERMINEE',
                      'COMPLETED',
                      'ANNULEE',
                      'CANCELLED'
                  )
            ) AS active_consultations,

            /* =========================================
               TOTAL DES DEVIS ENREGISTRÉS
            ========================================= */

            (
                SELECT COUNT(DISTINCT sq.id)::INTEGER

                FROM supplier_quotes sq

                INNER JOIN supplier_consultation_suppliers scs
                    ON scs.id = sq.consultation_supplier_id

                INNER JOIN supplier_consultations sc
                    ON sc.id = scs.consultation_id

                INNER JOIN requests r
                    ON r.id = sc.request_id

                WHERE r.department_id = $1
            ) AS total_quotes,

            /* =========================================
               CONSULTATIONS TERMINÉES
            ========================================= */

            (
                SELECT COUNT(DISTINCT sc.id)::INTEGER

                FROM supplier_consultations sc

                INNER JOIN requests r
                    ON r.id = sc.request_id

                WHERE r.department_id = $1

                  AND UPPER(TRIM(sc.status)) IN (
                      'TERMINEE',
                      'COMPLETED'
                  )
            ) AS completed_consultations,

            /* =========================================
               STATISTIQUES COMPLÉMENTAIRES DES DEMANDES
               Conservation des anciennes propriétés
            ========================================= */

            (
                SELECT COUNT(*)::INTEGER
                FROM requests r
                WHERE r.department_id = $1
            ) AS total,

            (
                SELECT COUNT(*)::INTEGER
                FROM requests r
                WHERE r.department_id = $1
                  AND r.status = 'EN_ATTENTE'
            ) AS pending,

            (
                SELECT COUNT(*)::INTEGER
                FROM requests r
                WHERE r.department_id = $1
                  AND r.status IN ('EN_REVISION', 'CORRIGER')
            ) AS revision,

            (
                SELECT COUNT(*)::INTEGER
                FROM requests r
                WHERE r.department_id = $1
                  AND r.status IN ('ACHAT', 'EN_DEVIS', 'DEVIS_RECU')
            ) AS purchasing,

            (
                SELECT COUNT(*)::INTEGER
                FROM requests r
                WHERE r.department_id = $1
                  AND r.status = 'EN_COURS'
            ) AS in_progress,

            (
                SELECT COUNT(*)::INTEGER
                FROM requests r
                WHERE r.department_id = $1
                  AND r.status = 'LIVREE'
            ) AS delivered
    `;

    const { rows } = await db.query(query, [departmentId]);

    const stats = rows[0] || {};

    return {
        // Propriétés attendues par ManagerDashboard.jsx
        totalApprovedRequests: Number(
            stats.total_approved_requests || 0
        ),

        activeConsultations: Number(
            stats.active_consultations || 0
        ),

        totalQuotes: Number(
            stats.total_quotes || 0
        ),

        completedConsultations: Number(
            stats.completed_consultations || 0
        ),

        // Anciennes statistiques conservées
        total: Number(stats.total || 0),
        pending: Number(stats.pending || 0),
        revision: Number(stats.revision || 0),
        approved: Number(stats.total_approved_requests || 0),
        purchasing: Number(stats.purchasing || 0),
        in_progress: Number(stats.in_progress || 0),
        delivered: Number(stats.delivered || 0),
    };
};




const updateRequestItem = async (
    db,
    {
        requestId,
        itemId,
        quantity,
        note,
        updateQuantity,
        updateNote,
    }
) => {
    const result = await db.query(
        `
        UPDATE request_items
        SET
            quantity = CASE
                WHEN $3::boolean THEN $4::integer
                ELSE quantity
            END,
            note = CASE
                WHEN $5::boolean THEN $6::text
                ELSE note
            END
        WHERE id = $1
          AND request_id = $2
        RETURNING
            id,
            request_id,
            resource_category_id,
            resource_id,
            quantity,
            note,
            beneficiary_department_id,
            beneficiary_user_id,
            created_at
        `,
        [
            itemId,
            requestId,
            updateQuantity,
            quantity ?? null,
            updateNote,
            note ?? null,
        ]
    );

    return result.rows[0] || null;
};


const deleteRequestItem = async (db, requestId, itemId) => {
    const result = await db.query(
        `
        DELETE FROM request_items
        WHERE request_id = $1
          AND id = $2
        RETURNING id, request_id
        `,
        [requestId, itemId]
    );

    return result.rows[0] || null;
};



const findManagerQuotes = async (db, departmentId) => {
    const result = await db.query(
        `
        SELECT
            sq.id AS quote_id,
            sq.total_amount,
            sq.status AS quote_status,
            sq.created_at AS quote_created_at,

            sc.id AS consultation_id,
            sc.request_id,

            r.request_number,
            r.title AS request_title,
            r.status AS request_status,
            r.created_at AS request_created_at,

            r.user_id AS requester_id,
            requester.first_name AS requester_first_name,
            requester.last_name AS requester_last_name,
            requester.email AS requester_email,

            CONCAT_WS(
                ' ',
                NULLIF(TRIM(requester.first_name), ''),
                NULLIF(TRIM(requester.last_name), '')
            ) AS requester_name,

            s.id AS supplier_id,
            s.name AS supplier_name,
            s.email AS supplier_email,

            scs.response_status,

            COALESCE(
                json_agg(
                    json_build_object(
                        'id', a.id,
                        'original_filename', a.original_filename,
                        'mime_type', a.mime_type,
                        'size_bytes', a.size_bytes,
                        'created_at', a.created_at
                    )
                    ORDER BY a.created_at DESC
                ) FILTER (WHERE a.id IS NOT NULL),
                '[]'::json
            ) AS attachments

        FROM supplier_quotes sq

        JOIN supplier_consultation_suppliers scs
            ON scs.id = sq.consultation_supplier_id

        JOIN supplier_consultations sc
            ON sc.id = scs.consultation_id

        JOIN requests r
            ON r.id = sc.request_id

        LEFT JOIN users requester
            ON requester.id = r.user_id

        JOIN suppliers s
            ON s.id = scs.supplier_id

        LEFT JOIN supplier_quote_attachments a
            ON a.quote_id = sq.id

        WHERE r.department_id = $1

        GROUP BY
            sq.id,
            sc.id,
            r.id,
            requester.id,
            s.id,
            scs.id

        ORDER BY
            sq.created_at DESC NULLS LAST,
            sq.id DESC
        `,
        [departmentId]
    );

    return result.rows;
};



const findManagerQuoteAttachment = async (
    db,
    attachmentId,
    departmentId
) => {
    const result = await db.query(
        `
        SELECT
            a.id,
            a.quote_id,
            a.original_filename,
            a.stored_filename,
            a.storage_path,
            a.mime_type,
            a.size_bytes,

            sq.consultation_supplier_id,
            sc.request_id,
            r.department_id

        FROM supplier_quote_attachments a

        JOIN supplier_quotes sq
            ON sq.id = a.quote_id

        JOIN supplier_consultation_suppliers scs
            ON scs.id = sq.consultation_supplier_id

        JOIN supplier_consultations sc
            ON sc.id = scs.consultation_id

        JOIN requests r
            ON r.id = sc.request_id

        WHERE a.id = $1
          AND r.department_id = $2

        LIMIT 1
        `,
        [attachmentId, departmentId]
    );

    return result.rows[0] || null;
};


/* =========================================================
   DÉTAILS D'UN DEVIS POUR LE MANAGER
   ========================================================= */


/* =========================================================
   DÉTAILS D'UN DEVIS POUR LE MANAGER
   AVEC ÉTAT DE VERROUILLAGE DES ARTICLES EXTRAITS
   ========================================================= */


const findManagerQuoteById = async (db, quoteId, departmentId) => {
    const quoteResult = await db.query(
        `
        SELECT
            sq.id AS quote_id,
            sq.quote_number,
            sq.quote_date,
            sq.valid_until,
            sq.currency,
            sq.total_amount,
            sq.status AS quote_status,
            sq.notes AS quote_notes,
            sq.received_at,
            sq.created_at AS quote_created_at,

            sc.id AS consultation_id,
            sc.consultation_number,
            sc.status AS consultation_status,
            sc.request_id,

            r.request_number,
            r.title AS request_title,
            r.status AS request_status,

            s.id AS supplier_id,
            s.name AS supplier_name,
            s.email AS supplier_email,
            scs.response_status,

            COALESCE(poh.status, 'EN_ATTENTE')
                AS handling_status,

            (
                COALESCE(poh.status, 'EN_ATTENTE')
                    = 'PRISE_EN_CHARGE'
            ) AS is_handling_locked,

            poh.confirmed_at AS handling_confirmed_at

        FROM supplier_quotes sq

        INNER JOIN supplier_consultation_suppliers scs
            ON scs.id = sq.consultation_supplier_id

        INNER JOIN supplier_consultations sc
            ON sc.id = scs.consultation_id

        INNER JOIN requests r
            ON r.id = sc.request_id

        INNER JOIN suppliers s
            ON s.id = scs.supplier_id

        LEFT JOIN purchase_order_handlings poh
            ON poh.request_id = sc.request_id
           AND poh.supplier_id = scs.supplier_id

        WHERE sq.id = $1
          AND r.department_id = $2

        LIMIT 1
        `,
        [quoteId, departmentId]
    );

    if (quoteResult.rows.length === 0) {
        return null;
    }

    const quote = quoteResult.rows[0];

    /* =====================================================
       ARTICLES OFFICIELS DU DEVIS
       ===================================================== */

    const itemsResult = await db.query(
        `
        SELECT
            sqi.id AS quote_item_id,
            sqi.request_item_id,
            sqi.quantity AS quoted_quantity,
            sqi.unit_price,
            sqi.total_price,
            sqi.notes AS quote_item_notes,

            ri.quantity AS requested_quantity,
            ri.note AS request_item_note,
            ri.resource_id,
            ri.resource_category_id,
            ri.beneficiary_department_id,
            ri.beneficiary_user_id,

            rc.name AS category_name,
            res.name AS resource_name,

            COALESCE(ms.selected_quantity, 0)
                AS selected_quantity,

            (ms.id IS NOT NULL)
                AS selected_by_manager

        FROM supplier_quote_items sqi

        INNER JOIN request_items ri
            ON ri.id = sqi.request_item_id

        LEFT JOIN resource_categories rc
            ON rc.id = ri.resource_category_id

        LEFT JOIN resources res
            ON res.id = ri.resource_id

        LEFT JOIN manager_quote_item_selections ms
            ON ms.quote_id = sqi.quote_id
           AND ms.request_item_id = sqi.request_item_id

        WHERE sqi.quote_id = $1
          AND ri.request_id = $2

        ORDER BY sqi.id ASC
        `,
        [quoteId, quote.request_id]
    );

    /* =====================================================
       ARTICLES EXTRAITS DES PDF

       Anciens verrouillages :
       - EN_COURS + message_id : verrouillé
       - ENVOYE : verrouillé
       - EN_COURS sans message_id : temporairement verrouillé
       - ECHEC : modifiable

       Nouveau verrouillage :
       - PRISE_EN_CHARGE : non modifiable
       ===================================================== */

    const extractedItemsResult = await db.query(
        `
        SELECT
            sqei.id AS extracted_item_id,
            sqei.extraction_id,
            sqei.line_number,
            sqei.supplier_reference,
            sqei.designation,
            sqei.quantity,
            sqei.unit_price_ht,
            sqei.unit_price_ttc,
            sqei.tax_rate,
            sqei.line_total_ht,
            sqei.line_total_ttc,
            sqei.request_item_id,
            sqei.matching_status,

            sqe.status AS extraction_status,

            a.id AS attachment_id,
            a.original_filename,

            COALESCE(ms.selected_quantity, 0)
                AS selected_quantity,

            (ms.id IS NOT NULL)
                AS selected_by_manager,

            /* Ancien verrouillage lié aux emails */

            CASE
                WHEN ms.id IS NOT NULL
                     AND (
                         UPPER(TRIM(COALESCE(pol.status, '')))
                             = 'ENVOYE'

                         OR (
                             UPPER(TRIM(COALESCE(pol.status, '')))
                                 = 'EN_COURS'
                             AND pol.message_id IS NOT NULL
                             AND TRIM(pol.message_id) <> ''
                         )
                     )
                THEN TRUE
                ELSE FALSE
            END AS is_locked,

            CASE
                WHEN ms.id IS NULL
                    THEN NULL

                WHEN UPPER(TRIM(COALESCE(pol.status, '')))
                    = 'ENVOYE'
                    THEN 'ENVOYE'

                WHEN UPPER(TRIM(COALESCE(pol.status, '')))
                    = 'EN_COURS'
                     AND pol.message_id IS NOT NULL
                     AND TRIM(pol.message_id) <> ''
                    THEN 'EN_COURS'

                WHEN UPPER(TRIM(COALESCE(pol.status, '')))
                    = 'EN_COURS'
                     AND (
                         pol.message_id IS NULL
                         OR TRIM(pol.message_id) = ''
                     )
                    THEN 'ENVOI_EN_COURS'

                WHEN UPPER(TRIM(COALESCE(pol.status, '')))
                    = 'ECHEC'
                    THEN 'ECHEC'

                ELSE NULL
            END AS lock_status,

            CASE
                WHEN ms.id IS NOT NULL
                     AND UPPER(TRIM(COALESCE(pol.status, '')))
                         = 'EN_COURS'
                     AND (
                         pol.message_id IS NULL
                         OR TRIM(pol.message_id) = ''
                     )
                THEN TRUE
                ELSE FALSE
            END AS is_temporarily_locked,

            pol.id AS purchase_order_log_id,
            pol.status AS purchase_order_email_status,
            pol.message_id AS purchase_order_message_id,
            pol.sent_at AS purchase_order_sent_at,

            /* Nouveau verrouillage lié à la prise en charge */

            COALESCE(poh.status, 'EN_ATTENTE')
                AS handling_status,

            (
                COALESCE(poh.status, 'EN_ATTENTE')
                    = 'PRISE_EN_CHARGE'
            ) AS is_handling_locked,

            poh.confirmed_at AS handling_confirmed_at

        FROM supplier_quote_attachments a

        INNER JOIN supplier_quote_extractions sqe
            ON sqe.attachment_id = a.id

        INNER JOIN supplier_quote_extracted_items sqei
            ON sqei.extraction_id = sqe.id

        LEFT JOIN manager_quote_extracted_item_selections ms
            ON ms.quote_id = a.quote_id
           AND ms.extracted_item_id = sqei.id

        LEFT JOIN supplier_quotes sq
            ON sq.id = a.quote_id

        LEFT JOIN supplier_consultation_suppliers scs
            ON scs.id = sq.consultation_supplier_id

        LEFT JOIN supplier_consultations sc
            ON sc.id = scs.consultation_id

        LEFT JOIN purchase_order_email_logs pol
            ON pol.request_id = sc.request_id
           AND pol.supplier_id = scs.supplier_id
           AND ms.id IS NOT NULL

        LEFT JOIN purchase_order_handlings poh
            ON poh.request_id = sc.request_id
           AND poh.supplier_id = scs.supplier_id

        WHERE a.quote_id = $1

        ORDER BY
            a.created_at DESC,
            sqe.id DESC,
            sqei.line_number ASC,
            sqei.id ASC
        `,
        [quoteId]
    );

    /* =====================================================
       PIÈCES JOINTES
       ===================================================== */

    const attachmentsResult = await db.query(
        `
        SELECT
            a.id,
            a.original_filename,
            a.mime_type,
            a.size_bytes,
            a.created_at

        FROM supplier_quote_attachments a

        WHERE a.quote_id = $1

        ORDER BY a.created_at DESC
        `,
        [quoteId]
    );

    /* =====================================================
       NORMALISATION DES RÉSULTATS
       ===================================================== */

    return {
        ...quote,

        is_handling_locked:
            quote.is_handling_locked === true,

        handling_status:
            quote.handling_status || 'EN_ATTENTE',

        items: itemsResult.rows.map((item) => ({
            ...item,

            selected_quantity: Number(item.selected_quantity),

            selected_by_manager: item.selected_by_manager,

            is_selected: item.selected_by_manager,

            selected: item.selected_by_manager,
        })),

        extractedItems: extractedItemsResult.rows.map((item) => ({
            ...item,

            quantity:
                item.quantity === null
                    ? null
                    : Number(item.quantity),

            unit_price_ht:
                item.unit_price_ht === null
                    ? null
                    : Number(item.unit_price_ht),

            unit_price_ttc:
                item.unit_price_ttc === null
                    ? null
                    : Number(item.unit_price_ttc),

            tax_rate:
                item.tax_rate === null
                    ? null
                    : Number(item.tax_rate),

            line_total_ht:
                item.line_total_ht === null
                    ? null
                    : Number(item.line_total_ht),

            line_total_ttc:
                item.line_total_ttc === null
                    ? null
                    : Number(item.line_total_ttc),

            selected_quantity: Number(item.selected_quantity),

            selected_by_manager: item.selected_by_manager,

            is_selected: item.selected_by_manager,

            selected: item.selected_by_manager,

            is_locked: item.is_locked === true,

            is_temporarily_locked:
                item.is_temporarily_locked === true,

            handling_status:
                item.handling_status || 'EN_ATTENTE',

            is_handling_locked:
                item.is_handling_locked === true,
        })),

        attachments: attachmentsResult.rows,
    };
};



/* =========================================================
   VALIDATION DES ARTICLES D'UN DEVIS
   ========================================================= */

const findSelectableQuoteItems = async (
    db,
    quoteId,
    departmentId,
    extractedItemIds
) => {
    const result = await db.query(
        `
        SELECT
            sqei.id AS extracted_item_id,
            sqei.extraction_id,
            sqei.quantity AS extracted_quantity,
            sqe.status AS extraction_status,
            sc.request_id

        FROM supplier_quote_extracted_items sqei

        INNER JOIN supplier_quote_extractions sqe
            ON sqe.id = sqei.extraction_id

        INNER JOIN supplier_quote_attachments a
            ON a.id = sqe.attachment_id

        INNER JOIN supplier_quotes sq
            ON sq.id = a.quote_id

        INNER JOIN supplier_consultation_suppliers scs
            ON scs.id = sq.consultation_supplier_id

        INNER JOIN supplier_consultations sc
            ON sc.id = scs.consultation_id

        INNER JOIN requests r
            ON r.id = sc.request_id

        WHERE sq.id = $1
          AND r.department_id = $2
          AND sqei.id = ANY($3::bigint[])
          AND UPPER(TRIM(sqe.status)) = 'CONFIRMED'

        FOR UPDATE OF sqei
        `,
        [quoteId, departmentId, extractedItemIds]
    );

    return result.rows;
};


/* =========================================================
   ENREGISTREMENT DE LA SÉLECTION DU MANAGER
   À appeler dans une transaction
   ========================================================= */

const deleteManagerQuoteSelections = async (db, quoteId) => {
    await db.query(
        `
        DELETE FROM manager_quote_extracted_item_selections
        WHERE quote_id = $1
        `,
        [quoteId]
    );
};

const insertManagerQuoteSelection = async (
    db,
    {
        quoteId,
        extractedItemId,
        quantity,
        managerId,
    }
) => {
    const result = await db.query(
        `
        INSERT INTO manager_quote_extracted_item_selections (
            quote_id,
            extracted_item_id,
            selected_quantity,
            selected_by,
            created_at,
            updated_at
        )
        VALUES ($1, $2, $3, $4, NOW(), NOW())
        RETURNING *
        `,
        [
            quoteId,
            extractedItemId,
            quantity,
            managerId,
        ]
    );

    return result.rows[0];
};

const VALID_REQUEST_STATUSES = new Set([
    "EN_ATTENTE",
    "EN_REVISION",
    "CORRIGER",
    "APPROUVEE",
    "REJETEE",
    "EN_DEVIS",
    "DEVIS_RECU",
    "ACHAT",
    "EN_COURS",
    "LIVREE",
    "ANNULEE",
]);

const normalizeRequestStatus = (status) => {
    if (!status) return null;

    const normalized = String(status)
        .trim()
        .toUpperCase();

    // Alias du frontend vers le statut réellement enregistré.
    const aliases = {
        CORRECTION_RECUE: "CORRIGER",
    };

    const finalStatus = aliases[normalized] || normalized;

    if (!VALID_REQUEST_STATUSES.has(finalStatus)) {
        throw new Error(`Statut de demande invalide : ${status}`);
    }

    return finalStatus;
};

const getDashboardDailyActivity = async (db, departmentId) => {
    const query = `
        WITH days AS (
            SELECT generate_series(
                CURRENT_DATE - INTERVAL '29 days',
                CURRENT_DATE,
                INTERVAL '1 day'
            )::date AS activity_date
        ),

        request_activity AS (
            SELECT
                r.created_at::date AS activity_date,
                COUNT(*)::INTEGER AS total
            FROM requests r
            WHERE r.department_id = $1
              AND r.created_at >= CURRENT_DATE - INTERVAL '29 days'
              AND r.created_at < CURRENT_DATE + INTERVAL '1 day'
            GROUP BY r.created_at::date
        ),

        consultation_activity AS (
            SELECT
                sc.created_at::date AS activity_date,
                COUNT(DISTINCT sc.id)::INTEGER AS total
            FROM supplier_consultations sc
            INNER JOIN requests r
                ON r.id = sc.request_id
            WHERE r.department_id = $1
              AND sc.created_at >= CURRENT_DATE - INTERVAL '29 days'
              AND sc.created_at < CURRENT_DATE + INTERVAL '1 day'
            GROUP BY sc.created_at::date
        ),

        quote_activity AS (
            SELECT
                sq.created_at::date AS activity_date,
                COUNT(DISTINCT sq.id)::INTEGER AS total
            FROM supplier_quotes sq
            INNER JOIN supplier_consultation_suppliers scs
                ON scs.id = sq.consultation_supplier_id
            INNER JOIN supplier_consultations sc
                ON sc.id = scs.consultation_id
            INNER JOIN requests r
                ON r.id = sc.request_id
            WHERE r.department_id = $1
              AND sq.created_at >= CURRENT_DATE - INTERVAL '29 days'
              AND sq.created_at < CURRENT_DATE + INTERVAL '1 day'
            GROUP BY sq.created_at::date
        )

        SELECT
            TO_CHAR(d.activity_date, 'YYYY-MM-DD') AS date,

            COALESCE(ra.total, 0)::INTEGER AS requests,

            COALESCE(ca.total, 0)::INTEGER AS consultations,

            COALESCE(qa.total, 0)::INTEGER AS quotes

        FROM days d

        LEFT JOIN request_activity ra
            ON ra.activity_date = d.activity_date

        LEFT JOIN consultation_activity ca
            ON ca.activity_date = d.activity_date

        LEFT JOIN quote_activity qa
            ON qa.activity_date = d.activity_date

        ORDER BY d.activity_date ASC
    `;

    const { rows } = await db.query(query, [departmentId]);

    return rows.map((row) => ({
        date: row.date,
        requests: Number(row.requests || 0),
        consultations: Number(row.consultations || 0),
        quotes: Number(row.quotes || 0),
    }));
};


const findManagerQuoteSelectionsForUpdate = async (
    db,
    quoteId
) => {
    const query = `
        SELECT
            ms.id,
            ms.quote_id,
            ms.extracted_item_id,
            ms.selected_quantity,
            ms.selected_by,

            po.purchase_order_log_id,
            po.purchase_order_email_status,
            po.purchase_order_message_id,
            po.purchase_order_sent_at,

            COALESCE(po.has_sent, FALSE) AS is_locked,

            CASE
                WHEN COALESCE(po.has_sent, FALSE) = FALSE
                     AND po.latest_status = 'EN_COURS'
                THEN TRUE
                ELSE FALSE
            END AS is_temporarily_locked,

            /* Nouveau verrouillage de prise en charge */

            COALESCE(poh.status, 'EN_ATTENTE')
                AS handling_status,

            (
                COALESCE(poh.status, 'EN_ATTENTE')
                    = 'PRISE_EN_CHARGE'
            ) AS is_handling_locked,

            poh.confirmed_at AS handling_confirmed_at

        FROM manager_quote_extracted_item_selections ms

        INNER JOIN supplier_quote_extracted_items sqei
            ON sqei.id = ms.extracted_item_id

        INNER JOIN supplier_quote_extractions sqe
            ON sqe.id = sqei.extraction_id

        INNER JOIN supplier_quote_attachments a
            ON a.id = sqe.attachment_id
           AND a.quote_id = ms.quote_id

        INNER JOIN supplier_quotes sq
            ON sq.id = ms.quote_id

        INNER JOIN supplier_consultation_suppliers scs
            ON scs.id = sq.consultation_supplier_id

        INNER JOIN supplier_consultations sc
            ON sc.id = scs.consultation_id

        LEFT JOIN purchase_order_handlings poh
            ON poh.request_id = sc.request_id
           AND poh.supplier_id = scs.supplier_id

        LEFT JOIN LATERAL (
            SELECT
                BOOL_OR(
                    UPPER(TRIM(COALESCE(pol.status, ''))) = 'ENVOYE'
                ) AS has_sent,

                (
                    SELECT UPPER(TRIM(COALESCE(p2.status, '')))
                    FROM purchase_order_email_logs p2
                    WHERE p2.request_id = sc.request_id
                      AND p2.supplier_id = scs.supplier_id
                    ORDER BY p2.id DESC
                    LIMIT 1
                ) AS latest_status,

                (
                    SELECT p2.id
                    FROM purchase_order_email_logs p2
                    WHERE p2.request_id = sc.request_id
                      AND p2.supplier_id = scs.supplier_id
                    ORDER BY p2.id DESC
                    LIMIT 1
                ) AS purchase_order_log_id,

                (
                    SELECT p2.status
                    FROM purchase_order_email_logs p2
                    WHERE p2.request_id = sc.request_id
                      AND p2.supplier_id = scs.supplier_id
                    ORDER BY p2.id DESC
                    LIMIT 1
                ) AS purchase_order_email_status,

                (
                    SELECT p2.message_id
                    FROM purchase_order_email_logs p2
                    WHERE p2.request_id = sc.request_id
                      AND p2.supplier_id = scs.supplier_id
                    ORDER BY p2.id DESC
                    LIMIT 1
                ) AS purchase_order_message_id,

                (
                    SELECT p2.sent_at
                    FROM purchase_order_email_logs p2
                    WHERE p2.request_id = sc.request_id
                      AND p2.supplier_id = scs.supplier_id
                    ORDER BY p2.id DESC
                    LIMIT 1
                ) AS purchase_order_sent_at

            FROM purchase_order_email_logs pol

            WHERE pol.request_id = sc.request_id
              AND pol.supplier_id = scs.supplier_id

        ) po ON TRUE

        WHERE ms.quote_id = $1

        ORDER BY ms.id ASC

        FOR UPDATE OF ms
    `;

    const result = await db.query(query, [quoteId]);

    return result.rows.map((row) => ({
        ...row,

        id: Number(row.id),

        extracted_item_id: Number(row.extracted_item_id),

        selected_quantity: Number(row.selected_quantity),

        is_locked: row.is_locked === true,

        is_temporarily_locked:
            row.is_temporarily_locked === true,

        handling_status:
            row.handling_status || 'EN_ATTENTE',

        is_handling_locked:
            row.is_handling_locked === true,
    }));
};


const acquirePurchaseOrderScopeLock = async (
    db,
    requestId,
    supplierId
) => {
    const request = Number(requestId);
    const supplier = Number(supplierId);

    if (
        !Number.isSafeInteger(request) ||
        request <= 0 ||
        !Number.isSafeInteger(supplier) ||
        supplier <= 0
    ) {
        throw new Error(
            "Identifiants invalides pour le verrou du bon de commande."
        );
    }

    await db.query(
        `
            SELECT pg_advisory_xact_lock(
                hashtextextended($1::text, 0)
            )
        `,
        [`purchase-order:${request}:${supplier}`]
    );
};
/**
 * Met à jour une sélection existante sans changer son ID.
 * À appeler dans une transaction.
 */
const updateManagerQuoteSelection = async (
    db,
    {
        selectionId,
        quantity,
        managerId,
    }
) => {
    const query = `
        UPDATE manager_quote_extracted_item_selections
        SET
            selected_quantity = $2,
            selected_by = $3,
            updated_at = NOW()
        WHERE id = $1
        RETURNING
            id,
            quote_id,
            extracted_item_id,
            selected_quantity,
            selected_by
    `;

    const result = await db.query(query, [
        selectionId,
        quantity,
        managerId,
    ]);

    return result.rows[0] || null;
};

/**
 * Supprime une seule sélection.
 * Ne supprime jamais les autres sélections du devis.
 */
const deleteManagerQuoteSelection = async (
    db,
    selectionId
) => {
    const query = `
        DELETE FROM manager_quote_extracted_item_selections
        WHERE id = $1
        RETURNING id
    `;

    const result = await db.query(query, [selectionId]);

    return result.rows[0] || null;
};


/* =========================================================
   RÉCUPÉRER TOUS LES IDENTIFIANTS DES DEVIS D'UNE DEMANDE
   Vérification du département effectuée en SQL.
   ========================================================= */

const findManagerQuoteIdsByRequestId = async (
    db,
    requestId,
    departmentId
) => {
    const query = `
        SELECT
            sq.id AS quote_id,
            sq.created_at AS quote_created_at

        FROM supplier_quotes sq

        INNER JOIN supplier_consultation_suppliers scs
            ON scs.id = sq.consultation_supplier_id

        INNER JOIN supplier_consultations sc
            ON sc.id = scs.consultation_id

        INNER JOIN requests r
            ON r.id = sc.request_id

        WHERE r.id = $1
          AND r.department_id = $2

        ORDER BY
            sq.created_at DESC NULLS LAST,
            sq.id DESC
    `;

    const { rows } = await db.query(query, [
        requestId,
        departmentId,
    ]);

    return rows;
};


const findPurchaseOrderReceiptsByDepartment = async (
    db,
    departmentId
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
           SECURITE ET FILTRES MANAGER
        ============================================= */

        WHERE r.department_id = $1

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

    const { rows } = await db.query(query, [departmentId]);

    return rows;
};


module.exports = {
    findActiveManager,
    findRequestsByDepartment,
    findRequestByIdAndDepartment,
    findRequestItems,
    findRequestHistory,
    updateRequest,
    updateRequestQuantity,
    createStatusHistory,
    updateRequestStatus,
    createNotification,
    deleteRequestItems,
    deleteRequestHistory,
    deleteRequest,
    getDashboardStatistics,
    updateRequestItem,
    deleteRequestItem,
    findManagerQuotes,
    findManagerQuoteAttachment,
    insertManagerQuoteSelection,
    deleteManagerQuoteSelections,
    findSelectableQuoteItems,
    findManagerQuoteById,
    normalizeRequestStatus,
    getDashboardDailyActivity,
    findManagerQuoteSelectionsForUpdate,
    acquirePurchaseOrderScopeLock,
    updateManagerQuoteSelection,
    deleteManagerQuoteSelection,
    findManagerQuoteIdsByRequestId,
    findPurchaseOrderReceiptsByDepartment,
};
