
import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
    ArrowLeft,
    FileText,
    User,
    Building2,
    CalendarDays,
    Package,
    Hash,
    AlertCircle,
    RefreshCw,
    Loader2,
    ShoppingCart,
    ClipboardList
} from "lucide-react";

import responsableAchatService from "../../../services/api/responsableAchat/responsableAchatService";

import "./RequestDetails.css";

const PRIORITY_CONFIG = {
    URGENTE: { label: "Urgente", className: "urgent" },
    HAUTE: { label: "Haute", className: "high" },
    MOYENNE: { label: "Moyenne", className: "medium" },
    FAIBLE: { label: "Faible", className: "low" }
};

const formatDate = (date) => {
    if (!date) return "Non renseignée";

    return new Date(date).toLocaleDateString("fr-FR", {
        day: "2-digit",
        month: "long",
        year: "numeric"
    });
};

const RequestsDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();

    const [request, setRequest] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");

    const loadRequestDetails = async (isRefresh = false) => {
        try {
            if (isRefresh) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            setError("");

            const response =
                await responsableAchatService.getRequestDetails(id);

            const data = response?.data?.data ?? response?.data;

            if (!data) {
                throw new Error(
                    "Les informations de cette demande sont introuvables."
                );
            }

            setRequest(data);
        } catch (err) {
            console.error(
                "Erreur chargement détails demande :",
                err
            );

            setError(
                err.response?.data?.message ||
                err.message ||
                "Impossible de charger les détails de la demande."
            );
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        if (id) {
            loadRequestDetails();
        }
    }, [id]);

    const handleBack = () => {
        navigate("/purchase/requests");
    };

    if (loading) {
        return (
            <div className="purchase-request-details-page">
                <div className="request-details-loading">
                    <Loader2 className="loading-spinner" size={36} />
                    <p>Chargement des informations de la demande...</p>
                </div>
            </div>
        );
    }

    if (error || !request) {
        return (
            <div className="purchase-request-details-page">
                <div className="request-details-error">
                    <AlertCircle size={42} />

                    <h2>Demande indisponible</h2>

                    <p>
                        {error || "Aucune information disponible."}
                    </p>

                    <div className="request-details-error-actions">
                        <button
                            type="button"
                            className="request-back-button"
                            onClick={handleBack}
                        >
                            <ArrowLeft size={17} />
                            Retour aux demandes
                        </button>

                        <button
                            type="button"
                            className="request-retry-button"
                            onClick={() => loadRequestDetails()}
                        >
                            <RefreshCw size={16} />
                            Réessayer
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    const items = Array.isArray(request.items)
        ? request.items
        : [];

    const priority =
        PRIORITY_CONFIG[request.priority] ||
        PRIORITY_CONFIG.MOYENNE;

    const requesterName = [
        request.requester_first_name,
        request.requester_last_name
    ].filter(Boolean).join(" ");

    return (
        <div className="purchase-request-details-page">

            {/* HEADER */}
            <div className="request-details-header">

                <div className="request-details-heading">

                    <button
                        type="button"
                        className="request-details-back"
                        onClick={handleBack}
                        title="Retour aux demandes"
                    >
                        <ArrowLeft size={19} />
                    </button>

                    <div>
                        <div className="request-details-breadcrumb">
                            Demandes approuvées
                            <span>/</span>
                            Détails
                        </div>

                        <h1>
                            Détails de la demande
                        </h1>

                        <p>
                            Consultation des informations et des articles demandés.
                        </p>
                    </div>

                </div>

                <button
                    type="button"
                    className="request-details-refresh"
                    onClick={() => loadRequestDetails(true)}
                    disabled={refreshing}
                >
                    <RefreshCw
                        size={16}
                        className={refreshing ? "refresh-spinning" : ""}
                    />
                    Actualiser
                </button>

            </div>

            {/* REQUEST SUMMARY */}
            <div className="request-details-summary">

                <div className="request-summary-main">

                    <div className="request-summary-icon">
                        <FileText size={25} />
                    </div>

                    <div className="request-summary-content">

                        <span className="request-summary-label">
                            Référence de la demande
                        </span>

                        <h2>
                            {request.request_number || `REQ-${request.id}`}
                        </h2>

                        <p>
                            {request.title || "Demande sans titre"}
                        </p>

                    </div>

                </div>

                <div className="request-summary-status">

                    <span className="request-status-approved">
                        <span className="status-dot" />
                        Approuvée
                    </span>

                    <span className={`request-priority-badge ${priority.className}`}>
                        {priority.label}
                    </span>

                </div>

            </div>

            {/* GENERAL INFORMATION */}
            <section className="request-details-section">

                <div className="request-section-heading">
                    <div className="request-section-icon">
                        <ClipboardList size={19} />
                    </div>

                    <div>
                        <h2>Informations générales</h2>
                        <p>Informations principales de la demande.</p>
                    </div>
                </div>

                <div className="request-info-grid">

                    <div className="request-info-card">
                        <span className="request-info-label">
                            <Hash size={15} />
                            Numéro de demande
                        </span>

                        <strong>
                            {request.request_number || `REQ-${request.id}`}
                        </strong>
                    </div>

                    <div className="request-info-card">
                        <span className="request-info-label">
                            <CalendarDays size={15} />
                            Date de création
                        </span>

                        <strong>
                            {formatDate(request.created_at)}
                        </strong>
                    </div>

                    <div className="request-info-card">
                        <span className="request-info-label">
                            <Building2 size={15} />
                            Département
                        </span>

                        <strong>
                            {request.department_name || "Non renseigné"}
                        </strong>
                    </div>

                    <div className="request-info-card">
                        <span className="request-info-label">
                            <User size={15} />
                            Demandeur
                        </span>

                        <strong>
                            {requesterName || "Non renseigné"}
                        </strong>
                    </div>

                </div>

                <div className="request-description-card">
                    <span className="request-info-label">
                        Description de la demande
                    </span>

                    <p>
                        {request.description || "Aucune description renseignée."}
                    </p>
                </div>

            </section>

            {/* REQUEST ITEMS */}
            <section className="request-details-section">

                <div className="request-section-heading request-items-heading">

                    <div className="request-section-title-group">
                        <div className="request-section-icon">
                            <Package size={19} />
                        </div>

                        <div>
                            <h2>Articles demandés</h2>
                            <p>
                                Détail des articles et des quantités demandées.
                            </p>
                        </div>
                    </div>

                    <span className="request-items-count">
                        {items.length} article{items.length > 1 ? "s" : ""}
                    </span>

                </div>

                {items.length === 0 ? (
                    <div className="request-items-empty">
                        <Package size={32} />
                        <p>Aucun article associé à cette demande.</p>
                    </div>
                ) : (
                    <div className="request-items-table-wrapper">

                        <table className="request-items-table">

                            <thead>
                                <tr>
                                    <th>Article</th>
                                    <th>Catégorie</th>
                                    <th>Ressource</th>
                                    <th>Quantité</th>
                                    <th>Priorité</th>
                                    <th>Bénéficiaire</th>
                                    <th>Note</th>
                                </tr>
                            </thead>

                            <tbody>
                                {items.map((item, index) => {
                                    const itemPriority =
                                        PRIORITY_CONFIG[item.priority] ||
                                        PRIORITY_CONFIG.MOYENNE;

                                    const beneficiary = [
                                        item.beneficiary_user_first_name,
                                        item.beneficiary_user_last_name
                                    ].filter(Boolean).join(" ");

                                    return (
                                        <tr key={item.id || index}>

                                            <td>
                                                <div className="request-item-name">
                                                    <span className="request-item-number">
                                                        {index + 1}
                                                    </span>

                                                    <strong>
                                                        {item.article_name || "Article sans nom"}
                                                    </strong>
                                                </div>
                                            </td>

                                            <td>
                                                {item.category_name || "—"}
                                            </td>

                                            <td>
                                                {item.resource_name || "—"}
                                            </td>

                                            <td>
                                                <span className="request-item-quantity">
                                                    {item.quantity ?? 0}
                                                </span>
                                            </td>

                                            <td>
                                                <span className={`request-priority-badge ${itemPriority.className}`}>
                                                    {itemPriority.label}
                                                </span>
                                            </td>

                                            <td>
                                                <div className="request-beneficiary">
                                                    <strong>
                                                        {beneficiary || "Non renseigné"}
                                                    </strong>

                                                    {item.beneficiary_department_name && (
                                                        <small>
                                                            {item.beneficiary_department_name}
                                                        </small>
                                                    )}
                                                </div>
                                            </td>

                                            <td>
                                                <span className="request-item-note">
                                                    {item.note || "—"}
                                                </span>
                                            </td>

                                        </tr>
                                    );
                                })}
                            </tbody>

                        </table>

                    </div>
                )}

            </section>

            {/* FOOTER */}
            <div className="request-details-footer">

                <div className="request-details-footer-info">
                    <ShoppingCart size={19} />

                    <span>
                        {items.reduce(
                            (total, item) => total + Number(item.quantity || 0),
                            0
                        )} unité(s) demandée(s) au total
                    </span>
                </div>

                <button
                    type="button"
                    className="request-details-footer-back"
                    onClick={handleBack}
                >
                    <ArrowLeft size={17} />
                    Retour à la liste
                </button>

            </div>

        </div>
    );
};

export default RequestsDetails;
