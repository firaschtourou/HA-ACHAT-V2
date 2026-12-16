
import React, {
    useCallback,
    useEffect,
    useMemo,
    useState,
} from "react";

import {
    Search,
    RefreshCw,
    Package,
    PackageCheck,
    Truck,
    ClipboardList,
    ChevronDown,
    ChevronRight,
    CalendarDays,
    User,
    Building2,
    FileText,
    History,
    CheckCircle2,
    Clock,
    AlertCircle,
    X,
    Plus,
    Minus,
    Loader2,
    Inbox,
} from "lucide-react";

import responsableAchatService from "../../../services/api/responsableAchat/responsableAchatService";

import "./PurchaseOrderReceipts.css";

/* =========================================================
   CONSTANTES
========================================================= */

const STATUS_LABELS = {
    EN_ATTENTE: "En attente",
    PARTIELLEMENT_LIVRE: "Partiellement livré",
    LIVRE: "Livré",
};

const STATUS_CLASSES = {
    EN_ATTENTE: "pending",
    PARTIELLEMENT_LIVRE: "partial",
    LIVRE: "delivered",
};

const getStatus = (status) =>
    String(status || "EN_ATTENTE").trim().toUpperCase();

const getStatusLabel = (status) =>
    STATUS_LABELS[getStatus(status)] || status || "Inconnu";

const getStatusClass = (status) =>
    STATUS_CLASSES[getStatus(status)] || "pending";

const formatDate = (date) => {
    if (!date) return "—";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) return "—";

    return new Intl.DateTimeFormat("fr-FR", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    }).format(parsedDate);
};

const formatDateTime = (date) => {
    if (!date) return "—";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) return "—";

    return new Intl.DateTimeFormat("fr-FR", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    }).format(parsedDate);
};

const getErrorMessage = (error) =>
    error?.response?.data?.message ||
    error?.message ||
    "Une erreur est survenue. Veuillez réessayer.";

const extractData = (response) => {
    const payload = response?.data ?? response;

    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.items)) return payload.items;

    return [];
};

const getEmployeeName = (receipt) =>
    [
        receipt.employee_first_name,
        receipt.employee_last_name,
    ]
        .filter(Boolean)
        .join(" ") || "Non renseigné";

/* =========================================================
   COMPOSANT PRINCIPAL
========================================================= */

export default function PurchaseOrderReceipts() {
    /* -----------------------------------------------------
       STATES
    ----------------------------------------------------- */

    const [receipts, setReceipts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("TOUS");

    const [expandedRequests, setExpandedRequests] = useState(
        () => new Set()
    );

    const [selectedReceipt, setSelectedReceipt] = useState(null);
    const [receiveQuantity, setReceiveQuantity] = useState("");
    const [receiveNote, setReceiveNote] = useState("");
    const [receiveLoading, setReceiveLoading] = useState(false);
    const [receiveError, setReceiveError] = useState("");

    const [historyReceipt, setHistoryReceipt] = useState(null);
    const [historyItems, setHistoryItems] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [historyError, setHistoryError] = useState("");

    const [successMessage, setSuccessMessage] = useState("");

    /* -----------------------------------------------------
       CHARGEMENT DES RÉCEPTIONS
    ----------------------------------------------------- */

    const loadReceipts = useCallback(async (showLoader = true) => {
        if (showLoader) {
            setLoading(true);
        } else {
            setRefreshing(true);
        }

        setError("");

        try {
            const response =
                await responsableAchatService.getPurchaseOrderReceiptItems();

            const data = extractData(response);

            setReceipts(data);

            // Les demandes restent fermées après le chargement.
            setExpandedRequests(new Set());
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        loadReceipts();
    }, [loadReceipts]);

    /* -----------------------------------------------------
       FILTRAGE
    ----------------------------------------------------- */

    const filteredReceipts = useMemo(() => {
        const normalizedSearch = search.trim().toLowerCase();

        return receipts.filter((receipt) => {
            const status = getStatus(receipt.receipt_status);

            const matchesStatus =
                statusFilter === "TOUS" ||
                status === statusFilter;

            const searchableValues = [
                receipt.request_number,
                receipt.request_title,
                receipt.article_name,
                receipt.supplier_name,
                receipt.supplier_reference,
                receipt.quote_number,
                getEmployeeName(receipt),
            ];

            const matchesSearch =
                !normalizedSearch ||
                searchableValues.some((value) =>
                    String(value || "")
                        .toLowerCase()
                        .includes(normalizedSearch)
                );

            return matchesStatus && matchesSearch;
        });
    }, [receipts, search, statusFilter]);

    /* -----------------------------------------------------
       REGROUPEMENT PAR DEMANDE
    ----------------------------------------------------- */

    const groupedReceipts = useMemo(() => {
        const groups = new Map();

        filteredReceipts.forEach((receipt) => {
            const requestId = String(
                receipt.request_id ?? "sans-demande"
            );

            if (!groups.has(requestId)) {
                groups.set(requestId, {
                    id: requestId,
                    number:
                        receipt.request_number ||
                        `Demande #${requestId}`,
                    title:
                        receipt.request_title ||
                        "Demande sans titre",
                    employee: getEmployeeName(receipt),
                    articles: [],
                });
            }

            groups.get(requestId).articles.push(receipt);
        });

        return Array.from(groups.values());
    }, [filteredReceipts]);

    /* -----------------------------------------------------
       STATISTIQUES
    ----------------------------------------------------- */

    const statistics = useMemo(() => {
        const total = receipts.length;

        const pending = receipts.filter(
            (item) =>
                getStatus(item.receipt_status) === "EN_ATTENTE"
        ).length;

        const partial = receipts.filter(
            (item) =>
                getStatus(item.receipt_status) ===
                "PARTIELLEMENT_LIVRE"
        ).length;

        const delivered = receipts.filter(
            (item) =>
                getStatus(item.receipt_status) === "LIVRE"
        ).length;

        const remaining = receipts.reduce(
            (sum, item) =>
                sum + Math.max(
                    0,
                    Number(item.remaining_quantity) || 0
                ),
            0
        );

        return {
            total,
            pending,
            partial,
            delivered,
            remaining,
        };
    }, [receipts]);

    /* -----------------------------------------------------
       OUVERTURE / FERMETURE DES DEMANDES
    ----------------------------------------------------- */

    const toggleRequest = useCallback((requestId) => {
        setExpandedRequests((previous) => {
            const next = new Set(previous);

            if (next.has(requestId)) {
                next.delete(requestId);
            } else {
                next.add(requestId);
            }

            return next;
        });
    }, []);

    /* -----------------------------------------------------
       MODALE DE RÉCEPTION
    ----------------------------------------------------- */

    const openReceiveModal = useCallback((receipt) => {
        setSelectedReceipt(receipt);

        setReceiveQuantity(
            String(
                Math.max(
                    0,
                    Number(receipt.remaining_quantity) || 0
                )
            )
        );

        setReceiveNote("");
        setReceiveError("");
    }, []);

    const closeReceiveModal = useCallback(() => {
        if (receiveLoading) return;

        setSelectedReceipt(null);
        setReceiveQuantity("");
        setReceiveNote("");
        setReceiveError("");
    }, [receiveLoading]);

    const handleReceive = async (event) => {
        event.preventDefault();

        if (!selectedReceipt) return;

        const quantity = Number(receiveQuantity);
        const remaining = Number(
            selectedReceipt.remaining_quantity
        );

        if (!Number.isInteger(quantity) || quantity <= 0) {
            setReceiveError(
                "La quantité reçue doit être un entier supérieur à zéro."
            );
            return;
        }

        if (quantity > remaining) {
            setReceiveError(
                `La quantité ne peut pas dépasser ${remaining}.`
            );
            return;
        }

        setReceiveLoading(true);
        setReceiveError("");

        try {
            await responsableAchatService.receivePurchaseOrderItem(
                selectedReceipt.receipt_id,
                {
                    quantityReceived: quantity,
                    note: receiveNote.trim(),
                }
            );

            setSelectedReceipt(null);
            setReceiveQuantity("");
            setReceiveNote("");

            setSuccessMessage(
                "La réception de l'article a été enregistrée avec succès."
            );

            await loadReceipts(false);
        } catch (err) {
            setReceiveError(getErrorMessage(err));
        } finally {
            setReceiveLoading(false);
        }
    };

    /* -----------------------------------------------------
       HISTORIQUE DES RÉCEPTIONS
    ----------------------------------------------------- */

    const openHistoryModal = async (receipt) => {
        setHistoryReceipt(receipt);
        setHistoryItems([]);
        setHistoryError("");
        setHistoryLoading(true);

        try {
            const response =
                await responsableAchatService.getPurchaseOrderReceiptHistory(
                    receipt.receipt_id
                );

            setHistoryItems(extractData(response));
        } catch (err) {
            setHistoryError(getErrorMessage(err));
        } finally {
            setHistoryLoading(false);
        }
    };

    const closeHistoryModal = () => {
        if (historyLoading) return;

        setHistoryReceipt(null);
        setHistoryItems([]);
        setHistoryError("");
    };

    /* -----------------------------------------------------
       FERMETURE DU MESSAGE DE SUCCÈS
    ----------------------------------------------------- */

    useEffect(() => {
        if (!successMessage) return undefined;

        const timeout = setTimeout(() => {
            setSuccessMessage("");
        }, 4500);

        return () => clearTimeout(timeout);
    }, [successMessage]);

    /* -----------------------------------------------------
       RENDU
    ----------------------------------------------------- */

    return (
        <div className="receipts-page">

            {/* =============================================
                EN-TÊTE
            ============================================= */}

            <div className="receipts-page-header">
                <div className="receipts-page-heading">
                    <div className="receipts-page-icon">
                        <PackageCheck size={27} />
                    </div>

                    <div>
                        <h1>Réception des articles</h1>
                        <p>
                            Suivez les livraisons et enregistrez
                            les quantités reçues.
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    className="receipts-refresh-button"
                    onClick={() => loadReceipts(false)}
                    disabled={loading || refreshing}
                >
                    <RefreshCw
                        size={17}
                        className={
                            refreshing ? "receipts-spinning" : ""
                        }
                    />
                    <span>
                        {refreshing ? "Actualisation..." : "Actualiser"}
                    </span>
                </button>
            </div>

            {/* =============================================
                MESSAGE DE SUCCÈS
            ============================================= */}

            {successMessage && (
                <div className="receipts-alert receipts-alert-success">
                    <CheckCircle2 size={19} />
                    <span>{successMessage}</span>

                    <button
                        type="button"
                        onClick={() => setSuccessMessage("")}
                        aria-label="Fermer"
                    >
                        <X size={17} />
                    </button>
                </div>
            )}

            {/* =============================================
                STATISTIQUES
            ============================================= */}

            <div className="receipts-stats-grid">

                <div className="receipts-stat-card">
                    <div className="receipts-stat-icon stat-orange">
                        <ClipboardList size={22} />
                    </div>

                    <div className="receipts-stat-content">
                        <span className="receipts-stat-label">
                            Total des articles
                        </span>
                        <strong>{statistics.total}</strong>
                    </div>
                </div>

                <div className="receipts-stat-card">
                    <div className="receipts-stat-icon stat-blue">
                        <Clock size={22} />
                    </div>

                    <div className="receipts-stat-content">
                        <span className="receipts-stat-label">
                            En attente
                        </span>
                        <strong>{statistics.pending}</strong>
                    </div>
                </div>

                <div className="receipts-stat-card">
                    <div className="receipts-stat-icon stat-yellow">
                        <Truck size={22} />
                    </div>

                    <div className="receipts-stat-content">
                        <span className="receipts-stat-label">
                            Partiellement livrés
                        </span>
                        <strong>{statistics.partial}</strong>
                    </div>
                </div>

                <div className="receipts-stat-card">
                    <div className="receipts-stat-icon stat-green">
                        <PackageCheck size={22} />
                    </div>

                    <div className="receipts-stat-content">
                        <span className="receipts-stat-label">
                            Livrés
                        </span>
                        <strong>{statistics.delivered}</strong>
                    </div>
                </div>

                <div className="receipts-stat-card">
                    <div className="receipts-stat-icon stat-purple">
                        <Package size={22} />
                    </div>

                    <div className="receipts-stat-content">
                        <span className="receipts-stat-label">
                            Quantité restante
                        </span>
                        <strong>{statistics.remaining}</strong>
                    </div>
                </div>

            </div>

            {/* =============================================
                FILTRES
            ============================================= */}

            <div className="receipts-filters">

                <div className="receipts-search">
                    <Search size={19} />

                    <input
                        type="search"
                        value={search}
                        onChange={(event) =>
                            setSearch(event.target.value)
                        }
                        placeholder="Rechercher une demande, un article, un fournisseur..."
                    />

                    {search && (
                        <button
                            type="button"
                            onClick={() => setSearch("")}
                            aria-label="Effacer la recherche"
                        >
                            <X size={16} />
                        </button>
                    )}
                </div>

                <div className="receipts-status-filter">
                    <label htmlFor="receipts-status">
                        Statut :
                    </label>

                    <select
                        id="receipts-status"
                        value={statusFilter}
                        onChange={(event) =>
                            setStatusFilter(event.target.value)
                        }
                    >
                        <option value="TOUS">Tous les statuts</option>
                        <option value="EN_ATTENTE">En attente</option>
                        <option value="PARTIELLEMENT_LIVRE">
                            Partiellement livré
                        </option>
                        <option value="LIVRE">Livré</option>
                    </select>
                </div>

            </div>

            {/* =============================================
                CONTENU PRINCIPAL
            ============================================= */}

            <div className="receipts-content">

                {loading ? (
                    <div className="receipts-state">
                        <Loader2
                            size={34}
                            className="receipts-spinning"
                        />
                        <h3>Chargement des réceptions</h3>
                        <p>Veuillez patienter...</p>
                    </div>
                ) : error ? (
                    <div className="receipts-state receipts-state-error">
                        <AlertCircle size={35} />
                        <h3>Impossible de charger les réceptions</h3>
                        <p>{error}</p>

                        <button
                            type="button"
                            className="receipts-primary-button"
                            onClick={() => loadReceipts()}
                        >
                            <RefreshCw size={16} />
                            Réessayer
                        </button>
                    </div>
                ) : groupedReceipts.length === 0 ? (
                    <div className="receipts-state">
                        <Inbox size={42} />
                        <h3>Aucune réception trouvée</h3>
                        <p>
                            Aucune réception ne correspond aux critères
                            de recherche sélectionnés.
                        </p>

                        {(search || statusFilter !== "TOUS") && (
                            <button
                                type="button"
                                className="receipts-secondary-button"
                                onClick={() => {
                                    setSearch("");
                                    setStatusFilter("TOUS");
                                }}
                            >
                                Réinitialiser les filtres
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="receipts-requests-list">

                        {groupedReceipts.map((group) => {
                            const isExpanded =
                                expandedRequests.has(group.id);

                            const groupRemaining =
                                group.articles.reduce(
                                    (sum, item) =>
                                        sum +
                                        Math.max(
                                            0,
                                            Number(item.remaining_quantity) || 0
                                        ),
                                    0
                                );

                            const groupDelivered =
                                group.articles.filter(
                                    (item) =>
                                        getStatus(item.receipt_status) ===
                                        "LIVRE"
                                ).length;

                            return (
                                <section
                                    className="receipts-request-group"
                                    key={group.id}
                                >

                                    {/* EN-TÊTE DE LA DEMANDE */}

                                    <button
                                        type="button"
                                        className="receipts-request-group-header"
                                        onClick={() =>
                                            toggleRequest(group.id)
                                        }
                                        aria-expanded={isExpanded}
                                    >
                                        <div className="receipts-request-heading">
                                            <div className="receipts-request-icon">
                                                <FileText size={22} />
                                            </div>

                                            <div className="receipts-request-info">
                                                <div className="receipts-request-title-line">
                                                    <h2>
                                                        {group.number}
                                                    </h2>

                                                    <span className="receipts-request-article-count">
                                                        {group.articles.length}{" "}
                                                        article
                                                        {group.articles.length > 1
                                                            ? "s"
                                                            : ""}
                                                    </span>
                                                </div>

                                                <p className="receipts-request-title">
                                                    {group.title}
                                                </p>

                                                <div className="receipts-request-employee">
                                                    <User size={14} />
                                                    <span>{group.employee}</span>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="receipts-request-summary">
                                            <span>
                                                {groupDelivered}/
                                                {group.articles.length} livré(s)
                                            </span>

                                            <span>
                                                {groupRemaining} restant(s)
                                            </span>

                                            <span className="receipts-request-chevron">
                                                {isExpanded ? (
                                                    <ChevronDown size={21} />
                                                ) : (
                                                    <ChevronRight size={21} />
                                                )}
                                            </span>
                                        </div>
                                    </button>

                                    {/* ARTICLES DE LA DEMANDE */}

                                    {isExpanded && (
                                        <div className="receipts-request-articles">

                                            {group.articles.map((receipt) => {
                                                const ordered = Number(
                                                    receipt.ordered_quantity
                                                ) || 0;

                                                const received = Number(
                                                    receipt.received_quantity
                                                ) || 0;

                                                const remaining = Number(
                                                    receipt.remaining_quantity
                                                ) || 0;

                                                const status = getStatus(
                                                    receipt.receipt_status
                                                );

                                                const canReceive =
                                                    remaining > 0 &&
                                                    status !== "LIVRE";

                                                const progress =
                                                    ordered > 0
                                                        ? Math.min(
                                                            100,
                                                            (received / ordered) * 100
                                                        )
                                                        : 0;

                                                return (
                                                    <article
                                                        className="receipts-article-card"
                                                        key={receipt.receipt_id}
                                                    >

                                                        <div className="receipts-article-main">

                                                            <div className="receipts-article-icon">
                                                                <Package size={21} />
                                                            </div>

                                                            <div className="receipts-article-details">

                                                                <div className="receipts-article-title-row">
                                                                    <h3>
                                                                        {receipt.article_name ||
                                                                            "Article sans nom"}
                                                                    </h3>

                                                                    <span
                                                                        className={`receipts-status-badge ${getStatusClass(status)}`}
                                                                    >
                                                                        {getStatusLabel(status)}
                                                                    </span>
                                                                </div>

                                                                <div className="receipts-article-meta">

                                                                    <span>
                                                                        <Building2 size={14} />
                                                                        {receipt.supplier_name ||
                                                                            "Fournisseur non renseigné"}
                                                                    </span>

                                                                    {receipt.supplier_reference && (
                                                                        <span>
                                                                            Réf. :{" "}
                                                                            {receipt.supplier_reference}
                                                                        </span>
                                                                    )}

                                                                    {receipt.quote_number && (
                                                                        <span>
                                                                            Devis :{" "}
                                                                            {receipt.quote_number}
                                                                        </span>
                                                                    )}

                                                                </div>

                                                                <div className="receipts-article-quantities">

                                                                    <div className="receipts-quantity-item">
                                                                        <span>Commandée</span>
                                                                        <strong>{ordered}</strong>
                                                                    </div>

                                                                    <div className="receipts-quantity-item">
                                                                        <span>Reçue</span>
                                                                        <strong className="quantity-received">
                                                                            {received}
                                                                        </strong>
                                                                    </div>

                                                                    <div className="receipts-quantity-item">
                                                                        <span>Restante</span>
                                                                        <strong className="quantity-remaining">
                                                                            {remaining}
                                                                        </strong>
                                                                    </div>

                                                                </div>

                                                                <div className="receipts-progress">
                                                                    <div className="receipts-progress-track">
                                                                        <div
                                                                            className="receipts-progress-value"
                                                                            style={{
                                                                                width: `${progress}%`,
                                                                            }}
                                                                        />
                                                                    </div>

                                                                    <span>
                                                                        {Math.round(progress)} %
                                                                        reçu
                                                                    </span>
                                                                </div>

                                                                <div className="receipts-last-date">
                                                                    <CalendarDays size={14} />
                                                                    <span>
                                                                        Dernière réception :{" "}
                                                                        {formatDateTime(
                                                                            receipt.last_received_at
                                                                        )}
                                                                    </span>
                                                                </div>

                                                            </div>
                                                        </div>

                                                        <div className="receipts-article-actions">

                                                            {canReceive && (
                                                                <button
                                                                    type="button"
                                                                    className="receipts-action-button receive-button"
                                                                    onClick={() =>
                                                                        openReceiveModal(receipt)
                                                                    }
                                                                >
                                                                    <PackageCheck size={16} />
                                                                    <span>Recevoir</span>
                                                                </button>
                                                            )}

                                                            <button
                                                                type="button"
                                                                className="receipts-action-button history-button"
                                                                onClick={() =>
                                                                    openHistoryModal(receipt)
                                                                }
                                                            >
                                                                <History size={16} />
                                                                <span>Historique</span>
                                                            </button>

                                                        </div>

                                                    </article>
                                                );
                                            })}

                                        </div>
                                    )}

                                </section>
                            );
                        })}

                    </div>
                )}

            </div>

            {/* =============================================
                MODALE DE RÉCEPTION
            ============================================= */}

            {selectedReceipt && (
                <div
                    className="receipts-modal-overlay"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            closeReceiveModal();
                        }
                    }}
                >
                    <div
                        className="receipts-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="receive-modal-title"
                    >

                        <div className="receipts-modal-header">
                            <div>
                                <div className="receipts-modal-icon">
                                    <PackageCheck size={22} />
                                </div>

                                <div>
                                    <h2 id="receive-modal-title">
                                        Réceptionner un article
                                    </h2>
                                    <p>
                                        Enregistrer une nouvelle réception
                                    </p>
                                </div>
                            </div>

                            <button
                                type="button"
                                className="receipts-modal-close"
                                onClick={closeReceiveModal}
                                disabled={receiveLoading}
                                aria-label="Fermer"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <form
                            className="receipts-modal-body"
                            onSubmit={handleReceive}
                        >

                            <div className="receipts-modal-article">
                                <span>Article</span>
                                <strong>
                                    {selectedReceipt.article_name ||
                                        "Article sans nom"}
                                </strong>
                                <small>
                                    {selectedReceipt.supplier_name ||
                                        "Fournisseur non renseigné"}
                                </small>
                            </div>

                            <div className="receipts-modal-quantities">
                                <div>
                                    <span>Commandée</span>
                                    <strong>
                                        {Number(
                                            selectedReceipt.ordered_quantity
                                        ) || 0}
                                    </strong>
                                </div>

                                <div>
                                    <span>Déjà reçue</span>
                                    <strong>
                                        {Number(
                                            selectedReceipt.received_quantity
                                        ) || 0}
                                    </strong>
                                </div>

                                <div>
                                    <span>Restante</span>
                                    <strong className="quantity-remaining">
                                        {Number(
                                            selectedReceipt.remaining_quantity
                                        ) || 0}
                                    </strong>
                                </div>
                            </div>

                            <div className="receipts-form-group">
                                <label htmlFor="receive-quantity">
                                    Quantité reçue *
                                </label>

                                <div className="receipts-number-control">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setReceiveQuantity((value) =>
                                                String(
                                                    Math.max(
                                                        1,
                                                        (Number(value) || 1) - 1
                                                    )
                                                )
                                            )
                                        }
                                        disabled={receiveLoading}
                                        aria-label="Diminuer"
                                    >
                                        <Minus size={17} />
                                    </button>

                                    <input
                                        id="receive-quantity"
                                        type="number"
                                        min="1"
                                        max={Number(
                                            selectedReceipt.remaining_quantity
                                        )}
                                        step="1"
                                        value={receiveQuantity}
                                        onChange={(event) =>
                                            setReceiveQuantity(
                                                event.target.value
                                            )
                                        }
                                        required
                                    />

                                    <button
                                        type="button"
                                        onClick={() =>
                                            setReceiveQuantity((value) =>
                                                String(
                                                    Math.min(
                                                        Number(
                                                            selectedReceipt.remaining_quantity
                                                        ),
                                                        (Number(value) || 0) + 1
                                                    )
                                                )
                                            )
                                        }
                                        disabled={receiveLoading}
                                        aria-label="Augmenter"
                                    >
                                        <Plus size={17} />
                                    </button>
                                </div>

                                <small>
                                    Maximum autorisé :{" "}
                                    {Number(
                                        selectedReceipt.remaining_quantity
                                    ) || 0}
                                </small>
                            </div>

                            <div className="receipts-form-group">
                                <label htmlFor="receive-note">
                                    Note (facultative)
                                </label>

                                <textarea
                                    id="receive-note"
                                    rows="3"
                                    value={receiveNote}
                                    onChange={(event) =>
                                        setReceiveNote(event.target.value)
                                    }
                                    placeholder="Ajouter une observation sur cette réception..."
                                    maxLength="1000"
                                    disabled={receiveLoading}
                                />
                            </div>

                            {receiveError && (
                                <div className="receipts-inline-error">
                                    <AlertCircle size={17} />
                                    <span>{receiveError}</span>
                                </div>
                            )}

                            <div className="receipts-modal-footer">
                                <button
                                    type="button"
                                    className="receipts-secondary-button"
                                    onClick={closeReceiveModal}
                                    disabled={receiveLoading}
                                >
                                    Annuler
                                </button>

                                <button
                                    type="submit"
                                    className="receipts-primary-button"
                                    disabled={receiveLoading}
                                >
                                    {receiveLoading ? (
                                        <>
                                            <Loader2
                                                size={17}
                                                className="receipts-spinning"
                                            />
                                            Enregistrement...
                                        </>
                                    ) : (
                                        <>
                                            <CheckCircle2 size={17} />
                                            Confirmer la réception
                                        </>
                                    )}
                                </button>
                            </div>

                        </form>
                    </div>
                </div>
            )}

            {/* =============================================
                MODALE HISTORIQUE
            ============================================= */}

            {historyReceipt && (
                <div
                    className="receipts-modal-overlay"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            closeHistoryModal();
                        }
                    }}
                >
                    <div
                        className="receipts-modal receipts-history-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="history-modal-title"
                    >

                        <div className="receipts-modal-header">
                            <div>
                                <div className="receipts-modal-icon history-modal-icon">
                                    <History size={22} />
                                </div>

                                <div>
                                    <h2 id="history-modal-title">
                                        Historique des réceptions
                                    </h2>
                                    <p>
                                        {historyReceipt.article_name ||
                                            "Article sans nom"}
                                    </p>
                                </div>
                            </div>

                            <button
                                type="button"
                                className="receipts-modal-close"
                                onClick={closeHistoryModal}
                                disabled={historyLoading}
                                aria-label="Fermer"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <div className="receipts-modal-body">

                            {historyLoading ? (
                                <div className="receipts-history-state">
                                    <Loader2
                                        size={30}
                                        className="receipts-spinning"
                                    />
                                    <p>Chargement de l'historique...</p>
                                </div>
                            ) : historyError ? (
                                <div className="receipts-inline-error">
                                    <AlertCircle size={17} />
                                    <span>{historyError}</span>
                                </div>
                            ) : historyItems.length === 0 ? (
                                <div className="receipts-history-state">
                                    <History size={34} />
                                    <h3>Aucun historique disponible</h3>
                                    <p>
                                        Aucune réception n'a encore été
                                        enregistrée pour cet article.
                                    </p>
                                </div>
                            ) : (
                                <div className="receipts-history-list">

                                    {historyItems.map((item, index) => {
                                        const quantity =
                                            item.quantity_received ??
                                            item.received_quantity ??
                                            item.quantity ??
                                            0;

                                        const date =
                                            item.received_at ||
                                            item.created_at ||
                                            item.receipt_date;

                                        const userName = [
                                            item.first_name ||
                                                item.user_first_name ||
                                                item.received_by_first_name,
                                            item.last_name ||
                                                item.user_last_name ||
                                                item.received_by_last_name,
                                        ]
                                            .filter(Boolean)
                                            .join(" ");

                                        return (
                                            <div
                                                className="receipts-history-item"
                                                key={
                                                    item.id ??
                                                    item.history_id ??
                                                    `${date || "history"}-${index}`
                                                }
                                            >
                                                <div className="receipts-history-timeline">
                                                    <span>
                                                        <CheckCircle2 size={16} />
                                                    </span>
                                                </div>

                                                <div className="receipts-history-content">
                                                    <div className="receipts-history-top">
                                                        <strong>
                                                            {quantity} unité(s) reçue(s)
                                                        </strong>

                                                        <time>
                                                            {formatDateTime(date)}
                                                        </time>
                                                    </div>

                                                    {userName && (
                                                        <p>
                                                            <User size={14} />
                                                            {userName}
                                                        </p>
                                                    )}

                                                    {(item.note ||
                                                        item.comment ||
                                                        item.observation) && (
                                                        <div className="receipts-history-note">
                                                            {item.note ||
                                                                item.comment ||
                                                                item.observation}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}

                                </div>
                            )}

                            <div className="receipts-modal-footer">
                                <button
                                    type="button"
                                    className="receipts-secondary-button"
                                    onClick={closeHistoryModal}
                                    disabled={historyLoading}
                                >
                                    Fermer
                                </button>
                            </div>

                        </div>
                    </div>
                </div>
            )}

        </div>
    );
}
