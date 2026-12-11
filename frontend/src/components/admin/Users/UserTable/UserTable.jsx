
import React from "react";

import {
    FiEdit2,
    FiKey,
    FiArchive,
    FiUser,
    FiUsers,
    FiCheckCircle,
    FiXCircle
} from "react-icons/fi";

import "./UserTable.css";
import EmptyState from "../../../common/EmptyState/EmptyState";

const ROLE_LABELS = {
    EMPLOYEE: "Employé",
    MANAGER: "Manager",
    RESPONSABLE_ACHAT: "Responsable Achat",
    ADMIN: "Administrateur"
};

const formatDate = (date) => {
    if (!date) return "—";

    return new Intl.DateTimeFormat("fr-FR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
    }).format(new Date(date));
};

const UserTable = ({
    users = [],
    isLoading = false,
    currentAdminId,
    onEdit,
    onToggleStatus,
    onResetPassword,
    onArchive
}) => {
    if (isLoading) {
        return (
            <div className="user-table-state">
                <div className="user-table-spinner"></div>
                <p>Chargement des utilisateurs...</p>
            </div>
        );
    }

    if (!users.length) {
        return (
            <EmptyState
                title="Aucun utilisateur trouvé"
                message="Aucun utilisateur ne correspond aux critères de recherche."
                icon={FiUsers}
            />
        );
    }

    return (
        <div className="user-table-container">
            <div className="user-table-scroll">
                <table className="user-table">
                    <thead>
                        <tr>
                            <th>Utilisateur</th>
                            <th>Rôle</th>
                            <th>Département</th>
                            <th>Poste</th>
                            <th>Statut</th>
                            <th>Création</th>
                            <th>Actions</th>
                        </tr>
                    </thead>

                    <tbody>
                        {users.map((user) => {
                            const fullName = [
                                user.first_name,
                                user.last_name
                            ]
                                .filter(Boolean)
                                .join(" ");

                            const isCurrentAdmin =
                                String(user.id) ===
                                String(currentAdminId);

                            return (
                                <tr key={user.id}>
                                    <td>
                                        <div className="user-identity">
                                            <div className="user-avatar">
                                                {fullName
                                                    .charAt(0)
                                                    .toUpperCase() || (
                                                        <FiUser />
                                                    )}
                                            </div>

                                            <div className="user-identity-info">
                                                <strong>
                                                    {fullName || "—"}
                                                </strong>

                                                <span>
                                                    {user.email}
                                                </span>
                                            </div>
                                        </div>
                                    </td>

                                    <td>
                                        <span className={`user-role-badge role-${user.role?.toLowerCase()}`}>
                                            {ROLE_LABELS[user.role] || user.role}
                                        </span>
                                    </td>

                                    <td>
                                        {user.department_name || "—"}
                                    </td>

                                    <td>
                                        {user.position || "—"}
                                    </td>

                                    <td>
                                        <span
                                            className={`user-status-badge ${
                                                user.status
                                                    ? "status-active"
                                                    : "status-inactive"
                                            }`}
                                        >
                                            {user.status ? (
                                                <>
                                                    <FiCheckCircle />
                                                    Actif
                                                </>
                                            ) : (
                                                <>
                                                    <FiXCircle />
                                                    Inactif
                                                </>
                                            )}
                                        </span>
                                    </td>

                                    <td>
                                        {formatDate(user.created_at)}
                                    </td>

                                    <td>
                                        <div className="user-actions">
                                            <button
                                                type="button"
                                                title="Modifier"
                                                className="user-action-btn edit"
                                                onClick={() => onEdit(user)}
                                            >
                                                <FiEdit2 />
                                            </button>

                                            <button
                                                type="button"
                                                title="Réinitialiser le mot de passe"
                                                className="user-action-btn password"
                                                onClick={() => onResetPassword(user)}
                                            >
                                                <FiKey />
                                            </button>

                                            <button
                                                type="button"
                                                title={
                                                    user.status
                                                        ? "Désactiver"
                                                        : "Activer"
                                                }
                                                className={`user-action-btn ${
                                                    user.status
                                                        ? "deactivate"
                                                        : "activate"
                                                }`}
                                                disabled={isCurrentAdmin}
                                                onClick={() =>
                                                    onToggleStatus(user)
                                                }
                                            >
                                                {user.status ? (
                                                    <FiXCircle />
                                                ) : (
                                                    <FiCheckCircle />
                                                )}
                                            </button>

                                            <button
                                                type="button"
                                                title="Archiver"
                                                className="user-action-btn archive"
                                                disabled={isCurrentAdmin}
                                                onClick={() => onArchive(user)}
                                            >
                                                <FiArchive />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default UserTable;
