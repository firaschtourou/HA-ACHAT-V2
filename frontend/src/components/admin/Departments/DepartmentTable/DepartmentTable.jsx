
import React from "react";
import {
    FiEdit2,
    FiTrash2,
    FiPower,
    FiUsers,
    FiBriefcase
} from "react-icons/fi";

import EmptyState from "../../../common/EmptyState/EmptyState";
import Loading from "../../../common/Loading/Loading";

import "./DepartmentTable.css";

const DepartmentTable = ({
    departments = [],
    isLoading = false,
    onEdit,
    onToggleStatus,
    onDelete
}) => {
    if (isLoading) {
        return (
            <div className="department-table-loading">
                <Loading
                    type="spinner"
                    size="large"
                    text="Chargement des départements..."
                />
            </div>
        );
    }

    if (!departments.length) {
        return (
            <EmptyState
                title="Aucun département trouvé"
                message="Aucun département ne correspond aux critères de recherche."
                icon={FiBriefcase}
            />
        );
    }

    return (
        <div className="department-table-container">
            <div className="department-table-wrapper">
                <table className="department-table">
                    <thead>
                        <tr>
                            <th>Département</th>
                            <th>Code</th>
                            <th>Responsable</th>
                            <th>Statut</th>
                            <th className="department-actions-header">
                                Actions
                            </th>
                        </tr>
                    </thead>

                    <tbody>
                        {departments.map((department) => (
                            <tr key={department.id}>
                                <td>
                                    <div className="department-name-cell">
                                        <div className="department-avatar">
                                            <FiBriefcase />
                                        </div>

                                        <div className="department-name-info">
                                            <span className="department-name">
                                                {department.name}
                                            </span>

                                            {department.description && (
                                                <span className="department-description">
                                                    {department.description}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </td>

                                <td>
                                    <span className="department-code">
                                        {department.code}
                                    </span>
                                </td>

                                <td>
                                    {department.manager_name ? (
                                        <div className="department-manager-cell">
                                            <div className="department-manager-avatar">
                                                <FiUsers />
                                            </div>

                                            <div className="department-manager-info">
                                                <span>
                                                    {department.manager_name}
                                                </span>

                                                <small>
                                                    {department.manager_email}
                                                </small>
                                            </div>
                                        </div>
                                    ) : (
                                        <span className="department-no-manager">
                                            Non assigné
                                        </span>
                                    )}
                                </td>

                                <td>
                                    <span
                                        className={`department-status ${
                                            department.status
                                                ? "department-status-active"
                                                : "department-status-inactive"
                                        }`}
                                    >
                                        <span className="department-status-dot" />
                                        {department.status ? "Actif" : "Inactif"}
                                    </span>
                                </td>

                                <td>
                                    <div className="department-actions">
                                        <button
                                            type="button"
                                            className="department-action-button edit"
                                            onClick={() => onEdit?.(department)}
                                            title="Modifier"
                                            aria-label="Modifier le département"
                                        >
                                            <FiEdit2 />
                                        </button>

                                        <button
                                            type="button"
                                            className={`department-action-button ${
                                                department.status
                                                    ? "deactivate"
                                                    : "activate"
                                            }`}
                                            onClick={() =>
                                                onToggleStatus?.(department)
                                            }
                                            title={
                                                department.status
                                                    ? "Désactiver"
                                                    : "Activer"
                                            }
                                            aria-label={
                                                department.status
                                                    ? "Désactiver le département"
                                                    : "Activer le département"
                                            }
                                        >
                                            <FiPower />
                                        </button>

                                        <button
                                            type="button"
                                            className="department-action-button delete"
                                            onClick={() => onDelete?.(department)}
                                            title="Supprimer"
                                            aria-label="Supprimer le département"
                                        >
                                            <FiTrash2 />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default DepartmentTable;
