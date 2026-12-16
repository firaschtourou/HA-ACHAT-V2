
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
    Search,
    Plus,
    RefreshCw,
    Eye,
    FileText,
    Users,
    CalendarDays,
    CheckCircle2,
    Clock,
    XCircle,
    X,
    ChevronRight,
    ChevronLeft,
    Building2,
    Mail,
    Loader2,
    AlertCircle,
    Send,
    ClipboardList,
    Check,
    Package,
} from "lucide-react";

import responsableAchatService from "../../../services/api/responsableAchat/responsableAchatService";

import "./Consultations.css";

// =====================================================
// HELPERS
// =====================================================

const extractData = (response) => {
    const payload = response?.data ?? response;

    if (Array.isArray(payload)) {
        return payload;
    }

    if (Array.isArray(payload?.data)) {
        return payload.data;
    }

    if (Array.isArray(payload?.consultations)) {
        return payload.consultations;
    }

    if (Array.isArray(payload?.requests)) {
        return payload.requests;
    }

    if (Array.isArray(payload?.suppliers)) {
        return payload.suppliers;
    }

    return [];
};

const extractObject = (response) => {
    const payload = response?.data ?? response;
    return payload?.data ?? payload;
};

const getErrorMessage = (error) => {
    return (
        error?.response?.data?.message ||
        error?.response?.data?.error ||
        error?.message ||
        "Une erreur est survenue. Veuillez réessayer."
    );
};

const getRequestId = (request) => {
    return request?.id ?? request?.request_id;
};

const getSupplierId = (supplier) => {
    return supplier?.id ?? supplier?.supplier_id;
};

const getRequestNumber = (request) => {
    return (
        request?.request_number ||
        request?.requestNumber ||
        request?.reference ||
        `DEM-${getRequestId(request)}`
    );
};

const getRequestTitle = (request) => {
    return (
        request?.title ||
        request?.request_title ||
        request?.description ||
        "Demande sans titre"
    );
};

const getSupplierName = (supplier) => {
    return (
        supplier?.name ||
        supplier?.supplier_name ||
        supplier?.company_name ||
        supplier?.raison_sociale ||
        "Fournisseur sans nom"
    );
};

const formatDate = (date) => {
    if (!date) return "—";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
        return "—";
    }

    return new Intl.DateTimeFormat("fr-FR", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    }).format(parsedDate);
};

const getConsultationStatus = (status) => {
    const value = String(status || "").toUpperCase();

    const statuses = {
        PREPARATION: {
            label: "En préparation",
            className: "preparation",
            icon: Clock,
        },
        EN_PREPARATION: {
            label: "En préparation",
            className: "preparation",
            icon: Clock,
        },
        ENVOYEE: {
            label: "Envoyée",
            className: "sent",
            icon: Send,
        },
        ENVOYE: {
            label: "Envoyée",
            className: "sent",
            icon: Send,
        },
        TERMINEE: {
            label: "Terminée",
            className: "completed",
            icon: CheckCircle2,
        },
        CLOTUREE: {
            label: "Clôturée",
            className: "completed",
            icon: CheckCircle2,
        },
        ANNULEE: {
            label: "Annulée",
            className: "cancelled",
            icon: XCircle,
        },
        ECHEC: {
            label: "Échec",
            className: "failed",
            icon: AlertCircle,
        },
    };

    return statuses[value] || {
        label: status || "Non défini",
        className: "preparation",
        icon: Clock,
    };
};

// =====================================================
// COMPOSANT PRINCIPAL
// =====================================================

const Consultation = () => {
    const navigate = useNavigate();

    // -------------------------------------------------
    // LISTE DES CONSULTATIONS
    // -------------------------------------------------

    const [consultations, setConsultations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const [search, setSearch] = useState("");

    // -------------------------------------------------
    // CRÉATION DE CONSULTATION
    // -------------------------------------------------

    const [showCreateModal, setShowCreateModal] = useState(false);

    const [approvedRequests, setApprovedRequests] = useState([]);
    const [loadingRequests, setLoadingRequests] = useState(false);

    const [selectedRequest, setSelectedRequest] = useState(null);

    const [suppliers, setSuppliers] = useState([]);
    const [loadingSuppliers, setLoadingSuppliers] = useState(false);

    const [selectedSupplierIds, setSelectedSupplierIds] = useState([]);

    const [notes, setNotes] = useState("");

    const [creating, setCreating] = useState(false);

    const [createError, setCreateError] = useState("");
    const [pageError, setPageError] = useState("");

    const [step, setStep] = useState(1);

    // -------------------------------------------------
    // CHARGEMENT DES CONSULTATIONS
    // -------------------------------------------------

    const loadConsultations = useCallback(async (isRefresh = false) => {
        try {
            if (isRefresh) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            setPageError("");

            const response =
                await responsableAchatService.getConsultations();

            setConsultations(extractData(response));
        } catch (error) {
            console.error(
                "[Consultations] Erreur de chargement :",
                error
            );

            setPageError(getErrorMessage(error));
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        loadConsultations();
    }, [loadConsultations]);

    // -------------------------------------------------
    // STATISTIQUES
    // -------------------------------------------------

    const stats = useMemo(() => {
        const total = consultations.length;

        const preparation = consultations.filter((item) => {
            const status = String(item.status || "").toUpperCase();

            return [
                "PREPARATION",
                "EN_PREPARATION",
            ].includes(status);
        }).length;

        const sent = consultations.filter((item) => {
            const status = String(item.status || "").toUpperCase();

            return [
                "ENVOYEE",
                "ENVOYE",
            ].includes(status);
        }).length;

        const completed = consultations.filter((item) => {
            const status = String(item.status || "").toUpperCase();

            return [
                "TERMINEE",
                "CLOTUREE",
            ].includes(status);
        }).length;

        return {
            total,
            preparation,
            sent,
            completed,
        };
    }, [consultations]);

    // -------------------------------------------------
    // RECHERCHE
    // -------------------------------------------------

    const filteredConsultations = useMemo(() => {
        const query = search.trim().toLowerCase();

        if (!query) return consultations;

        return consultations.filter((item) => {
            const values = [
                item.consultation_number,
                item.consultationNumber,
                item.request_number,
                item.requestNumber,
                item.request_title,
                item.requestTitle,
                item.status,
            ];

            return values.some((value) =>
                String(value || "").toLowerCase().includes(query)
            );
        });
    }, [consultations, search]);

    // -------------------------------------------------
    // OUVRIR LA CRÉATION
    // -------------------------------------------------

    const openCreateModal = async () => {
        setShowCreateModal(true);

        setStep(1);
        setSelectedRequest(null);
        setSuppliers([]);
        setSelectedSupplierIds([]);
        setNotes("");
        setCreateError("");

        try {
            setLoadingRequests(true);

            const response =
                await responsableAchatService.getApprovedRequests();

            setApprovedRequests(extractData(response));
        } catch (error) {
            console.error(
                "[Consultations] Erreur demandes approuvées :",
                error
            );

            setCreateError(getErrorMessage(error));
        } finally {
            setLoadingRequests(false);
        }
    };

    // -------------------------------------------------
    // FERMER LA CRÉATION
    // -------------------------------------------------

    const closeCreateModal = () => {
        if (creating) return;

        setShowCreateModal(false);

        setStep(1);
        setSelectedRequest(null);
        setSuppliers([]);
        setSelectedSupplierIds([]);
        setNotes("");
        setCreateError("");
    };

    // -------------------------------------------------
    // SÉLECTIONNER UNE DEMANDE
    // -------------------------------------------------

    const handleSelectRequest = async (request) => {
        const requestId = getRequestId(request);

        if (!requestId) {
            setCreateError(
                "L'identifiant de cette demande est introuvable."
            );
            return;
        }

        setSelectedRequest(request);
        setSuppliers([]);
        setSelectedSupplierIds([]);
        setCreateError("");

        try {
            setLoadingSuppliers(true);

            const response =
                await responsableAchatService.getActiveSuppliers({
                    requestId,
                });

            setSuppliers(extractData(response));

            setStep(2);
        } catch (error) {
            console.error(
                "[Consultations] Erreur fournisseurs compatibles :",
                error
            );

            setCreateError(getErrorMessage(error));
        } finally {
            setLoadingSuppliers(false);
        }
    };

    // -------------------------------------------------
    // SÉLECTION DES FOURNISSEURS
    // -------------------------------------------------

    const toggleSupplier = (supplier) => {
        const supplierId = getSupplierId(supplier);

        if (!supplierId) return;

        setSelectedSupplierIds((previous) => {
            const alreadySelected = previous.includes(
                Number(supplierId)
            );

            if (alreadySelected) {
                return previous.filter(
                    (id) => id !== Number(supplierId)
                );
            }

            return [...previous, Number(supplierId)];
        });
    };

    const selectAllSuppliers = () => {
        const validIds = suppliers
            .map(getSupplierId)
            .filter(Boolean)
            .map(Number);

        if (selectedSupplierIds.length === validIds.length) {
            setSelectedSupplierIds([]);
        } else {
            setSelectedSupplierIds(validIds);
        }
    };

    // -------------------------------------------------
    // CRÉER LA CONSULTATION
    // -------------------------------------------------

    const handleCreateConsultation = async () => {
        if (!selectedRequest) {
            setCreateError("Veuillez sélectionner une demande.");
            return;
        }

        if (selectedSupplierIds.length === 0) {
            setCreateError(
                "Veuillez sélectionner au moins un fournisseur."
            );
            return;
        }

        const requestId = getRequestId(selectedRequest);

        const payload = {
            requestId: Number(requestId),
            supplierIds: selectedSupplierIds.map(Number),
            notes: notes.trim(),
        };

        try {
            setCreating(true);
            setCreateError("");

            const response =
                await responsableAchatService.createConsultation(
                    payload
                );

            const result = extractObject(response);

            const consultation =
                result?.consultation ||
                result;

            const consultationId =
                consultation?.id ??
                consultation?.consultation_id ??
                result?.id ??
                result?.consultationId;

            if (!consultationId) {
                await loadConsultations(true);
                closeCreateModal();

                setPageError(
                    "La consultation a été créée, mais son identifiant n'a pas été retourné. Actualisez la liste pour la retrouver."
                );

                return;
            }

            setShowCreateModal(false);

            await loadConsultations(true);

            navigate(`/purchase/consultations/${consultationId}`);
        } catch (error) {
            console.error(
                "[Consultations] Erreur de création :",
                error
            );

            setCreateError(getErrorMessage(error));
        } finally {
            setCreating(false);
        }
    };

    // -------------------------------------------------
    // DÉTAILS D'UNE CONSULTATION
    // -------------------------------------------------

    const openConsultationDetails = (consultation) => {
        const id =
            consultation.id ??
            consultation.consultation_id;

        if (!id) return;

        navigate(`/purchase/consultations/${id}`);
    };

    // =================================================
    // RENDU
    // =================================================

    return (
        <div className="consultation-page">

            {/* =========================================
                HEADER
            ========================================= */}

            <div className="consultation-header">

                <div className="consultation-header-content">

                    <div className="consultation-title-area">
                        <div className="consultation-title-icon">
                            <FileText size={25} />
                        </div>

                        <div>
                            <h1>Consultations fournisseurs</h1>

                            <p>
                                Gérez vos consultations et vos demandes
                                de devis auprès des fournisseurs.
                            </p>
                        </div>
                    </div>

                    <div className="consultation-header-actions">

                        <button
                            type="button"
                            className="consultation-refresh-btn"
                            onClick={() => loadConsultations(true)}
                            disabled={refreshing}
                        >
                            <RefreshCw
                                size={17}
                                className={refreshing ? "spin" : ""}
                            />

                            Actualiser
                        </button>

                        <button
                            type="button"
                            className="consultation-create-btn"
                            onClick={openCreateModal}
                        >
                            <Plus size={19} />
                            Nouvelle consultation
                        </button>

                    </div>
                </div>
            </div>

            {/* =========================================
                ERREUR GLOBALE
            ========================================= */}

            {pageError && (
                <div className="consultation-alert consultation-alert-error">
                    <AlertCircle size={19} />

                    <span>{pageError}</span>

                    <button
                        type="button"
                        onClick={() => setPageError("")}
                        aria-label="Fermer"
                    >
                        <X size={17} />
                    </button>
                </div>
            )}

            {/* =========================================
                STATISTIQUES
            ========================================= */}

            <div className="consultation-stats">

                <div className="consultation-stat-card">
                    <div className="consultation-stat-icon orange">
                        <FileText size={22} />
                    </div>

                    <div>
                        <span>Total consultations</span>
                        <strong>{stats.total}</strong>
                    </div>
                </div>

                <div className="consultation-stat-card">
                    <div className="consultation-stat-icon blue">
                        <Clock size={22} />
                    </div>

                    <div>
                        <span>En préparation</span>
                        <strong>{stats.preparation}</strong>
                    </div>
                </div>

                <div className="consultation-stat-card">
                    <div className="consultation-stat-icon green">
                        <Send size={22} />
                    </div>

                    <div>
                        <span>Envoyées</span>
                        <strong>{stats.sent}</strong>
                    </div>
                </div>

                <div className="consultation-stat-card">
                    <div className="consultation-stat-icon purple">
                        <CheckCircle2 size={22} />
                    </div>

                    <div>
                        <span>Terminées</span>
                        <strong>{stats.completed}</strong>
                    </div>
                </div>

            </div>

            {/* =========================================
                TABLEAU DES CONSULTATIONS
            ========================================= */}

            <div className="consultation-content-card">

                <div className="consultation-content-header">

                    <div>
                        <h2>Liste des consultations</h2>

                        <p>
                            Retrouvez et suivez toutes vos consultations
                            fournisseurs.
                        </p>
                    </div>

                    <div className="consultation-search">

                        <Search size={18} />

                        <input
                            type="text"
                            placeholder="Rechercher une consultation..."
                            value={search}
                            onChange={(event) =>
                                setSearch(event.target.value)
                            }
                        />

                        {search && (
                            <button
                                type="button"
                                onClick={() => setSearch("")}
                                aria-label="Effacer la recherche"
                            >
                                <X size={15} />
                            </button>
                        )}

                    </div>
                </div>

                {loading ? (

                    <div className="consultation-loading">
                        <Loader2 size={32} className="spin" />

                        <span>
                            Chargement des consultations...
                        </span>
                    </div>

                ) : filteredConsultations.length === 0 ? (

                    <div className="consultation-empty">

                        <div className="consultation-empty-icon">
                            <ClipboardList size={35} />
                        </div>

                        <h3>
                            {search
                                ? "Aucun résultat trouvé"
                                : "Aucune consultation pour le moment"}
                        </h3>

                        <p>
                            {search
                                ? "Aucune consultation ne correspond à votre recherche."
                                : "Commencez par créer une consultation à partir d'une demande approuvée."}
                        </p>

                        {!search && (
                            <button
                                type="button"
                                className="consultation-create-btn"
                                onClick={openCreateModal}
                            >
                                <Plus size={18} />
                                Créer une consultation
                            </button>
                        )}

                    </div>

                ) : (

                    <div className="consultation-table-wrapper">

                        <table className="consultation-table">

                            <thead>
                                <tr>
                                    <th>Référence</th>
                                    <th>Demande associée</th>
                                    <th>Fournisseurs</th>
                                    <th>Date de création</th>
                                    <th>Statut</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>

                            <tbody>

                                {filteredConsultations.map((item) => {
                                    const status = getConsultationStatus(
                                        item.status
                                    );

                                    const StatusIcon = status.icon;

                                    const supplierCount =
                                        item.supplier_count ??
                                        item.suppliers_count ??
                                        item.total_suppliers ??
                                        item.suppliers?.length ??
                                        0;

                                    return (
                                        <tr
                                            key={
                                                item.id ??
                                                item.consultation_id
                                            }
                                        >
                                            <td>
                                                <div className="consultation-reference">
                                                    <div className="consultation-reference-icon">
                                                        <FileText size={17} />
                                                    </div>

                                                    <strong>
                                                        {item.consultation_number ||
                                                            item.consultationNumber ||
                                                            `CONS-${item.id}`}
                                                    </strong>
                                                </div>
                                            </td>

                                            <td>
                                                <div className="consultation-request-info">
                                                    <strong>
                                                        {item.request_number ||
                                                            item.requestNumber ||
                                                            "Demande"}
                                                    </strong>

                                                    <span>
                                                        {item.request_title ||
                                                            item.requestTitle ||
                                                            item.title ||
                                                            "—"}
                                                    </span>
                                                </div>
                                            </td>

                                            <td>
                                                <div className="consultation-supplier-count">
                                                    <Users size={17} />

                                                    <span>
                                                        {supplierCount} fournisseur(s)
                                                    </span>
                                                </div>
                                            </td>

                                            <td>
                                                <div className="consultation-date">
                                                    <CalendarDays size={16} />

                                                    {formatDate(
                                                        item.created_at ||
                                                        item.createdAt
                                                    )}
                                                </div>
                                            </td>

                                            <td>
                                                <span
                                                    className={`consultation-status ${status.className}`}
                                                >
                                                    <StatusIcon size={14} />

                                                    {status.label}
                                                </span>
                                            </td>

                                            <td>
                                                <button
                                                    type="button"
                                                    className="consultation-details-btn"
                                                    onClick={() =>
                                                        openConsultationDetails(item)
                                                    }
                                                >
                                                    <Eye size={16} />

                                                    Détails

                                                    <ChevronRight size={15} />
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}

                            </tbody>

                        </table>

                    </div>

                )}

                <div className="consultation-table-footer">
                    <span>
                        {filteredConsultations.length} consultation(s)
                        affichée(s)
                    </span>
                </div>

            </div>

            {/* =========================================
                MODAL DE CRÉATION
            ========================================= */}

            {showCreateModal && (

                <div
                    className="consultation-modal-overlay"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            closeCreateModal();
                        }
                    }}
                >

                    <div className="consultation-create-modal">

                        {/* MODAL HEADER */}

                        <div className="consultation-modal-header">

                            <div className="consultation-modal-heading">

                                <div className="consultation-modal-icon">
                                    <Plus size={22} />
                                </div>

                                <div>
                                    <h2>Nouvelle consultation</h2>

                                    <p>
                                        Créez une consultation à partir
                                        d'une demande approuvée.
                                    </p>
                                </div>

                            </div>

                            <button
                                type="button"
                                className="consultation-modal-close"
                                onClick={closeCreateModal}
                                disabled={creating}
                                aria-label="Fermer"
                            >
                                <X size={21} />
                            </button>

                        </div>

                        {/* PROGRESSION */}

                        <div className="consultation-steps">

                            <div
                                className={`consultation-step ${
                                    step >= 1 ? "active" : ""
                                }`}
                            >
                                <div className="consultation-step-number">
                                    {step > 1 ? <Check size={16} /> : "1"}
                                </div>

                                <span>Demande</span>
                            </div>

                            <div className="consultation-step-line" />

                            <div
                                className={`consultation-step ${
                                    step >= 2 ? "active" : ""
                                }`}
                            >
                                <div className="consultation-step-number">
                                    2
                                </div>

                                <span>Fournisseurs</span>
                            </div>

                        </div>

                        {/* MODAL BODY */}

                        <div className="consultation-modal-body">

                            {createError && (
                                <div className="consultation-alert consultation-alert-error">
                                    <AlertCircle size={18} />

                                    <span>{createError}</span>

                                    <button
                                        type="button"
                                        onClick={() => setCreateError("")}
                                    >
                                        <X size={16} />
                                    </button>
                                </div>
                            )}

                            {/* =================================
                                ÉTAPE 1 : DEMANDES APPROUVÉES
                            ================================= */}

                            {step === 1 && (

                                <div className="consultation-request-step">

                                    <div className="consultation-section-heading">
                                        <div>
                                            <h3>
                                                Sélectionner une demande
                                            </h3>

                                            <p>
                                                Choisissez la demande pour
                                                laquelle vous souhaitez
                                                consulter les fournisseurs.
                                            </p>
                                        </div>

                                        <span className="consultation-count-badge">
                                            {approvedRequests.length} demande(s)
                                        </span>
                                    </div>

                                    {loadingRequests ? (

                                        <div className="consultation-modal-loading">
                                            <Loader2
                                                size={29}
                                                className="spin"
                                            />

                                            <span>
                                                Chargement des demandes approuvées...
                                            </span>
                                        </div>

                                    ) : approvedRequests.length === 0 ? (

                                        <div className="consultation-modal-empty">
                                            <ClipboardList size={35} />

                                            <h3>
                                                Aucune demande approuvée
                                            </h3>

                                            <p>
                                                Il n'existe actuellement aucune
                                                demande disponible pour créer
                                                une consultation.
                                            </p>

                                            <button
                                                type="button"
                                                className="consultation-secondary-btn"
                                                onClick={openCreateModal}
                                            >
                                                <RefreshCw size={16} />
                                                Actualiser
                                            </button>
                                        </div>

                                    ) : (

                                        <div className="consultation-request-list">

                                            {approvedRequests.map((request) => {
                                                const requestId =
                                                    getRequestId(request);

                                                const selected =
                                                    Number(
                                                        getRequestId(selectedRequest)
                                                    ) === Number(requestId);

                                                const itemsCount =
                                                    request.items_count ??
                                                    request.itemsCount ??
                                                    request.items?.length ??
                                                    0;

                                                return (
                                                    <button
                                                        type="button"
                                                        key={requestId}
                                                        className={`consultation-request-card ${
                                                            selected ? "selected" : ""
                                                        }`}
                                                        onClick={() =>
                                                            handleSelectRequest(request)
                                                        }
                                                        disabled={loadingSuppliers}
                                                    >

                                                        <div className="consultation-request-card-icon">
                                                            <FileText size={21} />
                                                        </div>

                                                        <div className="consultation-request-card-content">

                                                            <div className="consultation-request-card-top">
                                                                <strong>
                                                                    {getRequestNumber(request)}
                                                                </strong>

                                                                <span className="consultation-approved-badge">
                                                                    <CheckCircle2 size={13} />
                                                                    Approuvée
                                                                </span>
                                                            </div>

                                                            <h4>
                                                                {getRequestTitle(request)}
                                                            </h4>

                                                            <div className="consultation-request-meta">

                                                                {request.department_name && (
                                                                    <span>
                                                                        <Building2 size={14} />
                                                                        {request.department_name}
                                                                    </span>
                                                                )}

                                                                <span>
                                                                    <Package size={14} />
                                                                    {itemsCount} article(s)
                                                                </span>

                                                                {(request.created_at ||
                                                                    request.createdAt) && (
                                                                    <span>
                                                                        <CalendarDays size={14} />
                                                                        {formatDate(
                                                                            request.created_at ||
                                                                            request.createdAt
                                                                        )}
                                                                    </span>
                                                                )}

                                                            </div>

                                                        </div>

                                                        <div className="consultation-request-card-action">
                                                            {loadingSuppliers &&
                                                            selected ? (
                                                                <Loader2
                                                                    size={20}
                                                                    className="spin"
                                                                />
                                                            ) : (
                                                                <ChevronRight size={21} />
                                                            )}
                                                        </div>

                                                    </button>
                                                );
                                            })}

                                        </div>

                                    )}

                                </div>

                            )}

                            {/* =================================
                                ÉTAPE 2 : FOURNISSEURS
                            ================================= */}

                            {step === 2 && (

                                <div className="consultation-supplier-step">

                                    <div className="consultation-selected-request">

                                        <div className="consultation-selected-request-icon">
                                            <FileText size={20} />
                                        </div>

                                        <div>
                                            <span>Demande sélectionnée</span>

                                            <strong>
                                                {getRequestNumber(selectedRequest)}
                                            </strong>

                                            <p>
                                                {getRequestTitle(selectedRequest)}
                                            </p>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => {
                                                setStep(1);
                                                setCreateError("");
                                            }}
                                            disabled={creating}
                                        >
                                            Modifier
                                        </button>

                                    </div>

                                    <div className="consultation-section-heading">

                                        <div>
                                            <h3>
                                                Choisir les fournisseurs
                                            </h3>

                                            <p>
                                                Seuls les fournisseurs actifs
                                                compatibles avec les articles
                                                de cette demande sont affichés.
                                            </p>
                                        </div>

                                        <span className="consultation-count-badge">
                                            {suppliers.length} fournisseur(s)
                                        </span>

                                    </div>

                                    {loadingSuppliers ? (

                                        <div className="consultation-modal-loading">
                                            <Loader2
                                                size={29}
                                                className="spin"
                                            />

                                            <span>
                                                Chargement des fournisseurs...
                                            </span>
                                        </div>

                                    ) : suppliers.length === 0 ? (

                                        <div className="consultation-modal-empty">
                                            <Users size={35} />

                                            <h3>
                                                Aucun fournisseur compatible
                                            </h3>

                                            <p>
                                                Aucun fournisseur actif avec
                                                une adresse e-mail valide
                                                n'est disponible pour les
                                                catégories de cette demande.
                                            </p>

                                        </div>

                                    ) : (

                                        <>

                                            <div className="consultation-supplier-toolbar">

                                                <span>
                                                    {selectedSupplierIds.length}
                                                    {" "}sélectionné(s)
                                                </span>

                                                <button
                                                    type="button"
                                                    onClick={selectAllSuppliers}
                                                >
                                                    {selectedSupplierIds.length ===
                                                    suppliers.filter(getSupplierId).length
                                                        ? "Tout désélectionner"
                                                        : "Tout sélectionner"}
                                                </button>

                                            </div>

                                            <div className="consultation-supplier-list">

                                                {suppliers.map((supplier) => {
                                                    const supplierId =
                                                        getSupplierId(supplier);

                                                    const selected =
                                                        selectedSupplierIds.includes(
                                                            Number(supplierId)
                                                        );

                                                    const supplierEmail =
                                                        supplier.email ||
                                                        supplier.email_address ||
                                                        supplier.contact_email ||
                                                        "";

                                                    return (
                                                        <button
                                                            type="button"
                                                            key={supplierId}
                                                            className={`consultation-supplier-card ${
                                                                selected ? "selected" : ""
                                                            }`}
                                                            onClick={() =>
                                                                toggleSupplier(supplier)
                                                            }
                                                        >

                                                            <div className="consultation-supplier-checkbox">
                                                                {selected && (
                                                                    <Check size={15} />
                                                                )}
                                                            </div>

                                                            <div className="consultation-supplier-icon">
                                                                <Building2 size={21} />
                                                            </div>

                                                            <div className="consultation-supplier-info">

                                                                <strong>
                                                                    {getSupplierName(supplier)}
                                                                </strong>

                                                                <span>
                                                                    <Mail size={14} />
                                                                    {supplierEmail || "Email non renseigné"}
                                                                </span>

                                                                {supplier.phone && (
                                                                    <small>
                                                                        {supplier.phone}
                                                                    </small>
                                                                )}

                                                            </div>

                                                            <div className="consultation-supplier-selection">
                                                                {selected
                                                                    ? "Sélectionné"
                                                                    : "Sélectionner"}
                                                            </div>

                                                        </button>
                                                    );
                                                })}

                                            </div>

                                        </>

                                    )}

                                    {/* NOTES */}

                                    <div className="consultation-notes-field">

                                        <label htmlFor="consultation-notes">
                                            Notes complémentaires
                                            <span>Facultatif</span>
                                        </label>

                                        <textarea
                                            id="consultation-notes"
                                            value={notes}
                                            onChange={(event) =>
                                                setNotes(
                                                    event.target.value.slice(0, 5000)
                                                )
                                            }
                                            placeholder="Ajoutez des précisions concernant votre demande de devis..."
                                            rows={4}
                                            maxLength={5000}
                                        />

                                        <small>
                                            {notes.length}/5000 caractères
                                        </small>

                                    </div>

                                </div>

                            )}

                        </div>

                        {/* MODAL FOOTER */}

                        <div className="consultation-modal-footer">

                            {step === 1 ? (

                                <button
                                    type="button"
                                    className="consultation-secondary-btn"
                                    onClick={closeCreateModal}
                                    disabled={creating}
                                >
                                    Annuler
                                </button>

                            ) : (

                                <button
                                    type="button"
                                    className="consultation-secondary-btn"
                                    onClick={() => {
                                        setStep(1);
                                        setCreateError("");
                                    }}
                                    disabled={creating}
                                >
                                    <ChevronLeft size={17} />
                                    Retour
                                </button>

                            )}

                            {step === 2 && (

                                <button
                                    type="button"
                                    className="consultation-create-btn"
                                    onClick={handleCreateConsultation}
                                    disabled={
                                        creating ||
                                        loadingSuppliers ||
                                        suppliers.length === 0 ||
                                        selectedSupplierIds.length === 0
                                    }
                                >

                                    {creating ? (
                                        <>
                                            <Loader2
                                                size={18}
                                                className="spin"
                                            />

                                            Création en cours...
                                        </>
                                    ) : (
                                        <>
                                            <CheckCircle2 size={18} />

                                            Créer la consultation
                                        </>
                                    )}

                                </button>

                            )}

                        </div>

                    </div>

                </div>

            )}

        </div>
    );
};

export default Consultation;
