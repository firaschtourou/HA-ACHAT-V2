
import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
} from "react";

import { useAuth } from "./AuthContext";
import notificationsService from "../services/api/notificationsService";

const NotificationsContext = createContext(null);

export const NotificationsProvider = ({ children }) => {
    const { isAuthenticated, isLoading: authLoading } = useAuth();

    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);

    const [isLoading, setIsLoading] = useState(false);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [error, setError] = useState(null);

    // Identifiant permettant d'ignorer les anciennes requêtes.
    const requestSequence = useRef(0);

    /**
     * Récupérer les 20 dernières notifications.
     *
     * La pagination de l'historique sera gérée séparément
     * dans la page Notifications.
     */
    const refreshNotifications = useCallback(async () => {
        if (!isAuthenticated) {
            requestSequence.current += 1;

            setNotifications([]);
            setUnreadCount(0);
            setIsLoading(false);
            setIsRefreshing(false);

            return null;
        }

        const currentRequest = ++requestSequence.current;

        try {
            setIsRefreshing(true);
            setError(null);

            const response =
                await notificationsService.getNotifications({
                    page: 1,
                    limit: 20,
                    unreadOnly: false,
                });

            // Une requête plus récente a été lancée.
            if (currentRequest !== requestSequence.current) {
                return null;
            }

            const data = response?.data;

            if (!data) {
                throw new Error(
                    "Impossible de récupérer les notifications."
                );
            }

            setNotifications(
                Array.isArray(data.items) ? data.items : []
            );

            setUnreadCount(
                Number(data.unreadCount) || 0
            );

            return data;

        } catch (err) {
            if (currentRequest !== requestSequence.current) {
                return null;
            }

            setError(
                err?.response?.data?.message ||
                err?.message ||
                "Erreur lors du chargement des notifications."
            );

            return null;

        } finally {
            if (currentRequest === requestSequence.current) {
                setIsRefreshing(false);
                setIsLoading(false);
            }
        }
    }, [isAuthenticated]);

    /**
     * Marquer une notification comme lue.
     *
     * wasUnread permet également de gérer les notifications
     * qui ne figurent pas dans les 20 dernières du contexte.
     */
    const markAsRead = useCallback(async (
        notificationId,
        wasUnread
    ) => {
        if (!notificationId) return false;

        const notification = notifications.find(
            (item) =>
                String(item.id) === String(notificationId)
        );

        if (notification?.is_read) {
            return true;
        }

        const shouldDecreaseCount =
            notification
                ? !notification.is_read
                : Boolean(wasUnread);

        try {
            await notificationsService.markAsRead(notificationId);

            // Invalider les anciennes requêtes de récupération.
            requestSequence.current += 1;

            setNotifications((current) =>
                current.map((item) =>
                    String(item.id) === String(notificationId)
                        ? { ...item, is_read: true }
                        : item
                )
            );

            if (shouldDecreaseCount) {
                setUnreadCount((current) =>
                    Math.max(0, current - 1)
                );
            }

            setError(null);

            return true;

        } catch (err) {
            setError(
                err?.response?.data?.message ||
                "Impossible de marquer cette notification comme lue."
            );

            return false;
        }
    }, [notifications]);

    /**
     * Marquer toutes les notifications comme lues.
     */
    const markAllAsRead = useCallback(async () => {
        if (unreadCount === 0) return true;

        try {
            await notificationsService.markAllAsRead();

            requestSequence.current += 1;

            setNotifications((current) =>
                current.map((item) => ({
                    ...item,
                    is_read: true,
                }))
            );

            setUnreadCount(0);
            setError(null);

            return true;

        } catch (err) {
            setError(
                err?.response?.data?.message ||
                "Impossible de marquer toutes les notifications comme lues."
            );

            return false;
        }
    }, [unreadCount]);

    /**
     * Initialisation et actualisation automatique.
     */
    useEffect(() => {
        if (authLoading) return;

        if (!isAuthenticated) {
            requestSequence.current += 1;

            setNotifications([]);
            setUnreadCount(0);
            setError(null);
            setIsLoading(false);
            setIsRefreshing(false);

            return;
        }

        setIsLoading(true);

        refreshNotifications();

        const interval = setInterval(() => {
            refreshNotifications();
        }, 30000);

        return () => {
            clearInterval(interval);
            requestSequence.current += 1;
        };

    }, [
        authLoading,
        isAuthenticated,
        refreshNotifications,
    ]);

    const value = {
        notifications,
        unreadCount,

        isLoading,
        isRefreshing,
        error,

        refreshNotifications,
        markAsRead,
        markAllAsRead,
    };

    return (
        <NotificationsContext.Provider value={value}>
            {children}
        </NotificationsContext.Provider>
    );
};

/**
 * Hook pour accéder au contexte des notifications.
 */
export const useNotifications = () => {
    const context = useContext(NotificationsContext);

    if (!context) {
        throw new Error(
            "useNotifications doit être utilisé à l'intérieur de NotificationsProvider."
        );
    }

    return context;
};

export default NotificationsContext;
