
import React, { useEffect, useMemo, useState } from "react";

import {
    FiClipboard,
    FiClock,
    FiAlertCircle,
    FiCheckCircle,
    FiShoppingCart,
    FiFileText,
    FiTruck,
    FiPackage,
    FiRefreshCw
} from "react-icons/fi";

import {
    ResponsiveContainer,
    AreaChart,
    Area,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    PieChart,
    Pie,
    Cell
} from "recharts";

import managerDashboardService from "../../../services/api/manager/managerDashboardService";

import "./Dashboard.css";

const STATUS_COLORS = {
    EN_ATTENTE: "#f59e0b",
    EN_REVISION: "#8b5cf6",
    CORRIGER: "#ef4444",
    APPROUVEE: "#10b981",
    ACHAT: "#3b82f6",
    EN_COURS: "#6366f1",
    LIVREE: "#14b8a6"
};

const STATUS_LABELS = {
    EN_ATTENTE: "En attente",
    EN_REVISION: "En révision",
    CORRIGER: "À corriger",
    APPROUVEE: "Approuvée",
    REJETEE: "Rejetée",
    EN_DEVIS: "En devis",
    DEVIS_RECU: "Devis reçu",
    ACHAT: "En achat",
    EN_COURS: "En cours",
    LIVREE: "Livrée",
    ANNULEE: "Annulée"
};

const PRIORITY_LABELS = {
    FAIBLE: "Faible",
    MOYENNE: "Moyenne",
    HAUTE: "Haute",
    URGENTE: "Urgente"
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

const formatChartDate = (date) => {
    if (!date) return "";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) return "";

    return new Intl.DateTimeFormat("fr-FR", {
        day: "2-digit",
        month: "short"
    }).format(parsedDate);
};

const StatCard = ({ title, value, icon: Icon, color, description }) => (
    <div className="manager-stat-card">
        <div
            className="manager-stat-icon"
            style={{ backgroundColor: `${color}15`, color }}
        >
            <Icon />
        </div>

        <div className="manager-stat-content">
            <span className="manager-stat-title">{title}</span>

            <strong className="manager-stat-value">
                {Number(value || 0).toLocaleString("fr-FR")}
            </strong>

            <span className="manager-stat-description">
                {description}
            </span>
        </div>
    </div>
);

const Dashboard = () => {
    const [dashboard, setDashboard] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const fetchDashboard = async () => {
        try {
            setLoading(true);
            setError("");

            const data = await managerDashboardService.getDashboard();

            setDashboard(data);
        } catch (err) {
            console.error("Erreur chargement Dashboard Manager :", err);

            setError(
                err.response?.data?.message ||
                "Impossible de charger les données du tableau de bord."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDashboard();
    }, []);

    const statistics = dashboard?.statistics || {};

    const dailyActivity = useMemo(() => {
        return (dashboard?.dailyActivity || []).map((item) => ({
            ...item,
            displayDate: formatChartDate(item.date),
            requests: Number(item.requests || 0),
            consultations: Number(item.consultations || 0),
            quotes: Number(item.quotes || 0)
        }));
    }, [dashboard]);

    const recentRequests = dashboard?.recentRequests || [];

    const distributionData = useMemo(() => {
        const items = [
            {
                name: "En attente",
                value: Number(statistics.pending || 0),
                color: STATUS_COLORS.EN_ATTENTE
            },
            {
                name: "En révision",
                value: Number(statistics.revision || 0),
                color: STATUS_COLORS.EN_REVISION
            },
            {
                name: "Approuvées",
                value: Number(statistics.approved || 0),
                color: STATUS_COLORS.APPROUVEE
            },
            {
                name: "En achat",
                value: Number(statistics.purchasing || 0),
                color: STATUS_COLORS.ACHAT
            },
            {
                name: "En cours",
                value: Number(statistics.inProgress || 0),
                color: STATUS_COLORS.EN_COURS
            },
            {
                name: "Livrées",
                value: Number(statistics.delivered || 0),
                color: STATUS_COLORS.LIVREE
            }
        ];

        return items.filter((item) => item.value > 0);
    }, [statistics]);

    const getEmployeeName = (request) => {
        const firstName =
            request.first_name ||
            request.employee_first_name ||
            request.requester_first_name ||
            "";

        const lastName =
            request.last_name ||
            request.employee_last_name ||
            request.requester_last_name ||
            "";

        return `${firstName} ${lastName}`.trim() || "Non renseigné";
    };

    const getStatusClass = (status) => {
        return `manager-status-${String(status || "")
            .toLowerCase()
            .replace(/_/g, "-")}`;
    };

    const getPriorityClass = (priority) => {
        return `manager-priority-${String(priority || "")
            .toLowerCase()}`;
    };

    if (loading) {
        return (
            <div className="manager-dashboard-loading">
                <div className="manager-dashboard-spinner"></div>
                <p>Chargement du tableau de bord...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="manager-dashboard-error">
                <FiAlertCircle />

                <h3>Une erreur est survenue</h3>

                <p>{error}</p>

                <button onClick={fetchDashboard}>
                    <FiRefreshCw />
                    Réessayer
                </button>
            </div>
        );
    }

    return (
        <div className="manager-dashboard">

            {/* PAGE HEADER */}
            <div className="manager-dashboard-heading">
                <div>
                    <h1>Tableau de bord</h1>

                    <p>
                        Vue générale des demandes et des activités de votre département.
                    </p>
                </div>

                <button
                    className="manager-dashboard-refresh"
                    onClick={fetchDashboard}
                    title="Actualiser les données"
                >
                    <FiRefreshCw />
                    Actualiser
                </button>
            </div>

            {/* STATISTICS */}
            <section className="manager-statistics-grid">

                <StatCard
                    title="Total des demandes"
                    value={statistics.total}
                    icon={FiClipboard}
                    color="#f58220"
                    description="Demandes du département"
                />

                <StatCard
                    title="En attente"
                    value={statistics.pending}
                    icon={FiClock}
                    color="#f59e0b"
                    description="Demandes à traiter"
                />

                <StatCard
                    title="En révision"
                    value={statistics.revision}
                    icon={FiAlertCircle}
                    color="#8b5cf6"
                    description="Demandes à corriger"
                />

                <StatCard
                    title="Approuvées"
                    value={statistics.approved}
                    icon={FiCheckCircle}
                    color="#10b981"
                    description="Demandes validées"
                />

                <StatCard
                    title="Consultations actives"
                    value={statistics.activeConsultations}
                    icon={FiShoppingCart}
                    color="#3b82f6"
                    description="Consultations en cours"
                />

                <StatCard
                    title="Total des devis"
                    value={statistics.totalQuotes}
                    icon={FiFileText}
                    color="#6366f1"
                    description="Devis reçus"
                />

                <StatCard
                    title="En cours"
                    value={statistics.inProgress}
                    icon={FiTruck}
                    color="#0ea5e9"
                    description="Demandes en traitement"
                />

                <StatCard
                    title="Livrées"
                    value={statistics.delivered}
                    icon={FiPackage}
                    color="#14b8a6"
                    description="Demandes terminées"
                />

            </section>

            {/* CHARTS */}
            <section className="manager-dashboard-charts">

                <div className="manager-dashboard-panel manager-activity-panel">

                    <div className="manager-panel-heading">
                        <div>
                            <h2>Activité du département</h2>
                            <p>Évolution des activités sur les 30 derniers jours</p>
                        </div>
                    </div>

                    {dailyActivity.length > 0 ? (
                        <div className="manager-chart-container">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={dailyActivity}>
                                    <defs>
                                        <linearGradient
                                            id="managerRequestsGradient"
                                            x1="0"
                                            y1="0"
                                            x2="0"
                                            y2="1"
                                        >
                                            <stop
                                                offset="5%"
                                                stopColor="#f58220"
                                                stopOpacity={0.25}
                                            />
                                            <stop
                                                offset="95%"
                                                stopColor="#f58220"
                                                stopOpacity={0}
                                            />
                                        </linearGradient>
                                    </defs>

                                    <CartesianGrid
                                        strokeDasharray="3 3"
                                        vertical={false}
                                        stroke="#edf0f3"
                                    />

                                    <XAxis
                                        dataKey="displayDate"
                                        tick={{ fontSize: 11 }}
                                        axisLine={false}
                                        tickLine={false}
                                        minTickGap={25}
                                    />

                                    <YAxis
                                        allowDecimals={false}
                                        tick={{ fontSize: 11 }}
                                        axisLine={false}
                                        tickLine={false}
                                        width={35}
                                    />

                                    <Tooltip />

                                    <Legend />

                                    <Area
                                        type="monotone"
                                        dataKey="requests"
                                        name="Demandes"
                                        stroke="#f58220"
                                        fill="url(#managerRequestsGradient)"
                                        strokeWidth={2.5}
                                    />

                                    <Area
                                        type="monotone"
                                        dataKey="consultations"
                                        name="Consultations"
                                        stroke="#3b82f6"
                                        fill="transparent"
                                        strokeWidth={2}
                                    />

                                    <Area
                                        type="monotone"
                                        dataKey="quotes"
                                        name="Devis"
                                        stroke="#10b981"
                                        fill="transparent"
                                        strokeWidth={2}
                                    />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    ) : (
                        <div className="manager-chart-empty">
                            Aucune activité disponible pour cette période.
                        </div>
                    )}

                </div>

                <div className="manager-dashboard-panel manager-distribution-panel">

                    <div className="manager-panel-heading">
                        <div>
                            <h2>Répartition des demandes</h2>
                            <p>Demandes par statut</p>
                        </div>
                    </div>

                    {distributionData.length > 0 ? (
                        <>
                            <div className="manager-pie-chart">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={distributionData}
                                            dataKey="value"
                                            nameKey="name"
                                            cx="50%"
                                            cy="50%"
                                            innerRadius={65}
                                            outerRadius={95}
                                            paddingAngle={3}
                                        >
                                            {distributionData.map((entry) => (
                                                <Cell
                                                    key={entry.name}
                                                    fill={entry.color}
                                                />
                                            ))}
                                        </Pie>

                                        <Tooltip />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>

                            <div className="manager-distribution-legend">
                                {distributionData.map((item) => (
                                    <div
                                        className="manager-distribution-item"
                                        key={item.name}
                                    >
                                        <div className="manager-distribution-label">
                                            <span
                                                className="manager-legend-dot"
                                                style={{
                                                    backgroundColor: item.color
                                                }}
                                            />
                                            <span>{item.name}</span>
                                        </div>

                                        <strong>{item.value}</strong>
                                    </div>
                                ))}
                            </div>
                        </>
                    ) : (
                        <div className="manager-chart-empty">
                            Aucune demande à afficher.
                        </div>
                    )}

                </div>

            </section>

            {/* ADDITIONAL STATISTICS */}
            <section className="manager-dashboard-secondary-stats">

                <div className="manager-secondary-stat">
                    <span>Demandes approuvées au total</span>
                    <strong>
                        {Number(
                            statistics.totalApprovedRequests || 0
                        ).toLocaleString("fr-FR")}
                    </strong>
                </div>

                <div className="manager-secondary-stat">
                    <span>Consultations terminées</span>
                    <strong>
                        {Number(
                            statistics.completedConsultations || 0
                        ).toLocaleString("fr-FR")}
                    </strong>
                </div>

            </section>

            {/* RECENT REQUESTS */}
            <section className="manager-dashboard-panel manager-recent-requests">

                <div className="manager-panel-heading">
                    <div>
                        <h2>Demandes récentes</h2>
                        <p>Les cinq dernières demandes de votre département</p>
                    </div>

                    <span className="manager-recent-count">
                        {recentRequests.length} demande(s)
                    </span>
                </div>

                {recentRequests.length > 0 ? (
                    <div className="manager-table-wrapper">
                        <table className="manager-dashboard-table">

                            <thead>
                                <tr>
                                    <th>Référence</th>
                                    <th>Demandeur</th>
                                    <th>Date</th>
                                    <th>Priorité</th>
                                    <th>Statut</th>
                                </tr>
                            </thead>

                            <tbody>
                                {recentRequests.map((request) => (
                                    <tr key={request.id}>
                                        <td className="manager-request-reference">
                                            {request.request_number || `#${request.id}`}
                                        </td>

                                        <td>{getEmployeeName(request)}</td>

                                        <td>
                                            {formatDate(
                                                request.created_at ||
                                                request.createdAt
                                            )}
                                        </td>

                                        <td>
                                            <span
                                                className={`manager-priority-badge ${getPriorityClass(request.priority)}`}
                                            >
                                                {PRIORITY_LABELS[request.priority] ||
                                                    request.priority ||
                                                    "—"}
                                            </span>
                                        </td>

                                        <td>
                                            <span
                                                className={`manager-status-badge ${getStatusClass(request.status)}`}
                                            >
                                                {STATUS_LABELS[request.status] ||
                                                    request.status ||
                                                    "—"}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>

                        </table>
                    </div>
                ) : (
                    <div className="manager-chart-empty">
                        Aucune demande récente.
                    </div>
                )}

            </section>

        </div>
    );
};

export default Dashboard;
