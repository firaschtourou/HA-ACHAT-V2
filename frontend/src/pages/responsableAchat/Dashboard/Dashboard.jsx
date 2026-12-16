
import React, { useEffect, useMemo, useState } from "react";

import {
    ClipboardList,
    Mail,
    FileText,
    CheckCircle2,
    PackageCheck,
    Clock,
    RefreshCw,
    TrendingUp,
    ShoppingCart,
    AlertCircle,
    CalendarDays,
    ArrowUpRight,
    Building2,
    Users,
    LoaderCircle
} from "lucide-react";

import responsableAchatService from "../../../services/api/responsableAchat/responsableAchatService";

import "./Dashboard.css";

const Dashboard = () => {
    const [dashboard, setDashboard] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const loadDashboard = async () => {
        try {
            setLoading(true);
            setError("");

            const response = await responsableAchatService.getDashboard();

            if (!response?.success) {
                throw new Error("Impossible de récupérer les données du tableau de bord.");
            }

            setDashboard(response.data);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                err.message ||
                "Une erreur est survenue lors du chargement."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadDashboard();
    }, []);

    const statistics = dashboard?.statistics || {};

    const statCards = [
        {
            title: "Demandes approuvées",
            value: statistics.totalApprovedRequests ?? 0,
            description: "Demandes disponibles pour consultation",
            icon: ClipboardList,
            color: "orange"
        },
        {
            title: "Consultations actives",
            value: statistics.activeConsultations ?? 0,
            description: "Consultations fournisseurs en cours",
            icon: Mail,
            color: "blue"
        },
        {
            title: "Total des devis",
            value: statistics.totalQuotes ?? 0,
            description: "Devis enregistrés dans le système",
            icon: FileText,
            color: "purple"
        },
        {
            title: "Consultations terminées",
            value: statistics.completedConsultations ?? 0,
            description: "Consultations clôturées",
            icon: CheckCircle2,
            color: "green"
        },
        {
            title: "Prises en charge",
            value: statistics.totalHandledGroups ?? 0,
            description: "Groupes d'articles confirmés",
            icon: PackageCheck,
            color: "cyan"
        },
        {
            title: "Réceptions en attente",
            value: statistics.pendingReceipts ?? 0,
            description: "Articles non encore réceptionnés",
            icon: Clock,
            color: "red"
        }
    ];

    const dailyActivity = dashboard?.dailyActivity || [];

    const chartData = useMemo(() => {
        return dailyActivity.map((day) => ({
            ...day,
            total:
                Number(day.requests || 0) +
                Number(day.consultations || 0) +
                Number(day.quotes || 0) +
                Number(day.handlings || 0)
        }));
    }, [dailyActivity]);

    const maxActivity = Math.max(
        1,
        ...chartData.map((day) => day.total)
    );

    const formatDate = (date) => {
        if (!date) return "—";

        return new Intl.DateTimeFormat("fr-FR", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        }).format(new Date(date));
    };

    const formatDateTime = (date) => {
        if (!date) return "—";

        return new Intl.DateTimeFormat("fr-FR", {
            day: "2-digit",
            month: "short",
            hour: "2-digit",
            minute: "2-digit"
        }).format(new Date(date));
    };

    const getInitials = (firstName, lastName) => {
        return `${firstName?.charAt(0) || ""}${lastName?.charAt(0) || ""}`.toUpperCase() || "—";
    };

    const getStatusClass = (status) => {
        const normalized = String(status || "").toUpperCase();

        const statusMap = {
            APPROUVEE: "approved",
            EN_ATTENTE: "pending",
            EN_COURS: "progress",
            TERMINEE: "completed",
            ANNULEE: "cancelled",
            EN_DEVIS: "quote",
            DEVIS_RECU: "quote",
            PRISE_EN_CHARGE: "progress",
            LIVRE: "completed",
            PARTIELLEMENT_LIVRE: "partial",
            ENVOYE: "sent",
            ECHEC: "failed"
        };

        return statusMap[normalized] || "default";
    };

    const getStatusLabel = (status) => {
        const labels = {
            APPROUVEE: "Approuvée",
            EN_ATTENTE: "En attente",
            EN_COURS: "En cours",
            TERMINEE: "Terminée",
            ANNULEE: "Annulée",
            EN_DEVIS: "En attente de devis",
            DEVIS_RECU: "Devis reçu",
            PRISE_EN_CHARGE: "Prise en charge",
            LIVRE: "Livré",
            PARTIELLEMENT_LIVRE: "Partiellement livré",
            ENVOYE: "Envoyé",
            ECHEC: "Échec"
        };

        const normalized = String(status || "").toUpperCase();

        return labels[normalized] || status || "Non renseigné";
    };

    if (loading) {
        return (
            <div className="purchase-dashboard-loading">
                <LoaderCircle size={38} className="loading-spinner" />
                <h3>Chargement du tableau de bord</h3>
                <p>Récupération de vos données...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="purchase-dashboard-error">
                <div className="error-icon">
                    <AlertCircle size={28} />
                </div>

                <h3>Impossible de charger le tableau de bord</h3>
                <p>{error}</p>

                <button type="button" onClick={loadDashboard}>
                    <RefreshCw size={17} />
                    Réessayer
                </button>
            </div>
        );
    }

    return (
        <div className="purchase-dashboard">

            {/* =====================================
                WELCOME SECTION
            ===================================== */}

            <section className="purchase-dashboard-welcome">
                <div>
                    <span className="welcome-eyebrow">
                        <TrendingUp size={15} />
                        ESPACE RESPONSABLE ACHAT
                    </span>

                    <h2>Vue d'ensemble de votre activité</h2>

                    <p>
                        Suivez les demandes, les consultations fournisseurs,
                        les devis et les réceptions depuis votre espace de travail.
                    </p>
                </div>

                <div className="welcome-date">
                    <CalendarDays size={19} />

                    <span>
                        {new Intl.DateTimeFormat("fr-FR", {
                            weekday: "long",
                            day: "numeric",
                            month: "long",
                            year: "numeric"
                        }).format(new Date())}
                    </span>
                </div>
            </section>

            {/* =====================================
                STATISTICS
            ===================================== */}

            <section className="purchase-dashboard-section">
                <div className="purchase-section-heading">
                    <div>
                        <h3>Indicateurs clés</h3>
                        <p>État général de votre activité d'achat</p>
                    </div>

                    <button
                        type="button"
                        className="dashboard-refresh-button"
                        onClick={loadDashboard}
                        title="Actualiser les données"
                    >
                        <RefreshCw size={17} />
                        Actualiser
                    </button>
                </div>

                <div className="purchase-statistics-grid">
                    {statCards.map((card) => {
                        const Icon = card.icon;

                        return (
                            <article
                                className="purchase-stat-card"
                                key={card.title}
                            >
                                <div className={`stat-icon ${card.color}`}>
                                    <Icon size={22} />
                                </div>

                                <div className="stat-card-content">
                                    <span className="stat-title">
                                        {card.title}
                                    </span>

                                    <strong className="stat-value">
                                        {Number(card.value).toLocaleString("fr-FR")}
                                    </strong>

                                    <span className="stat-description">
                                        {card.description}
                                    </span>
                                </div>
                            </article>
                        );
                    })}
                </div>
            </section>

            {/* =====================================
                RECEIPT OVERVIEW
            ===================================== */}

            <section className="purchase-dashboard-section">
                <div className="purchase-section-heading">
                    <div>
                        <h3>État des réceptions</h3>
                        <p>Suivi des articles pris en charge</p>
                    </div>
                </div>

                <div className="purchase-receipts-overview">
                    <div className="receipt-overview-item pending">
                        <div className="receipt-overview-icon">
                            <Clock size={21} />
                        </div>

                        <div>
                            <span>En attente</span>
                            <strong>{statistics.pendingReceipts ?? 0}</strong>
                        </div>
                    </div>

                    <div className="receipt-overview-item partial">
                        <div className="receipt-overview-icon">
                            <RefreshCw size={21} />
                        </div>

                        <div>
                            <span>Partiellement livrées</span>
                            <strong>{statistics.partialReceipts ?? 0}</strong>
                        </div>
                    </div>

                    <div className="receipt-overview-item completed">
                        <div className="receipt-overview-icon">
                            <CheckCircle2 size={21} />
                        </div>

                        <div>
                            <span>Entièrement livrées</span>
                            <strong>{statistics.completedReceipts ?? 0}</strong>
                        </div>
                    </div>
                </div>
            </section>

            {/* =====================================
                DAILY ACTIVITY
            ===================================== */}

            <section className="purchase-dashboard-section">
                <div className="purchase-section-heading">
                    <div>
                        <h3>Activité des 30 derniers jours</h3>
                        <p>Évolution quotidienne des opérations</p>
                    </div>
                </div>

                <div className="purchase-activity-card">
                    <div className="activity-legend">
                        <span><i className="legend-dot requests" /> Demandes</span>
                        <span><i className="legend-dot consultations" /> Consultations</span>
                        <span><i className="legend-dot quotes" /> Devis</span>
                        <span><i className="legend-dot handlings" /> Prises en charge</span>
                    </div>

                    <div className="activity-chart">
                        {chartData.map((day) => {
                            const total = day.total;

                            const requestHeight =
                                (Number(day.requests || 0) / maxActivity) * 100;

                            const consultationHeight =
                                (Number(day.consultations || 0) / maxActivity) * 100;

                            const quoteHeight =
                                (Number(day.quotes || 0) / maxActivity) * 100;

                            const handlingHeight =
                                (Number(day.handlings || 0) / maxActivity) * 100;

                            return (
                                <div
                                    className="activity-chart-column"
                                    key={day.date}
                                    title={`${formatDate(day.date)} : ${total} opération(s)`}
                                >
                                    <div className="activity-chart-bar">
                                        <div
                                            className="activity-bar-segment requests"
                                            style={{ height: `${requestHeight}%` }}
                                        />

                                        <div
                                            className="activity-bar-segment consultations"
                                            style={{ height: `${consultationHeight}%` }}
                                        />

                                        <div
                                            className="activity-bar-segment quotes"
                                            style={{ height: `${quoteHeight}%` }}
                                        />

                                        <div
                                            className="activity-bar-segment handlings"
                                            style={{ height: `${handlingHeight}%` }}
                                        />
                                    </div>

                                    <span className="activity-chart-label">
                                        {new Date(`${day.date}T00:00:00`).getDate()}
                                    </span>
                                </div>
                            );
                        })}
                    </div>

                    <div className="activity-chart-footer">
                        <span>Il y a 30 jours</span>
                        <span>Aujourd'hui</span>
                    </div>
                </div>
            </section>

            {/* =====================================
                RECENT REQUESTS
            ===================================== */}

            <section className="purchase-dashboard-section">
                <div className="purchase-section-heading">
                    <div>
                        <h3>Demandes approuvées récentes</h3>
                        <p>Les dernières demandes disponibles pour consultation</p>
                    </div>

                    <span className="section-counter">
                        {dashboard?.recentRequests?.length || 0} demandes
                    </span>
                </div>

                <div className="purchase-dashboard-table-wrapper">
                    <table className="purchase-dashboard-table">
                        <thead>
                            <tr>
                                <th>Référence</th>
                                <th>Demande</th>
                                <th>Demandeur</th>
                                <th>Département</th>
                                <th>Priorité</th>
                                <th>Date</th>
                                <th>Statut</th>
                            </tr>
                        </thead>

                        <tbody>
                            {dashboard?.recentRequests?.length ? (
                                dashboard.recentRequests.map((request) => (
                                    <tr key={request.id}>
                                        <td>
                                            <strong className="table-reference">
                                                {request.request_number || `#${request.id}`}
                                            </strong>
                                        </td>

                                        <td>
                                            <span className="table-primary-text">
                                                {request.title || "Sans titre"}
                                            </span>
                                        </td>

                                        <td>
                                            <div className="table-user">
                                                <span className="table-user-avatar">
                                                    {getInitials(
                                                        request.requester_first_name,
                                                        request.requester_last_name
                                                    )}
                                                </span>

                                                <span>
                                                    {`${request.requester_first_name || ""} ${request.requester_last_name || ""}`.trim() || "—"}
                                                </span>
                                            </div>
                                        </td>

                                        <td>{request.department_name || "—"}</td>

                                        <td>
                                            <span className={`priority-badge ${String(request.priority || "").toLowerCase()}`}>
                                                {request.priority || "—"}
                                            </span>
                                        </td>

                                        <td>{formatDate(request.created_at)}</td>

                                        <td>
                                            <span className={`status-badge ${getStatusClass(request.status)}`}>
                                                {getStatusLabel(request.status)}
                                            </span>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="7" className="dashboard-empty-cell">
                                        Aucune demande approuvée récente.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </section>

            {/* =====================================
                RECENT OPERATIONS
            ===================================== */}

            <div className="purchase-dashboard-bottom-grid">

                {/* CONSULTATIONS */}

                <section className="purchase-dashboard-section">
                    <div className="purchase-section-heading">
                        <div>
                            <h3>Consultations récentes</h3>
                            <p>Dernières consultations fournisseurs</p>
                        </div>

                        <Mail size={19} className="heading-icon" />
                    </div>

                    <div className="purchase-recent-list">
                        {dashboard?.recentConsultations?.length ? (
                            dashboard.recentConsultations.map((consultation) => (
                                <article
                                    className="purchase-recent-item"
                                    key={consultation.id}
                                >
                                    <div className="recent-item-icon consultation">
                                        <Mail size={19} />
                                    </div>

                                    <div className="recent-item-content">
                                        <strong>
                                            {consultation.consultation_number || `Consultation #${consultation.id}`}
                                        </strong>

                                        <span>
                                            {consultation.request_number || "Demande"} — {consultation.request_title || "Sans titre"}
                                        </span>

                                        <small>
                                            {formatDateTime(consultation.created_at)}
                                        </small>
                                    </div>

                                    <span className={`status-badge ${getStatusClass(consultation.status)}`}>
                                        {getStatusLabel(consultation.status)}
                                    </span>
                                </article>
                            ))
                        ) : (
                            <div className="dashboard-empty-state">
                                Aucune consultation récente.
                            </div>
                        )}
                    </div>
                </section>

                {/* QUOTES */}

                <section className="purchase-dashboard-section">
                    <div className="purchase-section-heading">
                        <div>
                            <h3>Derniers devis reçus</h3>
                            <p>Activité récente des fournisseurs</p>
                        </div>

                        <FileText size={19} className="heading-icon" />
                    </div>

                    <div className="purchase-recent-list">
                        {dashboard?.recentQuotes?.length ? (
                            dashboard.recentQuotes.map((quote) => (
                                <article
                                    className="purchase-recent-item"
                                    key={quote.id}
                                >
                                    <div className="recent-item-icon quote">
                                        <FileText size={19} />
                                    </div>

                                    <div className="recent-item-content">
                                        <strong>
                                            {quote.quote_number || `Devis #${quote.id}`}
                                        </strong>

                                        <span>
                                            {quote.supplier_name || "Fournisseur non renseigné"}
                                        </span>

                                        <small>
                                            {quote.request_number || "Demande"} · {formatDateTime(quote.received_at)}
                                        </small>
                                    </div>

                                    <div className="quote-amount">
                                        <strong>
                                            {Number(quote.total_amount || 0).toLocaleString("fr-FR", {
                                                minimumFractionDigits: 2,
                                                maximumFractionDigits: 2
                                            })}
                                        </strong>
                                        <span>{quote.currency || ""}</span>
                                    </div>
                                </article>
                            ))
                        ) : (
                            <div className="dashboard-empty-state">
                                Aucun devis récent.
                            </div>
                        )}
                    </div>
                </section>

                {/* HANDLINGS */}

                <section className="purchase-dashboard-section purchase-handlings-section">
                    <div className="purchase-section-heading">
                        <div>
                            <h3>Prises en charge récentes</h3>
                            <p>Groupes d'articles confirmés</p>
                        </div>

                        <PackageCheck size={19} className="heading-icon" />
                    </div>

                    <div className="purchase-recent-list">
                        {dashboard?.recentHandlings?.length ? (
                            dashboard.recentHandlings.map((handling) => (
                                <article
                                    className="purchase-recent-item"
                                    key={handling.id}
                                >
                                    <div className="recent-item-icon handling">
                                        <ShoppingCart size={19} />
                                    </div>

                                    <div className="recent-item-content">
                                        <strong>
                                            {handling.request_number || `Demande #${handling.request_id}`}
                                        </strong>

                                        <span>
                                            {handling.supplier_name || "Fournisseur non renseigné"}
                                        </span>

                                        <small>
                                            {handling.received_quantity || 0} / {handling.ordered_quantity || 0} unités réceptionnées
                                            {" · "}
                                            {formatDate(handling.confirmed_at)}
                                        </small>
                                    </div>

                                    <span className={`status-badge ${getStatusClass(handling.status)}`}>
                                        {getStatusLabel(handling.status)}
                                    </span>
                                </article>
                            ))
                        ) : (
                            <div className="dashboard-empty-state">
                                Aucune prise en charge récente.
                            </div>
                        )}
                    </div>
                </section>

            </div>

            {/* =====================================
                FOOTER
            ===================================== */}

            <footer className="purchase-dashboard-footer">
                <span>
                    HA ACHAT — Hamadi Abid Resource Management
                </span>

                <span>
                    Tableau de bord Responsable Achat
                </span>
            </footer>

        </div>
    );
};

export default Dashboard;
