"use strict";

const service = require("../services/notifications.service");

/* =========================================================
 * GESTION CENTRALISÉE DES ERREURS
 * ======================================================= */

const handleError = (res, error) => {
    const statusCode =
        Number.isInteger(error.statusCode) &&
        error.statusCode >= 400 &&
        error.statusCode <= 599
            ? error.statusCode
            : 500;

    if (statusCode >= 500) {
        console.error("[NOTIFICATIONS ERROR]", error);
    }

    return res.status(statusCode).json({
        success: false,
        message:
            statusCode >= 500
                ? "Une erreur est survenue lors du traitement des notifications."
                : error.message,
    });
};

/* =========================================================
 * VÉRIFICATION DE L'UTILISATEUR AUTHENTIFIÉ
 * ======================================================= */

const getAuthenticatedUserId = (req) => {
    if (!req.user || !req.user.id) {
        const error = new Error(
            "Utilisateur non authentifié."
        );

        error.statusCode = 401;

        throw error;
    }

    return req.user.id;
};

/* =========================================================
 * GET /api/notifications
 * Récupérer les notifications
 * ======================================================= */

const getNotifications = async (req, res) => {
    try {
        const userId = getAuthenticatedUserId(req);

        const data = await service.getNotifications(
            userId,
            req.query
        );

        return res.status(200).json({
            success: true,
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

/* =========================================================
 * GET /api/notifications/unread-count
 * Nombre de notifications non lues
 * ======================================================= */

const getUnreadCount = async (req, res) => {
    try {
        const userId = getAuthenticatedUserId(req);

        const data = await service.getUnreadCount(userId);

        return res.status(200).json({
            success: true,
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

/* =========================================================
 * PATCH /api/notifications/:id/read
 * Marquer une notification comme lue
 * ======================================================= */

const markAsRead = async (req, res) => {
    try {
        const userId = getAuthenticatedUserId(req);

        const notification = await service.markNotificationAsRead(
            userId,
            req.params.id
        );

        return res.status(200).json({
            success: true,
            message: "Notification marquée comme lue.",
            data: notification,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

/* =========================================================
 * PATCH /api/notifications/read-all
 * Marquer toutes les notifications comme lues
 * ======================================================= */

const markAllAsRead = async (req, res) => {
    try {
        const userId = getAuthenticatedUserId(req);

        const data = await service.markAllNotificationsAsRead(
            userId
        );

        return res.status(200).json({
            success: true,
            message: "Toutes les notifications ont été marquées comme lues.",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

/* =========================================================
 * EXPORTS
 * ======================================================= */

module.exports = {
    getNotifications,
    getUnreadCount,
    markAsRead,
    markAllAsRead,
};