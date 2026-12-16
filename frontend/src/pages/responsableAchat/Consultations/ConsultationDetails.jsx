
import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
    ArrowLeft,
    RefreshCw,
    FileText,
    Mail,
    Send,
    Building2,
    CalendarDays,
    Package,
    CheckCircle,
    Clock,
    AlertCircle,
    XCircle,
    User,
    Hash,
    MessageSquare,
    RotateCw
} from "lucide-react";

import responsableAchatService from "../../../services/api/responsableAchat/responsableAchatService";
import "./ConsultationDetails.css";

/* =========================================================
   HELPERS
========================================================= */

const getStatusInfo = (status) => {
    const normalized = String(status || "").toUpperCase();

    const statuses = {
        PREPARATION: {
            label: "En préparation",
            className: "preparation",
            icon: Clock
        },
        EN_PREPARATION: {
            label: "En préparation",
            className: "preparation",
            icon: Clock
        },
        ENVOYEE: {
            label: "Envoyée",
            className: "sent",
            icon: Mail
        },
        ENVOYE: {
            label: "Envoyée",
            className: "sent",
            icon: Mail
        },
        EN_ATTENTE: {
            label: "En attente",
            className: "pending",
            icon: Clock
        },
        ENVOI_EN_COURS: {
            label: "Envoi en cours",
            className: "pending",
            icon: RotateCw
        },
        ECHEC: {
            label: "Échec",
            className: "failed",
            icon: AlertCircle
        },
        ANNULEE: {
            label: "Annulée",
            className: "cancelled",
            icon: XCircle
        },
        TERMINEE: {
            label: "Terminée",
            className: "completed",
            icon: CheckCircle
        },
        CLOTUREE: {
            label: "Clôturée",
            className: "completed",
            icon: CheckCircle
        }
    };

    return statuses[normalized] || {
        label: status || "Non défini",
        className: "default",
        icon: FileText
    };
};

const formatDate = (date) => {
    if (!date) return "—";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) return "—";

    return parsedDate.toLocaleString("fr-FR", {
        day: "2-digit",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
};

const getErrorMessage = (error) => {
    return (
        error?.response?.data?.message ||
        error?.response?.data?.error ||
        error?.message ||
        "Une erreur est survenue."
    );
};

/* =========================================================
   COMPONENT
========================================================= */

const ConsultationDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();

    const [consultation, setConsultation] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");
    const [actionMessage, setActionMessage] = useState(null);
    const [showSendConfirmation, setShowSendConfirmation] = useState(false);

    /* =====================================================
       LOAD DETAILS
    ===================================================== */

    const fetchDetails = useCallback(async (isRefresh = false) => {
        try {
            if (isRefresh) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            setError("");
            setActionMessage(null);

            const response =
                await responsableAchatService.getConsultationDetails(id);

            const payload = response?.data?.data ?? response?.data;

            setConsultation(payload?.consultation ?? payload);
        } catch (err) {
            console.error("Erreur chargement consultation :", err);
            setError(getErrorMessage(err));
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [id]);

    useEffect(() => {
        fetchDetails();
    }, [fetchDetails]);

    /* =====================================================
       SEND EMAILS
    ===================================================== */

    const handleSendEmails = async () => {
        try {
            setSending(true);
            setActionMessage(null);
            setShowSendConfirmation(false);

            const response =
                await responsableAchatService.sendConsultationEmails(id);

            const result = response?.data?.data ?? response?.data;

            setActionMessage({
                type: "success",
                text:
                    response?.data?.message ||
                    result?.message ||
                    "La demande d'envoi des e-mails a été traitée."
            });

            await fetchDetails(true);
        } catch (err) {
            console.error("Erreur envoi e-mails :", err);

            setActionMessage({
                type: "error",
                text: getErrorMessage(err)
            });
        } finally {
            setSending(false);
        }
    };

    /* =====================================================
       NORMALIZE DATA
    ===================================================== */

    const request = consultation?.request || {};

    const suppliers =
        consultation?.suppliers ||
        consultation?.consultation_suppliers ||
        [];

    const items =
        consultation?.items ||
        consultation?.request_items ||
        request?.items ||
        [];

    const consultationStatus = getStatusInfo(consultation?.status);
    const ConsultationStatusIcon = consultationStatus.icon;

    const totalSuppliers = suppliers.length;

    const sentEmails = suppliers.filter((supplier) =>
        ["SENT", "ENVOYE", "ENVOYEE", "DELIVERED", "DELIVRE", "DELIVREE"].includes(
            String(
                supplier.email_status ||
                supplier.mail_status ||
                supplier.status ||
                ""
            ).toUpperCase()
        )
    ).length;

    const failedEmails = suppliers.filter((supplier) =>
        ["FAILED", "ECHEC", "ERROR", "ERREUR"].includes(
            String(
                supplier.email_status ||
                supplier.mail_status ||
                supplier.status ||
                ""
            ).toUpperCase()
        )
    ).length;

    const getSupplierStatus = (supplier) => {
        const status = String(
            supplier.email_status ||
            supplier.mail_status ||
            supplier.status ||
            ""
        ).toUpperCase();

        if (
            ["SENT", "ENVOYE", "ENVOYEE", "DELIVERED", "DELIVRE", "DELIVREE"].includes(status)
        ) {
            return {
                label: "Envoyé",
                className: "sent",
                icon: CheckCircle
            };
        }

        if (["FAILED", "ECHEC", "ERROR", "ERREUR"].includes(status)) {
            return {
                label: "Échec",
                className: "failed",
                icon: XCircle
            };
        }

        if (["SENDING", "EN_COURS"].includes(status)) {
            return {
                label: "En cours",
                className: "pending",
                icon: RotateCw
            };
        }

        return {
            label: status || "En attente",
            className: "pending",
            icon: Clock
        };
    };

    /* =====================================================
       LOADING / ERROR
    ===================================================== */

    if (loading) {
        return (
            <div className="consultation-details-page">
                <div className="consultation-details-loading">
                    <div className="consultation-details-loader"></div>
                    <p>Chargement de la consultation...</p>
                </div>
            </div>
        );
    }

    if (error && !consultation) {
        return (
            <div className="consultation-details-page">
                <button
                    type="button"
                    className="consultation-back-btn"
                    onClick={() => navigate("/purchase/consultations")}
                >
                    <ArrowLeft size={17} />
                    Retour aux consultations
                </button>

                <div className="consultation-details-error">
                    <AlertCircle size={25} />
                    <h3>Impossible de charger la consultation</h3>
                    <p>{error}</p>

                    <button type="button" onClick={() => fetchDetails()}>
                        Réessayer
                    </button>
                </div>
            </div>
        );
    }

    if (!consultation) return null;

    /* =====================================================
       RENDER
    ===================================================== */

    return (
        <div className="consultation-details-page">

            {/* HEADER */}
            <div className="consultation-details-topbar">
                <button
                    type="button"
                    className="consultation-back-btn"
                    onClick={() => navigate("/purchase/consultations")}
                >
                    <ArrowLeft size={17} />
                    Retour
                </button>

                <button
                    type="button"
                    className="consultation-refresh-btn"
                    onClick={() => fetchDetails(true)}
                    disabled={refreshing || sending}
                >
                    <RefreshCw
                        size={16}
                        className={refreshing ? "consultation-details-spin" : ""}
                    />
                    Actualiser
                </button>
            </div>

            {/* TITLE */}
            <div className="consultation-details-heading">
                <div className="consultation-details-heading-main">
                    <div className="consultation-details-title-icon">
                        <Mail size={25} />
                    </div>

                    <div>
                        <div className="consultation-details-eyebrow">
                            Consultation fournisseur
                        </div>

                        <h1>
                            {consultation.consultation_number ||
                                consultation.consultationNumber ||
                                `Consultation #${consultation.id}`}
                        </h1>

                        <p>
                            Suivi des demandes de devis et des communications
                            avec les fournisseurs.
                        </p>
                    </div>
                </div>

                <div
                    className={`consultation-details-main-status ${consultationStatus.className}`}
                >
                    <ConsultationStatusIcon size={16} />
                    {consultationStatus.label}
                </div>
            </div>

            {/* ACTION MESSAGE */}
            {actionMessage && (
                <div
                    className={`consultation-details-alert ${actionMessage.type}`}
                >
                    {actionMessage.type === "success" ? (
                        <CheckCircle size={19} />
                    ) : (
                        <AlertCircle size={19} />
                    )}

                    <p>{actionMessage.text}</p>

                    <button
                        type="button"
                        onClick={() => setActionMessage(null)}
                        aria-label="Fermer"
                    >
                        ×
                    </button>
                </div>
            )}

            {/* REQUEST INFORMATION */}
            <section className="consultation-details-section">
                <div className="consultation-section-heading">
                    <div className="consultation-section-icon">
                        <FileText size={19} />
                    </div>

                    <div>
                        <h2>Demande associée</h2>
                        <p>Informations de la demande de matériel ou de service.</p>
                    </div>
                </div>

                <div className="consultation-request-grid">
                    <div className="consultation-info-item">
                        <span>
                            <Hash size={14} />
                            Numéro de demande
                        </span>

                        <strong>
                            {consultation.request_number ||
                                request.request_number ||
                                request.number ||
                                "—"}
                        </strong>
                    </div>

                    <div className="consultation-info-item">
                        <span>
                            <FileText size={14} />
                            Intitulé
                        </span>

                        <strong>
                            {consultation.request_title ||
                                request.title ||
                                request.request_title ||
                                "—"}
                        </strong>
                    </div>

                    <div className="consultation-info-item">
                        <span>
                            <CalendarDays size={14} />
                            Date de création
                        </span>

                        <strong>
                            {formatDate(consultation.created_at)}
                        </strong>
                    </div>

                    <div className="consultation-info-item">
                        <span>
                            <Building2 size={14} />
                            Département
                        </span>

                        <strong>
                            {consultation.department_name ||
                                request.department_name ||
                                "—"}
                        </strong>
                    </div>
                </div>

                {(consultation.notes || consultation.description || request.description) && (
                    <div className="consultation-description">
                        <span>
                            <MessageSquare size={15} />
                            Description / Notes
                        </span>

                        <p>
                            {consultation.notes ||
                                consultation.description ||
                                request.description}
                        </p>
                    </div>
                )}
            </section>

            {/* EMAIL SUMMARY */}
            <section className="consultation-email-summary">
                <div className="consultation-email-summary-header">
                    <div>
                        <h2>Suivi des e-mails</h2>
                        <p>État des demandes de devis envoyées aux fournisseurs.</p>
                    </div>

                    <div className="consultation-email-summary-icon">
                        <Mail size={21} />
                    </div>
                </div>

                <div className="consultation-email-stats">
                    <div className="consultation-email-stat">
                        <span>Total fournisseurs</span>
                        <strong>{totalSuppliers}</strong>
                    </div>

                    <div className="consultation-email-stat success">
                        <span>E-mails envoyés</span>
                        <strong>{sentEmails}</strong>
                    </div>

                    <div className="consultation-email-stat failed">
                        <span>Échecs</span>
                        <strong>{failedEmails}</strong>
                    </div>

                    <div className="consultation-email-stat pending">
                        <span>En attente</span>
                        <strong>
                            {Math.max(0, totalSuppliers - sentEmails - failedEmails)}
                        </strong>
                    </div>
                </div>

                <div className="consultation-email-action">
                    <div>
                        <strong>Envoyer les demandes de devis</strong>
                        <p>
                            Le serveur enverra un e-mail à chaque fournisseur
                            associé à cette consultation.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={() => setShowSendConfirmation(true)}
                        disabled={sending || totalSuppliers === 0}
                    >
                        {sending ? (
                            <>
                                <RefreshCw
                                    size={17}
                                    className="consultation-details-spin"
                                />
                                Envoi en cours...
                            </>
                        ) : (
                            <>
                                <Send size={17} />
                                Envoyer les e-mails
                            </>
                        )}
                    </button>
                </div>
            </section>

            {/* SUPPLIERS */}
            <section className="consultation-details-section">
                <div className="consultation-section-heading">
                    <div className="consultation-section-icon">
                        <Building2 size={19} />
                    </div>

                    <div>
                        <h2>Fournisseurs concernés</h2>
                        <p>{totalSuppliers} fournisseur(s) associé(s) à cette consultation.</p>
                    </div>
                </div>

                {suppliers.length === 0 ? (
                    <div className="consultation-details-empty">
                        <Building2 size={28} />
                        <p>Aucun fournisseur associé à cette consultation.</p>
                    </div>
                ) : (
                    <div className="consultation-suppliers-table-wrapper">
                        <table className="consultation-suppliers-table">
                            <thead>
                                <tr>
                                    <th>Fournisseur</th>
                                    <th>Adresse e-mail</th>
                                    <th>Statut e-mail</th>
                                    <th>Dernière tentative</th>
                                </tr>
                            </thead>

                            <tbody>
                                {suppliers.map((supplier, index) => {
                                    const status = getSupplierStatus(supplier);
                                    const StatusIcon = status.icon;

                                    return (
                                        <tr
                                            key={
                                                supplier.id ||
                                                supplier.consultation_supplier_id ||
                                                index
                                            }
                                        >
                                            <td>
                                                <div className="consultation-supplier-name">
                                                    <div className="consultation-supplier-avatar">
                                                        <Building2 size={17} />
                                                    </div>

                                                    <strong>
                                                        {supplier.supplier_name ||
                                                            supplier.name ||
                                                            "Fournisseur"}
                                                    </strong>
                                                </div>
                                            </td>

                                            <td>
                                                <span className="consultation-supplier-email">
                                                    {supplier.email || "E-mail non renseigné"}
                                                </span>
                                            </td>

                                            <td>
                                                <span
                                                    className={`consultation-supplier-status ${status.className}`}
                                                >
                                                    <StatusIcon size={14} />
                                                    {status.label}
                                                </span>
                                            </td>

                                            <td>
                                                {formatDate(
                                                    supplier.last_email_attempt_at ||
                                                    supplier.email_sent_at ||
                                                    supplier.updated_at
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            {/* REQUEST ITEMS */}
            <section className="consultation-details-section">
                <div className="consultation-section-heading">
                    <div className="consultation-section-icon">
                        <Package size={19} />
                    </div>

                    <div>
                        <h2>Articles demandés</h2>
                        <p>Contenu de la demande transmis aux fournisseurs.</p>
                    </div>
                </div>

                {items.length === 0 ? (
                    <div className="consultation-details-empty">
                        <Package size={28} />
                        <p>Aucun article disponible.</p>
                    </div>
                ) : (
                    <div className="consultation-items-table-wrapper">
                        <table className="consultation-items-table">
                            <thead>
                                <tr>
                                    <th>Article</th>
                                    <th>Catégorie</th>
                                    <th>Quantité</th>
                                    <th>Priorité</th>
                                </tr>
                            </thead>

                            <tbody>
                                {items.map((item, index) => (
                                    <tr key={item.id || index}>
                                        <td>
                                            <strong>
                                                {item.article_name ||
                                                    item.resource_name ||
                                                    item.name ||
                                                    "Article"}
                                            </strong>
                                        </td>

                                        <td>
                                            {item.category_name || "—"}
                                        </td>

                                        <td>
                                            <strong>
                                                {item.quantity ?? "—"}
                                            </strong>
                                        </td>

                                        <td>
                                            <span className="consultation-item-priority">
                                                {item.priority || "—"}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            {/* SEND CONFIRMATION MODAL */}
            {showSendConfirmation && (
                <div
                    className="consultation-confirm-overlay"
                    onClick={() => setShowSendConfirmation(false)}
                >
                    <div
                        className="consultation-confirm-modal"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div className="consultation-confirm-icon">
                            <Send size={24} />
                        </div>

                        <h3>Confirmer l'envoi des e-mails</h3>

                        <p>
                            Voulez-vous envoyer les demandes de devis aux{" "}
                            <strong>{totalSuppliers} fournisseur(s)</strong>{" "}
                            associés à cette consultation ?
                        </p>

                        <p className="consultation-confirm-warning">
                            Cette opération déclenche l'envoi des e-mails
                            depuis le serveur.
                        </p>

                        <div className="consultation-confirm-actions">
                            <button
                                type="button"
                                className="consultation-confirm-cancel"
                                onClick={() => setShowSendConfirmation(false)}
                            >
                                Annuler
                            </button>

                            <button
                                type="button"
                                className="consultation-confirm-submit"
                                onClick={handleSendEmails}
                                disabled={sending}
                            >
                                <Send size={16} />
                                Confirmer l'envoi
                            </button>
                        </div>
                    </div>
                </div>
            )}

        </div>
    );
};

export default ConsultationDetails;
