
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import managerRequestsService from "../../../services/api/manager/managerRequestsService";

import "./Quotes.css";

const STATUS_LABELS = {
    EN_ATTENTE: "En attente",
    RECUE: "Reçu",
    RECU: "Reçu",
    ACCEPTE: "Accepté",
    ACCEPTEE: "Accepté",
    REFUSE: "Refusé",
    REFUSEE: "Refusé",
    ANNULE: "Annulé",
    ANNULEE: "Annulé",
};

const normalizeStatus = (status) =>
    String(status || "EN_ATTENTE").trim().toUpperCase();

const getStatusClass = (status) => {
    const normalized = normalizeStatus(status);

    if (["ACCEPTE", "ACCEPTEE"].includes(normalized)) return "success";
    if (["REFUSE", "REFUSEE", "ANNULE", "ANNULEE"].includes(normalized)) {
        return "danger";
    }
    if (["RECUE", "RECU"].includes(normalized)) return "info";

    return "warning";
};

const formatDate = (value) => {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "—";

    return new Intl.DateTimeFormat("fr-FR", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    }).format(date);
};

const formatAmount = (amount, currency = "TND") => {
    const value = Number(amount);

    if (!Number.isFinite(value)) return "Non renseigné";

    return new Intl.NumberFormat("fr-TN", {
        style: "currency",
        currency: /^[A-Z]{3}$/.test(currency || "") ? currency : "TND",
        maximumFractionDigits: 3,
    }).format(value);
};

const getInitials = (name) => {
    if (!name) return "F";

    return name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join("");
};

const getSupplierName = (quote) =>
    quote.supplier_name || "Fournisseur inconnu";

const getRequesterName = (quote) =>
    quote.requester_name ||
    [quote.requester_first_name, quote.requester_last_name]
        .filter(Boolean)
        .join(" ") ||
    "Non renseigné";

const Quotes = () => {
    const navigate = useNavigate();

    const [quotes, setQuotes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("ALL");
    const [sortOrder, setSortOrder] = useState("recent");

    const loadQuotes = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const data = await managerRequestsService.getQuotes();

            setQuotes(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error("Erreur chargement devis :", err);

            setError(
                err.response?.data?.message ||
                "Impossible de récupérer les devis. Veuillez réessayer."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadQuotes();
    }, [loadQuotes]);

    const filteredQuotes = useMemo(() => {
        const normalizedSearch = search.trim().toLowerCase();

        const result = quotes.filter((quote) => {
            const status = normalizeStatus(quote.quote_status);

            const matchesStatus =
                statusFilter === "ALL" || status === statusFilter;

            const searchableText = [
                quote.quote_number,
                quote.quote_id,
                quote.request_number,
                quote.request_title,
                quote.supplier_name,
                quote.supplier_email,
                getRequesterName(quote),
            ]
                .filter(Boolean)
                .join(" ")
                .toLowerCase();

            return (
                matchesStatus &&
                (!normalizedSearch || searchableText.includes(normalizedSearch))
            );
        });

        return result.sort((a, b) => {
            if (sortOrder === "amount_desc") {
                return Number(b.total_amount || 0) - Number(a.total_amount || 0);
            }

            if (sortOrder === "amount_asc") {
                return Number(a.total_amount || 0) - Number(b.total_amount || 0);
            }

            return (
                new Date(b.quote_created_at || 0).getTime() -
                new Date(a.quote_created_at || 0).getTime()
            );
        });
    }, [quotes, search, statusFilter, sortOrder]);

    const statistics = useMemo(() => {
        const totalAmount = quotes.reduce(
            (sum, quote) => sum + (Number(quote.total_amount) || 0),
            0
        );

        const suppliers = new Set(
            quotes.map((quote) => quote.supplier_id).filter(Boolean)
        );

        const requests = new Set(
            quotes.map((quote) => quote.request_id).filter(Boolean)
        );

        const attachments = quotes.reduce(
            (sum, quote) =>
                sum + (Array.isArray(quote.attachments) ? quote.attachments.length : 0),
            0
        );

        return {
            total: quotes.length,
            suppliers: suppliers.size,
            requests: requests.size,
            attachments,
            totalAmount,
        };
    }, [quotes]);

    const openQuote = (quote) => {
        navigate(`/manager/quotes/${quote.quote_id}`);
    };

    return (
        <div className="manager-quotes-page">
            <div className="manager-quotes-header">
                <div>
                    <span className="manager-quotes-eyebrow">
                        ESPACE MANAGER
                    </span>

                    <h1>Gestion des devis</h1>

                    <p>
                        Consultez les offres des fournisseurs et suivez les devis
                        associés aux demandes de votre département.
                    </p>
                </div>

                <button
                    type="button"
                    className="mq-refresh-button"
                    onClick={loadQuotes}
                    disabled={loading}
                >
                    <span className={loading ? "mq-refresh-icon spinning" : "mq-refresh-icon"}>
                        ↻
                    </span>
                    Actualiser
                </button>
            </div>

            <div className="mq-statistics">
                <div className="mq-stat-card">
                    <div className="mq-stat-icon orange">▤</div>
                    <div>
                        <span>Total des devis</span>
                        <strong>{statistics.total}</strong>
                        <small>Devis enregistrés</small>
                    </div>
                </div>

                <div className="mq-stat-card">
                    <div className="mq-stat-icon blue">♙</div>
                    <div>
                        <span>Fournisseurs</span>
                        <strong>{statistics.suppliers}</strong>
                        <small>Fournisseurs concernés</small>
                    </div>
                </div>

                <div className="mq-stat-card">
                    <div className="mq-stat-icon purple">▣</div>
                    <div>
                        <span>Demandes concernées</span>
                        <strong>{statistics.requests}</strong>
                        <small>Demandes avec devis</small>
                    </div>
                </div>

                <div className="mq-stat-card">
                    <div className="mq-stat-icon green">⌑</div>
                    <div>
                        <span>Pièces jointes</span>
                        <strong>{statistics.attachments}</strong>
                        <small>Documents disponibles</small>
                    </div>
                </div>
            </div>

            <div className="mq-overview-card">
                <div className="mq-overview-content">
                    <div>
                        <span className="mq-overview-label">
                            MONTANT CUMULÉ DES DEVIS
                        </span>
                        <h2>{formatAmount(statistics.totalAmount)}</h2>
                        <p>
                            Somme des montants des devis enregistrés dans votre département.
                        </p>
                    </div>

                    <div className="mq-overview-decoration">TND</div>
                </div>
            </div>

            <section className="mq-list-section">
                <div className="mq-section-heading">
                    <div>
                        <h2>Liste des devis</h2>
                        <p>
                            Retrouvez et consultez les propositions des fournisseurs.
                        </p>
                    </div>

                    <span className="mq-results-count">
                        {filteredQuotes.length} résultat(s)
                    </span>
                </div>

                <div className="mq-toolbar">
                    <div className="mq-search">
                        <span>⌕</span>
                        <input
                            type="search"
                            placeholder="Rechercher un devis, fournisseur ou demande..."
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                        />
                    </div>

                    <select
                        value={statusFilter}
                        onChange={(event) => setStatusFilter(event.target.value)}
                        aria-label="Filtrer par statut"
                    >
                        <option value="ALL">Tous les statuts</option>
                        <option value="EN_ATTENTE">En attente</option>
                        <option value="RECUE">Reçu</option>
                        <option value="ACCEPTE">Accepté</option>
                        <option value="REFUSE">Refusé</option>
                    </select>

                    <select
                        value={sortOrder}
                        onChange={(event) => setSortOrder(event.target.value)}
                        aria-label="Trier les devis"
                    >
                        <option value="recent">Plus récents</option>
                        <option value="amount_desc">Montant décroissant</option>
                        <option value="amount_asc">Montant croissant</option>
                    </select>
                </div>

                {error && (
                    <div className="mq-error-state">
                        <div className="mq-error-icon">!</div>
                        <div>
                            <strong>Chargement impossible</strong>
                            <p>{error}</p>
                        </div>
                        <button type="button" onClick={loadQuotes}>
                            Réessayer
                        </button>
                    </div>
                )}

                {loading ? (
                    <div className="mq-loading-state">
                        <div className="mq-spinner" />
                        <p>Chargement des devis...</p>
                    </div>
                ) : !error && filteredQuotes.length === 0 ? (
                    <div className="mq-empty-state">
                        <div className="mq-empty-icon">▤</div>
                        <h3>
                            {quotes.length === 0
                                ? "Aucun devis disponible"
                                : "Aucun résultat trouvé"}
                        </h3>
                        <p>
                            {quotes.length === 0
                                ? "Les devis reçus pour les demandes de votre département apparaîtront ici."
                                : "Essayez de modifier votre recherche ou vos filtres."}
                        </p>

                        {(search || statusFilter !== "ALL") && (
                            <button
                                type="button"
                                onClick={() => {
                                    setSearch("");
                                    setStatusFilter("ALL");
                                }}
                            >
                                Réinitialiser les filtres
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="mq-table-wrapper">
                        <table className="mq-table">
                            <thead>
                                <tr>
                                    <th>DEVIS</th>
                                    <th>FOURNISSEUR</th>
                                    <th>DEMANDE ASSOCIÉE</th>
                                    <th>DEMANDEUR</th>
                                    <th>MONTANT</th>
                                    <th>DATE</th>
                                    <th>STATUT</th>
                                    <th>ACTION</th>
                                </tr>
                            </thead>

                            <tbody>
                                {filteredQuotes.map((quote) => {
                                    const status = normalizeStatus(quote.quote_status);
                                    const attachments = Array.isArray(quote.attachments)
                                        ? quote.attachments.length
                                        : 0;

                                    return (
                                        <tr key={quote.quote_id}>
                                            <td>
                                                <div className="mq-quote-reference">
                                                    <strong>
                                                        {quote.quote_number ||
                                                            `DEV-${quote.quote_id}`}
                                                    </strong>
                                                    <small>
                                                        {attachments} document(s)
                                                    </small>
                                                </div>
                                            </td>

                                            <td>
                                                <div className="mq-supplier-cell">
                                                    <div className="mq-avatar">
                                                        {getInitials(getSupplierName(quote))}
                                                    </div>
                                                    <div>
                                                        <strong>{getSupplierName(quote)}</strong>
                                                        <small>{quote.supplier_email || "—"}</small>
                                                    </div>
                                                </div>
                                            </td>

                                            <td>
                                                <div className="mq-request-cell">
                                                    <strong>
                                                        {quote.request_number || `#${quote.request_id}`}
                                                    </strong>
                                                    <small>{quote.request_title || "Sans titre"}</small>
                                                </div>
                                            </td>

                                            <td>
                                                <span className="mq-requester-name">
                                                    {getRequesterName(quote)}
                                                </span>
                                            </td>

                                            <td>
                                                <strong className="mq-amount">
                                                    {formatAmount(quote.total_amount, quote.currency)}
                                                </strong>
                                            </td>

                                            <td>
                                                <span className="mq-date">
                                                    {formatDate(quote.quote_created_at)}
                                                </span>
                                            </td>

                                            <td>
                                                <span className={`mq-status mq-status-${getStatusClass(status)}`}>
                                                    {STATUS_LABELS[status] || status.replaceAll("_", " ")}
                                                </span>
                                            </td>

                                            <td>
                                                <button
                                                    type="button"
                                                    className="mq-view-button"
                                                    onClick={() => openQuote(quote)}
                                                    title="Consulter le devis"
                                                >
                                                    Consulter
                                                    <span>→</span>
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
        </div>
    );
};

export default Quotes;
