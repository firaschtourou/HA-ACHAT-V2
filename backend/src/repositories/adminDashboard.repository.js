
const pool = require("../config/database");

const getUsersStats = async () => {
    const result = await pool.query(`
        SELECT
            COUNT(*)::int AS total,
            COUNT(*) FILTER (
                WHERE status = TRUE
            )::int AS active,
            COUNT(*) FILTER (
                WHERE created_at >= date_trunc('month', CURRENT_DATE)
            )::int AS created_this_month
        FROM users
    `);

    return result.rows[0];
};

const getRequestsStats = async () => {
    const result = await pool.query(`
        SELECT
            COUNT(*)::int AS total,
            COUNT(*) FILTER (
                WHERE UPPER(status::text) IN (
                    'EN_ATTENTE',
                    'EN_REVISION',
                    'APPROUVEE',
                    'ACHAT',
                    'EN_COURS'
                )
            )::int AS active,
            COUNT(*) FILTER (
                WHERE UPPER(status::text) IN (
                    'EN_ATTENTE',
                    'EN_REVISION'
                )
            )::int AS waiting_validation
        FROM requests
    `);

    return result.rows[0];
};

const getResourcesStats = async () => {
    const result = await pool.query(`
        SELECT
            COUNT(*)::int AS total,
            COALESCE(SUM(quantity), 0)::int AS total_quantity,
            COALESCE(SUM(available_quantity), 0)::int
                AS available_quantity,
            COALESCE(
                SUM(quantity - available_quantity),
                0
            )::int AS allocated_quantity
        FROM resources
    `);

    return result.rows[0];
};

const getPurchasesStats = async () => {
    const result = await pool.query(`
        SELECT
            COUNT(*)::int AS total,
            COUNT(*) FILTER (
                WHERE UPPER(status::text) IN (
                    'EN_ATTENTE',
                    'EN_COURS',
                    'PREPARATION',
                    'EN_DEVIS',
                    'APPROUVEE'
                )
            )::int AS in_progress
        FROM achats
    `);

    return result.rows[0];
};

const getRequestsRequiringAttention = async () => {
    const result = await pool.query(`
        SELECT COUNT(*)::int AS total
        FROM requests
        WHERE UPPER(status::text) IN (
            'EN_ATTENTE',
            'EN_REVISION'
        )
    `);

    return result.rows[0];
};

const getRecentActivities = async () => {
    const result = await pool.query(`
        SELECT
            al.id,
            al.action,
            al.entity_type,
            al.entity_id,
            al.description,
            al.created_at,
            al.user_id,
            u.first_name,
            u.last_name
        FROM audit_logs AS al
        LEFT JOIN users AS u ON u.id = al.user_id
        ORDER BY al.created_at DESC, al.id DESC
        LIMIT 10
    `);

    return result.rows;
};

const checkDatabase = async () => {
    const result = await pool.query(`
        SELECT
            current_database() AS database,
            NOW() AS checked_at
    `);

    return result.rows[0];
};

module.exports = {
    getUsersStats,
    getRequestsStats,
    getResourcesStats,
    getPurchasesStats,
    getRequestsRequiringAttention,
    getRecentActivities,
    checkDatabase,
};
