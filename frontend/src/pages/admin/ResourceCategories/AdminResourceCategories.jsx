
import React, {
    useCallback,
    useEffect,
    useRef,
    useState
} from "react";

import {
    FiTag,
    FiPlus,
    FiRefreshCw,
    FiChevronLeft,
    FiChevronRight
} from "react-icons/fi";

import { useToast } from "../../../context/ToastContext";

import Modal from "../../../components/common/Modal/Modal";
import ConfirmDialog from "../../../components/common/ConfirmDialog/ConfirmDialog";
import ErrorMessage from "../../../components/common/ErrorMessage/ErrorMessage";

import ResourceCategoryFilters from "../../../components/admin/ResourceCategories/ResourceCategoryFilters/ResourceCategoryFilters";
import ResourceCategoryTable from "../../../components/admin/ResourceCategories/ResourceCategoryTable/ResourceCategoryTable";
import ResourceCategoryForm from "../../../components/admin/ResourceCategories/ResourceCategoryForm/ResourceCategoryForm";
import ResourceCategoryDetails from "../../../components/admin/ResourceCategories/ResourceCategoryDetails/ResourceCategoryDetails";

import resourceCategoryService from "../../../services/api/admin/resourceCategoryService";
import departmentService from "../../../services/api/admin/departmentService";

import "./AdminResourceCategories.css";

// ========================================
// CONSTANTS
// ========================================

const PAGE_SIZE = 10;

const INITIAL_FILTERS = {
    search: "",
    department_id: "",
    status: ""
};

const INITIAL_PAGINATION = {
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 0
};

const AdminResourceCategories = () => {

    // ========================================
    // CONTEXT
    // ========================================

    const {
        success: toastSuccess,
        error: toastError
    } = useToast();

    // ========================================
    // REQUEST REFERENCES
    // ========================================

    const categoriesRequestRef = useRef(0);
    const suppliersRequestRef = useRef(0);

    // ========================================
    // STATE
    // ========================================

    const [categories, setCategories] = useState([]);
    const [departments, setDepartments] = useState([]);

    const [pagination, setPagination] = useState(
        INITIAL_PAGINATION
    );

    const [filters, setFilters] = useState(INITIAL_FILTERS);
    const [page, setPage] = useState(1);

    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isDepartmentsLoading, setIsDepartmentsLoading] = useState(false);

    const [error, setError] = useState("");

    // Form
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [categoryToEdit, setCategoryToEdit] = useState(null);

    // Details
    const [categoryToView, setCategoryToView] = useState(null);
    const [suppliers, setSuppliers] = useState([]);
    const [isLoadingSuppliers, setIsLoadingSuppliers] = useState(false);
    const [suppliersError, setSuppliersError] = useState("");

    // Confirmation
    const [confirmation, setConfirmation] = useState({
        isOpen: false,
        type: null,
        category: null
    });

    const [isConfirming, setIsConfirming] = useState(false);

    // ========================================
    // LOAD CATEGORIES
    // ========================================

    const loadCategories = useCallback(async (targetPage = page) => {
        const requestId = ++categoriesRequestRef.current;

        setIsLoading(true);
        setError("");

        try {
            // Construire uniquement les paramètres renseignés.
            const params = {
                page: targetPage,
                limit: PAGE_SIZE
            };

            if (filters.search.trim()) {
                params.search = filters.search.trim();
            }

            if (filters.department_id) {
                params.department_id = filters.department_id;
            }

            if (filters.status !== "") {
                params.status = filters.status;
            }

            const result =
                await resourceCategoryService.getResourceCategories(params);

            // Ignorer une ancienne réponse si une nouvelle requête est partie.
            if (requestId !== categoriesRequestRef.current) {
                return;
            }

            const loadedCategories = result?.categories || [];
            const loadedPagination = result?.pagination || {};

            const totalPages = Number(
                loadedPagination.totalPages || 0
            );

            // Revenir à une page valide si elle n'existe plus.
            const lastValidPage = Math.max(totalPages, 1);

            if (targetPage > lastValidPage) {
                setPage(lastValidPage);
                return;
            }

            setCategories(loadedCategories);

            setPagination({
                page: Number(loadedPagination.page || targetPage),
                limit: Number(loadedPagination.limit || PAGE_SIZE),
                total: Number(loadedPagination.total || 0),
                totalPages
            });

        } catch (err) {
            if (requestId !== categoriesRequestRef.current) {
                return;
            }

            console.error(
                "Erreur lors du chargement des catégories :",
                err
            );

            setCategories([]);

            setError(
                err.response?.data?.message ||
                "Impossible de charger les catégories de ressources."
            );

        } finally {
            if (requestId === categoriesRequestRef.current) {
                setIsLoading(false);
            }
        }
    }, [
        page,
        filters.search,
        filters.department_id,
        filters.status
    ]);

    // ========================================
    // LOAD DEPARTMENTS
    // ========================================

    const loadDepartments = useCallback(async () => {
        setIsDepartmentsLoading(true);

        try {
            const result = await departmentService.getDepartments({
                page: 1,
                limit: 100
            });

            let loadedDepartments = [];

            if (Array.isArray(result)) {
                loadedDepartments = result;
            } else if (Array.isArray(result?.departments)) {
                loadedDepartments = result.departments;
            } else if (Array.isArray(result?.data)) {
                loadedDepartments = result.data;
            }

            setDepartments(loadedDepartments);

        } catch (err) {
            console.error(
                "Erreur lors du chargement des départements :",
                err
            );

            toastError(
                "Impossible de charger la liste des départements."
            );

        } finally {
            setIsDepartmentsLoading(false);
        }
    }, [toastError]);

    // ========================================
    // INITIALIZATION
    // ========================================

    useEffect(() => {
        loadDepartments();
    }, [loadDepartments]);

    useEffect(() => {
        const timeout = setTimeout(() => {
            loadCategories(page);
        }, filters.search ? 350 : 0);

        return () => clearTimeout(timeout);

    }, [
        loadCategories,
        page,
        filters.search
    ]);

    // ========================================
    // FILTERS
    // ========================================

    const handleFilterChange = (name, value) => {
        setFilters((current) => ({
            ...current,
            [name]: value
        }));

        setPage(1);
    };

    const handleResetFilters = () => {
        setFilters({ ...INITIAL_FILTERS });
        setPage(1);
    };

    // ========================================
    // FORM
    // ========================================

    const handleOpenCreateForm = () => {
        setCategoryToEdit(null);
        setIsFormOpen(true);
    };

    const handleOpenEditForm = (category) => {
        setCategoryToEdit(category);
        setIsFormOpen(true);
    };

    const handleCloseForm = () => {
        if (isSubmitting) return;

        setIsFormOpen(false);
        setCategoryToEdit(null);
    };

    const handleSubmitCategory = async (categoryData) => {
        setIsSubmitting(true);

        try {
            if (categoryToEdit) {
                await resourceCategoryService.updateResourceCategory(
                    categoryToEdit.id,
                    categoryData
                );

                toastSuccess(
                    "La catégorie a été modifiée avec succès."
                );

                setIsFormOpen(false);
                setCategoryToEdit(null);

                await loadCategories(page);

            } else {
                await resourceCategoryService.createResourceCategory(
                    categoryData
                );

                toastSuccess(
                    "La catégorie a été créée avec succès."
                );

                setIsFormOpen(false);
                setCategoryToEdit(null);

                // Revenir à la première page pour retrouver la nouvelle catégorie.
                setPage(1);

                await loadCategories(1);
            }

        } catch (err) {
            console.error(
                "Erreur lors de l'enregistrement de la catégorie :",
                err
            );

            // Le formulaire affiche lui-même le message d'erreur.
            // On transmet l'erreur sans générer une deuxième notification.
            throw err;

        } finally {
            setIsSubmitting(false);
        }
    };

    // ========================================
    // CATEGORY DETAILS
    // ========================================

    const handleViewCategory = async (category) => {
        const requestId = ++suppliersRequestRef.current;

        setCategoryToView(category);
        setSuppliers([]);
        setSuppliersError("");
        setIsLoadingSuppliers(true);

        try {
            const result =
                await resourceCategoryService.getCategorySuppliers(
                    category.id
                );

            if (requestId !== suppliersRequestRef.current) {
                return;
            }

            setSuppliers(result?.suppliers || []);

        } catch (err) {
            if (requestId !== suppliersRequestRef.current) {
                return;
            }

            console.error(
                "Erreur lors du chargement des fournisseurs :",
                err
            );

            setSuppliersError(
                err.response?.data?.message ||
                "Impossible de charger les fournisseurs associés."
            );

        } finally {
            if (requestId === suppliersRequestRef.current) {
                setIsLoadingSuppliers(false);
            }
        }
    };

    const handleCloseDetails = () => {
        suppliersRequestRef.current += 1;

        setCategoryToView(null);
        setSuppliers([]);
        setSuppliersError("");
        setIsLoadingSuppliers(false);
    };

    // ========================================
    // CONFIRMATION
    // ========================================

    const openConfirmation = (type, category) => {
        setConfirmation({
            isOpen: true,
            type,
            category
        });
    };

    const closeConfirmation = () => {
        if (isConfirming) return;

        setConfirmation({
            isOpen: false,
            type: null,
            category: null
        });
    };

    const handleToggleStatus = (category) => {
        openConfirmation("status", category);
    };

    const handleDeleteCategory = (category) => {
        openConfirmation("delete", category);
    };

    const handleConfirmAction = async () => {
        const { type, category } = confirmation;

        if (!category || !type) return;

        setIsConfirming(true);

        try {
            if (type === "status") {
                await resourceCategoryService.updateResourceCategoryStatus(
                    category.id,
                    !category.status
                );

                toastSuccess(
                    category.status
                        ? "La catégorie a été désactivée."
                        : "La catégorie a été activée."
                );
            }

            if (type === "delete") {
                await resourceCategoryService.deleteResourceCategory(
                    category.id
                );

                toastSuccess(
                    "La catégorie a été supprimée avec succès."
                );
            }

            setConfirmation({
                isOpen: false,
                type: null,
                category: null
            });

            await loadCategories(page);

        } catch (err) {
            console.error(
                "Erreur lors de l'opération sur la catégorie :",
                err
            );

            toastError(
                err.response?.data?.message ||
                (
                    type === "delete"
                        ? "Impossible de supprimer cette catégorie."
                        : "Impossible de modifier le statut."
                )
            );

        } finally {
            setIsConfirming(false);
        }
    };

    // ========================================
    // PAGINATION
    // ========================================

    const hasPreviousPage = page > 1;
    const hasNextPage = page < pagination.totalPages;

    const handlePreviousPage = () => {
        if (hasPreviousPage && !isLoading) {
            setPage((current) => current - 1);
        }
    };

    const handleNextPage = () => {
        if (hasNextPage && !isLoading) {
            setPage((current) => current + 1);
        }
    };

    // ========================================
    // CONFIRMATION CONTENT
    // ========================================

    const confirmationTitle =
        confirmation.type === "delete"
            ? "Supprimer la catégorie"
            : confirmation.category?.status
                ? "Désactiver la catégorie"
                : "Activer la catégorie";

    const confirmationMessage =
        confirmation.type === "delete"
            ? `Voulez-vous vraiment supprimer la catégorie "${confirmation.category?.name}" ? Cette opération est impossible si des ressources ou des fournisseurs sont encore associés à cette catégorie.`
            : confirmation.category?.status
                ? `Voulez-vous désactiver la catégorie "${confirmation.category?.name}" ?`
                : `Voulez-vous activer la catégorie "${confirmation.category?.name}" ?`;

    // ========================================
    // RENDER
    // ========================================

    return (
        <div className="admin-resource-categories">

            {/* ========================================
                PAGE HEADER
            ======================================== */}

            <div className="admin-resource-categories__header">

                <div className="admin-resource-categories__heading">

                    <div className="admin-resource-categories__icon">
                        <FiTag />
                    </div>

                    <div>
                        <h1>Catégories de ressources</h1>

                        <p>
                            Organisez vos ressources par catégorie
                            et par département.
                        </p>
                    </div>

                </div>

                <div className="admin-resource-categories__header-actions">

                    <button
                        type="button"
                        className="admin-resource-categories__refresh"
                        onClick={() => {
                            loadCategories(page);
                            loadDepartments();
                        }}
                        disabled={isLoading || isDepartmentsLoading}
                    >
                        <FiRefreshCw
                            className={
                                isLoading
                                    ? "admin-resource-categories__refresh-icon--spinning"
                                    : ""
                            }
                        />

                        Actualiser
                    </button>

                    <button
                        type="button"
                        className="admin-resource-categories__add"
                        onClick={handleOpenCreateForm}
                    >
                        <FiPlus />
                        Nouvelle catégorie
                    </button>

                </div>

            </div>

            {/* ========================================
                SUMMARY
            ======================================== */}

            <div className="admin-resource-categories__summary">

                <div className="admin-resource-categories__summary-card">

                    <div className="admin-resource-categories__summary-icon">
                        <FiTag />
                    </div>

                    <div>
                        <span>Total des catégories</span>

                        <strong>
                            {pagination.total}
                        </strong>
                    </div>

                </div>

            </div>

            {/* ========================================
                FILTERS
            ======================================== */}

            <ResourceCategoryFilters
                filters={filters}
                departments={departments}
                onFilterChange={handleFilterChange}
                onReset={handleResetFilters}
            />

            {/* ========================================
                ERROR
            ======================================== */}

            {error && (
                <ErrorMessage
                    message={error}
                    onRetry={() => loadCategories(page)}
                />
            )}

            {/* ========================================
                TABLE
            ======================================== */}

            <section className="admin-resource-categories__content">

                <div className="admin-resource-categories__content-header">

                    <div>
                        <h2>Liste des catégories</h2>

                        <p>
                            {pagination.total} catégorie(s) trouvée(s)
                        </p>
                    </div>

                </div>

                {isLoading ? (
                    <div className="admin-resource-categories__loading">

                        <div className="admin-resource-categories__spinner" />

                        <span>
                            Chargement des catégories...
                        </span>

                    </div>
                ) : (
                    <ResourceCategoryTable
                        categories={categories}
                        onView={handleViewCategory}
                        onEdit={handleOpenEditForm}
                        onToggleStatus={handleToggleStatus}
                        onDelete={handleDeleteCategory}
                    />
                )}

                {/* PAGINATION */}

                {!isLoading && pagination.totalPages > 1 && (
                    <div className="admin-resource-categories__pagination">

                        <span>
                            Page {page} sur {pagination.totalPages}
                        </span>

                        <div className="admin-resource-categories__pagination-actions">

                            <button
                                type="button"
                                onClick={handlePreviousPage}
                                disabled={!hasPreviousPage}
                                aria-label="Page précédente"
                            >
                                <FiChevronLeft />
                            </button>

                            <button
                                type="button"
                                onClick={handleNextPage}
                                disabled={!hasNextPage}
                                aria-label="Page suivante"
                            >
                                <FiChevronRight />
                            </button>

                        </div>

                    </div>
                )}

            </section>

            {/* ========================================
                CREATE / EDIT MODAL
            ======================================== */}

            {isFormOpen && (
                <ResourceCategoryForm
                    category={categoryToEdit}
                    departments={departments}
                    isSubmitting={isSubmitting}
                    onSubmit={handleSubmitCategory}
                    onCancel={handleCloseForm}
                />
            )}

            {/* ========================================
                CATEGORY DETAILS MODAL
            ======================================== */}

            <Modal
                isOpen={Boolean(categoryToView)}
                onClose={handleCloseDetails}
                title="Détails de la catégorie"
                subtitle="Informations générales et fournisseurs associés."
                size="large"
            >
                <ResourceCategoryDetails
                    category={categoryToView}
                    suppliers={suppliers}
                    isLoadingSuppliers={isLoadingSuppliers}
                    suppliersError={suppliersError}
                />
            </Modal>

            {/* ========================================
                CONFIRMATION DIALOG
            ======================================== */}

            <ConfirmDialog
                isOpen={confirmation.isOpen}
                onClose={closeConfirmation}
                onConfirm={handleConfirmAction}
                title={confirmationTitle}
                message={confirmationMessage}
                variant={
                    confirmation.type === "delete"
                        ? "danger"
                        : "warning"
                }
                confirmText={
                    confirmation.type === "delete"
                        ? "Supprimer"
                        : confirmation.category?.status
                            ? "Désactiver"
                            : "Activer"
                }
                cancelText="Annuler"
                isLoading={isConfirming}
            />

        </div>
    );
};

export default AdminResourceCategories;
