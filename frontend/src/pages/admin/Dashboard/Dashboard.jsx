
import React, { useEffect, useState } from "react";

import {
    FiUsers,
    FiClipboard,
    FiPackage,
    FiShoppingCart,
    FiDatabase,
    FiActivity,
    FiTrendingUp,
    FiClock,
    FiAlertCircle,
    FiRefreshCw
} from "react-icons/fi";

import dashboardService from "../../../services/api/admin/dashboardService";

import "./Dashboard.css";

const formatNumber = (value) => {
    return new Intl.NumberFormat("fr-FR").format(Number(value) || 0);
};

const formatDate = (value) => {
    if (!value) return "Date inconnue";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "Date inconnue";

    return new Intl.DateTimeFormat("fr-FR", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    }).format(date);
};

const StatCard = ({
    title,
    value,
    subtitle,
    icon: Icon,
    color,
    details
}) => (
    <div className="dashboard-stat-card">
        <div className="stat-card-top">
            <div className={`stat-icon ${color}`}>
                <Icon />
            </div>

            <span className="stat-card-label">{title}</span>
        </div>

        <div className="stat-card-value">
            {formatNumber(value)}
        </div>

        <p className="stat-card-subtitle">{subtitle}</p>

        {details && (
            <div className="stat-card-details">
                {details}
            </div>
        )}
    </div>
);

const Dashboard = () => {
    const [dashboard, setDashboard] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState("");

    const loadDashboard = async () => {
        try {
            setIsLoading(true);
            setError("");

            const data = await dashboardService.getDashboard();

            setDashboard(data);
        } catch (err) {
            console.error("Erreur Dashboard :", err);

            setError(
                err.response?.data?.message ||
                "Impossible de charger les données du tableau de bord."
            );
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        loadDashboard();
    }, []);

    if (isLoading) {
        return (
            <div className="dashboard-state">
                <div className="dashboard-spinner"></div>
                <p>Chargement du tableau de bord...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="dashboard-error">
                <FiAlertCircle size={28} />

                <h3>Erreur de chargement</h3>
                <p>{error}</p>

                <button onClick={loadDashboard}>
                    <FiRefreshCw />
                    Réessayer
                </button>
            </div>
        );
    }

    if (!dashboard) return null;

    const stats = dashboard.stats || {};

    const users = stats.users || {};
    const requests = stats.requests || {};
    const resources = stats.resources || {};
    const achats = stats.achats || {};

    const database = dashboard.system?.database || {};
    const activities = Array.isArray(dashboard.activities)
        ? dashboard.activities
        : [];

    const allocationRate = Math.min(
        100,
        Math.max(0, Number(resources.allocation_rate) || 0)
    );

    return (
        <div className="admin-dashboard">

            {/* En-tête */}
            <div className="dashboard-heading">
                <div>
                    <h1>Tableau de bord</h1>

                    <p>
                        Vue générale de votre plateforme HA ACHAT.
                    </p>
                </div>

                <button
                    className="dashboard-refresh"
                    onClick={loadDashboard}
                >
                    <FiRefreshCw />
                    Actualiser
                </button>
            </div>

            {/* Statistiques principales */}
            <section className="dashboard-section">

                <div className="dashboard-section-heading">
                    <h2>Vue générale</h2>
                    <span>Statistiques de la plateforme</span>
                </div>

                <div className="dashboard-stats-grid">

                    <StatCard
                        title="Utilisateurs"
                        value={users.total}
                        subtitle="Utilisateurs enregistrés"
                        icon={FiUsers}
                        color="orange"
                        details={`${formatNumber(users.active)} actifs`}
                    />

                    <StatCard
                        title="Demandes"
                        value={requests.total}
                        subtitle="Demandes enregistrées"
                        icon={FiClipboard}
                        color="blue"
                        details={`${formatNumber(requests.waiting_validation)} en attente de validation`}
                    />

                    <StatCard
                        title="Ressources"
                        value={resources.total}
                        subtitle="Références de ressources"
                        icon={FiPackage}
                        color="green"
                        details={`${formatNumber(resources.available_quantity)} unités disponibles`}
                    />

                    <StatCard
                        title="Achats"
                        value={achats.total}
                        subtitle="Opérations d'achat"
                        icon={FiShoppingCart}
                        color="purple"
                        details={`${formatNumber(achats.in_progress)} en cours`}
                    />

                </div>
            </section>

            {/* Indicateurs secondaires */}
            <section className="dashboard-section">

                <div className="dashboard-section-heading">
                    <h2>Suivi des ressources</h2>
                    <span>État du stock et allocation</span>
                </div>

                <div className="dashboard-monitor-grid">

                    <div className="dashboard-panel allocation-panel">

                        <div className="panel-heading">
                            <div>
                                <h3>Taux d'allocation</h3>
                                <p>Utilisation des ressources disponibles</p>
                            </div>

                            <div className="panel-icon orange">
                                <FiTrendingUp />
                            </div>
                        </div>

                        <div className="allocation-value">
                            {allocationRate.toFixed(1)}%
                        </div>

                        <div className="allocation-progress">
                            <div
                                className="allocation-progress-fill"
                                style={{ width: `${allocationRate}%` }}
                            />
                        </div>

                        <div className="allocation-legend">
                            <span>
                                <strong>
                                    {formatNumber(resources.allocated_quantity)}
                                </strong>
                                Attribuées
                            </span>

                            <span>
                                <strong>
                                    {formatNumber(resources.available_quantity)}
                                </strong>
                                Disponibles
                            </span>

                            <span>
                                <strong>
                                    {formatNumber(resources.total_quantity)}
                                </strong>
                                Total
                            </span>
                        </div>

                    </div>

                    <div className="dashboard-panel database-panel">

                        <div className="panel-heading">
                            <div>
                                <h3>État du système</h3>
                                <p>Connexion à la base de données</p>
                            </div>

                            <div className="panel-icon blue">
                                <FiDatabase />
                            </div>
                        </div>

                        <div className="database-status">

                            <span
                                className={`database-status-indicator ${
                                    database.connected ? "connected" : "disconnected"
                                }`}
                            />

                            <div>
                                <strong>
                                    {database.connected
                                        ? "Base de données connectée"
                                        : "Base de données déconnectée"}
                                </strong>

                                <p>
                                    {database.name || "PostgreSQL"}
                                </p>
                            </div>

                        </div>

                        <div className="database-last-check">
                            <FiClock />

                            <span>
                                Dernière vérification :{" "}
                                {formatDate(database.checked_at)}
                            </span>
                        </div>

                    </div>

                </div>
            </section>

            {/* Activités récentes */}
            <section className="dashboard-section">

                <div className="dashboard-section-heading">
                    <div>
                        <h2>Activités récentes</h2>
                        <span>Dernières opérations effectuées</span>
                    </div>

                    <FiActivity className="activity-heading-icon" />
                </div>

                <div className="dashboard-panel activities-panel">

                    {activities.length === 0 ? (

                        <div className="activities-empty">
                            <div className="empty-activity-icon">
                                <FiActivity />
                            </div>

                            <h3>Aucune activité récente</h3>

                            <p>
                                Les opérations effectuées sur la plateforme
                                apparaîtront ici.
                            </p>
                        </div>

                    ) : (

                        <div className="activities-list">

                            {activities.map((activity) => (

                                <div
                                    className="activity-item"
                                    key={activity.id}
                                >

                                    <div className="activity-icon">
                                        <FiActivity />
                                    </div>

                                    <div className="activity-information">

                                        <strong>
                                            {activity.description ||
                                                activity.action ||
                                                "Activité enregistrée"}
                                        </strong>

                                        <span>
                                            {activity.user_name ||
                                                "Utilisateur inconnu"}
                                        </span>

                                    </div>

                                    <div className="activity-date">
                                        {formatDate(activity.created_at)}
                                    </div>

                                </div>

                            ))}

                        </div>

                    )}

                </div>
            </section>

            <div className="dashboard-footer">
                Données générées le {formatDate(dashboard.generated_at)}
            </div>

        </div>
    );
};

export default Dashboard;
