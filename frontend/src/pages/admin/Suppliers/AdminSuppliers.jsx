
import React, {
    useCallback,
    useEffect,
    useState
} from "react";

import {
    FiPlus,
    FiRefreshCw,
    FiTruck
} from "react-icons/fi";

import { useToast } from "../../../context/ToastContext";

import supplierService from "../../../services/api/admin/supplierService";

import SupplierFilters from "../../../components/admin/Suppliers/SupplierFilters/SupplierFilters";
import SupplierTable from "../../../components/admin/Suppliers/SupplierTable/SupplierTable";
import SupplierForm from "../../../components/admin/Suppliers/SupplierForm/SupplierForm";
import SupplierDetails from "../../../components/admin/Suppliers/SupplierDetails/SupplierDetails";

import ConfirmDialog from "../../../components/common/ConfirmDialog/ConfirmDialog";

import "./AdminSuppliers.css";

const INITIAL_PAGINATION = {
    page: 1,
    limit: 20,
    totalItems: 0,
    totalPages: 0
};

const AdminSuppliers = () => {
    const toast = useToast();

    // ========================================
    // STATES
    // ========================================

    const [suppliers, setSuppliers] = useState([]);
    const [categories, setCategories] = useState([]);

    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [isFormOpen, setIsFormOpen] = useState(false);
    const [selectedSupplier, setSelectedSupplier] = useState(null);

    const [isDetailsOpen, setIsDetailsOpen] = useState(false);
    const [detailsSupplier, setDetailsSupplier] = useState(null);

    const [pagination, setPagination] = useState(
        INITIAL_PAGINATION
    );

    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("");

    const [confirmDialog, setConfirmDialog] = useState({
        isOpen: false,
        supplier: null
    });

    const [isDeleting, setIsDeleting] = useState(false);

    // ========================================
    // LOAD SUPPLIERS
    // ========================================

    const fetchSuppliers = useCallback(async () => {
        setIsLoading(true);

        try {
            const params = {
                page: pagination.page,
                limit: pagination.limit
            };

            if (search.trim()) {
                params.search = search.trim();
            }

            if (status !== "") {
                params.status = status;
            }

            const result = await supplierService.getSuppliers(
                params
            );

            setSuppliers(result?.items || []);

            setPagination((previous) => ({
                ...previous,
                ...(result?.pagination || {})
            }));
        } catch (error) {
            console.error(
                "Erreur chargement fournisseurs :",
                error
            );

            toast.error(
                error.response?.data?.message ||
                "Impossible de charger les fournisseurs."
            );
        } finally {
            setIsLoading(false);
        }
    }, [
        pagination.page,
        pagination.limit,
        search,
        status
    ]);

    // ========================================
    // LOAD CATEGORIES
    // ========================================

    const fetchCategories = useCallback(async () => {
        try {
            const result = await supplierService.getCategories();

            setCategories(
                Array.isArray(result) ? result : []
            );
        } catch (error) {
            console.error(
                "Erreur chargement catégories :",
                error
            );

            toast.error(
                error.response?.data?.message ||
                "Impossible de charger les catégories."
            );
        }
    }, []);

    // ========================================
    // INITIALIZATION
    // ========================================

    useEffect(() => {
        fetchCategories();
    }, [fetchCategories]);

    useEffect(() => {
        fetchSuppliers();
    }, [fetchSuppliers]);

    // ========================================
    // FILTERS
    // ========================================

    const handleSearchChange = (value) => {
        setSearch(value);

        setPagination((previous) => ({
            ...previous,
            page: 1
        }));
    };

    const handleStatusChange = (value) => {
        setStatus(value);

        setPagination((previous) => ({
            ...previous,
            page: 1
        }));
    };

    const handleResetFilters = () => {
        setSearch("");
        setStatus("");

        setPagination((previous) => ({
            ...previous,
            page: 1
        }));
    };

    // ========================================
    // FORM
    // ========================================

    const handleOpenCreate = () => {
        setSelectedSupplier(null);
        setIsFormOpen(true);
    };

    const handleOpenEdit = (supplier) => {
        setSelectedSupplier(supplier);
        setIsFormOpen(true);
    };

    const handleCloseForm = () => {
        if (isSubmitting) return;

        setIsFormOpen(false);
        setSelectedSupplier(null);
    };

    const handleSubmit = async (payload) => {
        setIsSubmitting(true);

        try {
            if (selectedSupplier) {
                await supplierService.updateSupplier(
                    selectedSupplier.id,
                    payload
                );

                toast.success(
                    "Fournisseur modifié avec succès."
                );
            } else {
                await supplierService.createSupplier(payload);

                toast.success(
                    "Fournisseur créé avec succès."
                );
            }

            setIsFormOpen(false);
            setSelectedSupplier(null);

            await fetchSuppliers();
        } catch (error) {
            console.error(
                "Erreur enregistrement fournisseur :",
                error
            );

            toast.error(
                error.response?.data?.message ||
                "Une erreur est survenue lors de l'enregistrement."
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    // ========================================
    // DETAILS
    // ========================================

    const handleViewDetails = (supplier) => {
        setDetailsSupplier(supplier);
        setIsDetailsOpen(true);
    };

    const handleCloseDetails = () => {
        setIsDetailsOpen(false);
        setDetailsSupplier(null);
    };

    // ========================================
    // ACTIVATE / DEACTIVATE
    // ========================================

    const handleToggleStatus = async (supplier) => {
        try {
            if (supplier.status === true) {
                await supplierService.deactivateSupplier(
                    supplier.id
                );

                toast.success(
                    "Fournisseur désactivé avec succès."
                );
            } else {
                await supplierService.activateSupplier(
                    supplier.id
                );

                toast.success(
                    "Fournisseur activé avec succès."
                );
            }

            await fetchSuppliers();
        } catch (error) {
            console.error(
                "Erreur changement statut fournisseur :",
                error
            );

            toast.error(
                error.response?.data?.message ||
                "Impossible de modifier le statut du fournisseur."
            );
        }
    };

    // ========================================
    // DELETE
    // ========================================

    const handleOpenDelete = (supplier) => {
        setConfirmDialog({
            isOpen: true,
            supplier
        });
    };

    const handleCloseDelete = () => {
        if (isDeleting) return;

        setConfirmDialog({
            isOpen: false,
            supplier: null
        });
    };

    const handleConfirmDelete = async () => {
        const supplier = confirmDialog.supplier;

        if (!supplier) return;

        setIsDeleting(true);

        try {
            await supplierService.deleteSupplier(
                supplier.id
            );

            toast.success(
                "Fournisseur supprimé avec succès."
            );

            setConfirmDialog({
                isOpen: false,
                supplier: null
            });

            if (
                suppliers.length === 1 &&
                pagination.page > 1
            ) {
                setPagination((previous) => ({
                    ...previous,
                    page: previous.page - 1
                }));
            } else {
                await fetchSuppliers();
            }
        } catch (error) {
            console.error(
                "Erreur suppression fournisseur :",
                error
            );

            toast.error(
                error.response?.data?.message ||
                "Impossible de supprimer ce fournisseur."
            );
        } finally {
            setIsDeleting(false);
        }
    };

    // ========================================
    // PAGINATION
    // ========================================

    const handlePreviousPage = () => {
        if (pagination.page <= 1) return;

        setPagination((previous) => ({
            ...previous,
            page: previous.page - 1
        }));
    };

    const handleNextPage = () => {
        if (pagination.page >= pagination.totalPages) return;

        setPagination((previous) => ({
            ...previous,
            page: previous.page + 1
        }));
    };

    const handleRefresh = () => {
        fetchSuppliers();
    };

    // ========================================
    // RENDER
    // ========================================

    return (
        <div className="admin-suppliers">

            {/* Page Header */}

            <div className="admin-suppliers__header">

                <div className="admin-suppliers__heading">

                    <div className="admin-suppliers__icon">
                        <FiTruck />
                    </div>

                    <div>
                        <h1>Gestion des fournisseurs</h1>

                        <p>
                            Gérez les fournisseurs et leurs
                            catégories de ressources.
                        </p>
                    </div>

                </div>

                <div className="admin-suppliers__header-actions">

                    <button
                        type="button"
                        className="admin-suppliers__refresh"
                        onClick={handleRefresh}
                        disabled={isLoading}
                        title="Actualiser"
                    >
                        <FiRefreshCw
                            className={
                                isLoading
                                    ? "admin-suppliers__refresh-icon spinning"
                                    : ""
                            }
                        />
                    </button>

                    <button
                        type="button"
                        className="admin-suppliers__add"
                        onClick={handleOpenCreate}
                    >
                        <FiPlus />
                        <span>Ajouter un fournisseur</span>
                    </button>

                </div>

            </div>

            {/* Statistics */}

            <div className="admin-suppliers__summary">

                <div className="admin-suppliers__summary-card">

                    <span className="admin-suppliers__summary-label">
                        Total fournisseurs
                    </span>

                    <strong>
                        {pagination.totalItems}
                    </strong>

                </div>

                <div className="admin-suppliers__summary-card">

                    <span className="admin-suppliers__summary-label">
                        Fournisseurs affichés
                    </span>

                    <strong>
                        {suppliers.length}
                    </strong>

                </div>

            </div>

            {/* Filters */}

            <SupplierFilters
                search={search}
                status={status}
                onSearchChange={handleSearchChange}
                onStatusChange={handleStatusChange}
                onReset={handleResetFilters}
            />

            {/* Table */}

            <div className="admin-suppliers__content">

                <SupplierTable
                    suppliers={suppliers}
                    isLoading={isLoading}
                    onView={handleViewDetails}
                    onEdit={handleOpenEdit}
                    onToggleStatus={handleToggleStatus}
                    onDelete={handleOpenDelete}
                />

                {/* Pagination */}

                {!isLoading &&
                    pagination.totalItems > 0 && (
                        <div className="admin-suppliers__pagination">

                            <span className="admin-suppliers__pagination-info">
                                Page {pagination.page} sur{" "}
                                {pagination.totalPages}
                                {" · "}
                                {pagination.totalItems} fournisseur(s)
                            </span>

                            <div className="admin-suppliers__pagination-actions">

                                <button
                                    type="button"
                                    onClick={handlePreviousPage}
                                    disabled={pagination.page <= 1}
                                >
                                    Précédent
                                </button>

                                <button
                                    type="button"
                                    onClick={handleNextPage}
                                    disabled={
                                        pagination.page >=
                                        pagination.totalPages
                                    }
                                >
                                    Suivant
                                </button>

                            </div>

                        </div>
                    )}

            </div>

            {/* Create / Edit Form */}

            {isFormOpen && (
                <SupplierForm
                    supplier={selectedSupplier}
                    categories={categories}
                    isSubmitting={isSubmitting}
                    onSubmit={handleSubmit}
                    onCancel={handleCloseForm}
                />
            )}

            {/* Supplier Details */}

            <SupplierDetails
                supplier={detailsSupplier}
                isOpen={isDetailsOpen}
                onClose={handleCloseDetails}
            />

            {/* Delete Confirmation */}

            <ConfirmDialog
                isOpen={confirmDialog.isOpen}
                onClose={handleCloseDelete}
                onConfirm={handleConfirmDelete}
                title="Supprimer le fournisseur"
                message={
                    confirmDialog.supplier
                        ? `Voulez-vous vraiment supprimer le fournisseur "${confirmDialog.supplier.name}" ? Cette action est irréversible.`
                        : ""
                }
                variant="danger"
                confirmText="Supprimer"
                cancelText="Annuler"
                isLoading={isDeleting}
            />

        </div>
    );
};

export default AdminSuppliers;
