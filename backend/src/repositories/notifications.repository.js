"use strict";

const pool = require("../config/database");

/* =========================================================
 * CONSTRUCTION DES FILTRES SQL
 * ======================================================= */

/**
 * Construit les conditions SQL de manière sécurisée.
 *
 * Les valeurs sont toujours transmises avec des paramètres
 * PostgreSQL. Aucun contenu utilisateur n'est concaténé
 * directement dans les conditions SQL.
 */
const buildNotificationFilters = (userId, filters = {}) => {
    const conditions = ["user_id = $1"];
    const values = [userId];

    if (filters.unreadOnly) {
        conditions.push("is_read IS NOT TRUE");
    } else if (filters.readOnly) {
        conditions.push("is_read IS TRUE");
    }

    if (filters.type) {
        values.push(filters.type);
        conditions.push(`type = $${values.length}`);
    }

    if (filters.search) {
        const searchValue = `%${filters.search}%`;

        values.push(searchValue);
        const titleParameter = `$${values.length}`;

        values.push(searchValue);
        const messageParameter = `$${values.length}`;

        conditions.push(
            `(title ILIKE ${titleParameter} OR message ILIKE ${messageParameter})`
        );
    }

    return {
        whereClause: conditions.join("\nAND "),
        values,
    };
};

/* =========================================================
 * RÉCUPÉRER LES NOTIFICATIONS
 * ======================================================= */

const findNotifications = async (
    userId,
    {
        limit = 20,
        offset = 0,
        unreadOnly = false,
        readOnly = false,
        type = null,
        search = "",
    } = {}
) => {
    const filters = buildNotificationFilters(userId, {
        unreadOnly,
        readOnly,
        type,
        search,
    });

    const values = [
        ...filters.values,
        limit,
        offset,
    ];

    const { rows } = await pool.query(
        `
        SELECT
            id::text AS id,
            user_id::text AS user_id,
            title,
            message,
            type,
            COALESCE(is_read, FALSE) AS is_read,
            created_at
        FROM notifications
        WHERE ${filters.whereClause}
        ORDER BY created_at DESC NULLS LAST, id DESC
        LIMIT $${values.length - 1}
        OFFSET $${values.length}
        `,
        values
    );

    return rows;
};

/* =========================================================
 * COMPTER LES NOTIFICATIONS
 * ======================================================= */

/**
 * Retourne le nombre de notifications correspondant
 * aux filtres fournis.
 *
 * Accepte également un booléen en deuxième argument
 * pour conserver la compatibilité avec l'ancien service.
 */
const countNotifications = async (
    userId,
    filters = {}
) => {
    if (typeof filters === "boolean") {
        filters = {
            unreadOnly: filters,
        };
    }

    const {
        whereClause,
        values,
    } = buildNotificationFilters(userId, filters);

    const { rows } = await pool.query(
        `
        SELECT COUNT(*)::text AS total
        FROM notifications
        WHERE ${whereClause}
        `,
        values
    );

    return Number(rows[0]?.total || 0);
};

/* =========================================================
 * CRÉER UNE NOTIFICATION
 * ======================================================= */

/**
 * db peut être :
 * - le pool PostgreSQL ;
 * - un client PostgreSQL transactionnel.
 *
 * Il est important de transmettre le client transactionnel
 * lorsque la notification accompagne une opération métier.
 */
const createNotification = async (db = pool, data = {}) => {
    if (!db || typeof db.query !== "function") {
        throw new Error(
            "Connexion à la base de données invalide."
        );
    }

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

/* =========================================================
 * MARQUER UNE NOTIFICATION COMME LUE
 * ======================================================= */

/**
 * Opération idempotente :
 * - si la notification n'est pas lue, elle est mise à jour ;
 * - si elle est déjà lue, elle est simplement retournée ;
 * - si elle appartient à un autre utilisateur, elle n'est
 *   jamais retournée.
 */
const markAsRead = async (userId, notificationId) => {
    const query = `
        UPDATE notifications
        SET is_read = TRUE
        WHERE id = $1
          AND user_id = $2
          AND is_read IS NOT TRUE
        RETURNING
            id::text AS id,
            user_id::text AS user_id,
            title,
            message,
            type,
            is_read,
            created_at
    `;

    const { rows } = await pool.query(
        query,
        [notificationId, userId]
    );

    if (rows.length > 0) {
        return rows[0];
    }

    // Vérifier si elle existe déjà et appartient à cet utilisateur.
    const existing = await pool.query(
        `
        SELECT
            id::text AS id,
            user_id::text AS user_id,
            title,
            message,
            type,
            COALESCE(is_read, FALSE) AS is_read,
            created_at
        FROM notifications
        WHERE id = $1
          AND user_id = $2
        LIMIT 1
        `,
        [notificationId, userId]
    );

    return existing.rows[0] || null;
};

/* =========================================================
 * MARQUER TOUTES LES NOTIFICATIONS COMME LUES
 * ======================================================= */

const markAllAsRead = async (userId) => {
    const { rowCount } = await pool.query(
        `
        UPDATE notifications
        SET is_read = TRUE
        WHERE user_id = $1
          AND is_read IS NOT TRUE
        `,
        [userId]
    );

    return rowCount;
};

/* =========================================================
 * EXPORTS
 * ======================================================= */

module.exports = {
    findNotifications,
    countNotifications,
    createNotification,
    markAsRead,
    markAllAsRead,
};