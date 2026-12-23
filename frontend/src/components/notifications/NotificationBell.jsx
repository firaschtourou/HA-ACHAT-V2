
import React, { useState } from "react";
import { FiBell } from "react-icons/fi";
import { useNavigate } from "react-router-dom";

import { useNotifications } from "../../context/NotificationsContext";

import "./NotificationBell.css";

const NotificationBell = ({ basePath = "/employee" }) => {
    const navigate = useNavigate();

    const {
        unreadCount,
        notifications,
        markAsRead,
        refreshNotifications,
        isRefreshing,
    } = useNotifications();

    const [isOpen, setIsOpen] = useState(false);

    const handleToggle = async () => {
        const nextState = !isOpen;

        setIsOpen(nextState);

        if (nextState) {
            await refreshNotifications({ limit: 5 });
        }
    };

    const handleNotificationClick = async (notification) => {
        if (!notification.is_read) {
            await markAsRead(notification.id);
        }

        setIsOpen(false);
        navigate(`${basePath}/notifications`);
    };

    const recentNotifications = notifications.slice(0, 5);

    return (
        <div className="notification-bell-wrapper">

            <button
                type="button"
                className="notification-bell-button"
                onClick={handleToggle}
                aria-label={`Notifications (${unreadCount} non lues)`}
                aria-expanded={isOpen}
                title="Notifications"
            >
                <FiBell />

                {unreadCount > 0 && (
                    <span className="notification-bell-badge">
                        {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                )}
            </button>

            {isOpen && (
                <>
                    <button
                        type="button"
                        className="notification-dropdown-overlay"
                        onClick={() => setIsOpen(false)}
                        aria-label="Fermer les notifications"
                    />

                    <div className="notification-dropdown">

                        <div className="notification-dropdown-header">
                            <div>
                                <h3>Notifications</h3>
                                <span>
                                    {unreadCount} non lue(s)
                                </span>
                            </div>

                            <button
                                type="button"
                                onClick={() =>
                                    navigate(`${basePath}/notifications`)
                                }
                            >
                                Tout voir
                            </button>
                        </div>

                        <div className="notification-dropdown-list">

                            {isRefreshing && notifications.length === 0 ? (
                                <div className="notification-dropdown-empty">
                                    Chargement...
                                </div>
                            ) : recentNotifications.length === 0 ? (
                                <div className="notification-dropdown-empty">
                                    <FiBell />
                                    <p>Aucune notification.</p>
                                </div>
                            ) : (
                                recentNotifications.map((notification) => (
                                    <button
                                        type="button"
                                        key={notification.id}
                                        className={`notification-dropdown-item ${
                                            !notification.is_read
                                                ? "unread"
                                                : ""
                                        }`}
                                        onClick={() =>
                                            handleNotificationClick(notification)
                                        }
                                    >
                                        <span className="notification-item-dot" />

                                        <span className="notification-item-content">
                                            <strong>
                                                {notification.title}
                                            </strong>

                                            <span>
                                                {notification.message}
                                            </span>

                                            <small>
                                                {notification.created_at
                                                    ? new Date(
                                                        notification.created_at
                                                    ).toLocaleString("fr-FR")
                                                    : ""}
                                            </small>
                                        </span>
                                    </button>
                                ))
                            )}

                        </div>

                        <div className="notification-dropdown-footer">
                            <button
                                type="button"
                                onClick={() => {
                                    setIsOpen(false);
                                    navigate(`${basePath}/notifications`);
                                }}
                            >
                                Consulter toutes les notifications
                            </button>
                        </div>

                    </div>
                </>
            )}

        </div>
    );
};

export default NotificationBell;
