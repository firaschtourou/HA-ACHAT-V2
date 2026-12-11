
import React, { useCallback, useEffect, useState } from "react";

import {
    FiBriefcase,
    FiPlus,
    FiRefreshCw,
    FiChevronLeft,
    FiChevronRight
} from "react-icons/fi";

import { useToast } from "../../../context/ToastContext";

import DepartmentFilters from "../../../components/admin/Departments/DepartmentFilters/DepartmentFilters";
import DepartmentTable from "../../../components/admin/Departments/DepartmentTable/DepartmentTable";
import DepartmentForm from "../../../components/admin/Departments/DepartmentForm/DepartmentForm";

import ConfirmDialog from "../../../components/common/ConfirmDialog/ConfirmDialog";
import ErrorMessage from "../../../components/common/ErrorMessage/ErrorMessage";

import departmentService from "../../../services/api/admin/departmentService";

import "./Departments.css";

const INITIAL_FILTERS = {
    search: "",
    status: "",
    managerId: ""
};

const DEPARTMENTS_PER_PAGE = 10;

const Departments = () => {
    const toast = useToast();

    const [departments, setDepartments] = useState([]);
    const [managers, setManagers] = useState([]);

    const [filters, setFilters] = useState(INITIAL_FILTERS);

    const [pagination, setPagination] = useState({
        page: 1,
        limit: DEPARTMENTS_PER_PAGE,
        total: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPreviousPage: false
    });

    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState("");

    const [isFormOpen, setIsFormOpen] = useState(false);
    const [departmentToEdit, setDepartmentToEdit] = useState(null);

    const [confirmation, setConfirmation] = useState({
        isOpen: false,
        department: null,
        action: null
    });

    // ==========================================
    // LOAD DEPARTMENTS
    // ==========================================

    const loadDepartments = useCallback(async () => {
        setIsLoading(true);
        setError("");

        try {
            const result = await departmentService.getDepartments({
                page: pagination.page,
                limit: DEPARTMENTS_PER_PAGE,
                search: filters.search.trim(),
                status: filters.status,
                managerId: filters.managerId,
                sortBy: "createdAt",
                sortOrder: "desc"
            });

            setDepartments(result.departments || []);

            setPagination((current) => ({
                ...current,
                ...(result.pagination || {})
            }));
        } catch (err) {
            const message =
                err.response?.data?.message ||
                "Impossible de charger les départements.";

            setError(message);
        } finally {
            setIsLoading(false);
        }
    }, [pagination.page, filters]);

    // ==========================================
    // LOAD MANAGERS
    // ==========================================

    const loadManagers = useCallback(async () => {
        try {
            const result = await departmentService.getManagers();

            setManagers(
                Array.isArray(result)
                    ? result
                    : result.managers || []
            );
        } catch (err) {
            console.error(
                "Erreur lors du chargement des responsables :",
                err
            );

            toast.error(
                "Impossible de charger la liste des responsables."
            );
        }
    }, [toast]);

    // ==========================================
    // INITIAL LOAD
    // ==========================================

    useEffect(() => {
        loadManagers();
    }, [loadManagers]);

    useEffect(() => {
        const delay = filters.search.trim() ? 350 : 0;

        const timer = setTimeout(() => {
            loadDepartments();
        }, delay);

        return () => clearTimeout(timer);
    }, [loadDepartments]);

    // ==========================================
    // FILTERS
    // ==========================================

    const handleFilterChange = (name, value) => {
        setFilters((current) => ({
            ...current,
            [name]: value
        }));

        setPagination((current) => ({
            ...current,
            page: 1
        }));
    };

    const handleResetFilters = () => {
        setFilters(INITIAL_FILTERS);

        setPagination((current) => ({
            ...current,
            page: 1
        }));
    };

    // ==========================================
    // PAGINATION
    // ==========================================

    const handlePreviousPage = () => {
        setPagination((current) => ({
            ...current,
            page: Math.max(current.page - 1, 1)
        }));
    };

    const handleNextPage = () => {
        setPagination((current) => ({
            ...current,
            page: current.page + 1
        }));
    };

    // ==========================================
    // FORM
    // ==========================================

    const handleOpenCreate = () => {
        setDepartmentToEdit(null);
        setIsFormOpen(true);
    };

    const handleOpenEdit = (department) => {
        setDepartmentToEdit(department);
        setIsFormOpen(true);
    };

    const handleCloseForm = () => {
        if (isSubmitting) return;

        setIsFormOpen(false);
        setDepartmentToEdit(null);
    };

    const handleSubmitDepartment = async (departmentData) => {
        setIsSubmitting(true);

        try {
            if (departmentToEdit) {
                await departmentService.updateDepartment(
                    departmentToEdit.id,
                    departmentData
                );

                toast.success(
                    "Le département a été modifié avec succès."
                );
            } else {
                await departmentService.createDepartment(
                    departmentData
                );

                toast.success(
                    "Le département a été créé avec succès."
                );
            }

            setIsFormOpen(false);
            setDepartmentToEdit(null);

            if (pagination.page !== 1 && !departmentToEdit) {
                setPagination((current) => ({
                    ...current,
                    page: 1
                }));
            } else {
                await loadDepartments();
            }

            await loadManagers();
        } catch (err) {
            throw err;
        } finally {
            setIsSubmitting(false);
        }
    };

    // ==========================================
    // CONFIRMATION
    // ==========================================

    const openConfirmation = (department, action) => {
        setConfirmation({
            isOpen: true,
            department,
            action
        });
    };

    const closeConfirmation = () => {
        if (isSubmitting) return;

        setConfirmation({
            isOpen: false,
            department: null,
            action: null
        });
    };

    const handleToggleStatus = (department) => {
        openConfirmation(department, "toggle");
    };

    const handleDelete = (department) => {
        openConfirmation(department, "delete");
    };

    const handleConfirmAction = async () => {
        const { department, action } = confirmation;

        if (!department || !action) return;

        setIsSubmitting(true);

        try {
            if (action === "toggle") {
                await departmentService.updateDepartmentStatus(
                    department.id,
                    !department.status
                );

                toast.success(
                    department.status
                        ? "Le département a été désactivé."
                        : "Le département a été activé."
                );
            }

            if (action === "delete") {
                await departmentService.deleteDepartment(
                    department.id
                );

                toast.success(
                    "Le département a été supprimé avec succès."
                );

                if (
                    departments.length === 1 &&
                    pagination.page > 1
                ) {
                    setPagination((current) => ({
                        ...current,
                        page: current.page - 1
                    }));
                }
            }

            closeConfirmation();
            await loadDepartments();

            if (action === "toggle") {
                await loadManagers();
            }
        } catch (err) {
            toast.error(
                err.response?.data?.message ||
                "Une erreur est survenue lors de l'opération."
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    // ==========================================
    // CONFIRMATION CONTENT
    // ==========================================

    const confirmationTitle =
        confirmation.action === "delete"
            ? "Supprimer le département"
            : confirmation.department?.status
                ? "Désactiver le département"
                : "Activer le département";

    const confirmationMessage =
        confirmation.action === "delete"
            ? `Voulez-vous vraiment supprimer le département "${confirmation.department?.name}" ? Cette opération est irréversible.`
            : confirmation.department?.status
                ? `Voulez-vous désactiver le département "${confirmation.department?.name}" ?`
                : `Voulez-vous activer le département "${confirmation.department?.name}" ?`;

    // ==========================================
    // RENDER
    // ==========================================

    return (
        <div className="departments-page">

            <div className="departments-page-header">
                <div className="departments-page-heading">
                    <div className="departments-page-icon">
                        <FiBriefcase />
                    </div>

                    <div>
                        <h1>Gestion des départements</h1>
                        <p>
                            Gérez les départements et leurs responsables.
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    className="departments-add-button"
                    onClick={handleOpenCreate}
                >
                    <FiPlus />
                    <span>Nouveau département</span>
                </button>
            </div>

            <div className="departments-summary">
                <div className="departments-summary-card">
                    <div className="departments-summary-icon">
                        <FiBriefcase />
                    </div>

                    <div>
                        <span>Total des départements</span>
                        <strong>{pagination.total}</strong>
                    </div>
                </div>
            </div>

            <DepartmentFilters
                filters={filters}
                managers={managers}
                onFilterChange={handleFilterChange}
                onReset={handleResetFilters}
            />

            {error && (
                <ErrorMessage
                    title="Erreur de chargement"
                    message={error}
                    onRetry={loadDepartments}
                    retryLabel="Réessayer"
                />
            )}

            {!error && (
                <>
                    <DepartmentTable
                        departments={departments}
                        isLoading={isLoading}
                        onEdit={handleOpenEdit}
                        onToggleStatus={handleToggleStatus}
                        onDelete={handleDelete}
                    />

                    {!isLoading && pagination.totalPages > 0 && (
                        <div className="departments-pagination">
                            <span className="departments-pagination-info">
                                Page {pagination.page} sur {pagination.totalPages}
                                {" · "}
                                {pagination.total} département(s)
                            </span>

                            <div className="departments-pagination-actions">
                                <button
                                    type="button"
                                    onClick={handlePreviousPage}
                                    disabled={!pagination.hasPreviousPage}
                                    aria-label="Page précédente"
                                >
                                    <FiChevronLeft />
                                </button>

                                <button
                                    type="button"
                                    onClick={handleNextPage}
                                    disabled={!pagination.hasNextPage}
                                    aria-label="Page suivante"
                                >
                                    <FiChevronRight />
                                </button>
                            </div>
                        </div>
                    )}
                </>
            )}

            {isFormOpen && (
                <DepartmentForm
                    department={departmentToEdit}
                    managers={managers}
                    isSubmitting={isSubmitting}
                    onClose={handleCloseForm}
                    onSubmit={handleSubmitDepartment}
                />
            )}

            <ConfirmDialog
                isOpen={confirmation.isOpen}
                onClose={closeConfirmation}
                onConfirm={handleConfirmAction}
                title={confirmationTitle}
                message={confirmationMessage}
                variant={
                    confirmation.action === "delete"
                        ? "danger"
                        : "warning"
                }
                confirmText={
                    confirmation.action === "delete"
                        ? "Supprimer"
                        : confirmation.department?.status
                            ? "Désactiver"
                            : "Activer"
                }
                cancelText="Annuler"
                isLoading={isSubmitting}
            />
        </div>
    );
};

export default Departments;
