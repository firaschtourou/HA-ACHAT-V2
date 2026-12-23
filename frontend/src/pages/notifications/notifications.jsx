
import React, { useMemo, useState } from "react";

import {
    Bell,
    BellRing,
    Check,
    CheckCheck,
    Clock3,
    FileText,
    Info,
    RefreshCw,
    Search,
    ShoppingCart,
    AlertCircle,
    Inbox,
    CircleCheck,
    CircleAlert,
} from "lucide-react";

import { useNotifications } from "../../context/NotificationsContext";

import "./notifications.css";

/* =========================================================
   CONSTANTES
========================================================= */

const FILTERS = [
    { id: "all", label: "Toutes" },
    { id: "unread", label: "Non lues" },
    { id: "read", label: "Lues" },
];

const NOTIFICATION_TYPES = {
    INFO: {
        label: "Information",
        icon: Info,
        color: "info",
    },
    SUCCESS: {
        label: "Succès",
        icon: CircleCheck,
        color: "success",
    },
    WARNING: {
        label: "Attention",
        icon: AlertCircle,
        color: "warning",
    },
    ERROR: {
        label: "Erreur",
        icon: CircleAlert,
        color: "error",
    },
    DEMANDE: {
        label: "Demande",
        icon: FileText,
        color: "request",
    },
    ACHAT: {
        label: "Achat",
        icon: ShoppingCart,
        color: "purchase",
    },
};

/* =========================================================
   HELPERS
========================================================= */

const getNotificationType = (type) => {
    return (
        NOTIFICATION_TYPES[String(type || "").toUpperCase()] || {
            label: "Notification",
            icon: Bell,
            color: "default",
        }
    );
};

const formatNotificationDate = (dateValue) => {
    if (!dateValue) return "Date inconnue";

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
        return "Date inconnue";
    }

    const now = new Date();
    const diff = now.getTime() - date.getTime();

    const minute = 60 * 1000;
    const hour = 60 * minute;
    const day = 24 * hour;

    if (diff >= 0 && diff < minute) {
        return "À l'instant";
    }

    if (diff >= 0 && diff < hour) {
        const minutes = Math.floor(diff / minute);
        return `Il y a ${minutes} min`;
    }

    if (diff >= 0 && diff < day) {
        const hours = Math.floor(diff / hour);
        return `Il y a ${hours} h`;
    }

    if (diff >= 0 && diff < 2 * day) {
        return "Hier à " + date.toLocaleTimeString("fr-FR", {
            hour: "2-digit",
            minute: "2-digit",
        });
    }

    return date.toLocaleDateString("fr-FR", {
        day: "2-digit",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};

/* =========================================================
   NOTIFICATION CARD
========================================================= */

const NotificationItem = ({
    notification,
    onMarkAsRead,
    isUpdating,
}) => {
    const isRead =
        notification.is_read === true ||
        notification.is_read === 1 ||
        notification.is_read === "true";

    const type = getNotificationType(notification.type);
    const TypeIcon = type.icon;

    return (
        <article
            className={`notification-item ${
                isRead ? "is-read" : "is-unread"
            }`}
        >
            <div className={`notification-icon ${type.color}`}>
                <TypeIcon size={21} strokeWidth={1.9} />
            </div>

            <div className="notification-content">
                <div className="notification-heading">
                    <h3>{notification.title || "Notification"}</h3>

                    {!isRead && (
                        <span className="notification-new">
                            Nouvelle
                        </span>
                    )}
                </div>

                <p className="notification-message">
                    {notification.message || "Aucun détail disponible."}
                </p>

                <div className="notification-meta">
                    <span className="notification-type">
                        {type.label}
                    </span>

                    <span className="notification-meta-separator" />

                    <span className="notification-date">
                        <Clock3 size={13} />
                        {formatNotificationDate(notification.created_at)}
                    </span>
                </div>
            </div>

            <div className="notification-actions">
                {!isRead ? (
                    <button
                        type="button"
                        className="notification-read-button"
                        onClick={() => onMarkAsRead(notification)}
                        disabled={isUpdating}
                        title="Marquer comme lue"
                        aria-label="Marquer cette notification comme lue"
                    >
                        {isUpdating ? (
                            <RefreshCw className="spin-icon" size={17} />
                        ) : (
                            <Check size={18} />
                        )}
                    </button>
                ) : (
                    <span
                        className="notification-read-indicator"
                        title="Notification lue"
                    >
                        <CheckCheck size={18} />
                    </span>
                )}
            </div>
        </article>
    );
};

/* =========================================================
   PAGE NOTIFICATIONS
========================================================= */

const Notifications = () => {
    const {
        notifications,
        unreadCount,
        isLoading,
        isRefreshing,
        error,
        refreshNotifications,
        markAsRead,
        markAllAsRead,
    } = useNotifications();

    const [activeFilter, setActiveFilter] = useState("all");
    const [searchQuery, setSearchQuery] = useState("");
    const [updatingId, setUpdatingId] = useState(null);
    const [isMarkingAll, setIsMarkingAll] = useState(false);

    /* -----------------------------------------------------
       FILTRAGE ET RECHERCHE
    ----------------------------------------------------- */

    const filteredNotifications = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();

        return notifications.filter((notification) => {
            const isRead =
                notification.is_read === true ||
                notification.is_read === 1 ||
                notification.is_read === "true";

            const matchesFilter =
                activeFilter === "all" ||
                (activeFilter === "unread" && !isRead) ||
                (activeFilter === "read" && isRead);

            const matchesSearch =
                !query ||
                String(notification.title || "")
                    .toLowerCase()
                    .includes(query) ||
                String(notification.message || "")
                    .toLowerCase()
                    .includes(query) ||
                String(notification.type || "")
                    .toLowerCase()
                    .includes(query);

            return matchesFilter && matchesSearch;
        });
    }, [notifications, activeFilter, searchQuery]);

    /* -----------------------------------------------------
       STATISTIQUES
    ----------------------------------------------------- */

    const totalCount = notifications.length;
    const readCount = Math.max(0, totalCount - unreadCount);

    /* -----------------------------------------------------
       MARQUER UNE NOTIFICATION COMME LUE
    ----------------------------------------------------- */

    const handleMarkAsRead = async (notification) => {
        if (!notification?.id || updatingId !== null) return;

        setUpdatingId(notification.id);

        try {
            await markAsRead(notification.id, true);
        } finally {
            setUpdatingId(null);
        }
    };

    /* -----------------------------------------------------
       MARQUER TOUTES LES NOTIFICATIONS COMME LUES
    ----------------------------------------------------- */

    const handleMarkAllAsRead = async () => {
        if (unreadCount === 0 || isMarkingAll) return;

        setIsMarkingAll(true);

        try {
            await markAllAsRead();
        } finally {
            setIsMarkingAll(false);
        }
    };

    /* -----------------------------------------------------
       ACTUALISATION
    ----------------------------------------------------- */

    const handleRefresh = () => {
        refreshNotifications();
    };

    /* -----------------------------------------------------
       RENDU
    ----------------------------------------------------- */

    return (
        <main className="notifications-page">

            {/* HEADER */}

            <section className="notifications-header">
                <div className="notifications-header-info">
                    <div className="notifications-title-icon">
                        <BellRing size={23} />
                    </div>

                    <div>
                        <h1>Notifications</h1>
                        <p>
                            Retrouvez toutes les actualités et les
                            événements liés à votre activité.
                        </p>
                    </div>
                </div>

                <div className="notifications-header-actions">
                    <button
                        type="button"
                        className="notifications-refresh-button"
                        onClick={handleRefresh}
                        disabled={isRefreshing}
                    >
                        <RefreshCw
                            size={17}
                            className={isRefreshing ? "spin-icon" : ""}
                        />
                        <span>Actualiser</span>
                    </button>

                    <button
                        type="button"
                        className="notifications-mark-all-button"
                        onClick={handleMarkAllAsRead}
                        disabled={unreadCount === 0 || isMarkingAll}
                    >
                        {isMarkingAll ? (
                            <RefreshCw
                                size={17}
                                className="spin-icon"
                            />
                        ) : (
                            <CheckCheck size={17} />
                        )}

                        <span>
                            Tout marquer comme lu
                        </span>
                    </button>
                </div>
            </section>

            {/* STATISTIQUES */}

            <section className="notifications-stats">

                <div className="notification-stat-card">
                    <div className="notification-stat-icon total">
                        <Inbox size={21} />
                    </div>

                    <div>
                        <span className="notification-stat-label">
                            Total
                        </span>
                        <strong>{totalCount}</strong>
                    </div>
                </div>

                <div className="notification-stat-card">
                    <div className="notification-stat-icon unread">
                        <Bell size={21} />
                    </div>

                    <div>
                        <span className="notification-stat-label">
                            Non lues
                        </span>
                        <strong>{unreadCount}</strong>
                    </div>
                </div>

                <div className="notification-stat-card">
                    <div className="notification-stat-icon read">
                        <CheckCheck size={21} />
                    </div>

                    <div>
                        <span className="notification-stat-label">
                            Lues
                        </span>
                        <strong>{readCount}</strong>
                    </div>
                </div>

            </section>

            {/* CONTENU */}

            <section className="notifications-panel">

                <div className="notifications-toolbar">

                    <div className="notifications-filters">
                        {FILTERS.map((filter) => (
                            <button
                                key={filter.id}
                                type="button"
                                className={`notifications-filter ${
                                    activeFilter === filter.id
                                        ? "active"
                                        : ""
                                }`}
                                onClick={() => setActiveFilter(filter.id)}
                            >
                                {filter.label}

                                {filter.id === "unread" && unreadCount > 0 && (
                                    <span className="filter-count">
                                        {unreadCount}
                                    </span>
                                )}
                            </button>
                        ))}
                    </div>

                    <div className="notifications-search">
                        <Search size={18} />

                        <input
                            type="search"
                            placeholder="Rechercher une notification..."
                            value={searchQuery}
                            onChange={(event) =>
                                setSearchQuery(event.target.value)
                            }
                            aria-label="Rechercher une notification"
                        />

                        {searchQuery && (
                            <button
                                type="button"
                                className="notifications-clear-search"
                                onClick={() => setSearchQuery("")}
                                aria-label="Effacer la recherche"
                            >
                                ×
                            </button>
                        )}
                    </div>

                </div>

                {/* ERREUR */}

                {error && (
                    <div className="notifications-error">
                        <AlertCircle size={18} />
                        <span>{error}</span>

                        <button
                            type="button"
                            onClick={handleRefresh}
                        >
                            Réessayer
                        </button>
                    </div>
                )}

                {/* CHARGEMENT */}

                {isLoading ? (
                    <div className="notifications-loading">
                        <div className="notifications-loader" />
                        <p>Chargement des notifications...</p>
                    </div>
                ) : filteredNotifications.length > 0 ? (

                    <div className="notifications-list">
                        {filteredNotifications.map((notification) => (
                            <NotificationItem
                                key={notification.id}
                                notification={notification}
                                onMarkAsRead={handleMarkAsRead}
                                isUpdating={
                                    String(updatingId) ===
                                    String(notification.id)
                                }
                            />
                        ))}
                    </div>

                ) : (

                    /* AUCUNE NOTIFICATION */

                    <div className="notifications-empty">
                        <div className="notifications-empty-icon">
                            <Bell size={30} />
                        </div>

                        <h3>
                            {searchQuery
                                ? "Aucun résultat trouvé"
                                : activeFilter === "unread"
                                    ? "Aucune notification non lue"
                                    : activeFilter === "read"
                                        ? "Aucune notification lue"
                                        : "Aucune notification"}
                        </h3>

                        <p>
                            {searchQuery
                                ? "Essayez avec d'autres mots-clés."
                                : "Les nouvelles notifications apparaîtront ici."}
                        </p>

                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery("")}
                            >
                                Effacer la recherche
                            </button>
                        )}
                    </div>

                )}

                {/* FOOTER */}

                {!isLoading && filteredNotifications.length > 0 && (
                    <div className="notifications-footer">
                        <span>
                            {filteredNotifications.length} notification
                            {filteredNotifications.length > 1 ? "s" : ""}
                            {" "}affichée
                            {filteredNotifications.length > 1 ? "s" : ""}
                        </span>
                    </div>
                )}

            </section>

        </main>
    );
};

export default Notifications;
