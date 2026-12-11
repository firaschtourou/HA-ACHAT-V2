
const service = require("../services/notifications.service");

const handleError = (res, error) => {
    const statusCode = error.statusCode || 500;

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

const getNotifications = async (req, res) => {
    try {
        const data = await service.getNotifications(
            req.user.id,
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

const getUnreadCount = async (req, res) => {
    try {
        const data = await service.getUnreadCount(req.user.id);

        return res.status(200).json({
            success: true,
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

const markAsRead = async (req, res) => {
    try {
        const notification = await service.markNotificationAsRead(
            req.user.id,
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

const markAllAsRead = async (req, res) => {
    try {
        const data = await service.markAllNotificationsAsRead(
            req.user.id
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

module.exports = {
    getNotifications,
    getUnreadCount,
    markAsRead,
    markAllAsRead,
};
