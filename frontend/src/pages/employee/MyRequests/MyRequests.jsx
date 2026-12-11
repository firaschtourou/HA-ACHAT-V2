
import React, {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState
} from "react";

import { useNavigate } from "react-router-dom";

import {
    FiSearch,
    FiRefreshCw,
    FiEye,
    FiFileText,
    FiCalendar,
    FiPackage,
    FiChevronLeft,
    FiChevronRight,
    FiAlertCircle,
    FiInbox,
    FiFilter,
    FiX
} from "react-icons/fi";

import employeeRequestService from "../../../services/api/employee/employeeRequestService";

import "./MyRequests.css";

/* -------------------------------------------------------------------------- */
/* Configuration                                                              */
/* -------------------------------------------------------------------------- */

const PAGE_SIZE = 10;

const STATUS_OPTIONS = [
    { value: "ALL", label: "Tous les statuts" },
    { value: "EN_ATTENTE", label: "En attente" },
    { value: "EN_REVISION", label: "En révision" },
    { value: "CORRIGER", label: "À corriger" },
    { value: "APPROUVEE", label: "Approuvée" },
    { value: "EN_DEVIS", label: "En devis" },
    { value: "DEVIS_RECU", label: "Devis reçu" }
];

const STATUS_CONFIG = {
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
    APPROUVEE: {
        label: "Approuvée",
        className: "approved"
    },
    EN_DEVIS: {
        label: "En devis",
        className: "quotation"
    },
    DEVIS_RECU: {
        label: "Devis reçu",
        className: "received"
    }
};

const PRIORITY_CONFIG = {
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

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

const formatDate = dateValue => {
    if (!dateValue) return "Date indisponible";

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
        return "Date indisponible";
    }

    return new Intl.DateTimeFormat("fr-FR", {
        day: "2-digit",
        month: "long",
        year: "numeric"
    }).format(date);
};

const normalizeText = value =>
    String(value || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();

const getStatusConfig = status => {
    const normalizedStatus = String(status || "").toUpperCase();

    return STATUS_CONFIG[normalizedStatus] || {
        label: normalizedStatus || "Non défini",
        className: "unknown"
    };
};

const getPriorityConfig = priority => {
    const normalizedPriority = String(priority || "").toUpperCase();

    return PRIORITY_CONFIG[normalizedPriority] || {
        label: normalizedPriority || "Non définie",
        className: "unknown"
    };
};

/* -------------------------------------------------------------------------- */
/* Component                                                                  */
/* -------------------------------------------------------------------------- */

const MyRequests = () => {
    const navigate = useNavigate();

    const [requests, setRequests] = useState([]);
    const [pagination, setPagination] = useState({
        page: 1,
        limit: PAGE_SIZE,
        total: 0,
        totalPages: 1
    });

    const [statusFilter, setStatusFilter] = useState("ALL");
    const [searchTerm, setSearchTerm] = useState("");

    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [pageError, setPageError] = useState("");

    // Empêche une ancienne réponse de remplacer les données récentes.
    const requestVersionRef = useRef(0);

    /* ---------------------------------------------------------------------- */
    /* Chargement des demandes                                                */
    /* ---------------------------------------------------------------------- */

    const loadRequests = useCallback(async ({
        page = 1,
        status = statusFilter,
        silent = false
    } = {}) => {
        const currentVersion = ++requestVersionRef.current;

        if (silent) {
            setIsRefreshing(true);
        } else {
            setIsLoading(true);
        }

        setPageError("");

        try {
            const result = await employeeRequestService.getMyRequests({
                page,
                limit: PAGE_SIZE,
                status
            });

            // Ignore les réponses devenues obsolètes.
            if (requestVersionRef.current !== currentVersion) {
                return;
            }

            const receivedRequests = Array.isArray(result?.items)
                ? result.items
                : [];

            const receivedPagination = result?.pagination || {};

            setRequests(receivedRequests);

            setPagination({
                page: Number(receivedPagination.page) || page,
                limit: Number(receivedPagination.limit) || PAGE_SIZE,
                total: Number(receivedPagination.total) || 0,
                totalPages: Math.max(
                    1,
                    Number(receivedPagination.totalPages) || 1
                )
            });
        } catch (error) {
            if (requestVersionRef.current !== currentVersion) {
                return;
            }

            console.error(
                "Erreur chargement des demandes :",
                error
            );

            setPageError(
                error.response?.data?.message ||
                "Impossible de récupérer vos demandes. Veuillez réessayer."
            );
        } finally {
            if (requestVersionRef.current === currentVersion) {
                setIsLoading(false);
                setIsRefreshing(false);
            }
        }
    }, [statusFilter]);

    useEffect(() => {
        loadRequests({
            page: 1,
            status: statusFilter
        });

        return () => {
            requestVersionRef.current += 1;
        };
    }, [loadRequests, statusFilter]);

    /* ---------------------------------------------------------------------- */
    /* Recherche locale                                                       */
    /* ---------------------------------------------------------------------- */

    const filteredRequests = useMemo(() => {
        const search = normalizeText(searchTerm);

        if (!search) return requests;

        return requests.filter(request => {
            const searchableValues = [
                request.request_number,
                request.title,
                request.status,
                request.priority,
                request.id
            ];

            return searchableValues.some(value =>
                normalizeText(value).includes(search)
            );
        });
    }, [requests, searchTerm]);

    /* ---------------------------------------------------------------------- */
    /* Pagination                                                             */
    /* ---------------------------------------------------------------------- */

    const handlePageChange = page => {
        if (
            page < 1 ||
            page > pagination.totalPages ||
            page === pagination.page ||
            isLoading
        ) {
            return;
        }

        loadRequests({
            page,
            status: statusFilter
        });
    };

    const handleStatusChange = event => {
        setStatusFilter(event.target.value);
        setSearchTerm("");
    };

    /* ---------------------------------------------------------------------- */
    /* Navigation                                                             */
    /* ---------------------------------------------------------------------- */

    const handleViewDetails = request => {
        if (!request?.id) return;

        navigate(`/employee/requests/${request.id}`);
    };

    /* ---------------------------------------------------------------------- */
    /* Actualisation                                                          */
    /* ---------------------------------------------------------------------- */

    const handleRefresh = () => {
        loadRequests({
            page: pagination.page,
            status: statusFilter,
            silent: true
        });
    };

    /* ---------------------------------------------------------------------- */
    /* Rendu                                                                  */
    /* ---------------------------------------------------------------------- */

    return (
        <div className="employee-my-requests">

            {/* En-tête */}
            <div className="my-requests-heading">
                <div className="my-requests-heading-content">
                    <span className="my-requests-eyebrow">
                        ESPACE EMPLOYÉ
                    </span>

                    <h2>Mes demandes</h2>

                    <p>
                        Consultez, recherchez et suivez l'évolution
                        de vos demandes d'achat.
                    </p>
                </div>

                <button
                    type="button"
                    className="my-requests-refresh"
                    onClick={handleRefresh}
                    disabled={isLoading || isRefreshing}
                >
                    <FiRefreshCw
                        className={
                            isRefreshing ? "refresh-spinning" : ""
                        }
                    />
                    Actualiser
                </button>
            </div>

            {/* Indicateurs */}
            <div className="my-requests-overview">
                <div className="my-requests-overview-card">
                    <div className="overview-icon orange">
                        <FiFileText />
                    </div>

                    <div>
                        <span>Total des demandes</span>
                        <strong>{pagination.total}</strong>
                    </div>
                </div>

                <div className="my-requests-overview-card">
                    <div className="overview-icon blue">
                        <FiInbox />
                    </div>

                    <div>
                        <span>Résultats affichés</span>
                        <strong>{requests.length}</strong>
                    </div>
                </div>

                <div className="my-requests-overview-card">
                    <div className="overview-icon green">
                        <FiCalendar />
                    </div>

                    <div>
                        <span>Page actuelle</span>
                        <strong>
                            {pagination.page} / {pagination.totalPages}
                        </strong>
                    </div>
                </div>
            </div>

            {/* Erreur */}
            {pageError && (
                <div className="my-requests-alert" role="alert">
                    <FiAlertCircle />

                    <span>{pageError}</span>

                    <button
                        type="button"
                        onClick={() =>
                            loadRequests({
                                page: pagination.page,
                                status: statusFilter
                            })
                        }
                    >
                        Réessayer
                    </button>
                </div>
            )}

            {/* Barre de recherche et filtres */}
            <section className="my-requests-toolbar">
                <div className="my-requests-toolbar-heading">
                    <div>
                        <h3>Liste des demandes</h3>
                        <p>
                            Retrouvez facilement vos demandes d'achat.
                        </p>
                    </div>

                    <span className="my-requests-total">
                        {pagination.total} demande(s)
                    </span>
                </div>

                <div className="my-requests-filters">
                    <div className="my-requests-search">
                        <FiSearch />

                        <input
                            type="search"
                            value={searchTerm}
                            onChange={event =>
                                setSearchTerm(event.target.value)
                            }
                            placeholder="Rechercher par référence ou titre..."
                            disabled={isLoading}
                            aria-label="Rechercher une demande"
                        />

                        {searchTerm && (
                            <button
                                type="button"
                                onClick={() => setSearchTerm("")}
                                aria-label="Effacer la recherche"
                            >
                                <FiX />
                            </button>
                        )}
                    </div>

                    <div className="my-requests-status-filter">
                        <FiFilter />

                        <select
                            value={statusFilter}
                            onChange={handleStatusChange}
                            disabled={isLoading}
                            aria-label="Filtrer par statut"
                        >
                            {STATUS_OPTIONS.map(option => (
                                <option
                                    key={option.value}
                                    value={option.value}
                                >
                                    {option.label}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>
            </section>

            {/* Tableau des demandes */}
            <section className="my-requests-list-section">

                {isLoading ? (
                    <div className="my-requests-loading">
                        <FiRefreshCw className="loading-spinner" />

                        <strong>Chargement de vos demandes...</strong>

                        <span>
                            Veuillez patienter quelques instants.
                        </span>
                    </div>
                ) : filteredRequests.length === 0 ? (
                    <div className="my-requests-empty">
                        <div className="empty-icon">
                            {searchTerm ? <FiSearch /> : <FiInbox />}
                        </div>

                        <h3>
                            {searchTerm
                                ? "Aucun résultat trouvé"
                                : "Aucune demande disponible"}
                        </h3>

                        <p>
                            {searchTerm
                                ? "Essayez avec un autre terme de recherche."
                                : statusFilter !== "ALL"
                                ? "Aucune demande ne correspond à ce statut."
                                : "Vous n'avez pas encore créé de demande d'achat."}
                        </p>

                        {searchTerm && (
                            <button
                                type="button"
                                onClick={() => setSearchTerm("")}
                            >
                                Effacer la recherche
                            </button>
                        )}
                    </div>
                ) : (
                    <>
                        <div className="my-requests-table-wrapper">
                            <table className="my-requests-table">
                                <thead>
                                    <tr>
                                        <th>Référence</th>
                                        <th>Demande</th>
                                        <th>Priorité</th>
                                        <th>Statut</th>
                                        <th>Date de création</th>
                                        <th className="actions-column">
                                            Action
                                        </th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {filteredRequests.map(request => {
                                        const status = getStatusConfig(
                                            request.status
                                        );

                                        const priority = getPriorityConfig(
                                            request.priority
                                        );

                                        return (
                                            <tr key={request.id}>
                                                <td>
                                                    <span className="request-reference">
                                                        {request.request_number ||
                                                            `#${request.id}`}
                                                    </span>
                                                </td>

                                                <td>
                                                    <div className="request-title-cell">
                                                        <div className="request-title-icon">
                                                            <FiPackage />
                                                        </div>

                                                        <div>
                                                            <strong>
                                                                {request.title ||
                                                                    "Demande sans titre"}
                                                            </strong>

                                                            <small>
                                                                Demande d'achat
                                                            </small>
                                                        </div>
                                                    </div>
                                                </td>

                                                <td>
                                                    <span
                                                        className={`request-priority ${priority.className}`}
                                                    >
                                                        <span className="priority-dot" />
                                                        {priority.label}
                                                    </span>
                                                </td>

                                                <td>
                                                    <span
                                                        className={`request-status ${status.className}`}
                                                    >
                                                        {status.label}
                                                    </span>
                                                </td>

                                                <td>
                                                    <span className="request-date">
                                                        <FiCalendar />
                                                        {formatDate(
                                                            request.created_at
                                                        )}
                                                    </span>
                                                </td>

                                                <td>
                                                    <button
                                                        type="button"
                                                        className="request-view-button"
                                                        onClick={() =>
                                                            handleViewDetails(request)
                                                        }
                                                        disabled={!request.id}
                                                        title="Consulter les détails"
                                                    >
                                                        <FiEye />
                                                        Détails
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {/* Pagination */}
                        <div className="my-requests-pagination">
                            <span className="pagination-info">
                                Page {pagination.page} sur{" "}
                                {pagination.totalPages}
                                {" · "}
                                {pagination.total} demande(s)
                                {searchTerm && (
                                    <> · {filteredRequests.length} résultat(s) sur cette page</>
                                )}
                            </span>

                            <div className="pagination-controls">
                                <button
                                    type="button"
                                    onClick={() =>
                                        handlePageChange(pagination.page - 1)
                                    }
                                    disabled={
                                        pagination.page <= 1 ||
                                        isLoading
                                    }
                                    aria-label="Page précédente"
                                >
                                    <FiChevronLeft />
                                    Précédent
                                </button>

                                <span className="pagination-current">
                                    {pagination.page}
                                </span>

                                <button
                                    type="button"
                                    onClick={() =>
                                        handlePageChange(pagination.page + 1)
                                    }
                                    disabled={
                                        pagination.page >= pagination.totalPages ||
                                        isLoading
                                    }
                                    aria-label="Page suivante"
                                >
                                    Suivant
                                    <FiChevronRight />
                                </button>
                            </div>
                        </div>
                    </>
                )}
            </section>
        </div>
    );
};

export default MyRequests;
