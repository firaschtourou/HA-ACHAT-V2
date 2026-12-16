
import React, { useCallback, useEffect, useMemo, useState } from "react";

import managerRequestsService from "../../../services/api/manager/managerRequestsService";
import "./PurchaseOrderTracking.css";

/* =========================================================
   ICÔNES SVG INTERNES
   Aucune dépendance externe nécessaire
========================================================= */

const Icon = ({ name, size = 18, className = "" }) => {
    const commonProps = {
        width: size,
        height: size,
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: 1.8,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        className,
        "aria-hidden": true
    };

    const icons = {
        search: (
            <>
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-4-4" />
            </>
        ),
        refresh: (
            <>
                <path d="M20 7v5h-5" />
                <path d="M4 17v-5h5" />
                <path d="M5.6 9a7 7 0 0 1 11.5-2L20 12" />
                <path d="M18.4 15a7 7 0 0 1-11.5 2L4 12" />
            </>
        ),
        package: (
            <>
                <path d="m12 3 9 5-9 5-9-5 9-5Z" />
                <path d="M3 8v9l9 5 9-5V8" />
                <path d="M12 13v9" />
                <path d="m7.5 5.5 9 5" />
            </>
        ),
        truck: (
            <>
                <path d="M3 6h12v12H3z" />
                <path d="M15 10h4l3 4v4h-7z" />
                <circle cx="7.5" cy="18" r="2" />
                <circle cx="18.5" cy="18" r="2" />
            </>
        ),
        check: (
            <>
                <circle cx="12" cy="12" r="9" />
                <path d="m8 12 2.5 2.5L16 9" />
            </>
        ),
        clock: (
            <>
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
            </>
        ),
        alert: (
            <>
                <circle cx="12" cy="12" r="9" />
                <path d="M12 8v5" />
                <path d="M12 16.5h.01" />
            </>
        ),
        chevronDown: <path d="m6 9 6 6 6-6" />,
        chevronUp: <path d="m6 15 6-6 6 6" />,
        calendar: (
            <>
                <rect x="3" y="5" width="18" height="16" rx="2" />
                <path d="M16 3v4M8 3v4M3 10h18" />
            </>
        ),
        user: (
            <>
                <circle cx="12" cy="8" r="4" />
                <path d="M5 21v-2a7 7 0 0 1 14 0v2" />
            </>
        ),
        building: (
            <>
                <rect x="4" y="3" width="16" height="18" rx="1" />
                <path d="M9 21v-4h6v4M8 7h2M14 7h2M8 11h2M14 11h2" />
            </>
        ),
        file: (
            <>
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <path d="M14 2v6h6M8 13h8M8 17h8" />
            </>
        ),
        history: (
            <>
                <path d="M3 12a9 9 0 1 0 2.6-6.4L3 8" />
                <path d="M3 3v5h5M12 7v5l3 2" />
            </>
        ),
        close: <path d="m18 6-12 12M6 6l12 12" />,
        filter: (
            <>
                <path d="M4 5h16M7 12h10M10 19h4" />
            </>
        )
    };

    return (
        <svg {...commonProps}>
            {icons[name] || null}
        </svg>
    );
};

/* =========================================================
   UTILITAIRES
========================================================= */

const formatNumber = (value) =>
    new Intl.NumberFormat("fr-FR", {
        maximumFractionDigits: 2
    }).format(Number(value) || 0);

const formatDate = (value) => {
    if (!value) return "Non renseignée";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "Non renseignée";

    return new Intl.DateTimeFormat("fr-FR", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    }).format(date);
};

const getReceiptStatus = (receipt) => {
    const received = Number(receipt.received_quantity) || 0;
    const ordered = Number(receipt.ordered_quantity) || 0;

    if (ordered > 0 && received >= ordered) {
        return {
            label: "Réception complète",
            className: "complete",
            icon: "check"
        };
    }

    if (received > 0) {
        return {
            label: "Réception partielle",
            className: "partial",
            icon: "clock"
        };
    }

    return {
        label: "En attente",
        className: "pending",
        icon: "alert"
    };
};

/* =========================================================
   PAGE : PURCHASE ORDER TRACKING
========================================================= */
const PurchaseOrderTracking = () => {
    const [receipts, setReceipts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("ALL");

    // Les demandes ouvertes
    const [expandedRequests, setExpandedRequests] = useState(() => new Set());

    // Article dont on consulte l'historique
    const [selectedReceipt, setSelectedReceipt] = useState(null);

    /* =====================================================
       CHARGEMENT
    ===================================================== */

    const loadReceipts = useCallback(async (isRefresh = false) => {
        try {
            if (isRefresh) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            setError("");

            const result =
                await managerRequestsService.getPurchaseOrderReceipts();

            setReceipts(
                Array.isArray(result.items) ? result.items : []
            );
        } catch (err) {
            console.error("Erreur chargement des réceptions :", err);

            setError(
                err.response?.data?.message ||
                "Impossible de récupérer les données du suivi."
            );
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        loadReceipts();
    }, [loadReceipts]);

    /* =====================================================
       STATISTIQUES GLOBALES
    ===================================================== */

    const statistics = useMemo(() => {
        const ordered = receipts.reduce(
            (sum, item) =>
                sum + (Number(item.ordered_quantity) || 0),
            0
        );

        const received = receipts.reduce(
            (sum, item) =>
                sum + (Number(item.received_quantity) || 0),
            0
        );

        const remaining = receipts.reduce(
            (sum, item) =>
                sum + (Number(item.remaining_quantity) || 0),
            0
        );

        const complete = receipts.filter(
            item => getReceiptStatus(item).className === "complete"
        ).length;

        const partial = receipts.filter(
            item => getReceiptStatus(item).className === "partial"
        ).length;

        const pending = receipts.filter(
            item => getReceiptStatus(item).className === "pending"
        ).length;

        const requestIds = new Set(
            receipts.map(item =>
                String(item.request_id ?? `sans-demande-${item.receipt_id}`)
            )
        );

        return {
            totalRequests: requestIds.size,
            totalArticles: receipts.length,
            ordered,
            received,
            remaining,
            complete,
            partial,
            pending,
            progress: ordered > 0
                ? Math.min((received / ordered) * 100, 100)
                : 0
        };
    }, [receipts]);

    /* =====================================================
       RECHERCHE ET FILTRES
    ===================================================== */

    const filteredReceipts = useMemo(() => {
        const normalizedSearch = search.trim().toLowerCase();

        return receipts.filter(item => {
            const status = getReceiptStatus(item).className;

            const matchesStatus =
                statusFilter === "ALL" ||
                status === statusFilter;

            const searchableText = [
                item.request_number,
                item.request_title,
                item.supplier_name,
                item.article_name,
                item.supplier_reference,
                item.employee_first_name,
                item.employee_last_name,
                item.purchase_order_email,
                item.quote_number
            ]
                .filter(Boolean)
                .join(" ")
                .toLowerCase();

            const matchesSearch =
                !normalizedSearch ||
                searchableText.includes(normalizedSearch);

            return matchesStatus && matchesSearch;
        });
    }, [receipts, search, statusFilter]);

    /* =====================================================
       GROUPEMENT PAR DEMANDE
    ===================================================== */

    const groupedRequests = useMemo(() => {
        const groups = new Map();

        filteredReceipts.forEach(item => {
            const requestId = String(
                item.request_id ?? `sans-demande-${item.receipt_id}`
            );

            if (!groups.has(requestId)) {
                groups.set(requestId, {
                    id: requestId,
                    number: item.request_number ||
                        `Demande #${item.request_id || "—"}`,
                    title: item.request_title || "Sans titre",
                    employee: [
                        item.employee_first_name,
                        item.employee_last_name
                    ].filter(Boolean).join(" ") || "Demandeur non renseigné",
                    articles: []
                });
            }

            groups.get(requestId).articles.push(item);
        });

        return Array.from(groups.values()).map(group => {
            const ordered = group.articles.reduce(
                (sum, item) =>
                    sum + (Number(item.ordered_quantity) || 0),
                0
            );

            const received = group.articles.reduce(
                (sum, item) =>
                    sum + (Number(item.received_quantity) || 0),
                0
            );

            const remaining = group.articles.reduce(
                (sum, item) =>
                    sum + (Number(item.remaining_quantity) || 0),
                0
            );

            const completeCount = group.articles.filter(
                item => getReceiptStatus(item).className === "complete"
            ).length;

            const partialCount = group.articles.filter(
                item => getReceiptStatus(item).className === "partial"
            ).length;

            const pendingCount = group.articles.filter(
                item => getReceiptStatus(item).className === "pending"
            ).length;

            const progress = ordered > 0
                ? Math.min((received / ordered) * 100, 100)
                : 0;

            let status = "pending";

            if (completeCount === group.articles.length) {
                status = "complete";
            } else if (received > 0) {
                status = "partial";
            }

            return {
                ...group,
                ordered,
                received,
                remaining,
                completeCount,
                partialCount,
                pendingCount,
                progress,
                status
            };
        });
    }, [filteredReceipts]);

    /* =====================================================
       OUVERTURE / FERMETURE DES DEMANDES
    ===================================================== */

    const toggleRequest = useCallback((requestId) => {
        setExpandedRequests(previous => {
            const next = new Set(previous);

            if (next.has(requestId)) {
                next.delete(requestId);
            } else {
                next.add(requestId);
            }

            return next;
        });
    }, []);

    const closeHistory = () => setSelectedReceipt(null);

    /* =====================================================
       ÉTAPE DE RÉCEPTION D'UN ARTICLE
    ===================================================== */

    const renderArticleSteps = (item) => {
        const status = getReceiptStatus(item);

        const received = Number(item.received_quantity) || 0;
        const ordered = Number(item.ordered_quantity) || 0;

        const progress = ordered > 0
            ? Math.min((received / ordered) * 100, 100)
            : 0;

        const isPartial = status.className === "partial";
        const isComplete = status.className === "complete";

        return (
            <div className="po-article-timeline">
                <div className={`po-timeline-step ${received > 0 ? "done" : "current"}`}>
                    <span className="po-timeline-dot">
                        {received > 0 ? <Icon name="check" size={12} /> : "1"}
                    </span>
                    <span>En attente</span>
                </div>

                <div className={`po-timeline-line ${isPartial || isComplete ? "done" : ""}`} />

                <div className={`po-timeline-step ${isPartial ? "current" : isComplete ? "done" : ""}`}>
                    <span className="po-timeline-dot">
                        {isComplete ? <Icon name="check" size={12} /> : "2"}
                    </span>
                    <span>Réception partielle</span>
                </div>

                <div className={`po-timeline-line ${isComplete ? "done" : ""}`} />

                <div className={`po-timeline-step ${isComplete ? "done current" : ""}`}>
                    <span className="po-timeline-dot">
                        {isComplete ? <Icon name="check" size={12} /> : "3"}
                    </span>
                    <span>Réception complète</span>
                </div>

                <div className="po-article-progress">
                    <div className="po-article-progress-label">
                        <span>Avancement de l'article</span>
                        <strong>{progress.toFixed(1)} %</strong>
                    </div>

                    <div className="po-article-progress-track">
                        <div
                            className="po-article-progress-value"
                            style={{ width: `${progress}%` }}
                        />
                    </div>
                </div>
            </div>
        );
    };

    /* =====================================================
       RENDU
    ===================================================== */

    return (
        <div className="manager-po-tracking">

            {/* HEADER */}

            <header className="po-tracking-header">
                <div>
                    <span className="po-tracking-eyebrow">
                        ESPACE MANAGER
                    </span>

                    <h1>Suivi des réceptions</h1>

                    <p>
                        Suivez l'avancement des commandes et les étapes
                        de réception des articles de votre département.
                    </p>
                </div>

                <button
                    type="button"
                    className="po-refresh-button"
                    onClick={() => loadReceipts(true)}
                    disabled={loading || refreshing}
                >
                    <Icon
                        name="refresh"
                        size={17}
                        className={refreshing ? "po-spinning" : ""}
                    />
                    Actualiser
                </button>
            </header>

            {/* ERREUR */}

            {error && (
                <div className="po-error-banner">
                    <Icon name="alert" size={19} />
                    <span>{error}</span>

                    <button
                        type="button"
                        onClick={() => loadReceipts()}
                    >
                        Réessayer
                    </button>
                </div>
            )}

            {/* STATISTIQUES */}

            <section className="po-statistics-grid">
                <article className="po-stat-card">
                    <div className="po-stat-icon orange">
                        <Icon name="file" size={21} />
                    </div>
                    <div>
                        <span>Demandes suivies</span>
                        <strong>{formatNumber(statistics.totalRequests)}</strong>
                        <small>Demandes avec réception</small>
                    </div>
                </article>

                <article className="po-stat-card">
                    <div className="po-stat-icon blue">
                        <Icon name="package" size={21} />
                    </div>
                    <div>
                        <span>Articles suivis</span>
                        <strong>{formatNumber(statistics.totalArticles)}</strong>
                        <small>Lignes de réception</small>
                    </div>
                </article>

                <article className="po-stat-card">
                    <div className="po-stat-icon green">
                        <Icon name="check" size={21} />
                    </div>
                    <div>
                        <span>Quantité reçue</span>
                        <strong>{formatNumber(statistics.received)}</strong>
                        <small>{statistics.progress.toFixed(1)} % réceptionné</small>
                    </div>
                </article>

                <article className="po-stat-card">
                    <div className="po-stat-icon amber">
                        <Icon name="clock" size={21} />
                    </div>
                    <div>
                        <span>Quantité restante</span>
                        <strong>{formatNumber(statistics.remaining)}</strong>
                        <small>Unités à réceptionner</small>
                    </div>
                </article>
            </section>

            {/* PROGRESSION GLOBALE */}

            <section className="po-progress-section">
                <div className="po-section-heading">
                    <div>
                        <h2>Progression globale</h2>
                        <p>Avancement de toutes les quantités commandées</p>
                    </div>

                    <strong>{statistics.progress.toFixed(1)} %</strong>
                </div>

                <div className="po-progress-track">
                    <div
                        className="po-progress-value"
                        style={{ width: `${statistics.progress}%` }}
                    />
                </div>

                <div className="po-progress-legend">
                    <span>
                        <i className="received-dot" />
                        Reçu : {formatNumber(statistics.received)}
                    </span>
                    <span>
                        <i className="remaining-dot" />
                        Restant : {formatNumber(statistics.remaining)}
                    </span>
                </div>
            </section>

            {/* LISTE DES DEMANDES */}

            <section className="po-table-section po-requests-section">
                <div className="po-section-heading po-table-heading">
                    <div>
                        <h2>Demandes et étapes de réception</h2>
                        <p>
                            {groupedRequests.length} demande(s) affichée(s)
                            sur {statistics.totalRequests}
                        </p>
                    </div>

                    <div className="po-status-summary">
                        <span>{statistics.complete} articles complets</span>
                        <span>{statistics.partial} partiels</span>
                        <span>{statistics.pending} en attente</span>
                    </div>
                </div>

                {/* RECHERCHE ET FILTRE */}

                <div className="po-toolbar">
                    <div className="po-search-box">
                        <Icon name="search" size={18} />

                        <input
                            type="search"
                            value={search}
                            onChange={event => setSearch(event.target.value)}
                            placeholder="Rechercher une demande, un article, un fournisseur..."
                        />

                        {search && (
                            <button
                                type="button"
                                onClick={() => setSearch("")}
                                aria-label="Effacer la recherche"
                            >
                                <Icon name="close" size={16} />
                            </button>
                        )}
                    </div>

                    <div className="po-filter-box">
                        <Icon name="filter" size={17} />

                        <select
                            value={statusFilter}
                            onChange={event => setStatusFilter(event.target.value)}
                        >
                            <option value="ALL">Tous les statuts</option>
                            <option value="complete">Réception complète</option>
                            <option value="partial">Réception partielle</option>
                            <option value="pending">En attente</option>
                        </select>

                        <Icon name="chevronDown" size={15} />
                    </div>
                </div>

                {/* CONTENU */}

                {loading ? (
                    <div className="po-state-container">
                        <div className="po-loader" />
                        <strong>Chargement des demandes...</strong>
                        <p>Récupération des étapes de réception.</p>
                    </div>
                ) : groupedRequests.length === 0 ? (
                    <div className="po-state-container">
                        <div className="po-empty-icon">
                            <Icon name="package" size={27} />
                        </div>

                        <strong>
                            {receipts.length === 0
                                ? "Aucune réception disponible"
                                : "Aucune demande trouvée"}
                        </strong>

                        <p>
                            {receipts.length === 0
                                ? "Les demandes avec des articles à réceptionner apparaîtront ici."
                                : "Modifiez votre recherche ou vos filtres."}
                        </p>
                    </div>
                ) : (
                    <div className="po-requests-list">
                        {groupedRequests.map(group => {
                            const isExpanded = expandedRequests.has(group.id);

                            return (
                                <article
                                    className={`po-request-card ${isExpanded ? "is-expanded" : ""}`}
                                    key={group.id}
                                >
                                    {/* EN-TÊTE DE LA DEMANDE */}

                                    <button
                                        type="button"
                                        className="po-request-header"
                                        onClick={() => toggleRequest(group.id)}
                                        aria-expanded={isExpanded}
                                    >
                                        <div className="po-request-icon">
                                            <Icon name="file" size={22} />
                                        </div>

                                        <div className="po-request-main">
                                            <div className="po-request-title-line">
                                                <strong>{group.number}</strong>

                                                <span className={`po-status-badge ${group.status}`}>
                                                    {group.status === "complete"
                                                        ? "Réception complète"
                                                        : group.status === "partial"
                                                            ? "Réception partielle"
                                                            : "En attente"}
                                                </span>
                                            </div>

                                            <span className="po-request-title">
                                                {group.title}
                                            </span>

                                            <div className="po-request-meta">
                                                <span>
                                                    <Icon name="user" size={14} />
                                                    {group.employee}
                                                </span>

                                                <span>
                                                    <Icon name="package" size={14} />
                                                    {group.articles.length} article(s)
                                                </span>

                                                <span>
                                                    <Icon name="check" size={14} />
                                                    {group.completeCount} complet(s)
                                                </span>
                                            </div>
                                        </div>

                                        <div className="po-request-progress">
                                            <div className="po-request-progress-label">
                                                <span>Progression</span>
                                                <strong>{group.progress.toFixed(1)} %</strong>
                                            </div>

                                            <div className="po-request-progress-track">
                                                <span
                                                    style={{ width: `${group.progress}%` }}
                                                />
                                            </div>

                                            <small>
                                                {formatNumber(group.received)} / {formatNumber(group.ordered)} unités reçues
                                            </small>
                                        </div>

                                        <div className="po-request-chevron">
                                            <Icon
                                                name={isExpanded ? "chevronUp" : "chevronDown"}
                                                size={20}
                                            />
                                        </div>
                                    </button>

                                    {/* ARTICLES DE LA DEMANDE */}

                                    {isExpanded && (
                                        <div className="po-request-content">
                                            <div className="po-request-content-heading">
                                                <div>
                                                    <h3>Articles de la demande</h3>
                                                    <p>
                                                        Suivi individuel des étapes de réception
                                                    </p>
                                                </div>

                                                <div className="po-request-totals">
                                                    <span>
                                                        Reçu : <strong>{formatNumber(group.received)}</strong>
                                                    </span>
                                                    <span>
                                                        Restant : <strong>{formatNumber(group.remaining)}</strong>
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="po-request-articles">
                                                {group.articles.map((item, index) => {
                                                    const status = getReceiptStatus(item);
                                                    const articleKey =
                                                        item.receipt_id ||
                                                        `${group.id}-${item.selection_id || index}`;

                                                    return (
                                                        <div
                                                            className="po-article-card"
                                                            key={articleKey}
                                                        >
                                                            <div className="po-article-header">
                                                                <div className="po-article-name">
                                                                    <span className="po-article-number">
                                                                        Article {index + 1}
                                                                    </span>

                                                                    <h4>
                                                                        {item.article_name ||
                                                                            "Article non renseigné"}
                                                                    </h4>

                                                                    {item.supplier_reference && (
                                                                        <small>
                                                                            Référence : {item.supplier_reference}
                                                                        </small>
                                                                    )}
                                                                </div>

                                                                <span className={`po-status-badge ${status.className}`}>
                                                                    <Icon name={status.icon} size={14} />
                                                                    {status.label}
                                                                </span>
                                                            </div>

                                                            <div className="po-article-information">
                                                                <div>
                                                                    <span>Fournisseur</span>
                                                                    <strong>
                                                                        {item.supplier_name ||
                                                                            "Non renseigné"}
                                                                    </strong>
                                                                </div>

                                                                <div>
                                                                    <span>Devis</span>
                                                                    <strong>
                                                                        {item.quote_number ||
                                                                            `Devis #${item.quote_id || "—"}`}
                                                                    </strong>
                                                                </div>

                                                                <div>
                                                                    <span>Commandé</span>
                                                                    <strong>
                                                                        {formatNumber(item.ordered_quantity)}
                                                                    </strong>
                                                                </div>

                                                                <div>
                                                                    <span>Reçu</span>
                                                                    <strong className="po-quantity-received">
                                                                        {formatNumber(item.received_quantity)}
                                                                    </strong>
                                                                </div>

                                                                <div>
                                                                    <span>Restant</span>
                                                                    <strong className="po-quantity-remaining">
                                                                        {formatNumber(item.remaining_quantity)}
                                                                    </strong>
                                                                </div>

                                                                <div>
                                                                    <span>Dernière réception</span>
                                                                    <strong>
                                                                        {formatDate(item.last_received_at)}
                                                                    </strong>
                                                                </div>
                                                            </div>

                                                            {renderArticleSteps(item)}

                                                            <div className="po-article-footer">
                                                                <span>
                                                                    Bon de commande :{" "}
                                                                    <strong>
                                                                        {item.purchase_order_status || "Non renseigné"}
                                                                    </strong>
                                                                </span>

                                                                <button
                                                                    type="button"
                                                                    className="po-history-button"
                                                                    onClick={() => setSelectedReceipt(item)}
                                                                >
                                                                    <Icon name="history" size={16} />
                                                                    Voir l'historique
                                                                </button>
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}
                                </article>
                            );
                        })}
                    </div>
                )}
            </section>

            {/* HISTORIQUE */}

            {selectedReceipt && (
                <div
                    className="po-modal-overlay"
                    onMouseDown={event => {
                        if (event.target === event.currentTarget) {
                            closeHistory();
                        }
                    }}
                >
                    <div
                        className="po-history-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="po-history-title"
                    >
                        <div className="po-modal-header">
                            <div>
                                <span>HISTORIQUE</span>
                                <h2 id="po-history-title">
                                    Historique des réceptions
                                </h2>
                                <p>
                                    {selectedReceipt.article_name ||
                                        "Article non renseigné"}
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={closeHistory}
                                aria-label="Fermer"
                            >
                                <Icon name="close" size={20} />
                            </button>
                        </div>

                        <div className="po-history-summary">
                            <div>
                                <span>Commandé</span>
                                <strong>
                                    {formatNumber(selectedReceipt.ordered_quantity)}
                                </strong>
                            </div>

                            <div>
                                <span>Reçu</span>
                                <strong>
                                    {formatNumber(selectedReceipt.received_quantity)}
                                </strong>
                            </div>

                            <div>
                                <span>Restant</span>
                                <strong>
                                    {formatNumber(selectedReceipt.remaining_quantity)}
                                </strong>
                            </div>
                        </div>

                        <div className="po-history-list">
                            {Array.isArray(selectedReceipt.receipt_history) &&
                            selectedReceipt.receipt_history.length > 0 ? (
                                selectedReceipt.receipt_history.map(entry => (
                                    <div
                                        className="po-history-entry"
                                        key={entry.id}
                                    >
                                        <div className="po-history-marker">
                                            <Icon name="check" size={17} />
                                        </div>

                                        <div className="po-history-entry-content">
                                            <div>
                                                <strong>
                                                    +{formatNumber(entry.quantity_received)} unité(s)
                                                </strong>

                                                <span>
                                                    {formatDate(entry.received_at)}
                                                </span>
                                            </div>

                                            <p>
                                                <Icon name="user" size={14} />
                                                {[
                                                    entry.received_by_first_name,
                                                    entry.received_by_last_name
                                                ].filter(Boolean).join(" ") ||
                                                    "Utilisateur non renseigné"}
                                            </p>

                                            {entry.note && (
                                                <div className="po-history-note">
                                                    {entry.note}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <div className="po-history-empty">
                                    <Icon name="history" size={24} />
                                    <strong>Aucun historique disponible</strong>
                                    <p>
                                        Aucune réception détaillée n'est enregistrée.
                                    </p>
                                </div>
                            )}
                        </div>

                        <div className="po-modal-footer">
                            <button type="button" onClick={closeHistory}>
                                Fermer
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PurchaseOrderTracking;