const pool = require("../config/database");

/**
 * Récupère les notifications d'un utilisateur.
 */
const findNotifications = async (
    userId,
    { limit, offset, unreadOnly }
) => {
    const values = [userId];
    let filter = "";

    if (unreadOnly) {
        filter = "AND is_read = FALSE";
    }

    values.push(limit, offset);

    const { rows } = await pool.query(
        `
        SELECT
            id::text AS id,
            user_id::text AS user_id,
            title,
            message,
            type,
            is_read,
            created_at
        FROM notifications
        WHERE user_id = $1
        ${filter}
        ORDER BY created_at DESC, id DESC
        LIMIT $2 OFFSET $3
        `,
        values
    );

    return rows;
};

/**
 * Compte les notifications d'un utilisateur.
 */
const countNotifications = async (userId, unreadOnly = false) => {
    const filter = unreadOnly ? "AND is_read = FALSE" : "";

    const { rows } = await pool.query(
        `
        SELECT COUNT(*)::text AS total
        FROM notifications
        WHERE user_id = $1
        ${filter}
        `,
        [userId]
    );

    return Number(rows[0].total);
};

/**
 * Crée une notification.
 *
 * db peut être :
 * - un client PostgreSQL dans une transaction ;
 * - le pool PostgreSQL pour une création indépendante.
 *
 * Important : lorsqu'une notification est liée à une opération
 * transactionnelle, il faut transmettre le même client db.
 */
const createNotification = async (db = pool, data = {}) => {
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
            id::text AS id,
            user_id::text AS user_id,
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
        data.type || "INFO",
    ];

    const { rows } = await db.query(query, values);

    return rows[0];
};

/**
 * Marque une notification comme lue.
 */
const markAsRead = async (userId, notificationId) => {
    const { rows } = await pool.query(
        `
        UPDATE notifications
        SET is_read = TRUE
        WHERE id = $1
          AND user_id = $2
          AND is_read = FALSE
        RETURNING
            id::text AS id,
            user_id::text AS user_id,
            title,
            message,
            type,
            is_read,
            created_at
        `,
        [notificationId, userId]
    );

    return rows[0] || null;
};

/**
 * Marque toutes les notifications d'un utilisateur comme lues.
 */
const markAllAsRead = async (userId) => {
    const { rowCount } = await pool.query(
        `
        UPDATE notifications
        SET is_read = TRUE
        WHERE user_id = $1
          AND is_read = FALSE
        `,
        [userId]
    );

    return rowCount;
};

module.exports = {
    findNotifications,
    countNotifications,
    createNotification,
    markAsRead,
    markAllAsRead,
};
