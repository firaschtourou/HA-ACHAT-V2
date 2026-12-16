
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

const getRequesterName = (request) =>
    request.requester_name ||
    [
        request.requester_first_name,
        request.requester_last_name,
    ].filter(Boolean).join(" ") ||
    "Non renseigné";

const getSupplierName = (quote) =>
    quote.supplier_name ||
    quote.supplier?.name ||
    "Fournisseur inconnu";

const getQuoteDate = (quote) =>
    quote.quote_created_at ||
    quote.received_at ||
    quote.created_at ||
    quote.quote_date ||
    null;

const getQuoteStatus = (quote) =>
    normalizeStatus(quote.quote_status || quote.status);

const getInitials = (name) => {
    if (!name) return "D";

    return name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join("");
};

const groupQuotesByRequest = (quotes) => {
    const groups = new Map();

    quotes.forEach((quote) => {
        const requestId = Number(quote.request_id);

        if (!Number.isSafeInteger(requestId) || requestId <= 0) {
            return;
        }

        if (!groups.has(requestId)) {
            groups.set(requestId, {
                request_id: requestId,
                request_number: quote.request_number,
                request_title:
                    quote.request_title ||
                    quote.request?.title ||
                    "Demande sans intitulé",
                request_status:
                    quote.request_status ||
                    quote.request?.status ||
                    null,
                requester_name:
                    quote.requester_name ||
                    quote.request?.requester_name ||
                    null,
                requester_first_name:
                    quote.requester_first_name ||
                    quote.request?.requester_first_name ||
                    null,
                requester_last_name:
                    quote.requester_last_name ||
                    quote.request?.requester_last_name ||
                    null,
                department_name:
                    quote.department_name ||
                    quote.request?.department_name ||
                    null,
                quotes: [],
            });
        }

        groups.get(requestId).quotes.push(quote);
    });

    return Array.from(groups.values()).map((request) => {
        const suppliers = new Map();

        let attachmentCount = 0;
        let latestDate = null;

        request.quotes.forEach((quote) => {
            const supplierId =
                quote.supplier_id ||
                quote.supplier?.id ||
                getSupplierName(quote);

            suppliers.set(String(supplierId), getSupplierName(quote));

            attachmentCount += Array.isArray(quote.attachments)
                ? quote.attachments.length
                : 0;

            const date = getQuoteDate(quote);

            if (
                date &&
                (!latestDate ||
                    new Date(date).getTime() >
                    new Date(latestDate).getTime())
            ) {
                latestDate = date;
            }
        });

        return {
            ...request,
            suppliers: Array.from(suppliers.values()),
            supplier_count: suppliers.size,
            quote_count: request.quotes.length,
            attachment_count: attachmentCount,
            latest_date: latestDate,
            statuses: [
                ...new Set(request.quotes.map(getQuoteStatus)),
            ],
        };
    });
};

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
                err.message ||
                "Impossible de récupérer les demandes."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadQuotes();
    }, [loadQuotes]);

    // Une seule ligne par demande.
    const requests = useMemo(
        () => groupQuotesByRequest(quotes),
        [quotes]
    );

    const filteredRequests = useMemo(() => {
        const normalizedSearch = search
            .trim()
            .toLocaleLowerCase("fr");

        const result = requests.filter((request) => {
            const matchesStatus =
                statusFilter === "ALL" ||
                request.statuses.includes(statusFilter);

            const searchableText = [
                request.request_number,
                request.request_id,
                request.request_title,
                request.requester_name,
                request.requester_first_name,
                request.requester_last_name,
                ...request.suppliers,
                ...request.quotes.map((quote) => quote.quote_number),
            ]
                .filter(Boolean)
                .join(" ")
                .toLocaleLowerCase("fr");

            return (
                matchesStatus &&
                (
                    !normalizedSearch ||
                    searchableText.includes(normalizedSearch)
                )
            );
        });

        return result.sort((a, b) => {
            if (sortOrder === "suppliers_desc") {
                return b.supplier_count - a.supplier_count;
            }

            if (sortOrder === "quotes_desc") {
                return b.quote_count - a.quote_count;
            }

            return (
                new Date(b.latest_date || 0).getTime() -
                new Date(a.latest_date || 0).getTime()
            );
        });
    }, [requests, search, statusFilter, sortOrder]);

    const statistics = useMemo(() => {
        const suppliers = new Set();

        let attachments = 0;

        quotes.forEach((quote) => {
            const supplierId =
                quote.supplier_id ||
                quote.supplier?.id ||
                getSupplierName(quote);

            suppliers.add(String(supplierId));

            attachments += Array.isArray(quote.attachments)
                ? quote.attachments.length
                : 0;
        });

        return {
            requests: requests.length,
            quotes: quotes.length,
            suppliers: suppliers.size,
            attachments,
        };
    }, [quotes, requests]);

    const openRequest = (request) => {
        // L'identifiant transmis à la page de détail est celui
        // de la DEMANDE, et non celui d'un devis.
        navigate(`/manager/quotes/${request.request_id}`);
    };

    return (
        <div className="manager-quotes-page">
            <div className="manager-quotes-header">
                <div>
                    <span className="manager-quotes-eyebrow">
                        ESPACE MANAGER
                    </span>

                    <h1>Demandes et offres fournisseurs</h1>

                    <p>
                        Consultez les demandes et retrouvez toutes les
                        propositions des fournisseurs dans une seule vue.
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
                    <div className="mq-stat-icon orange">▣</div>
                    <div>
                        <span>Demandes concernées</span>
                        <strong>{statistics.requests}</strong>
                        <small>Demandes avec offres</small>
                    </div>
                </div>

                <div className="mq-stat-card">
                    <div className="mq-stat-icon blue">▤</div>
                    <div>
                        <span>Devis reçus</span>
                        <strong>{statistics.quotes}</strong>
                        <small>Offres fournisseurs</small>
                    </div>
                </div>

                <div className="mq-stat-card">
                    <div className="mq-stat-icon purple">♙</div>
                    <div>
                        <span>Fournisseurs</span>
                        <strong>{statistics.suppliers}</strong>
                        <small>Fournisseurs concernés</small>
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

            <section className="mq-list-section">
                <div className="mq-section-heading">
                    <div>
                        <h2>Liste des demandes</h2>
                        <p>
                            Chaque demande regroupe les devis de tous
                            les fournisseurs associés.
                        </p>
                    </div>

                    <span className="mq-results-count">
                        {filteredRequests.length} demande(s)
                    </span>
                </div>

                <div className="mq-toolbar">
                    <div className="mq-search">
                        <span>⌕</span>
                        <input
                            type="search"
                            placeholder="Rechercher une demande, un fournisseur..."
                            value={search}
                            onChange={(event) =>
                                setSearch(event.target.value)
                            }
                        />
                    </div>

                    <select
                        value={statusFilter}
                        onChange={(event) =>
                            setStatusFilter(event.target.value)
                        }
                        aria-label="Filtrer par statut des devis"
                    >
                        <option value="ALL">Tous les statuts</option>
                        <option value="EN_ATTENTE">En attente</option>
                        <option value="RECUE">Reçu</option>
                        <option value="ACCEPTE">Accepté</option>
                        <option value="REFUSE">Refusé</option>
                    </select>

                    <select
                        value={sortOrder}
                        onChange={(event) =>
                            setSortOrder(event.target.value)
                        }
                        aria-label="Trier les demandes"
                    >
                        <option value="recent">Plus récentes</option>
                        <option value="suppliers_desc">
                            Plus de fournisseurs
                        </option>
                        <option value="quotes_desc">
                            Plus de devis
                        </option>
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
                        <p>Chargement des demandes...</p>
                    </div>
                ) : !error && filteredRequests.length === 0 ? (
                    <div className="mq-empty-state">
                        <div className="mq-empty-icon">▣</div>
                        <h3>
                            {requests.length === 0
                                ? "Aucune demande avec devis"
                                : "Aucun résultat trouvé"}
                        </h3>
                        <p>
                            {requests.length === 0
                                ? "Les demandes ayant reçu des offres fournisseurs apparaîtront ici."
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
                                    <th>DEMANDE</th>
                                    <th>DEMANDEUR</th>
                                    <th>FOURNISSEURS</th>
                                    <th>NOMBRE DE DEVIS</th>
                                    <th>DOCUMENTS</th>
                                    <th>DERNIÈRE OFFRE</th>
                                    <th>STATUTS</th>
                                    <th>ACTION</th>
                                </tr>
                            </thead>

                            <tbody>
                                {filteredRequests.map((request) => (
                                    <tr key={request.request_id}>
                                        <td>
                                            <div className="mq-request-cell">
                                                <strong>
                                                    {request.request_number ||
                                                        `DEM-${request.request_id}`}
                                                </strong>
                                                <small>
                                                    {request.request_title}
                                                </small>
                                            </div>
                                        </td>

                                        <td>
                                            <span className="mq-requester-name">
                                                {getRequesterName(request)}
                                            </span>
                                        </td>

                                        <td>
                                            <div className="mq-request-suppliers">
                                                <div className="mq-supplier-avatars">
                                                    {request.suppliers
                                                        .slice(0, 3)
                                                        .map((supplier, index) => (
                                                            <span
                                                                className="mq-avatar"
                                                                key={`${supplier}-${index}`}
                                                                title={supplier}
                                                            >
                                                                {getInitials(supplier)}
                                                            </span>
                                                        ))}
                                                </div>

                                                <strong>
                                                    {request.supplier_count}
                                                </strong>
                                                <small>
                                                    {request.suppliers
                                                        .slice(0, 2)
                                                        .join(", ")}
                                                    {request.supplier_count > 2
                                                        ? ` +${request.supplier_count - 2}`
                                                        : ""}
                                                </small>
                                            </div>
                                        </td>

                                        <td>
                                            <span className="mq-count-badge">
                                                {request.quote_count} devis
                                            </span>
                                        </td>

                                        <td>
                                            <span className="mq-date">
                                                {request.attachment_count} fichier(s)
                                            </span>
                                        </td>

                                        <td>
                                            <span className="mq-date">
                                                {formatDate(request.latest_date)}
                                            </span>
                                        </td>

                                        <td>
                                            <div className="mq-status-list">
                                                {request.statuses.map((status) => (
                                                    <span
                                                        key={status}
                                                        className={`mq-status mq-status-${getStatusClass(status)}`}
                                                    >
                                                        {STATUS_LABELS[status] ||
                                                            status.replaceAll("_", " ")}
                                                    </span>
                                                ))}
                                            </div>
                                        </td>

                                        <td>
                                            <button
                                                type="button"
                                                className="mq-view-button"
                                                onClick={() => openRequest(request)}
                                                title="Consulter tous les articles de la demande"
                                            >
                                                Voir la demande
                                                <span>→</span>
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
        </div>
    );
};

export default Quotes;
