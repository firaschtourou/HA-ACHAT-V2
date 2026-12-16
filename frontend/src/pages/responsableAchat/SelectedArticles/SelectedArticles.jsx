
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
    Search,
    RefreshCw,
    ChevronDown,
    ChevronRight,
    Package,
    Building2,
    FileText,
    CalendarDays,
    CheckCircle2,
    Clock,
    AlertCircle,
    Loader2,
    ClipboardCheck,
    Truck,
    Hash,
    X
} from "lucide-react";

import responsableAchatService from "../../../services/api/responsableAchat/responsableAchatService";
import "./SelectedArticles.css";

// =====================================================
// HELPERS
// =====================================================

const formatAmount = (value, currency = "TND") => {
    const amount = Number(value);

    if (!Number.isFinite(amount)) return "—";

    return new Intl.NumberFormat("fr-TN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(amount) + ` ${currency || "TND"}`;
};

const formatDate = (value) => {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "—";

    return new Intl.DateTimeFormat("fr-TN", {
        day: "2-digit",
        month: "long",
        year: "numeric"
    }).format(date);
};

const normalizeStatus = (value) =>
    String(value || "EN_ATTENTE").trim().toUpperCase();

const isHandled = (article) =>
    normalizeStatus(article.handling_status) === "PRISE_EN_CHARGE";

const getRequestLabel = (request) =>
    request.request_number ||
    `Demande #${request.request_id}`;

const getArticleLabel = (article) =>
    article.selected_article ||
    article.designation ||
    article.article_name ||
    "Article sans désignation";

// =====================================================
// GROUPING
// =====================================================


const groupArticlesByRequest = (articles) => {
    const requestsMap = new Map();

    articles.forEach((article) => {
        const requestId = String(article.request_id);

        if (!requestsMap.has(requestId)) {
            requestsMap.set(requestId, {
                request_id: article.request_id,
                request_number: article.request_number,
                request_title: article.request_title,
                request_status: article.request_status,
                consultation_id: article.consultation_id,
                consultation_number: article.consultation_number,
                articles: [],
                suppliers: new Map()
            });
        }

        const request = requestsMap.get(requestId);

        request.articles.push(article);

        const supplierId = String(article.supplier_id);

        if (!request.suppliers.has(supplierId)) {
            request.suppliers.set(supplierId, {
                supplier_id: article.supplier_id,
                supplier_name: article.supplier_name || "Fournisseur inconnu",
                articles: [],
                handling_status: normalizeStatus(article.handling_status),
                handling_confirmed_at: article.handling_confirmed_at,
                handling_confirmed_by: article.handling_confirmed_by
            });
        }

        const supplier = request.suppliers.get(supplierId);

        supplier.articles.push(article);

        if (isHandled(article)) {
            supplier.handling_status = "PRISE_EN_CHARGE";
        }
    });

    return Array.from(requestsMap.values())
        .map((request) => {
            // Convertir la Map en tableau avant d'utiliser filter()
            const suppliers = Array.from(request.suppliers.values());

            const handledCount = suppliers.filter(
                (supplier) =>
                    supplier.handling_status === "PRISE_EN_CHARGE"
            ).length;

            return {
                ...request,
                suppliers,
                supplier_count: suppliers.length,
                article_count: request.articles.length,
                handled_count: handledCount
            };
        })
        .sort((a, b) =>
            Number(b.request_id) - Number(a.request_id)
        );
};

// =====================================================
// COMPONENT
// =====================================================

const SelectedArticles = () => {
    const [articles, setArticles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("TOUS");
    const [expandedRequest, setExpandedRequest] = useState(null);
    const [processingSupplier, setProcessingSupplier] = useState(null);
    const [successMessage, setSuccessMessage] = useState("");

    // -------------------------------------------------
    // LOAD DATA
    // -------------------------------------------------

    const loadArticles = useCallback(async (showRefresh = false) => {
        try {
            if (showRefresh) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            setError("");

            const response =
                await responsableAchatService.getSelectedArticles();

            const rows = Array.isArray(response)
                ? response
                : Array.isArray(response?.data)
                    ? response.data
                    : Array.isArray(response?.data?.data)
                        ? response.data.data
                        : [];

            setArticles(rows);
        } catch (err) {
            console.error("Erreur chargement des articles sélectionnés:", err);

            setError(
                err.response?.data?.message ||
                "Impossible de charger les articles sélectionnés."
            );
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        loadArticles();
    }, [loadArticles]);

    // -------------------------------------------------
    // GROUPS
    // -------------------------------------------------

    const requests = useMemo(
        () => groupArticlesByRequest(articles),
        [articles]
    );

    const filteredRequests = useMemo(() => {
        const term = search.trim().toLowerCase();

        return requests.filter((request) => {
            const requestMatches =
                !term ||
                [
                    request.request_number,
                    request.request_title,
                    request.request_id,
                    request.consultation_number
                ].some((value) =>
                    String(value || "").toLowerCase().includes(term)
                ) ||
                request.suppliers.some((supplier) =>
                    supplier.supplier_name.toLowerCase().includes(term) ||
                    supplier.articles.some((article) =>
                        getArticleLabel(article).toLowerCase().includes(term) ||
                        String(article.supplier_reference || "")
                            .toLowerCase()
                            .includes(term)
                    )
                );

            const statusMatches =
                statusFilter === "TOUS" ||
                (statusFilter === "EN_ATTENTE" &&
                    request.handled_count < request.supplier_count) ||
                (statusFilter === "PRISE_EN_CHARGE" &&
                    request.handled_count === request.supplier_count);

            return requestMatches && statusMatches;
        });
    }, [requests, search, statusFilter]);

    // -------------------------------------------------
    // STATISTICS
    // -------------------------------------------------

    const statistics = useMemo(() => {
        const suppliers = requests.flatMap(
            (request) => request.suppliers
        );

        return {
            requests: requests.length,
            articles: articles.length,
            suppliers: suppliers.length,
            handled: suppliers.filter(
                (supplier) =>
                    supplier.handling_status === "PRISE_EN_CHARGE"
            ).length,
            pending: suppliers.filter(
                (supplier) =>
                    supplier.handling_status !== "PRISE_EN_CHARGE"
            ).length
        };
    }, [requests, articles]);

    // -------------------------------------------------
    // CONFIRM HANDLING
    // -------------------------------------------------

    const handleConfirmHandling = async (request, supplier) => {
        const requestId = Number(request.request_id);
        const supplierId = Number(supplier.supplier_id);

        if (
            !Number.isSafeInteger(requestId) ||
            requestId <= 0 ||
            !Number.isSafeInteger(supplierId) ||
            supplierId <= 0
        ) {
            setError("Identifiant de demande ou de fournisseur invalide.");
            return;
        }

        const key = `${requestId}-${supplierId}`;

        try {
            setProcessingSupplier(key);
            setError("");
            setSuccessMessage("");

            await responsableAchatService.confirmSelectedArticlesHandling({
                requestId,
                supplierId
            });

            setSuccessMessage(
                `Les articles de ${supplier.supplier_name} pour la demande ${getRequestLabel(request)} ont été pris en charge.`
            );

            await loadArticles(true);
        } catch (err) {
            console.error("Erreur confirmation prise en charge:", err);

            setError(
                err.response?.data?.message ||
                "La prise en charge des articles a échoué."
            );
        } finally {
            setProcessingSupplier(null);
        }
    };

    // -------------------------------------------------
    // TOGGLE REQUEST
    // -------------------------------------------------

    const toggleRequest = (requestId) => {
        setExpandedRequest((current) =>
            String(current) === String(requestId)
                ? null
                : requestId
        );
    };

    // -------------------------------------------------
    // LOADING
    // -------------------------------------------------

    if (loading) {
        return (
            <div className="selected-articles-page">
                <div className="sa-loading">
                    <Loader2 size={34} className="sa-spinner" />
                    <h3>Chargement des articles sélectionnés</h3>
                    <p>Veuillez patienter...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="selected-articles-page">

            {/* HEADER */}

            <header className="sa-page-header">
                <div>
                    <div className="sa-eyebrow">
                        <Package size={15} />
                        GESTION DES ACHATS
                    </div>

                    <h1>Articles sélectionnés</h1>

                    <p>
                        Consultez les articles retenus par les responsables
                        et confirmez leur prise en charge par fournisseur.
                    </p>
                </div>

                <button
                    type="button"
                    className="sa-refresh-button"
                    onClick={() => loadArticles(true)}
                    disabled={refreshing}
                >
                    <RefreshCw
                        size={17}
                        className={refreshing ? "sa-spinner" : ""}
                    />
                    Actualiser
                </button>
            </header>

            {/* NOTIFICATIONS */}

            {error && (
                <div className="sa-alert sa-alert-error">
                    <AlertCircle size={19} />
                    <span>{error}</span>
                    <button
                        type="button"
                        onClick={() => setError("")}
                        aria-label="Fermer"
                    >
                        <X size={17} />
                    </button>
                </div>
            )}

            {successMessage && (
                <div className="sa-alert sa-alert-success">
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

            {/* STATISTICS */}

            <section className="sa-stats-grid">
                <div className="sa-stat-card">
                    <div className="sa-stat-icon sa-icon-orange">
                        <FileText size={21} />
                    </div>
                    <div>
                        <span>Demandes</span>
                        <strong>{statistics.requests}</strong>
                    </div>
                </div>

                <div className="sa-stat-card">
                    <div className="sa-stat-icon sa-icon-blue">
                        <Package size={21} />
                    </div>
                    <div>
                        <span>Articles sélectionnés</span>
                        <strong>{statistics.articles}</strong>
                    </div>
                </div>

                <div className="sa-stat-card">
                    <div className="sa-stat-icon sa-icon-purple">
                        <Building2 size={21} />
                    </div>
                    <div>
                        <span>Fournisseurs concernés</span>
                        <strong>{statistics.suppliers}</strong>
                    </div>
                </div>

                <div className="sa-stat-card">
                    <div className="sa-stat-icon sa-icon-green">
                        <ClipboardCheck size={21} />
                    </div>
                    <div>
                        <span>Prises en charge</span>
                        <strong>{statistics.handled}</strong>
                        <small>{statistics.pending} en attente</small>
                    </div>
                </div>
            </section>

            {/* REQUEST LIST */}

            <section className="sa-content-card">
                <div className="sa-section-header">
                    <div>
                        <h2>Demandes avec articles sélectionnés</h2>
                        <p>
                            Ouvrez une demande pour consulter les articles
                            regroupés par fournisseur.
                        </p>
                    </div>

                    <span className="sa-results-count">
                        {filteredRequests.length} demande(s)
                    </span>
                </div>

                {/* FILTERS */}

                <div className="sa-toolbar">
                    <div className="sa-search">
                        <Search size={18} />
                        <input
                            type="search"
                            placeholder="Rechercher une demande, un fournisseur, un article..."
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                        />
                    </div>

                    <select
                        value={statusFilter}
                        onChange={(event) =>
                            setStatusFilter(event.target.value)
                        }
                        aria-label="Filtrer par statut"
                    >
                        <option value="TOUS">Tous les statuts</option>
                        <option value="EN_ATTENTE">En attente</option>
                        <option value="PRISE_EN_CHARGE">Prise en charge</option>
                    </select>
                </div>

                {/* EMPTY */}

                {filteredRequests.length === 0 ? (
                    <div className="sa-empty-state">
                        <div className="sa-empty-icon">
                            <Package size={34} />
                        </div>

                        <h3>
                            {articles.length === 0
                                ? "Aucun article sélectionné"
                                : "Aucun résultat"}
                        </h3>

                        <p>
                            {articles.length === 0
                                ? "Les articles sélectionnés par les responsables apparaîtront ici."
                                : "Aucune demande ne correspond à votre recherche ou à ce filtre."}
                        </p>

                        {(search || statusFilter !== "TOUS") && (
                            <button
                                type="button"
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
                    <div className="sa-request-list">

                        {filteredRequests.map((request) => {
                            const isExpanded =
                                String(expandedRequest) ===
                                String(request.request_id);

                            const allHandled =
                                request.handled_count ===
                                request.supplier_count;

                            return (
                                <article
                                    className={`sa-request-card ${isExpanded ? "is-expanded" : ""}`}
                                    key={request.request_id}
                                >
                                    {/* REQUEST SUMMARY */}

                                    <button
                                        type="button"
                                        className="sa-request-summary"
                                        onClick={() =>
                                            toggleRequest(request.request_id)
                                        }
                                        aria-expanded={isExpanded}
                                    >
                                        <div className="sa-request-main">
                                            <div className="sa-request-icon">
                                                <FileText size={22} />
                                            </div>

                                            <div className="sa-request-info">
                                                <strong>
                                                    {getRequestLabel(request)}
                                                </strong>

                                                <span>
                                                    {request.request_title ||
                                                        "Demande d'achat"}
                                                </span>

                                                <div className="sa-request-meta">
                                                    <span>
                                                        <Package size={14} />
                                                        {request.article_count} article(s)
                                                    </span>

                                                    <span>
                                                        <Building2 size={14} />
                                                        {request.supplier_count} fournisseur(s)
                                                    </span>

                                                    {request.consultation_number && (
                                                        <span>
                                                            <Hash size={13} />
                                                            {request.consultation_number}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="sa-request-right">
                                            <span
                                                className={`sa-status-badge ${allHandled ? "status-done" : "status-pending"}`}
                                            >
                                                {allHandled ? (
                                                    <>
                                                        <CheckCircle2 size={14} />
                                                        Prise en charge
                                                    </>
                                                ) : (
                                                    <>
                                                        <Clock size={14} />
                                                        {request.handled_count}/{request.supplier_count} fournisseur(s)
                                                    </>
                                                )}
                                            </span>

                                            <span className="sa-expand-icon">
                                                {isExpanded ? (
                                                    <ChevronDown size={21} />
                                                ) : (
                                                    <ChevronRight size={21} />
                                                )}
                                            </span>
                                        </div>
                                    </button>

                                    {/* SUPPLIERS AND ARTICLES */}

                                    {isExpanded && (
                                        <div className="sa-request-details">
                                            <div className="sa-details-heading">
                                                <div>
                                                    <h3>
                                                        Articles par fournisseur
                                                    </h3>
                                                    <p>
                                                        Chaque fournisseur peut
                                                        être pris en charge
                                                        indépendamment.
                                                    </p>
                                                </div>

                                                <span>
                                                    {request.supplier_count} fournisseur(s)
                                                </span>
                                            </div>

                                            {request.suppliers.map((supplier) => {
                                                const supplierKey =
                                                    `${request.request_id}-${supplier.supplier_id}`;

                                                const handled =
                                                    supplier.handling_status ===
                                                    "PRISE_EN_CHARGE";

                                                const processing =
                                                    processingSupplier ===
                                                    supplierKey;

                                                const currency =
                                                    supplier.articles[0]?.currency ||
                                                    "TND";

                                                const total = supplier.articles.reduce(
                                                    (sum, article) =>
                                                        sum + (
                                                            Number(article.line_total_ttc) ||
                                                            (
                                                                Number(article.selected_quantity) *
                                                                Number(article.unit_price_ttc)
                                                            ) ||
                                                            0
                                                        ),
                                                    0
                                                );

                                                return (
                                                    <section
                                                        className="sa-supplier-card"
                                                        key={supplier.supplier_id}
                                                    >
                                                        <div className="sa-supplier-header">
                                                            <div className="sa-supplier-identity">
                                                                <div className="sa-supplier-icon">
                                                                    <Building2 size={20} />
                                                                </div>

                                                                <div>
                                                                    <h4>
                                                                        {supplier.supplier_name}
                                                                    </h4>

                                                                    <span>
                                                                        {supplier.articles.length} article(s) sélectionné(s)
                                                                    </span>
                                                                </div>
                                                            </div>

                                                            <div className="sa-supplier-actions">
                                                                <span
                                                                    className={`sa-status-badge ${handled ? "status-done" : "status-pending"}`}
                                                                >
                                                                    {handled ? (
                                                                        <>
                                                                            <CheckCircle2 size={14} />
                                                                            Pris en charge
                                                                        </>
                                                                    ) : (
                                                                        <>
                                                                            <Clock size={14} />
                                                                            En attente
                                                                        </>
                                                                    )}
                                                                </span>

                                                                {handled ? (
                                                                    <span className="sa-confirmed-label">
                                                                        <CheckCircle2 size={16} />
                                                                        Confirmé
                                                                    </span>
                                                                ) : (
                                                                    <button
                                                                        type="button"
                                                                        className="sa-confirm-button"
                                                                        onClick={() =>
                                                                            handleConfirmHandling(
                                                                                request,
                                                                                supplier
                                                                            )
                                                                        }
                                                                        disabled={processing}
                                                                    >
                                                                        {processing ? (
                                                                            <>
                                                                                <Loader2
                                                                                    size={16}
                                                                                    className="sa-spinner"
                                                                                />
                                                                                Traitement...
                                                                            </>
                                                                        ) : (
                                                                            <>
                                                                                <ClipboardCheck size={16} />
                                                                                Prise en charge
                                                                            </>
                                                                        )}
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>

                                                        <div className="sa-table-wrapper">
                                                            <table className="sa-articles-table">
                                                                <thead>
                                                                    <tr>
                                                                        <th>ARTICLE</th>
                                                                        <th>RÉFÉRENCE</th>
                                                                        <th>QTÉ SÉLECTIONNÉE</th>
                                                                        <th>PRIX UNITAIRE TTC</th>
                                                                        <th>TOTAL TTC</th>
                                                                    </tr>
                                                                </thead>

                                                                <tbody>
                                                                    {supplier.articles.map((article) => {
                                                                        const quantity =
                                                                            Number(article.selected_quantity) || 0;

                                                                        const unitPrice =
                                                                            Number(article.unit_price_ttc) || 0;

                                                                        const lineTotal =
                                                                            Number(article.line_total_ttc) ||
                                                                            quantity * unitPrice;

                                                                        return (
                                                                            <tr
                                                                                key={
                                                                                    article.selection_id ||
                                                                                    article.extracted_item_id
                                                                                }
                                                                            >
                                                                                <td>
                                                                                    <div className="sa-article-name">
                                                                                        {getArticleLabel(article).toUpperCase()}
                                                                                    </div>

                                                                                    {article.line_number && (
                                                                                        <small>
                                                                                            Ligne {article.line_number}
                                                                                        </small>
                                                                                    )}
                                                                                </td>

                                                                                <td>
                                                                                    {article.supplier_reference || "—"}
                                                                                </td>

                                                                                <td>
                                                                                    <span className="sa-quantity">
                                                                                        {quantity}
                                                                                    </span>
                                                                                </td>

                                                                                <td>
                                                                                    {formatAmount(
                                                                                        unitPrice,
                                                                                        currency
                                                                                    )}
                                                                                </td>

                                                                                <td className="sa-line-total">
                                                                                    {formatAmount(
                                                                                        lineTotal,
                                                                                        currency
                                                                                    )}
                                                                                </td>
                                                                            </tr>
                                                                        );
                                                                    })}
                                                                </tbody>
                                                            </table>
                                                        </div>

                                                        <div className="sa-supplier-footer">
                                                            <span>
                                                                <CalendarDays size={15} />
                                                                Sélectionné le{" "}
                                                                {formatDate(
                                                                    supplier.articles[0]?.selection_created_at
                                                                )}
                                                            </span>

                                                            <strong>
                                                                Total fournisseur :{" "}
                                                                {formatAmount(total, currency)}
                                                            </strong>
                                                        </div>
                                                    </section>
                                                );
                                            })}
                                        </div>
                                    )}
                                </article>
                            );
                        })}
                    </div>
                )}
            </section>
        </div>
    );
};

export default SelectedArticles;
