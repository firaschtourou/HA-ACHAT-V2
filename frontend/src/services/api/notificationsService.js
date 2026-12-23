
import apiClient from "./apiClient";

const notificationsService = {
    /**
     * Récupérer les notifications de l'utilisateur connecté.
     *
     * @param {Object} params
     * @param {number} params.page
     * @param {number} params.limit
     * @param {boolean} params.unreadOnly
     */
    async getNotifications(params = {}) {
        const response = await apiClient.get("/notifications", {
            params: {
                page: Math.max(1, Number(params.page) || 1),
                limit: Math.min(
                    100,
                    Math.max(1, Number(params.limit) || 20)
                ),
                unreadOnly: params.unreadOnly === true,
            },
        });

        return response.data;
    },

    /**
     * Récupérer le nombre de notifications non lues.
     */
    async getUnreadCount() {
        const response = await apiClient.get(
            "/notifications/unread-count"
        );

        return response.data;
    },

    /**
     * Marquer une notification comme lue.
     */
    async markAsRead(notificationId) {
        if (!notificationId) {
            throw new Error("Identifiant de notification manquant.");
        }

        const response = await apiClient.patch(
            `/notifications/${encodeURIComponent(notificationId)}/read`
        );

        return response.data;
    },

    /**
     * Marquer toutes les notifications comme lues.
     */
    async markAllAsRead() {
        const response = await apiClient.patch(
            "/notifications/read-all"
        );

        return response.data;
    },
};

export default notificationsService;
