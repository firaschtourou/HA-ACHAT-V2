
import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
    FiRefreshCw,
    FiFileText,
    FiClock,
    FiCheckCircle,
    FiPackage,
    FiPlus,
    FiArrowRight,
    FiCalendar,
    FiAlertCircle
} from "react-icons/fi";

import employeeDashboardService from "../../../services/api/employee/employeeDashboardService";

import "./Dashboard.css";

const STATUSES = {
    EN_ATTENTE: {
        label: "En attente",
        className: "pending"
    },
    EN_REVISION: {
        label: "En révision",
        className: "review"
    },
    CORRIGER: {
        label: "À corriger",
        className: "correction"
    },
    EN_DEVIS: {
        label: "En devis",
        className: "quote"
    },
    DEVIS_RECU: {
        label: "Devis reçu",
        className: "quote"
    },
    APPROUVEE: {
        label: "Approuvée",
        className: "approved"
    },
    ACHAT: {
        label: "En achat",
        className: "processing"
    },
    EN_COURS: {
        label: "En cours",
        className: "processing"
    },
    LIVREE: {
        label: "Livrée",
        className: "completed"
    }
};

const PRIORITIES = {
    FAIBLE: {
        label: "Faible",
        className: "low"
    },
    MOYENNE: {
        label: "Moyenne",
        className: "medium"
    },
    HAUTE: {
        label: "Haute",
        className: "high"
    },
    URGENTE: {
        label: "Urgente",
        className: "urgent"
    }
};

const formatDate = (date) => {
    if (!date) return "Date indisponible";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
        return "Date indisponible";
    }

    return new Intl.DateTimeFormat("fr-FR", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    }).format(parsedDate);
};

const getStatus = (status) => {
    const normalizedStatus = String(status || "").toUpperCase();

    return STATUSES[normalizedStatus] || {
        label: normalizedStatus.replace(/_/g, " ") || "Non défini",
        className: "unknown"
    };
};

const getPriority = (priority) => {
    const normalizedPriority = String(priority || "").toUpperCase();

    return PRIORITIES[normalizedPriority] || {
        label: normalizedPriority || "Non définie",
        className: "unknown"
    };
};

const Dashboard = () => {
    const navigate = useNavigate();

    const [dashboard, setDashboard] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState("");

    const fetchDashboard = useCallback(async () => {
        try {
            setError("");

            const result =
                await employeeDashboardService.getDashboard();

            setDashboard(result);
        } catch (err) {
            console.error(
                "Erreur lors du chargement du dashboard employé :",
                err
            );

            setError(
                err.response?.data?.message ||
                "Impossible de charger les données du tableau de bord."
            );
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchDashboard();
    }, [fetchDashboard]);

    const statistics = dashboard?.statistics || {
        total: 0,
        pending: 0,
        approved: 0,
        completed: 0
    };

    const recentRequests = Array.isArray(dashboard?.recentRequests)
        ? dashboard.recentRequests
        : [];

    const employee = dashboard?.employee || {};

    const statCards = [
        {
            id: "total",
            title: "Total des demandes",
            value: statistics.total,
            icon: <FiFileText />,
            className: "total",
            description: "Toutes vos demandes"
        },
        {
            id: "pending",
            title: "En attente",
            value: statistics.pending,
            icon: <FiClock />,
            className: "pending",
            description: "Demandes en traitement"
        },
        {
            id: "approved",
            title: "Approuvées",
            value: statistics.approved,
            icon: <FiCheckCircle />,
            className: "approved",
            description: "Demandes acceptées"
        },
        {
            id: "completed",
            title: "Terminées",
            value: statistics.completed,
            icon: <FiPackage />,
            className: "completed",
            description: "Demandes livrées"
        }
    ];

    const handleViewRequest = (requestId) => {
        navigate(`/employee/requests/${requestId}`);
    };

    const handleViewAllRequests = () => {
        navigate("/employee/requests");
    };

    const handleCreateRequest = () => {
        navigate("/employee/requests/new");
    };

    return (
        <div className="employee-dashboard">

            {/* Page introduction */}
            <section className="employee-dashboard-welcome">
                <div className="employee-dashboard-welcome-content">
                    <span className="employee-dashboard-eyebrow">
                        ESPACE EMPLOYÉ
                    </span>

                    <h2>
                        Bonjour {employee.first_name || "et bienvenue"} !
                    </h2>

                    <p>
                        Retrouvez ici une vue globale de vos demandes
                        d'achat et de leur avancement.
                    </p>

                    {employee.department_name && (
                        <div className="employee-dashboard-department">
                            <span>Département :</span>
                            <strong>{employee.department_name}</strong>
                        </div>
                    )}
                </div>

                <div className="employee-dashboard-welcome-actions">
                    <button
                        type="button"
                        className="employee-dashboard-primary-button"
                        onClick={handleCreateRequest}
                    >
                        <FiPlus />
                        <span>Nouvelle demande</span>
                    </button>
                </div>
            </section>

            {/* Statistics */}
            <section className="employee-dashboard-section">
                <div className="employee-dashboard-section-heading">
                    <div>
                        <h3>Vue d'ensemble</h3>
                        <p>Suivez les indicateurs de vos demandes.</p>
                    </div>

                    <button
                        type="button"
                        className="employee-dashboard-refresh-button"
                        onClick={fetchDashboard}
                        disabled={isLoading}
                        title="Actualiser les données"
                    >
                        <FiRefreshCw
                            className={isLoading ? "is-spinning" : ""}
                        />
                        <span>Actualiser</span>
                    </button>
                </div>

                {error && (
                    <div className="employee-dashboard-error">
                        <FiAlertCircle />
                        <span>{error}</span>

                        <button
                            type="button"
                            onClick={fetchDashboard}
                        >
                            Réessayer
                        </button>
                    </div>
                )}

                <div className="employee-dashboard-stats-grid">
                    {statCards.map((stat) => (
                        <article
                            key={stat.id}
                            className={`employee-dashboard-stat-card ${stat.className}`}
                        >
                            <div className="employee-dashboard-stat-top">
                                <div className="employee-dashboard-stat-icon">
                                    {stat.icon}
                                </div>
                            </div>

                            <div className="employee-dashboard-stat-value">
                                {isLoading ? (
                                    <span className="employee-dashboard-skeleton-value" />
                                ) : (
                                    stat.value
                                )}
                            </div>

                            <h4>{stat.title}</h4>
                            <p>{stat.description}</p>
                        </article>
                    ))}
                </div>
            </section>

            {/* Recent requests */}
            <section className="employee-dashboard-section employee-dashboard-recent-section">
                <div className="employee-dashboard-section-heading">
                    <div>
                        <h3>Demandes récentes</h3>
                        <p>
                            Consultez rapidement l'état de vos dernières
                            demandes d'achat.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="employee-dashboard-text-button"
                        onClick={handleViewAllRequests}
                    >
                        Voir toutes les demandes
                        <FiArrowRight />
                    </button>
                </div>

                <div className="employee-dashboard-recent-card">
                    {isLoading ? (
                        <div className="employee-dashboard-loading">
                            <span className="employee-dashboard-loader" />
                            <p>Chargement de vos demandes...</p>
                        </div>
                    ) : recentRequests.length === 0 ? (
                        <div className="employee-dashboard-empty">
                            <div className="employee-dashboard-empty-icon">
                                <FiFileText />
                            </div>

                            <h4>Aucune demande pour le moment</h4>

                            <p>
                                Vous n'avez pas encore créé de demande
                                d'achat. Commencez dès maintenant.
                            </p>

                            <button
                                type="button"
                                className="employee-dashboard-primary-button"
                                onClick={handleCreateRequest}
                            >
                                <FiPlus />
                                Créer une demande
                            </button>
                        </div>
                    ) : (
                        <div className="employee-dashboard-request-list">
                            {recentRequests.map((request) => {
                                const status = getStatus(request.status);
                                const priority = getPriority(request.priority);

                                return (
                                    <article
                                        key={request.id}
                                        className="employee-dashboard-request-item"
                                    >
                                        <div className="employee-dashboard-request-main">
                                            <div className="employee-dashboard-request-icon">
                                                <FiFileText />
                                            </div>

                                            <div className="employee-dashboard-request-info">
                                                <div className="employee-dashboard-request-reference">
                                                    {request.request_number || `DEMANDE-${request.id}`}
                                                </div>

                                                <h4>{request.title}</h4>

                                                <div className="employee-dashboard-request-meta">
                                                    <span>
                                                        <FiCalendar />
                                                        {formatDate(request.created_at)}
                                                    </span>

                                                    {request.category && (
                                                        <span className="employee-dashboard-request-category">
                                                            {request.category}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="employee-dashboard-request-right">
                                            <span
                                                className={`employee-dashboard-badge status-${status.className}`}
                                            >
                                                {status.label}
                                            </span>

                                            <span
                                                className={`employee-dashboard-priority priority-${priority.className}`}
                                            >
                                                {priority.label}
                                            </span>

                                            <button
                                                type="button"
                                                className="employee-dashboard-request-action"
                                                onClick={() => handleViewRequest(request.id)}
                                                aria-label={`Voir la demande ${request.request_number || request.id}`}
                                                title="Voir les détails"
                                            >
                                                <FiArrowRight />
                                            </button>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    )}
                </div>
            </section>

        </div>
    );
};

export default Dashboard;
