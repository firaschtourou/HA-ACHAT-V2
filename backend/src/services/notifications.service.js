"use strict";

const repository = require("../repositories/notifications.repository");

/* =========================================================
 * CONSTANTES
 * ======================================================= */

const ALLOWED_TYPES = new Set([
    "INFO",
    "SUCCESS",
    "WARNING",
    "ERROR",
    "DEMANDE",
    "ACHAT",
]);

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const MAX_SEARCH_LENGTH = 100;
const MAX_PAGE = 1000000;

/* =========================================================
 * UTILITAIRES
 * ======================================================= */

const createError = (message, statusCode = 500) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

const toPositiveId = (value, label = "Identifiant") => {
    const id = Number(value);

    if (!Number.isSafeInteger(id) || id <= 0) {
        throw createError(`${label} invalide.`, 400);
    }

    return id;
};

const parseBoolean = (value, label, defaultValue = false) => {
    if (value === undefined || value === null || value === "") {
        return defaultValue;
    }

    if (value === true || value === "true" || value === "1") {
        return true;
    }

    if (value === false || value === "false" || value === "0") {
        return false;
    }

    throw createError(`Le paramètre ${label} est invalide.`, 400);
};

const parsePositiveInteger = (
    value,
    label,
    defaultValue,
    maximum = Number.MAX_SAFE_INTEGER
) => {
    if (value === undefined || value === null || value === "") {
        return defaultValue;
    }

    const parsed = Number(value);

    if (
        !Number.isSafeInteger(parsed) ||
        parsed <= 0 ||
        parsed > maximum
    ) {
        throw createError(`Le paramètre ${label} est invalide.`, 400);
    }

    return parsed;
};

/* =========================================================
 * NORMALISATION DES FILTRES
 * ======================================================= */

const normalizeFilters = (query = {}) => {
    const unreadOnly = parseBoolean(
        query.unreadOnly,
        "unreadOnly"
    );

    const readOnly = parseBoolean(
        query.readOnly,
        "readOnly"
    );

    if (unreadOnly && readOnly) {
        throw createError(
            "Les filtres unreadOnly et readOnly ne peuvent pas être utilisés ensemble.",
            400
        );
    }

    let type = null;

    if (query.type !== undefined && query.type !== "") {
        if (typeof query.type !== "string") {
            throw createError(
                "Le type de notification est invalide.",
                400
            );
        }

        type = query.type.trim().toUpperCase();

        if (!ALLOWED_TYPES.has(type)) {
            throw createError(
                "Le type de notification demandé est invalide.",
                400
            );
        }
    }

    let search = "";

    if (query.search !== undefined && query.search !== null) {
        if (typeof query.search !== "string") {
            throw createError(
                "Le terme de recherche est invalide.",
                400
            );
        }

        search = query.search.trim();

        if (search.length > MAX_SEARCH_LENGTH) {
            throw createError(
                `La recherche ne peut pas dépasser ${MAX_SEARCH_LENGTH} caractères.`,
                400
            );
        }
    }

    return {
        unreadOnly,
        readOnly,
        type,
        search,
    };
};

/* =========================================================
 * CRÉATION D'UNE NOTIFICATION
 * ======================================================= */

/**
 * Crée une notification pour un utilisateur.
 *
 * db peut être :
 * - le pool PostgreSQL ;
 * - un client PostgreSQL appartenant à une transaction.
 *
 * Pour une opération métier transactionnelle, transmettre
 * impérativement le même client db.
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

    if (!ALLOWED_TYPES.has(type)) {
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

/* =========================================================
 * RÉCUPÉRATION DES NOTIFICATIONS
 * ======================================================= */

const getNotifications = async (userId, query = {}) => {
    const id = toPositiveId(userId, "Utilisateur");

    const page = parsePositiveInteger(
        query.page,
        "page",
        1,
        MAX_PAGE
    );

    const limit = parsePositiveInteger(
        query.limit,
        "limit",
        DEFAULT_LIMIT,
        MAX_LIMIT
    );

    const offset = (page - 1) * limit;

    if (!Number.isSafeInteger(offset)) {
        throw createError(
            "La pagination demandée est trop importante.",
            400
        );
    }

    const filters = normalizeFilters(query);

    const [items, total, unreadCount] = await Promise.all([
        repository.findNotifications(id, {
            ...filters,
            limit,
            offset,
        }),

        repository.countNotifications(id, filters),

        repository.countNotifications(id, {
            unreadOnly: true,
        }),
    ]);

    return {
        items,
        unreadCount,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
            hasPreviousPage: page > 1,
            hasNextPage: page < Math.ceil(total / limit),
        },
        filters,
    };
};

/* =========================================================
 * NOMBRE DE NOTIFICATIONS NON LUES
 * ======================================================= */

const getUnreadCount = async (userId) => {
    const id = toPositiveId(userId, "Utilisateur");

    const unreadCount = await repository.countNotifications(
        id,
        {
            unreadOnly: true,
        }
    );

    return { unreadCount };
};

/* =========================================================
 * MARQUER UNE NOTIFICATION COMME LUE
 * ======================================================= */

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
            "Notification introuvable.",
            404
        );
    }

    return notification;
};

/* =========================================================
 * MARQUER TOUTES LES NOTIFICATIONS COMME LUES
 * ======================================================= */

const markAllNotificationsAsRead = async (userId) => {
    const id = toPositiveId(userId, "Utilisateur");

    const updatedCount = await repository.markAllAsRead(id);

    return { updatedCount };
};

/* =========================================================
 * EXPORTS
 * ======================================================= */

module.exports = {
    createNotification,
    getNotifications,
    getUnreadCount,
    markNotificationAsRead,
    markAllNotificationsAsRead,
};