
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
    FiPackage,
    FiSearch,
    FiRefreshCw,
    FiTruck,
    FiCheckCircle,
    FiClock,
    FiAlertCircle,
    FiCalendar,
    FiChevronDown,
    FiChevronUp,
    FiBox,
    FiFileText,
    FiInbox
} from "react-icons/fi";

import employeeRequestService from "../../../services/api/employee/employeeRequestService";
import "./MyTracking.css";

const STATUS_CONFIG = {
    EN_ATTENTE: {
        label: "En attente",
        className: "pending",
        icon: FiClock
    },
    PARTIELLEMENT_LIVRE: {
        label: "Partiellement reçu",
        className: "partial",
        icon: FiTruck
    },
    LIVRE: {
        label: "Entièrement reçu",
        className: "delivered",
        icon: FiCheckCircle
    }
};

const formatDate = (date) => {
    if (!date) return "—";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) return "—";

    return new Intl.DateTimeFormat("fr-FR", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    }).format(parsedDate);
};

const formatNumber = (value) => {
    const number = Number(value);

    if (!Number.isFinite(number)) return "0";

    return new Intl.NumberFormat("fr-FR", {
        maximumFractionDigits: 3
    }).format(number);
};

const getStatus = (status) => {
    return STATUS_CONFIG[status] || {
        label: status || "Non renseigné",
        className: "unknown",
        icon: FiAlertCircle
    };
};

const MyTracking = () => {
    const [receipts, setReceipts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");

    // Les demandes sont fermées par défaut.
    const [expandedRequests, setExpandedRequests] = useState({});

    // Ouverture indépendante des détails de chaque article.
    const [expandedReceipts, setExpandedReceipts] = useState([]);

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("TOUS");

    const fetchReceipts = useCallback(async (isRefresh = false) => {
        try {
            if (isRefresh) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            setError("");

            const data =
                await employeeRequestService.getMyPurchaseOrderReceipts();

            setReceipts(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error("Erreur récupération suivi commandes :", err);

            setError(
                err.response?.data?.message ||
                "Impossible de récupérer le suivi de vos bons de commande."
            );
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        fetchReceipts();
    }, [fetchReceipts]);

    // Filtrage des articles.
    const filteredReceipts = useMemo(() => {
        const normalizedSearch = search.trim().toLowerCase();

        return receipts.filter((receipt) => {
            const matchesStatus =
                statusFilter === "TOUS" ||
                receipt.receipt_status === statusFilter;

            const searchableText = [
                receipt.request_number,
                receipt.request_title,
                receipt.supplier_name,
                receipt.article_name,
                receipt.supplier_reference,
                receipt.quote_number,
                receipt.purchase_order_email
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

    // Regroupement des articles par demande.
    const groupedReceipts = useMemo(() => {
        const groups = new Map();

        filteredReceipts.forEach((receipt) => {
            const requestId = String(
                receipt.request_id ??
                receipt.request_number ??
                receipt.receipt_id
            );

            if (!groups.has(requestId)) {
                groups.set(requestId, {
                    id: requestId,
                    number: receipt.request_number || `Demande #${requestId}`,
                    title: receipt.request_title || "Demande sans titre",
                    articles: []
                });
            }

            groups.get(requestId).articles.push(receipt);
        });

        return Array.from(groups.values());
    }, [filteredReceipts]);

    // Statistiques générales.
    const statistics = useMemo(() => {
        return {
            total: receipts.length,
            pending: receipts.filter(
                (item) => item.receipt_status === "EN_ATTENTE"
            ).length,
            partial: receipts.filter(
                (item) => item.receipt_status === "PARTIELLEMENT_LIVRE"
            ).length,
            delivered: receipts.filter(
                (item) => item.receipt_status === "LIVRE"
            ).length
        };
    }, [receipts]);

    // Ouvrir / fermer une demande.
    const toggleRequest = (requestId) => {
        setExpandedRequests((previous) => ({
            ...previous,
            [requestId]: !previous[requestId]
        }));
    };

    // Ouvrir / fermer les détails d'un article.
    const toggleReceipt = (receiptId) => {
        setExpandedReceipts((previous) =>
            previous.includes(receiptId)
                ? previous.filter((id) => id !== receiptId)
                : [...previous, receiptId]
        );
    };

    // Historique des réceptions.
    const renderHistory = (history) => {
        if (!Array.isArray(history) || history.length === 0) {
            return (
                <div className="tracking-history-empty">
                    Aucune réception enregistrée pour le moment.
                </div>
            );
        }

        return (
            <div className="tracking-history-list">
                {history.map((entry) => {
                    const receiverName = [
                        entry.received_by_first_name,
                        entry.received_by_last_name
                    ]
                        .filter(Boolean)
                        .join(" ");

                    return (
                        <div
                            className="tracking-history-item"
                            key={entry.id}
                        >
                            <div className="tracking-history-marker">
                                <FiCheckCircle />
                            </div>

                            <div className="tracking-history-content">
                                <div className="tracking-history-heading">
                                    <strong>
                                        {formatNumber(entry.quantity_received)}{" "}
                                        unité(s) reçue(s)
                                    </strong>

                                    <span>
                                        {formatDate(entry.received_at)}
                                    </span>
                                </div>

                                {receiverName && (
                                    <p>
                                        Enregistré par : {receiverName}
                                    </p>
                                )}

                                {entry.note && (
                                    <p className="tracking-history-note">
                                        {entry.note}
                                    </p>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        );
    };

    return (
        <div className="employee-tracking-page">
            {/* EN-TÊTE DE LA PAGE */}
            <div className="tracking-page-header">
                <div>
                    <div className="tracking-breadcrumb">
                        Espace employé <span>/</span> Suivi des commandes
                    </div>

                    <h1>Suivi des bons de commande</h1>

                    <p>
                        Consultez l'état de vos commandes et l'évolution
                        des réceptions de vos articles.
                    </p>
                </div>

                <button
                    type="button"
                    className="tracking-refresh-btn"
                    onClick={() => fetchReceipts(true)}
                    disabled={loading || refreshing}
                >
                    <FiRefreshCw
                        className={refreshing ? "tracking-spinning" : ""}
                    />
                    Actualiser
                </button>
            </div>

            {/* STATISTIQUES */}
            <div className="tracking-statistics">
                <div className="tracking-stat-card">
                    <div className="tracking-stat-icon total">
                        <FiPackage />
                    </div>
                    <div>
                        <span>Total des articles</span>
                        <strong>{statistics.total}</strong>
                    </div>
                </div>

                <div className="tracking-stat-card">
                    <div className="tracking-stat-icon pending">
                        <FiClock />
                    </div>
                    <div>
                        <span>En attente</span>
                        <strong>{statistics.pending}</strong>
                    </div>
                </div>

                <div className="tracking-stat-card">
                    <div className="tracking-stat-icon partial">
                        <FiTruck />
                    </div>
                    <div>
                        <span>Réceptions partielles</span>
                        <strong>{statistics.partial}</strong>
                    </div>
                </div>

                <div className="tracking-stat-card">
                    <div className="tracking-stat-icon delivered">
                        <FiCheckCircle />
                    </div>
                    <div>
                        <span>Entièrement reçus</span>
                        <strong>{statistics.delivered}</strong>
                    </div>
                </div>
            </div>

            {/* RECHERCHE ET FILTRES */}
            <div className="tracking-toolbar">
                <div className="tracking-search">
                    <FiSearch />
                    <input
                        type="text"
                        placeholder="Rechercher un article, fournisseur, demande..."
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                    />
                </div>

                <select
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                    className="tracking-status-filter"
                >
                    <option value="TOUS">Tous les statuts</option>
                    <option value="EN_ATTENTE">En attente</option>
                    <option value="PARTIELLEMENT_LIVRE">
                        Partiellement reçu
                    </option>
                    <option value="LIVRE">Entièrement reçu</option>
                </select>
            </div>

            {/* ERREUR */}
            {error && (
                <div className="tracking-error">
                    <FiAlertCircle />
                    <span>{error}</span>

                    <button
                        type="button"
                        onClick={() => fetchReceipts()}
                    >
                        Réessayer
                    </button>
                </div>
            )}

            {/* CHARGEMENT */}
            {loading ? (
                <div className="tracking-loading">
                    <div className="tracking-loader" />
                    <p>Chargement de vos bons de commande...</p>
                </div>
            ) : filteredReceipts.length === 0 ? (
                /* AUCUN RÉSULTAT */
                <div className="tracking-empty">
                    <div className="tracking-empty-icon">
                        <FiInbox />
                    </div>

                    <h3>
                        {receipts.length === 0
                            ? "Aucun bon de commande"
                            : "Aucun résultat"}
                    </h3>

                    <p>
                        {receipts.length === 0
                            ? "Vos commandes apparaîtront ici lorsqu'elles seront prises en charge."
                            : "Aucun article ne correspond à votre recherche ou au filtre sélectionné."}
                    </p>
                </div>
            ) : (
                /* LISTE DES DEMANDES */
                <div className="tracking-results">
                    <div className="tracking-results-heading">
                        <h2>Mes demandes et leurs articles</h2>

                        <span>
                            {filteredReceipts.length} article(s) ·{" "}
                            {groupedReceipts.length} demande(s)
                        </span>
                    </div>

                    <div className="tracking-receipts-list">
                        {groupedReceipts.map((group) => {
                            const isRequestOpen =
                                Boolean(expandedRequests[group.id]);

                            return (
                                <section
                                    className={`tracking-request-group ${
                                        isRequestOpen ? "is-open" : ""
                                    }`}
                                    key={group.id}
                                >
                                    {/* EN-TÊTE CLIQUABLE DE LA DEMANDE */}
                                    <button
                                        type="button"
                                        className="tracking-request-header"
                                        onClick={() =>
                                            toggleRequest(group.id)
                                        }
                                        aria-expanded={isRequestOpen}
                                    >
                                        <div className="tracking-request-icon">
                                            <FiFileText />
                                        </div>

                                        <div className="tracking-request-info">
                                            <div className="tracking-request-title-line">
                                                <span className="tracking-request-number">
                                                    {group.number}
                                                </span>

                                                <span className="tracking-request-count">
                                                    {group.articles.length} article(s)
                                                </span>
                                            </div>

                                            <h3>{group.title}</h3>
                                        </div>

                                        <span className="tracking-request-toggle">
                                            <span>
                                                {isRequestOpen ? "Fermer" : "Ouvrir"}
                                            </span>

                                            {isRequestOpen ? (
                                                <FiChevronUp />
                                            ) : (
                                                <FiChevronDown />
                                            )}
                                        </span>
                                    </button>

                                    {/* ARTICLES : AFFICHÉS UNIQUEMENT SI LA DEMANDE EST OUVERTE */}
                                    {isRequestOpen && (
                                        <div className="tracking-request-articles">
                                            {group.articles.map((receipt) => {
                                                const status = getStatus(
                                                    receipt.receipt_status
                                                );

                                                const StatusIcon = status.icon;

                                                const isExpanded =
                                                    expandedReceipts.includes(
                                                        receipt.receipt_id
                                                    );

                                                const ordered =
                                                    Number(receipt.ordered_quantity) || 0;

                                                const received =
                                                    Number(receipt.received_quantity) || 0;

                                                const remaining =
                                                    Number(receipt.remaining_quantity) || 0;

                                                const progress = ordered > 0
                                                    ? Math.min(
                                                        (received / ordered) * 100,
                                                        100
                                                    )
                                                    : 0;

                                                return (
                                                    <article
                                                        className="tracking-receipt-card"
                                                        key={receipt.receipt_id}
                                                    >
                                                        {/* INFORMATIONS PRINCIPALES */}
                                                        <div className="tracking-receipt-main">
                                                            <div className="tracking-product-icon">
                                                                <FiBox />
                                                            </div>

                                                            <div className="tracking-product-info">
                                                                <div className="tracking-product-top">
                                                                    <h3>
                                                                        {receipt.article_name ||
                                                                            "Article sans désignation"}
                                                                    </h3>

                                                                    <span
                                                                        className={`tracking-status-badge ${status.className}`}
                                                                    >
                                                                        <StatusIcon />
                                                                        {status.label}
                                                                    </span>
                                                                </div>

                                                                <div className="tracking-product-meta">
                                                                    {receipt.supplier_reference && (
                                                                        <span>
                                                                            Réf. :{" "}
                                                                            {receipt.supplier_reference}
                                                                        </span>
                                                                    )}

                                                                    <span>
                                                                        <FiTruck />
                                                                        {receipt.supplier_name ||
                                                                            "Fournisseur"}
                                                                    </span>

                                                                    {receipt.quote_number && (
                                                                        <span>
                                                                            <FiFileText />
                                                                            Devis :{" "}
                                                                            {receipt.quote_number}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </div>

                                                            <button
                                                                type="button"
                                                                className="tracking-expand-btn"
                                                                onClick={() =>
                                                                    toggleReceipt(
                                                                        receipt.receipt_id
                                                                    )
                                                                }
                                                                aria-expanded={isExpanded}
                                                                aria-label={
                                                                    isExpanded
                                                                        ? "Masquer les détails"
                                                                        : "Afficher les détails"
                                                                }
                                                            >
                                                                {isExpanded
                                                                    ? <FiChevronUp />
                                                                    : <FiChevronDown />}
                                                            </button>
                                                        </div>

                                                        {/* QUANTITÉS */}
                                                        <div className="tracking-quantity-section">
                                                            <div className="tracking-quantity-item">
                                                                <span>Commandée</span>
                                                                <strong>
                                                                    {formatNumber(ordered)}
                                                                </strong>
                                                            </div>

                                                            <div className="tracking-quantity-item received">
                                                                <span>Reçue</span>
                                                                <strong>
                                                                    {formatNumber(received)}
                                                                </strong>
                                                            </div>

                                                            <div className="tracking-quantity-item remaining">
                                                                <span>Restante</span>
                                                                <strong>
                                                                    {formatNumber(remaining)}
                                                                </strong>
                                                            </div>
                                                        </div>

                                                        {/* PROGRESSION */}
                                                        <div className="tracking-progress-section">
                                                            <div className="tracking-progress-label">
                                                                <span>
                                                                    Progression de réception
                                                                </span>

                                                                <strong>
                                                                    {Math.round(progress)}%
                                                                </strong>
                                                            </div>

                                                            <div className="tracking-progress-track">
                                                                <div
                                                                    className={`tracking-progress-fill ${status.className}`}
                                                                    style={{
                                                                        width: `${progress}%`
                                                                    }}
                                                                />
                                                            </div>
                                                        </div>

                                                        {/* DÉTAILS ET HISTORIQUE */}
                                                        {isExpanded && (
                                                            <div className="tracking-receipt-details">
                                                                <div className="tracking-detail-grid">
                                                                    <div>
                                                                        <span>Demande</span>
                                                                        <strong>
                                                                            {receipt.request_title ||
                                                                                receipt.request_number ||
                                                                                "—"}
                                                                        </strong>
                                                                    </div>

                                                                    <div>
                                                                        <span>Numéro du devis</span>
                                                                        <strong>
                                                                            {receipt.quote_number || "—"}
                                                                        </strong>
                                                                    </div>

                                                                    <div>
                                                                        <span>Bon de commande</span>
                                                                        <strong>
                                                                            {receipt.purchase_order_email ||
                                                                                "Non renseigné"}
                                                                        </strong>
                                                                    </div>

                                                                    <div>
                                                                        <span>
                                                                            Date de dernière réception
                                                                        </span>
                                                                        <strong>
                                                                            {formatDate(
                                                                                receipt.last_received_at
                                                                            )}
                                                                        </strong>
                                                                    </div>

                                                                    <div>
                                                                        <span>Prix unitaire TTC</span>
                                                                        <strong>
                                                                            {receipt.unit_price_ttc != null
                                                                                ? `${formatNumber(
                                                                                    receipt.unit_price_ttc
                                                                                )} ${receipt.currency || "TND"}`
                                                                                : "—"}
                                                                        </strong>
                                                                    </div>

                                                                    <div>
                                                                        <span>Total TTC</span>
                                                                        <strong>
                                                                            {receipt.line_total_ttc != null
                                                                                ? `${formatNumber(
                                                                                    receipt.line_total_ttc
                                                                                )} ${receipt.currency || "TND"}`
                                                                                : "—"}
                                                                        </strong>
                                                                    </div>

                                                                    <div>
                                                                        <span>Création du suivi</span>
                                                                        <strong>
                                                                            {formatDate(
                                                                                receipt.receipt_created_at
                                                                            )}
                                                                        </strong>
                                                                    </div>

                                                                    <div>
                                                                        <span>Dernière mise à jour</span>
                                                                        <strong>
                                                                            {formatDate(
                                                                                receipt.receipt_updated_at
                                                                            )}
                                                                        </strong>
                                                                    </div>
                                                                </div>

                                                                <div className="tracking-history-section">
                                                                    <div className="tracking-history-title">
                                                                        <FiCalendar />
                                                                        <h4>
                                                                            Historique des réceptions
                                                                        </h4>
                                                                    </div>

                                                                    {renderHistory(
                                                                        receipt.receipt_history
                                                                    )}
                                                                </div>
                                                            </div>
                                                        )}
                                                    </article>
                                                );
                                            })}
                                        </div>
                                    )}
                                </section>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
};

export default MyTracking;
