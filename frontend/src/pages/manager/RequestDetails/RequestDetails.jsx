
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import managerRequestsService from "../../../services/api/manager/managerRequestsService";
import "./RequestDetails.css"

const STATUS_CONFIG = {
    EN_ATTENTE: { label: "En attente", tone: "pending" },
    EN_REVISION: { label: "En révision", tone: "revision" },
    CORRIGER: { label: "Correction reçue", tone: "corrected" },
    APPROUVEE: { label: "Approuvée", tone: "approved" },
    REJETEE: { label: "Rejetée", tone: "rejected" },
    EN_DEVIS: { label: "En devis", tone: "quote" },
    DEVIS_RECU: { label: "Devis reçu", tone: "quote" },
    ACHAT: { label: "Achat", tone: "purchase" },
    EN_COURS: { label: "En cours", tone: "progress" },
    LIVREE: { label: "Livrée", tone: "delivered" },
    ANNULEE: { label: "Annulée", tone: "cancelled" },
};

const PRIORITY_CONFIG = {
    FAIBLE: { label: "Faible", tone: "low" },
    MOYENNE: { label: "Moyenne", tone: "medium" },
    HAUTE: { label: "Haute", tone: "high" },
    URGENTE: { label: "Urgente", tone: "urgent" },
};

const formatDate = (value, withTime = false) => {
    if (!value) return "Non renseignée";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "Non renseignée";

    return new Intl.DateTimeFormat("fr-FR", {
        day: "2-digit",
        month: "long",
        year: "numeric",
        ...(withTime && {
            hour: "2-digit",
            minute: "2-digit",
        }),
    }).format(date);
};

const getFullName = (firstName, lastName) =>
    [firstName, lastName].filter(Boolean).join(" ").trim() || "Utilisateur";

const getInitials = (firstName, lastName) =>
    `${firstName?.[0] || ""}${lastName?.[0] || ""}`.toUpperCase() || "U";

const getStatus = (status) =>
    STATUS_CONFIG[String(status || "").toUpperCase()] || {
        label: status || "Inconnu",
        tone: "default",
    };

const getPriority = (priority) =>
    PRIORITY_CONFIG[String(priority || "").toUpperCase()] || {
        label: priority || "Non définie",
        tone: "default",
    };

const Icon = ({ name, size = 20 }) => {
    const common = {
        width: size,
        height: size,
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: 1.8,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        "aria-hidden": true,
    };

    const paths = {
        back: <><path d="m15 18-6-6 6-6" /><path d="M9 12h12" /></>,
        calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
        clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
        user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
        building: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M9 21v-4h6v4M8 7h2m4 0h2M8 11h2m4 0h2" /></>,
        package: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="M3 8v9l9 5 9-5V8M12 13v9" /></>,
        history: <><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5m4-1v5l3 2" /></>,
        check: <path d="m5 12 4 4L19 6" />,
        edit: <><path d="m16 4 4 4L9 19l-5 1 1-5L16 4Z" /><path d="m14 6 4 4" /></>,
        alert: <><path d="M10.3 3.9 2.5 17.4A2 2 0 0 0 4.2 20h15.6a2 2 0 0 0 1.7-2.6L13.7 3.9a2 2 0 0 0-3.4 0Z" /><path d="M12 9v4m0 3h.01" /></>,
        mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
        tag: <><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z" /><circle cx="7.5" cy="7.5" r="1" /></>,
        close: <><path d="m18 6-12 12M6 6l12 12" /></>,
        refresh: <><path d="M20 7v5h-5M4 17v-5h5" /><path d="M5.6 9a7 7 0 0 1 11.6-2L20 12M4 12l2.8 5a7 7 0 0 0 11.6-2" /></>,
        file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><path d="M14 2v6h6M8 13h8m-8 4h8" /></>,
    };

    return <svg {...common}>{paths[name] || paths.file}</svg>;
};

const InfoItem = ({ icon, label, value }) => (
    <div className="manager-request-info-item">
        <span className="manager-request-info-icon">
            <Icon name={icon} size={17} />
        </span>
        <div>
            <span className="manager-request-info-label">{label}</span>
            <strong className="manager-request-info-value">
                {value || "Non renseigné"}
            </strong>
        </div>
    </div>
);

const SectionHeader = ({ icon, title, description, count }) => (
    <div className="manager-request-section-header">
        <div className="manager-request-section-heading">
            <span className="manager-request-section-icon">
                <Icon name={icon} size={19} />
            </span>
            <div>
                <h2>{title}</h2>
                {description && <p>{description}</p>}
            </div>
        </div>

        {count !== undefined && (
            <span className="manager-request-count">{count}</span>
        )}
    </div>
);

const ManagerRequestDetails = () => {
    const { id, requestId } = useParams();
    const navigate = useNavigate();
    const currentRequestId = id || requestId;

    const [request, setRequest] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [pageError, setPageError] = useState("");
    const [actionError, setActionError] = useState("");
    const [actionSuccess, setActionSuccess] = useState("");
    const [actionLoading, setActionLoading] = useState(false);

    const [modalType, setModalType] = useState(null);
    const [revisionComment, setRevisionComment] = useState("");

    const loadRequest = useCallback(async (isRefresh = false) => {
        if (!currentRequestId) {
            setPageError("Identifiant de demande introuvable.");
            setLoading(false);
            return;
        }

        if (isRefresh) {
            setRefreshing(true);
        } else {
            setLoading(true);
        }

        setPageError("");

        try {
            const data = await managerRequestsService.getRequestById(
                currentRequestId
            );

            if (!data) {
                throw new Error("Cette demande est introuvable.");
            }

            setRequest(data);
        } catch (error) {
            setPageError(
                error.response?.data?.message ||
                error.message ||
                "Impossible de récupérer les détails de cette demande."
            );
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [currentRequestId]);

    useEffect(() => {
        loadRequest();
    }, [loadRequest]);

    const canProcessRequest = useMemo(
        () => ["EN_ATTENTE", "CORRIGER"].includes(
            String(request?.status || "").toUpperCase()
        ),
        [request?.status]
    );

    const items = Array.isArray(request?.items) ? request.items : [];
    const history = Array.isArray(request?.history) ? request.history : [];

    const totalQuantity = useMemo(
        () => items.reduce(
            (total, item) => total + (Number(item.quantity) || 0),
            0
        ),
        [items]
    );

    const handleAction = async () => {
        if (!request?.id || actionLoading) return;

        setActionError("");
        setActionSuccess("");

        if (modalType === "revision" && !revisionComment.trim()) {
            setActionError("Veuillez saisir un commentaire pour demander une révision.");
            return;
        }

        setActionLoading(true);

        try {
            if (modalType === "approve") {
                await managerRequestsService.approveRequest(request.id);
                setActionSuccess("La demande a été approuvée avec succès.");
            } else if (modalType === "revision") {
                await managerRequestsService.requestRevision(
                    request.id,
                    revisionComment.trim()
                );
                setActionSuccess("La demande de révision a été envoyée.");
            }

            setModalType(null);
            setRevisionComment("");
            await loadRequest(true);
        } catch (error) {
            setActionError(
                error.response?.data?.message ||
                "Une erreur est survenue lors du traitement de la demande."
            );
        } finally {
            setActionLoading(false);
        }
    };

    const renderBeneficiaries = (item) => {
        const beneficiaries = Array.isArray(item.beneficiaries)
            ? item.beneficiaries
            : [];

        if (beneficiaries.length > 0) {
            return (
                <div className="manager-request-beneficiaries">
                    {beneficiaries.map((beneficiary) => (
                        <div
                            className="manager-request-beneficiary"
                            key={beneficiary.id}
                        >
                            <span className="manager-request-beneficiary-avatar">
                                {getInitials(
                                    beneficiary.first_name,
                                    beneficiary.last_name
                                )}
                            </span>
                            <span>
                                {beneficiary.full_name ||
                                    getFullName(
                                        beneficiary.first_name,
                                        beneficiary.last_name
                                    )}
                            </span>
                        </div>
                    ))}
                </div>
            );
        }

        if (item.beneficiary_name) {
            return <span>{item.beneficiary_name}</span>;
        }

        if (item.beneficiary_department_name) {
            return <span>{item.beneficiary_department_name}</span>;
        }

        return <span className="manager-request-muted">Non précisés</span>;
    };

    if (loading) {
        return (
            <div className="manager-request-details-page">
                <div className="manager-request-loading">
                    <span className="manager-request-spinner" />
                    <h2>Chargement de la demande</h2>
                    <p>Récupération des informations et de l'historique...</p>
                </div>
            </div>
        );
    }

    if (pageError && !request) {
        return (
            <div className="manager-request-details-page">
                <div className="manager-request-error-state">
                    <span className="manager-request-error-icon">
                        <Icon name="alert" size={30} />
                    </span>
                    <h2>Impossible d'afficher cette demande</h2>
                    <p>{pageError}</p>
                    <div className="manager-request-error-actions">
                        <button
                            type="button"
                            className="manager-request-btn manager-request-btn-secondary"
                            onClick={() => navigate(-1)}
                        >
                            <Icon name="back" size={17} />
                            Retour
                        </button>
                        <button
                            type="button"
                            className="manager-request-btn manager-request-btn-primary"
                            onClick={() => loadRequest()}
                        >
                            <Icon name="refresh" size={17} />
                            Réessayer
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    const status = getStatus(request?.status);
    const priority = getPriority(request?.priority);

    return (
        <div className="manager-request-details-page">
            <div className="manager-request-details-container">

                {/* En-tête */}
                <div className="manager-request-topbar">
                    <button
                        type="button"
                        className="manager-request-back"
                        onClick={() => navigate(-1)}
                    >
                        <Icon name="back" size={19} />
                        <span>Retour aux demandes</span>
                    </button>

                    <button
                        type="button"
                        className="manager-request-refresh"
                        onClick={() => loadRequest(true)}
                        disabled={refreshing || actionLoading}
                        title="Actualiser les informations"
                    >
                        <Icon name="refresh" size={17} />
                        <span>{refreshing ? "Actualisation..." : "Actualiser"}</span>
                    </button>
                </div>

                {pageError && (
                    <div className="manager-request-inline-error">
                        <Icon name="alert" size={18} />
                        {pageError}
                    </div>
                )}

                {actionError && (
                    <div className="manager-request-inline-error">
                        <Icon name="alert" size={18} />
                        {actionError}
                    </div>
                )}

                {actionSuccess && (
                    <div className="manager-request-inline-success">
                        <Icon name="check" size={18} />
                        {actionSuccess}
                    </div>
                )}

                {/* Présentation principale */}
                <section className="manager-request-hero">
                    <div className="manager-request-hero-main">
                        <div className="manager-request-eyebrow">
                            <span>DEMANDE D'ACHAT</span>
                            <span className="manager-request-reference">
                                {request?.request_number || `#${request?.id}`}
                            </span>
                        </div>

                        <h1>{request?.title || "Demande sans titre"}</h1>

                        <p className="manager-request-hero-description">
                            {request?.description || "Aucune description fournie."}
                        </p>

                        <div className="manager-request-hero-meta">
                            <span className={`manager-request-status status-${status.tone}`}>
                                <span className="manager-request-status-dot" />
                                {status.label}
                            </span>

                            <span className={`manager-request-priority priority-${priority.tone}`}>
                                <Icon name="tag" size={14} />
                                {priority.label}
                            </span>

                            <span className="manager-request-created">
                                <Icon name="calendar" size={15} />
                                Créée le {formatDate(request?.created_at)}
                            </span>
                        </div>
                    </div>

                    <div className="manager-request-hero-side">
                        <div className="manager-request-hero-stat">
                            <span className="manager-request-hero-stat-icon">
                                <Icon name="package" size={21} />
                            </span>
                            <strong>{items.length}</strong>
                            <span>Article{items.length > 1 ? "s" : ""}</span>
                        </div>

                        <div className="manager-request-hero-stat">
                            <span className="manager-request-hero-stat-icon">
                                <Icon name="tag" size={21} />
                            </span>
                            <strong>{totalQuantity}</strong>
                            <span>Quantité totale</span>
                        </div>
                    </div>
                </section>

                {/* Actions du Manager */}
                {canProcessRequest && (
                    <section className="manager-request-actions-panel">
                        <div className="manager-request-actions-text">
                            <strong>Traitement de la demande</strong>
                            <span>
                                Vérifiez les informations avant de prendre une décision.
                            </span>
                        </div>

                        <div className="manager-request-actions-buttons">
                            <button
                                type="button"
                                className="manager-request-btn manager-request-btn-revision"
                                onClick={() => {
                                    setActionError("");
                                    setModalType("revision");
                                }}
                                disabled={actionLoading}
                            >
                                <Icon name="edit" size={17} />
                                Demander une révision
                            </button>

                            <button
                                type="button"
                                className="manager-request-btn manager-request-btn-approve"
                                onClick={() => {
                                    setActionError("");
                                    setModalType("approve");
                                }}
                                disabled={actionLoading}
                            >
                                <Icon name="check" size={18} />
                                Approuver la demande
                            </button>
                        </div>
                    </section>
                )}

                {/* Informations générales */}
                <section className="manager-request-card">
                    <SectionHeader
                        icon="file"
                        title="Informations générales"
                        description="Détails et caractéristiques de la demande"
                    />

                    <div className="manager-request-info-grid">
                        <InfoItem
                            icon="tag"
                            label="Référence"
                            value={request?.request_number || `#${request?.id}`}
                        />
                        <InfoItem
                            icon="calendar"
                            label="Date de création"
                            value={formatDate(request?.created_at, true)}
                        />
                        <InfoItem
                            icon="clock"
                            label="Dernière modification"
                            value={formatDate(request?.updated_at, true)}
                        />
                        <InfoItem
                            icon="building"
                            label="Département"
                            value={request?.department_name}
                        />
                    </div>
                </section>

                {/* Demandeur */}
                <section className="manager-request-card">
                    <SectionHeader
                        icon="user"
                        title="Demandeur"
                        description="Informations sur l'employé à l'origine de la demande"
                    />

                    <div className="manager-request-employee">
                        <div className="manager-request-employee-avatar">
                            {getInitials(
                                request?.employee_first_name,
                                request?.employee_last_name
                            )}
                        </div>

                        <div className="manager-request-employee-details">
                            <h3>
                                {getFullName(
                                    request?.employee_first_name,
                                    request?.employee_last_name
                                )}
                            </h3>
                            <span>Demandeur</span>
                        </div>

                        <div className="manager-request-employee-contact">
                            <InfoItem
                                icon="mail"
                                label="Adresse e-mail"
                                value={request?.employee_email}
                            />
                            <InfoItem
                                icon="building"
                                label="Fonction"
                                value={request?.employee_position}
                            />
                        </div>
                    </div>
                </section>

                {/* Articles */}
                <section className="manager-request-card">
                    <SectionHeader
                        icon="package"
                        title="Articles demandés"
                        description="Liste détaillée des ressources demandées"
                        count={items.length}
                    />

                    {items.length === 0 ? (
                        <div className="manager-request-empty">
                            <Icon name="package" size={28} />
                            <strong>Aucun article trouvé</strong>
                            <span>Cette demande ne contient aucun article.</span>
                        </div>
                    ) : (
                        <div className="manager-request-items-list">
                            {items.map((item, index) => {
                                const itemPriority = getPriority(item.priority);

                                return (
                                    <article
                                        className="manager-request-item"
                                        key={item.id || `${item.request_id}-${index}`}
                                    >
                                        <div className="manager-request-item-heading">
                                            <div className="manager-request-item-number">
                                                {String(index + 1).padStart(2, "0")}
                                            </div>

                                            <div className="manager-request-item-title">
                                                <h3>
                                                    {item.resource_name ||
                                                        item.article_name ||
                                                        item.category_name ||
                                                        `Article ${index + 1}`}
                                                </h3>
                                                <span>
                                                    {item.category_name || "Catégorie non précisée"}
                                                </span>
                                            </div>

                                            <span className={`manager-request-priority priority-${itemPriority.tone}`}>
                                                {itemPriority.label}
                                            </span>
                                        </div>

                                        <div className="manager-request-item-details">
                                            <div className="manager-request-item-detail">
                                                <span>Quantité demandée</span>
                                                <strong>{Number(item.quantity) || 0}</strong>
                                            </div>

                                            <div className="manager-request-item-detail">
                                                <span>Ressource</span>
                                                <strong>
                                                    {item.resource_name || item.article_name || "Non précisée"}
                                                </strong>
                                            </div>

                                            <div className="manager-request-item-detail">
                                                <span>Département bénéficiaire</span>
                                                <strong>
                                                    {item.beneficiary_department_name || "Non précisé"}
                                                </strong>
                                            </div>
                                        </div>

                                        <div className="manager-request-item-beneficiaries">
                                            <span className="manager-request-item-label">
                                                Bénéficiaires
                                            </span>
                                            {renderBeneficiaries(item)}
                                        </div>

                                        {item.note && (
                                            <div className="manager-request-item-note">
                                                <span>Note de l'article</span>
                                                <p>{item.note}</p>
                                            </div>
                                        )}
                                    </article>
                                );
                            })}
                        </div>
                    )}
                </section>

                {/* Historique */}
                <section className="manager-request-card">
                    <SectionHeader
                        icon="history"
                        title="Historique de la demande"
                        description="Suivi des changements de statut et des commentaires"
                        count={history.length}
                    />

                    {history.length === 0 ? (
                        <div className="manager-request-empty">
                            <Icon name="history" size={28} />
                            <strong>Aucun historique disponible</strong>
                            <span>Les changements de statut apparaîtront ici.</span>
                        </div>
                    ) : (
                        <div className="manager-request-timeline">
                            {history.map((entry, index) => {
                                const newStatus = getStatus(entry.new_status);
                                const oldStatus = entry.old_status
                                    ? getStatus(entry.old_status)
                                    : null;

                                return (
                                    <div
                                        className="manager-request-timeline-item"
                                        key={entry.id || index}
                                    >
                                        <div className="manager-request-timeline-marker">
                                            <span />
                                        </div>

                                        <div className="manager-request-timeline-content">
                                            <div className="manager-request-timeline-top">
                                                <strong>{newStatus.label}</strong>
                                                <time>{formatDate(entry.created_at, true)}</time>
                                            </div>

                                            <div className="manager-request-timeline-transition">
                                                {oldStatus ? (
                                                    <>
                                                        <span className={`manager-request-status status-${oldStatus.tone}`}>
                                                            {oldStatus.label}
                                                        </span>
                                                        <span className="manager-request-timeline-arrow">→</span>
                                                        <span className={`manager-request-status status-${newStatus.tone}`}>
                                                            {newStatus.label}
                                                        </span>
                                                    </>
                                                ) : (
                                                    <span className={`manager-request-status status-${newStatus.tone}`}>
                                                        {newStatus.label}
                                                    </span>
                                                )}
                                            </div>

                                            <span className="manager-request-timeline-author">
                                                Par{" "}
                                                {getFullName(
                                                    entry.changed_by_first_name,
                                                    entry.changed_by_last_name
                                                )}
                                                {entry.changed_by_role
                                                    ? ` · ${entry.changed_by_role}`
                                                    : ""}
                                            </span>

                                            {entry.comment && (
                                                <div className="manager-request-timeline-comment">
                                                    {entry.comment}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </section>

                <div className="manager-request-footer">
                    <span>
                        Référence de la demande :{" "}
                        <strong>{request?.request_number || `#${request?.id}`}</strong>
                    </span>
                    <span>HA ACHAT · Gestion des ressources</span>
                </div>
            </div>

            {/* Modale de confirmation / révision */}
            {modalType && (
                <div
                    className="manager-request-modal-overlay"
                    onMouseDown={(event) => {
                        if (
                            event.target === event.currentTarget &&
                            !actionLoading
                        ) {
                            setModalType(null);
                        }
                    }}
                >
                    <div
                        className="manager-request-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="manager-request-modal-title"
                    >
                        <button
                            type="button"
                            className="manager-request-modal-close"
                            onClick={() => setModalType(null)}
                            disabled={actionLoading}
                            aria-label="Fermer"
                        >
                            <Icon name="close" size={20} />
                        </button>

                        <div className={`manager-request-modal-icon ${modalType === "approve" ? "is-approve" : "is-revision"}`}>
                            <Icon
                                name={modalType === "approve" ? "check" : "edit"}
                                size={25}
                            />
                        </div>

                        <h2 id="manager-request-modal-title">
                            {modalType === "approve"
                                ? "Confirmer l'approbation"
                                : "Demander une révision"}
                        </h2>

                        <p className="manager-request-modal-description">
                            {modalType === "approve"
                                ? "Vous êtes sur le point d'approuver cette demande. Confirmez-vous cette décision ?"
                                : "Indiquez clairement les corrections attendues par le demandeur."}
                        </p>

                        {modalType === "revision" && (
                            <div className="manager-request-modal-field">
                                <label htmlFor="manager-revision-comment">
                                    Commentaire de révision
                                    <span>*</span>
                                </label>
                                <textarea
                                    id="manager-revision-comment"
                                    value={revisionComment}
                                    onChange={(event) => {
                                        setRevisionComment(event.target.value);
                                        setActionError("");
                                    }}
                                    placeholder="Précisez les informations ou corrections nécessaires..."
                                    maxLength={1000}
                                    rows={5}
                                    disabled={actionLoading}
                                />
                                <div className="manager-request-modal-counter">
                                    {revisionComment.length}/1000 caractères
                                </div>
                            </div>
                        )}

                        {actionError && (
                            <div className="manager-request-modal-error">
                                <Icon name="alert" size={16} />
                                {actionError}
                            </div>
                        )}

                        <div className="manager-request-modal-actions">
                            <button
                                type="button"
                                className="manager-request-btn manager-request-btn-secondary"
                                onClick={() => setModalType(null)}
                                disabled={actionLoading}
                            >
                                Annuler
                            </button>

                            <button
                                type="button"
                                className={`manager-request-btn ${modalType === "approve"
                                    ? "manager-request-btn-approve"
                                    : "manager-request-btn-revision"
                                    }`}
                                onClick={handleAction}
                                disabled={
                                    actionLoading ||
                                    (modalType === "revision" && !revisionComment.trim())
                                }
                            >
                                {actionLoading ? (
                                    <>
                                        <span className="manager-request-button-spinner" />
                                        Traitement...
                                    </>
                                ) : (
                                    <>
                                        <Icon
                                            name={modalType === "approve" ? "check" : "edit"}
                                            size={17}
                                        />
                                        {modalType === "approve"
                                            ? "Confirmer"
                                            : "Envoyer la révision"}
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ManagerRequestDetails;
