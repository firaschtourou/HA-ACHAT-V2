
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    Search,
    RefreshCw,
    FileText,
    Package,
    CalendarDays,
    Eye,
    AlertCircle,
    SlidersHorizontal,
    X
} from "lucide-react";

import responsableAchatService from "../../../services/api/responsableAchat/responsableAchatService";

import "./Requests.css";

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

const PRIORITY_LABELS = {
    URGENTE: "Urgente",
    HAUTE: "Haute",
    MOYENNE: "Moyenne",
    FAIBLE: "Faible"
};

const getPriorityClass = (priority) => {
    return String(priority || "MOYENNE").toLowerCase();
};

const Requests = () => {
    const navigate = useNavigate();

    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");

    const [search, setSearch] = useState("");
    const [priorityFilter, setPriorityFilter] = useState("TOUTES");

    const loadRequests = async (isRefresh = false) => {
        try {
            if (isRefresh) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            setError("");

            const response =
                await responsableAchatService.getApprovedRequests();

            const data = Array.isArray(response?.data)
                ? response.data
                : Array.isArray(response)
                    ? response
                    : [];

            setRequests(data);
        } catch (err) {
            console.error(
                "[ResponsableAchat] Erreur chargement demandes approuvées:",
                err
            );

            setError(
                err.response?.data?.message ||
                "Impossible de charger les demandes approuvées."
            );
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        loadRequests();
    }, []);

    const filteredRequests = useMemo(() => {
        const normalizedSearch = search.trim().toLowerCase();

        return requests.filter((request) => {
            const matchesSearch =
                !normalizedSearch ||
                [
                    request.request_number,
                    request.title,
                    request.description,
                    request.department_name,
                    request.requester_first_name,
                    request.requester_last_name
                ]
                    .filter(Boolean)
                    .some((value) =>
                        String(value)
                            .toLowerCase()
                            .includes(normalizedSearch)
                    );

            const matchesPriority =
                priorityFilter === "TOUTES" ||
                String(request.priority || "").toUpperCase() ===
                    priorityFilter;

            return matchesSearch && matchesPriority;
        });
    }, [requests, search, priorityFilter]);

    const statistics = useMemo(() => {
        return {
            total: requests.length,
            urgent: requests.filter(
                (request) =>
                    String(request.priority).toUpperCase() === "URGENTE"
            ).length,
            articles: requests.reduce(
                (total, request) =>
                    total + Number(request.item_count || 0),
                0
            )
        };
    }, [requests]);

    const handleOpenDetails = (request) => {
        navigate(`/purchase/requests/${request.id}`);
    };

    const clearFilters = () => {
        setSearch("");
        setPriorityFilter("TOUTES");
    };

    return (
        <div className="purchase-requests-page">

            {/* PAGE HEADER */}
            <div className="purchase-requests-header">
                <div className="purchase-requests-heading">
                    <div className="purchase-requests-title-icon">
                        <FileText size={24} />
                    </div>

                    <div>
                        <h1>Demandes approuvées</h1>
                        <p>
                            Consultez les demandes validées par les managers
                            et préparez les consultations fournisseurs.
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    className="purchase-requests-refresh"
                    onClick={() => loadRequests(true)}
                    disabled={loading || refreshing}
                >
                    <RefreshCw
                        size={17}
                        className={refreshing ? "is-spinning" : ""}
                    />
                    Actualiser
                </button>
            </div>

            {/* STATISTICS */}
            <div className="purchase-requests-stats">

                <div className="purchase-request-stat-card">
                    <div className="purchase-request-stat-icon orange">
                        <FileText size={21} />
                    </div>

                    <div>
                        <span className="purchase-request-stat-label">
                            Demandes approuvées
                        </span>
                        <strong>{statistics.total}</strong>
                    </div>
                </div>

                <div className="purchase-request-stat-card">
                    <div className="purchase-request-stat-icon red">
                        <AlertCircle size={21} />
                    </div>

                    <div>
                        <span className="purchase-request-stat-label">
                            Priorité urgente
                        </span>
                        <strong>{statistics.urgent}</strong>
                    </div>
                </div>

                <div className="purchase-request-stat-card">
                    <div className="purchase-request-stat-icon blue">
                        <Package size={21} />
                    </div>

                    <div>
                        <span className="purchase-request-stat-label">
                            Articles demandés
                        </span>
                        <strong>{statistics.articles}</strong>
                    </div>
                </div>

            </div>

            {/* FILTERS */}
            <div className="purchase-requests-toolbar">

                <div className="purchase-requests-search">
                    <Search size={19} />

                    <input
                        type="text"
                        placeholder="Rechercher par numéro, titre, département..."
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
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

                <div className="purchase-requests-filter">
                    <SlidersHorizontal size={17} />

                    <select
                        value={priorityFilter}
                        onChange={(event) =>
                            setPriorityFilter(event.target.value)
                        }
                    >
                        <option value="TOUTES">Toutes les priorités</option>
                        <option value="URGENTE">Urgente</option>
                        <option value="HAUTE">Haute</option>
                        <option value="MOYENNE">Moyenne</option>
                        <option value="FAIBLE">Faible</option>
                    </select>
                </div>

                {(search || priorityFilter !== "TOUTES") && (
                    <button
                        type="button"
                        className="purchase-requests-clear"
                        onClick={clearFilters}
                    >
                        Réinitialiser
                    </button>
                )}

            </div>

            {/* CONTENT */}
            <div className="purchase-requests-content">

                <div className="purchase-requests-table-header">
                    <div>
                        <h2>Liste des demandes</h2>
                        <p>
                            {filteredRequests.length} demande(s) affichée(s)
                        </p>
                    </div>
                </div>

                {loading ? (
                    <div className="purchase-requests-state">
                        <div className="purchase-requests-loader" />
                        <p>Chargement des demandes...</p>
                    </div>
                ) : error ? (
                    <div className="purchase-requests-state error">
                        <AlertCircle size={35} />
                        <h3>Une erreur est survenue</h3>
                        <p>{error}</p>

                        <button
                            type="button"
                            onClick={() => loadRequests()}
                        >
                            Réessayer
                        </button>
                    </div>
                ) : filteredRequests.length === 0 ? (
                    <div className="purchase-requests-state empty">
                        <FileText size={42} />

                        <h3>
                            {requests.length === 0
                                ? "Aucune demande approuvée"
                                : "Aucun résultat"}
                        </h3>

                        <p>
                            {requests.length === 0
                                ? "Les demandes validées par les managers apparaîtront ici."
                                : "Aucune demande ne correspond à vos critères de recherche."}
                        </p>

                        {(search || priorityFilter !== "TOUTES") && (
                            <button
                                type="button"
                                onClick={clearFilters}
                            >
                                Effacer les filtres
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="purchase-requests-table-wrapper">
                        <table className="purchase-requests-table">
                            <thead>
                                <tr>
                                    <th>Référence</th>
                                    <th>Demande</th>
                                    <th>Département</th>
                                    <th>Demandeur</th>
                                    <th>Articles</th>
                                    <th>Priorité</th>
                                    <th>Date</th>
                                    <th>Action</th>
                                </tr>
                            </thead>

                            <tbody>
                                {filteredRequests.map((request) => (
                                    <tr key={request.id}>
                                        <td>
                                            <span className="purchase-request-reference">
                                                {request.request_number || `#${request.id}`}
                                            </span>
                                        </td>

                                        <td>
                                            <div className="purchase-request-name">
                                                <strong>
                                                    {request.title || "Sans titre"}
                                                </strong>

                                                <span>
                                                    {request.description
                                                        ? request.description
                                                        : "Aucune description"}
                                                </span>
                                            </div>
                                        </td>

                                        <td>
                                            <span className="purchase-request-department">
                                                {request.department_name || "—"}
                                            </span>
                                        </td>

                                        <td>
                                            <span className="purchase-request-requester">
                                                {[
                                                    request.requester_first_name,
                                                    request.requester_last_name
                                                ]
                                                    .filter(Boolean)
                                                    .join(" ") || "—"}
                                            </span>
                                        </td>

                                        <td>
                                            <div className="purchase-request-quantity">
                                                <strong>
                                                    {Number(request.item_count || 0)}
                                                </strong>
                                                <span>
                                                    {Number(request.total_quantity || 0)} unité(s)
                                                </span>
                                            </div>
                                        </td>

                                        <td>
                                            <span
                                                className={`purchase-request-priority ${getPriorityClass(request.priority)}`}
                                            >
                                                {PRIORITY_LABELS[
                                                    String(request.priority || "").toUpperCase()
                                                ] || request.priority || "Non définie"}
                                            </span>
                                        </td>

                                        <td>
                                            <span className="purchase-request-date">
                                                <CalendarDays size={15} />
                                                {formatDate(request.created_at)}
                                            </span>
                                        </td>

                                        <td>
                                            <button
                                                type="button"
                                                className="purchase-request-view-button"
                                                onClick={() =>
                                                    handleOpenDetails(request)
                                                }
                                                title="Consulter la demande"
                                            >
                                                <Eye size={17} />
                                                Détails
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

            </div>
        </div>
    );
};

export default Requests;
