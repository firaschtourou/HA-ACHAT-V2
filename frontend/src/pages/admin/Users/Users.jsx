
import React, { useCallback, useEffect, useState } from "react";

import {
    FiUsers,
    FiUserPlus,
    FiRefreshCw,
    FiChevronLeft,
    FiChevronRight
} from "react-icons/fi";

import { useToast } from "../../../context/ToastContext";
import ErrorMessage from "../../../components/common/ErrorMessage/ErrorMessage";
import ResetPasswordForm from "../../../components/admin/Users/ResetPasswordForm/ResetPasswordForm";

import UserFilters from "../../../components/admin/Users/UserFilters/UserFilters";
import UserTable from "../../../components/admin/Users/UserTable/UserTable";
import UserForm from "../../../components/admin/Users/UserForm/UserForm";

import ConfirmDialog from "../../../components/common/ConfirmDialog/ConfirmDialog";

import userService from "../../../services/api/admin/userService";
import departmentService from "../../../services/api/admin/departmentService";

import useAuth from "../../../hooks/useAuth";

import "./Users.css";

const INITIAL_FILTERS = {
    search: "",
    role: "",
    status: ""
};

const USERS_PER_PAGE = 10;

const Users = () => {
    const { user: currentUser } = useAuth();
    const toast = useToast();

    const [users, setUsers] = useState([]);
    const [departments, setDepartments] = useState([]);
    const [isResetPasswordOpen, setIsResetPasswordOpen] = useState(false);
    const [userToResetPassword, setUserToResetPassword] = useState(null);

    const [pagination, setPagination] = useState({
        page: 1,
        limit: USERS_PER_PAGE,
        total: 0,
        totalPages: 0
    });

    const [filters, setFilters] = useState(INITIAL_FILTERS);
    const [page, setPage] = useState(1);

    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isConfirming, setIsConfirming] = useState(false);

    const [error, setError] = useState("");

    const [isFormOpen, setIsFormOpen] = useState(false);
    const [selectedUser, setSelectedUser] = useState(null);

    const [pendingAction, setPendingAction] = useState(null);

    // ==========================================
    // LOAD USERS
    // ==========================================

    const loadUsers = useCallback(async () => {
        setIsLoading(true);
        setError("");

        try {
            const result = await userService.getUsers({
                page,
                limit: USERS_PER_PAGE,
                search: filters.search.trim(),
                role: filters.role || undefined,
                status: filters.status !== ""
                    ? filters.status
                    : undefined,
                sortBy: "createdAt",
                sortOrder: "desc"
            });

            setUsers(result.users || []);

            setPagination(result.pagination || {
                page,
                limit: USERS_PER_PAGE,
                total: 0,
                totalPages: 0
            });
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Impossible de charger les utilisateurs."
            );
        } finally {
            setIsLoading(false);
        }
    }, [page, filters]);

    // ==========================================
    // LOAD DEPARTMENTS
    // ==========================================

    const loadDepartments = useCallback(async () => {
        try {
            const result = await departmentService.getDepartments({
                page: 1,
                limit: 100
            });

            setDepartments(result.departments || []);
        } catch (err) {
            console.error("Erreur de chargement des départements :", err);
        }
    }, []);

    // ==========================================
    // INITIALIZATION
    // ==========================================

    useEffect(() => {
        loadDepartments();
    }, [loadDepartments]);

    useEffect(() => {
        const timer = setTimeout(() => {
            loadUsers();
        }, filters.search ? 350 : 0);

        return () => clearTimeout(timer);
    }, [loadUsers]);

    // ==========================================
    // FILTERS
    // ==========================================

    const handleFilterChange = (newFilters) => {
        setFilters(newFilters);
        setPage(1);
    };

    const handleResetFilters = () => {
        setFilters(INITIAL_FILTERS);
        setPage(1);
    };

    // ==========================================
    // OPEN FORM
    // ==========================================

    const handleCreate = () => {
        setSelectedUser(null);
        setIsFormOpen(true);
    };

    const handleEdit = (user) => {
        setSelectedUser(user);
        setIsFormOpen(true);
    };

    const handleCloseForm = () => {
        if (isSubmitting) return;

        setIsFormOpen(false);
        setSelectedUser(null);
    };

    // ==========================================
    // CREATE / UPDATE USER
    // ==========================================

    const handleSubmitUser = async (formData) => {
        setIsSubmitting(true);

        try {
            if (selectedUser) {
                await userService.updateUser(
                    selectedUser.id,
                    formData
                );

                toast.success("Utilisateur modifié avec succès.");
            } else {
                await userService.createUser(formData);

                toast.success("Utilisateur créé avec succès.");
            }

            setIsFormOpen(false);
            setSelectedUser(null);

            await loadUsers();
        } catch (err) {
            throw err;
        } finally {
            setIsSubmitting(false);
        }
    };

    // ==========================================
    // OPEN CONFIRMATION
    // ==========================================

    const openConfirmation = (type, user) => {
        setPendingAction({ type, user });
    };

    const closeConfirmation = () => {
        if (isConfirming) return;

        setPendingAction(null);
    };

    // ==========================================
    // ACTIVATE / DEACTIVATE
    // ==========================================

    const handleToggleStatus = (user) => {
        openConfirmation("status", user);
    };

    // ==========================================
    // ARCHIVE USER
    // ==========================================

    const handleArchive = (user) => {
        openConfirmation("archive", user);
    };

    // ==========================================
    // EXECUTE CONFIRMED ACTION
    // ==========================================

    const handleConfirmAction = async () => {
        if (!pendingAction || isConfirming) return;

        const { type, user } = pendingAction;

        setIsConfirming(true);

        try {
            if (type === "status") {
                const nextStatus = !user.status;

                await userService.updateUserStatus(
                    user.id,
                    nextStatus
                );

                toast.success(
                    nextStatus
                        ? "Utilisateur activé avec succès."
                        : "Utilisateur désactivé avec succès."
                );

                await loadUsers();
            }

            if (type === "archive") {
                await userService.deleteUser(user.id);

                toast.success("Utilisateur archivé avec succès.");

                if (users.length === 1 && page > 1) {
                    setPage((previous) => previous - 1);
                } else {
                    await loadUsers();
                }
            }

            setPendingAction(null);
        } catch (err) {
            toast.error(
                err.response?.data?.message ||
                "Une erreur est survenue pendant l'opération."
            );
        } finally {
            setIsConfirming(false);
        }
    };

    // ==========================================
    // RESET PASSWORD
    // ==========================================

    const handleResetPassword = (user) => {
    setUserToResetPassword(user);
    setIsResetPasswordOpen(true);
};

const handleSubmitResetPassword = async (password) => {
    if (!userToResetPassword) return;

    setIsSubmitting(true);

    try {
        await userService.resetUserPassword(
            userToResetPassword.id,
            password
        );

        toast.success(
            "Le mot de passe a été réinitialisé avec succès."
        );

        setIsResetPasswordOpen(false);
        setUserToResetPassword(null);
    } catch (err) {
        throw err;
    } finally {
        setIsSubmitting(false);
    }
};

    // ==========================================
    // CONFIRMATION CONTENT
    // ==========================================

    const getConfirmationContent = () => {
        if (!pendingAction) return {};

        const { type, user } = pendingAction;
        const fullName = `${user.first_name} ${user.last_name}`;

        if (type === "archive") {
            return {
                title: "Archiver cet utilisateur ?",
                message: `Voulez-vous vraiment archiver le compte de ${fullName} ? Cette action rendra son compte inaccessible.`,
                variant: "danger",
                confirmText: "Archiver"
            };
        }

        const nextStatus = !user.status;

        return {
            title: nextStatus
                ? "Activer cet utilisateur ?"
                : "Désactiver cet utilisateur ?",
            message: nextStatus
                ? `Voulez-vous vraiment activer le compte de ${fullName} ?`
                : `Voulez-vous vraiment désactiver le compte de ${fullName} ?`,
            variant: nextStatus ? "success" : "warning",
            confirmText: nextStatus ? "Activer" : "Désactiver"
        };
    };

    const confirmation = getConfirmationContent();

    // ==========================================
    // RENDER
    // ==========================================

    return (
        <div className="admin-users">

            <div className="users-heading">
                <div className="users-heading-info">
                    <div className="users-heading-icon">
                        <FiUsers />
                    </div>

                    <div>
                        <h1>Gestion des utilisateurs</h1>
                        <p>
                            Gérez les comptes, les rôles et
                            les accès à la plateforme.
                        </p>
                    </div>
                </div>

                <div className="users-heading-actions">
                    <button
                        type="button"
                        className="users-refresh-btn"
                        onClick={loadUsers}
                        disabled={isLoading}
                    >
                        <FiRefreshCw
                            className={isLoading ? "refresh-spinning" : ""}
                        />
                        Actualiser
                    </button>

                    <button
                        type="button"
                        className="users-create-btn"
                        onClick={handleCreate}
                    >
                        <FiUserPlus />
                        Nouvel utilisateur
                    </button>
                </div>
            </div>

            <div className="users-summary">
                <div>
                    <span>Utilisateurs trouvés</span>
                    <strong>{pagination.total}</strong>
                </div>

                <div>
                    <span>Page actuelle</span>
                    <strong>
                        {pagination.totalPages
                            ? `${page} / ${pagination.totalPages}`
                            : "0 / 0"}
                    </strong>
                </div>
            </div>

            <UserFilters
                filters={filters}
                onFilterChange={handleFilterChange}
                onReset={handleResetFilters}
            />

            {error && (
                <ErrorMessage
                    title="Erreur de chargement"
                    message={error}
                    onRetry={loadUsers}
                    retryLabel="Réessayer"
                />
            )}

            <UserTable
                users={users}
                isLoading={isLoading}
                currentAdminId={currentUser?.id}
                onEdit={handleEdit}
                onToggleStatus={handleToggleStatus}
                onResetPassword={handleResetPassword}
                onArchive={handleArchive}
            />

            {!isLoading && pagination.totalPages > 0 && (
                <div className="users-pagination">
                    <span>
                        {pagination.total} utilisateur(s)
                    </span>

                    <div className="users-pagination-controls">
                        <button
                            type="button"
                            disabled={page <= 1}
                            onClick={() =>
                                setPage((previous) => previous - 1)
                            }
                        >
                            <FiChevronLeft />
                            Précédent
                        </button>

                        <span>
                            Page {page} sur {pagination.totalPages}
                        </span>

                        <button
                            type="button"
                            disabled={page >= pagination.totalPages}
                            onClick={() =>
                                setPage((previous) => previous + 1)
                            }
                        >
                            Suivant
                            <FiChevronRight />
                        </button>
                    </div>
                </div>
            )}

            {isFormOpen && (
                <UserForm
                    user={selectedUser}
                    departments={departments}
                    isSubmitting={isSubmitting}
                    onClose={handleCloseForm}
                    onSubmit={handleSubmitUser}
                />
            )}

            <ResetPasswordForm
                user={isResetPasswordOpen ? userToResetPassword : null}
                isSubmitting={isSubmitting}
                onClose={() => {
                    if (isSubmitting) return;

                    setIsResetPasswordOpen(false);
                    setUserToResetPassword(null);
                }}
                onSubmit={handleSubmitResetPassword}
            />

            <ConfirmDialog
                isOpen={Boolean(pendingAction)}
                onClose={closeConfirmation}
                onConfirm={handleConfirmAction}
                isLoading={isConfirming}
                title={confirmation.title}
                message={confirmation.message}
                variant={confirmation.variant}
                confirmText={confirmation.confirmText}
                cancelText="Annuler"
            />

        </div>
    );
};

export default Users;
