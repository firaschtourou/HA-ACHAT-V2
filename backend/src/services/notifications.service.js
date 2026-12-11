const repository = require("../repositories/notifications.repository");

const createError = (message, statusCode = 500) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

const ALLOWED_TYPES = [
    "INFO",
    "SUCCESS",
    "WARNING",
    "ERROR",
    "DEMANDE",
    "ACHAT",
];

const toPositiveId = (value, label = "Identifiant") => {
    const id = Number(value);

    if (!Number.isSafeInteger(id) || id <= 0) {
        throw createError(`${label} invalide.`, 400);
    }

    return id;
};

/**
 * Crée une notification pour un utilisateur.
 *
 * @param {object} db - Pool PostgreSQL ou client transactionnel.
 * @param {object} data - Données de la notification.
 */
const createNotification = async (db, data = {}) => {
    if (!db || typeof db.query !== "function") {
        throw createError(
            "Connexion à la base de données invalide.",
            500
        );
    }

    const userId = toPositiveId(
        data.userId,
        "Utilisateur destinataire"
    );

    const title = typeof data.title === "string"
        ? data.title.trim()
        : "";

    const message = typeof data.message === "string"
        ? data.message.trim()
        : "";

    const type = typeof data.type === "string"
        ? data.type.trim().toUpperCase()
        : "INFO";

    if (!title) {
        throw createError(
            "Le titre de la notification est obligatoire.",
            400
        );
    }

    if (title.length > 200) {
        throw createError(
            "Le titre de la notification ne peut pas dépasser 200 caractères.",
            400
        );
    }

    if (!message) {
        throw createError(
            "Le message de la notification est obligatoire.",
            400
        );
    }

    if (!ALLOWED_TYPES.includes(type)) {
        throw createError(
            "Type de notification invalide.",
            400
        );
    }

    return repository.createNotification(db, {
        userId,
        title,
        message,
        type,
    });
};

/**
 * Récupère les notifications d'un utilisateur.
 */
const getNotifications = async (userId, query = {}) => {
    const id = toPositiveId(userId, "Utilisateur");

    const page = Math.max(
        1,
        Number.parseInt(query.page, 10) || 1
    );

    const requestedLimit =
        Number.parseInt(query.limit, 10) || 20;

    const limit = Math.min(
        100,
        Math.max(1, requestedLimit)
    );

    const offset = (page - 1) * limit;

    const unreadOnly =
        query.unreadOnly === true ||
        query.unreadOnly === "true";

    const [items, total, unreadCount] = await Promise.all([
        repository.findNotifications(id, {
            limit,
            offset,
            unreadOnly,
        }),
        repository.countNotifications(id, unreadOnly),
        repository.countNotifications(id, true),
    ]);

    return {
        items,
        unreadCount,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
    };
};

/**
 * Récupère le nombre de notifications non lues.
 */
const getUnreadCount = async (userId) => {
    const id = toPositiveId(userId, "Utilisateur");

    const count = await repository.countNotifications(id, true);

    return { unreadCount: count };
};

/**
 * Marque une notification comme lue.
 */
const markNotificationAsRead = async (
    userId,
    notificationId
) => {
    const id = toPositiveId(userId, "Utilisateur");

    const notificationIdValue = toPositiveId(
        notificationId,
        "Notification"
    );

    const notification = await repository.markAsRead(
        id,
        notificationIdValue
    );

    if (!notification) {
        throw createError(
            "Notification introuvable ou déjà marquée comme lue.",
            404
        );
    }

    return notification;
};

/**
 * Marque toutes les notifications comme lues.
 */
const markAllNotificationsAsRead = async (userId) => {
    const id = toPositiveId(userId, "Utilisateur");

    const updatedCount = await repository.markAllAsRead(id);

    return { updatedCount };
};

module.exports = {
    createNotification,
    getNotifications,
    getUnreadCount,
    markNotificationAsRead,
    markAllNotificationsAsRead,
};
