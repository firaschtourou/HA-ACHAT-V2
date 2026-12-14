
import React, {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState
} from "react";

import { useNavigate } from "react-router-dom";

import managerRequestsService from "../../../services/api/manager/managerRequestsService";
import { useToast } from "../../../context/ToastContext";

import Modal from "../../../components/common/Modal/Modal";
import ConfirmDialog from "../../../components/common/ConfirmDialog/ConfirmDialog";

import {
    FiEye,
    FiEdit2,
    FiPlus,
    FiTrash2,
    FiX
} from "react-icons/fi";

import "./ManagerRequests.css";

const PAGE_SIZE = 10;

const STATUS_CONFIG = {
    EN_ATTENTE: { label: "En attente", className: "pending" },
    EN_REVISION: { label: "En révision", className: "review" },
    CORRIGER: { label: "À corriger", className: "correction" },
    APPROUVEE: { label: "Approuvée", className: "approved" },
    REJETEE: { label: "Rejetée", className: "rejected" },
    EN_DEVIS: { label: "En devis", className: "quote" },
    DEVIS_RECU: { label: "Devis reçu", className: "quote" },
    ACHAT: { label: "En achat", className: "progress" },
    EN_COURS: { label: "En cours", className: "progress" },
    LIVREE: { label: "Livrée", className: "delivered" },
    ANNULEE: { label: "Annulée", className: "cancelled" }
};

const PRIORITY_CONFIG = {
    FAIBLE: { label: "Faible", className: "low" },
    MOYENNE: { label: "Moyenne", className: "medium" },
    HAUTE: { label: "Haute", className: "high" },
    URGENTE: { label: "Urgente", className: "urgent" }
};

const STATUS_OPTIONS = [
    { value: "", label: "Tous les statuts" },
    { value: "EN_ATTENTE", label: "En attente" },
    { value: "EN_REVISION", label: "En révision" },
    { value: "CORRIGER", label: "À corriger" },
    { value: "APPROUVEE", label: "Approuvées" },
    { value: "REJETEE", label: "Rejetées" },
    { value: "EN_DEVIS", label: "En devis" },
    { value: "DEVIS_RECU", label: "Devis reçus" },
    { value: "ACHAT", label: "En achat" },
    { value: "EN_COURS", label: "En cours" },
    { value: "LIVREE", label: "Livrées" },
    { value: "ANNULEE", label: "Annulées" }
];

const PRIORITY_OPTIONS = [
    { value: "", label: "Toutes les priorités" },
    { value: "FAIBLE", label: "Faible" },
    { value: "MOYENNE", label: "Moyenne" },
    { value: "HAUTE", label: "Haute" },
    { value: "URGENTE", label: "Urgente" }
];

const ITEM_PRIORITY_OPTIONS = PRIORITY_OPTIONS.filter(
    (option) => option.value
);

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

const getStatusConfig = (status) =>
    STATUS_CONFIG[status] || {
        label: status || "Inconnu",
        className: "unknown"
    };

const getPriorityConfig = (priority) =>
    PRIORITY_CONFIG[priority] || {
        label: priority || "Non définie",
        className: "unknown"
    };

const getRequestTitle = (request) =>
    request.title ||
    request.subject ||
    request.request_title ||
    "Demande sans titre";

const getRequesterName = (request) => {
    const firstName =
        request.first_name ||
        request.employee_first_name ||
        request.user?.first_name ||
        "";

    const lastName =
        request.last_name ||
        request.employee_last_name ||
        request.user?.last_name ||
        "";

    return (
        `${firstName} ${lastName}`.trim() ||
        request.employee_name ||
        request.requester_name ||
        request.user?.name ||
        "Non renseigné"
    );
};

const getRequestDate = (request) =>
    request.created_at ||
    request.createdAt ||
    request.request_date ||
    request.date;

const getRequestReference = (request) =>
    request.reference ||
    request.request_number ||
    request.reference_number ||
    `#${request.id}`;

const getPersonName = (person) =>
    `${person.first_name || ""} ${person.last_name || ""}`.trim() ||
    person.name ||
    person.email ||
    `Utilisateur #${person.id}`;

const normalizeRequestItems = (details) =>
    (Array.isArray(details.items) ? details.items : []).map((item) => ({
        ...item,
        quantity: Number(item.quantity) || 1,
        note: item.note || ""
    }));

const ManagerRequests = () => {
    const navigate = useNavigate();

    const { success: toastSuccess, error: toastError } = useToast();

    const [requests, setRequests] = useState([]);

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("");
    const [priorityFilter, setPriorityFilter] = useState("");

    const [currentPage, setCurrentPage] = useState(1);

    const [pagination, setPagination] = useState({
        page: 1,
        limit: PAGE_SIZE,
        total: 0,
        totalPages: 1
    });

    const requestVersionRef = useRef(0);

    // Dialogues de confirmation
    const [selectedRequest, setSelectedRequest] = useState(null);
    const [dialogType, setDialogType] = useState("");
    const [dialogLoading, setDialogLoading] = useState(false);

    // Demande de correction
    const [revisionModalOpen, setRevisionModalOpen] = useState(false);
    const [revisionComment, setRevisionComment] = useState("");

    // Modification de la demande
    const [editModalOpen, setEditModalOpen] = useState(false);
    const [editLoading, setEditLoading] = useState(false);
    const [editSaving, setEditSaving] = useState(false);

    const [editingRequest, setEditingRequest] = useState(null);
    const [editingItems, setEditingItems] = useState([]);
    const [originalItems, setOriginalItems] = useState([]);

    // Ajout d'un article
    const [addItemOpen, setAddItemOpen] = useState(false);
    const [addItemLoading, setAddItemLoading] = useState(false);
    const [addItemSaving, setAddItemSaving] = useState(false);

    const [addItemDepartments, setAddItemDepartments] = useState([]);
    const [addItemCategories, setAddItemCategories] = useState([]);
    const [addItemBeneficiaries, setAddItemBeneficiaries] = useState([]);

    const [addItemOptionsLoading, setAddItemOptionsLoading] = useState(false);

    const [newItem, setNewItem] = useState({
        articleName: "",
        resourceCategoryId: "",
        quantity: "1",
        priority: "MOYENNE",
        beneficiaryDepartmentId: "",
        beneficiaryUserIds: [],
        note: ""
    });

    // Suppression d'un article
    const [itemToDelete, setItemToDelete] = useState(null);

    // -----------------------------------------------------
    // CHARGEMENT DES DEMANDES
    // -----------------------------------------------------

    const fetchRequests = useCallback(async (showRefresh = false) => {
        const requestVersion = ++requestVersionRef.current;

        try {
            setError("");

            if (showRefresh) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            const result = await managerRequestsService.getRequests({
                page: currentPage,
                limit: PAGE_SIZE,
                status: statusFilter || undefined,
                search: search.trim() || undefined
            });

            if (requestVersion !== requestVersionRef.current) return;

            setRequests(Array.isArray(result.items) ? result.items : []);

            setPagination(
                result.pagination || {
                    page: currentPage,
                    limit: PAGE_SIZE,
                    total: result.items?.length || 0,
                    totalPages: 1
                }
            );
        } catch (err) {
            if (requestVersion !== requestVersionRef.current) return;

            console.error("[ManagerRequests] Erreur de chargement :", err);

            setError(
                err.response?.data?.message ||
                "Impossible de récupérer les demandes."
            );

            setRequests([]);
        } finally {
            if (requestVersion === requestVersionRef.current) {
                setLoading(false);
                setRefreshing(false);
            }
        }
    }, [currentPage, statusFilter, search]);

    useEffect(() => {
        fetchRequests();

        return () => {
            requestVersionRef.current += 1;
        };
    }, [fetchRequests]);

    const filteredRequests = useMemo(() => {
        if (!priorityFilter) return requests;

        return requests.filter(
            (request) => request.priority === priorityFilter
        );
    }, [requests, priorityFilter]);

    const statistics = useMemo(() => {
        return {
            total: pagination.total || 0,
            pending: requests.filter(
                (request) => request.status === "EN_ATTENTE"
            ).length,
            approved: requests.filter(
                (request) => request.status === "APPROUVEE"
            ).length,
            correction: requests.filter(
                (request) => request.status === "CORRIGER"
            ).length
        };
    }, [requests, pagination.total]);

    const handleSearchChange = (event) => {
        setSearch(event.target.value);
        setCurrentPage(1);
    };

    const handleStatusChange = (event) => {
        setStatusFilter(event.target.value);
        setCurrentPage(1);
    };

    const handlePriorityChange = (event) => {
        setPriorityFilter(event.target.value);
        setCurrentPage(1);
    };

    const handleRefresh = () => fetchRequests(true);

    const handleViewDetails = (request) => {
        navigate(`/manager/requests/${request.id}`);
    };

    // -----------------------------------------------------
    // APPROBATION
    // -----------------------------------------------------

    const openApproveDialog = (request) => {
        setSelectedRequest(request);
        setDialogType("approve");
    };

    const handleApprove = async () => {
        if (!selectedRequest || dialogLoading) return;

        try {
            setDialogLoading(true);

            await managerRequestsService.approveRequest(
                selectedRequest.id
            );

            toastSuccess("Demande approuvée avec succès.");

            setDialogType("");
            setSelectedRequest(null);

            await fetchRequests(true);
        } catch (err) {
            console.error("[ManagerRequests] Erreur d'approbation :", err);

            toastError(
                err.response?.data?.message ||
                "Impossible d'approuver cette demande."
            );
        } finally {
            setDialogLoading(false);
        }
    };

    // -----------------------------------------------------
    // DEMANDE DE CORRECTION
    // -----------------------------------------------------

    const openRevisionModal = (request) => {
        setSelectedRequest(request);
        setRevisionComment("");
        setRevisionModalOpen(true);
    };

    const submitRevisionComment = () => {
        if (!revisionComment.trim()) {
            toastError("Veuillez saisir le commentaire de correction.");
            return;
        }

        if (revisionComment.trim().length > 1000) {
            toastError("Le commentaire ne peut pas dépasser 1000 caractères.");
            return;
        }

        setRevisionModalOpen(false);
        setDialogType("revision");
    };

    const handleRequestRevision = async () => {
        if (!selectedRequest || dialogLoading) return;

        try {
            setDialogLoading(true);

            await managerRequestsService.requestRevision(
                selectedRequest.id,
                revisionComment.trim()
            );

            toastSuccess("Demande renvoyée en révision avec succès.");

            setDialogType("");
            setSelectedRequest(null);
            setRevisionComment("");

            await fetchRequests(true);
        } catch (err) {
            console.error(
                "[ManagerRequests] Erreur de demande de correction :",
                err
            );

            toastError(
                err.response?.data?.message ||
                "Impossible de demander une correction."
            );
        } finally {
            setDialogLoading(false);
        }
    };

    // -----------------------------------------------------
    // OUVERTURE DU FORMULAIRE DE MODIFICATION
    // -----------------------------------------------------

    const openEditModal = async (request) => {
        try {
            setSelectedRequest(request);
            setEditLoading(true);
            setEditModalOpen(true);

            setAddItemOpen(false);
            setNewItem({
                articleName: "",
                resourceCategoryId: "",
                quantity: "1",
                priority: "MOYENNE",
                beneficiaryDepartmentId: "",
                beneficiaryUserIds: [],
                note: ""
            });

            const details = await managerRequestsService.getRequestById(
                request.id
            );

            const items = normalizeRequestItems(details);

            setEditingRequest({
                id: details.id,
                title: details.title || "",
                description: details.description || "",
                priority: details.priority || "MOYENNE"
            });

            setEditingItems(items);
            setOriginalItems(items.map((item) => ({ ...item })));
        } catch (err) {
            console.error(
                "[ManagerRequests] Erreur de chargement des détails :",
                err
            );

            toastError(
                err.response?.data?.message ||
                "Impossible de charger les informations de la demande."
            );

            setEditModalOpen(false);
        } finally {
            setEditLoading(false);
        }
    };

    const closeEditModal = () => {
        if (editSaving || editLoading || addItemSaving) return;

        setEditModalOpen(false);
        setEditingRequest(null);
        setEditingItems([]);
        setOriginalItems([]);
        setAddItemOpen(false);
    };

    const handleEditRequestChange = (event) => {
        const { name, value } = event.target;

        setEditingRequest((previous) => ({
            ...previous,
            [name]: value
        }));
    };

    const handleEditItemChange = (itemId, field, value) => {
        setEditingItems((previous) =>
            previous.map((item) =>
                Number(item.id) === Number(itemId)
                    ? { ...item, [field]: value }
                    : item
            )
        );
    };

    // -----------------------------------------------------
    // OUVERTURE / FERMETURE DU FORMULAIRE D'AJOUT
    // -----------------------------------------------------

    const resetNewItem = () => {
        setNewItem({
            articleName: "",
            resourceCategoryId: "",
            quantity: "1",
            priority: "MOYENNE",
            beneficiaryDepartmentId: "",
            beneficiaryUserIds: [],
            note: ""
        });

        setAddItemCategories([]);
        setAddItemBeneficiaries([]);
    };

    const openAddItemForm = async () => {
        if (editingItems.length >= 50) {
            toastError("Une demande ne peut pas contenir plus de 50 articles.");
            return;
        }

        setAddItemOpen(true);
        resetNewItem();

        if (addItemDepartments.length > 0) return;

        try {
            setAddItemLoading(true);

            const departments =
                await managerRequestsService.getDepartments();

            setAddItemDepartments(
                Array.isArray(departments) ? departments : []
            );
        } catch (err) {
            console.error(
                "[ManagerRequests] Erreur de chargement des départements :",
                err
            );

            toastError(
                err.response?.data?.message ||
                "Impossible de récupérer les départements."
            );
        } finally {
            setAddItemLoading(false);
        }
    };

    const closeAddItemForm = () => {
        if (addItemSaving || addItemOptionsLoading) return;

        setAddItemOpen(false);
        resetNewItem();
    };

    const handleNewItemChange = (event) => {
        const { name, value } = event.target;

        setNewItem((previous) => ({
            ...previous,
            [name]: value
        }));
    };

    // -----------------------------------------------------
    // CHANGEMENT DU DÉPARTEMENT BÉNÉFICIAIRE
    // -----------------------------------------------------

    const handleNewItemDepartmentChange = async (event) => {
        const departmentId = event.target.value;

        setNewItem((previous) => ({
            ...previous,
            beneficiaryDepartmentId: departmentId,
            resourceCategoryId: "",
            beneficiaryUserIds: []
        }));

        setAddItemCategories([]);
        setAddItemBeneficiaries([]);

        if (!departmentId) return;

        try {
            setAddItemOptionsLoading(true);

            const [categories, beneficiaries] = await Promise.all([
                managerRequestsService.getDepartmentCategories(departmentId),
                managerRequestsService.getDepartmentBeneficiaries(departmentId)
            ]);

            setAddItemCategories(
                Array.isArray(categories) ? categories : []
            );

            setAddItemBeneficiaries(
                Array.isArray(beneficiaries) ? beneficiaries : []
            );
        } catch (err) {
            console.error(
                "[ManagerRequests] Erreur de chargement des options :",
                err
            );

            toastError(
                err.response?.data?.message ||
                "Impossible de récupérer les catégories et bénéficiaires."
            );
        } finally {
            setAddItemOptionsLoading(false);
        }
    };

    // -----------------------------------------------------
    // SÉLECTION DES BÉNÉFICIAIRES
    // -----------------------------------------------------

    const handleBeneficiaryToggle = (beneficiaryId) => {
        const id = Number(beneficiaryId);
        const quantity = Number(newItem.quantity);

        if (!Number.isSafeInteger(id) || id <= 0) return;

        setNewItem((previous) => {
            const alreadySelected = previous.beneficiaryUserIds.includes(id);

            if (alreadySelected) {
                return {
                    ...previous,
                    beneficiaryUserIds: previous.beneficiaryUserIds.filter(
                        (selectedId) => selectedId !== id
                    )
                };
            }

            if (previous.beneficiaryUserIds.length >= quantity) {
                toastError(
                    "Le nombre de bénéficiaires ne peut pas dépasser la quantité."
                );

                return previous;
            }

            return {
                ...previous,
                beneficiaryUserIds: [
                    ...previous.beneficiaryUserIds,
                    id
                ]
            };
        });
    };

    const handleNewItemQuantityChange = (event) => {
        const value = event.target.value;
        const quantity = Number(value);

        setNewItem((previous) => ({
            ...previous,
            quantity: value,
            beneficiaryUserIds: Number.isSafeInteger(quantity) && quantity >= 1
                ? previous.beneficiaryUserIds.slice(0, quantity)
                : previous.beneficiaryUserIds
        }));
    };

    // -----------------------------------------------------
    // AJOUT D'UN ARTICLE
    // -----------------------------------------------------

    const handleAddItem = async (event) => {
        event.preventDefault();

        if (!editingRequest || addItemSaving) return;

        if (editingItems.length >= 50) {
            toastError("Une demande ne peut pas contenir plus de 50 articles.");
            return;
        }

        const articleName = newItem.articleName.trim();
        const quantity = Number(newItem.quantity);
        const departmentId = Number(newItem.beneficiaryDepartmentId);
        const categoryId = Number(newItem.resourceCategoryId);

        if (!articleName || articleName.length > 200) {
            toastError("Le nom de l'article est obligatoire (200 caractères maximum).");
            return;
        }

        if (
            !Number.isSafeInteger(quantity) ||
            quantity < 1 ||
            quantity > 100
        ) {
            toastError("La quantité doit être comprise entre 1 et 100.");
            return;
        }

        if (!Number.isSafeInteger(departmentId) || departmentId <= 0) {
            toastError("Veuillez sélectionner un département bénéficiaire.");
            return;
        }

        if (!Number.isSafeInteger(categoryId) || categoryId <= 0) {
            toastError("Veuillez sélectionner une catégorie.");
            return;
        }

        if (!newItem.beneficiaryUserIds.length) {
            toastError("Veuillez sélectionner au moins un bénéficiaire.");
            return;
        }

        if (newItem.beneficiaryUserIds.length > quantity) {
            toastError(
                "Le nombre de bénéficiaires ne peut pas dépasser la quantité."
            );
            return;
        }

        if (newItem.note.trim().length > 500) {
            toastError("La note ne peut pas dépasser 500 caractères.");
            return;
        }

        try {
            setAddItemSaving(true);

            await managerRequestsService.createRequestItem(
                editingRequest.id,
                {
                    articleName,
                    resourceCategoryId: categoryId,
                    quantity,
                    priority: newItem.priority,
                    beneficiaryDepartmentId: departmentId,
                    beneficiaryUserIds: newItem.beneficiaryUserIds,
                    note: newItem.note.trim()
                }
            );

            // Récupérer les données actualisées après l'ajout.
            const details = await managerRequestsService.getRequestById(
                editingRequest.id
            );

            const refreshedItems = normalizeRequestItems(details);

            // Préserver les modifications locales non encore enregistrées.
            const updatedItems = refreshedItems.map((refreshedItem) => {
                const localItem = editingItems.find(
                    (item) => Number(item.id) === Number(refreshedItem.id)
                );

                if (!localItem) return refreshedItem;

                return {
                    ...refreshedItem,
                    quantity: localItem.quantity,
                    note: localItem.note
                };
            });

            setEditingItems(updatedItems);

            // Les nouveaux articles sont déjà enregistrés côté serveur.
            setOriginalItems((previous) => {
                const existingIds = new Set(
                    previous.map((item) => Number(item.id))
                );

                const addedItems = updatedItems.filter(
                    (item) => !existingIds.has(Number(item.id))
                );

                return [
                    ...previous,
                    ...addedItems.map((item) => ({ ...item }))
                ];
            });

            toastSuccess("Article ajouté à la demande avec succès.");

            setAddItemOpen(false);
            resetNewItem();
        } catch (err) {
            console.error(
                "[ManagerRequests] Erreur d'ajout d'article :",
                err
            );

            toastError(
                err.response?.data?.message ||
                "Impossible d'ajouter cet article à la demande."
            );
        } finally {
            setAddItemSaving(false);
        }
    };

    // -----------------------------------------------------
    // ENREGISTREMENT DES MODIFICATIONS
    // -----------------------------------------------------

    const handleSaveChanges = async (event) => {
        event.preventDefault();

        if (!editingRequest || editSaving) return;

        if (
            editingRequest.title.trim().length < 3 ||
            editingRequest.title.trim().length > 200
        ) {
            toastError("Le titre doit contenir entre 3 et 200 caractères.");
            return;
        }

        if (editingRequest.description.length > 2000) {
            toastError("La description ne peut pas dépasser 2000 caractères.");
            return;
        }

        for (const item of editingItems) {
            const quantity = Number(item.quantity);

            if (
                !Number.isSafeInteger(quantity) ||
                quantity < 1 ||
                quantity > 10000
            ) {
                toastError(
                    `La quantité de « ${item.resource_name || "l'article"} » doit être comprise entre 1 et 10000.`
                );
                return;
            }

            if ((item.note || "").length > 1000) {
                toastError("Une note ne peut pas dépasser 1000 caractères.");
                return;
            }
        }

        try {
            setEditSaving(true);

            await managerRequestsService.updateRequest(
                editingRequest.id,
                {
                    title: editingRequest.title.trim(),
                    description: editingRequest.description.trim(),
                    priority: editingRequest.priority,
                    comment: "Modification effectuée par le Manager."
                }
            );

            for (const item of editingItems) {
                const original = originalItems.find(
                    (originalItem) =>
                        Number(originalItem.id) === Number(item.id)
                );

                if (!original) continue;

                const quantityChanged =
                    Number(item.quantity) !== Number(original.quantity);

                const noteChanged =
                    (item.note || "") !== (original.note || "");

                if (!quantityChanged && !noteChanged) continue;

                await managerRequestsService.updateRequestItem(
                    editingRequest.id,
                    item.id,
                    {
                        ...(quantityChanged && {
                            quantity: Number(item.quantity)
                        }),
                        ...(noteChanged && {
                            note: item.note.trim() || null
                        })
                    }
                );
            }

            toastSuccess("Les modifications ont été enregistrées.");

            setEditModalOpen(false);
            setEditingRequest(null);
            setEditingItems([]);
            setOriginalItems([]);
            setAddItemOpen(false);

            await fetchRequests(true);
        } catch (err) {
            console.error("[ManagerRequests] Erreur de modification :", err);

            toastError(
                err.response?.data?.message ||
                "Une erreur est survenue pendant la modification."
            );
        } finally {
            setEditSaving(false);
        }
    };

    // -----------------------------------------------------
    // SUPPRESSION D'UN ARTICLE
    // -----------------------------------------------------

    const openDeleteItemDialog = (item) => {
        setItemToDelete(item);
    };

    const handleDeleteItem = async () => {
        if (!itemToDelete || !editingRequest || dialogLoading) return;

        if (editingItems.length <= 1) {
            toastError(
                "Impossible de supprimer le dernier article de la demande."
            );

            setItemToDelete(null);
            return;
        }

        try {
            setDialogLoading(true);

            await managerRequestsService.deleteRequestItem(
                editingRequest.id,
                itemToDelete.id
            );

            setEditingItems((previous) =>
                previous.filter(
                    (item) => Number(item.id) !== Number(itemToDelete.id)
                )
            );

            setOriginalItems((previous) =>
                previous.filter(
                    (item) => Number(item.id) !== Number(itemToDelete.id)
                )
            );

            toastSuccess("Article supprimé avec succès.");

            setItemToDelete(null);
        } catch (err) {
            console.error("[ManagerRequests] Erreur de suppression :", err);

            toastError(
                err.response?.data?.message ||
                "Impossible de supprimer cet article."
            );
        } finally {
            setDialogLoading(false);
        }
    };

    const totalPages = Math.max(1, pagination.totalPages || 1);
    const hasRequests = filteredRequests.length > 0;

    return (
        <div className="manager-requests-page">

            {/* EN-TÊTE */}
            <div className="manager-requests-heading">
                <div>
                    <span className="manager-requests-eyebrow">
                        GESTION DES DEMANDES
                    </span>

                    <h1>Demandes à traiter</h1>

                    <p>
                        Consultez, examinez et gérez les demandes
                        de votre département.
                    </p>
                </div>

                <button
                    type="button"
                    className="manager-refresh-button"
                    onClick={handleRefresh}
                    disabled={refreshing || loading}
                >
                    <span className={refreshing ? "refresh-icon spinning" : "refresh-icon"}>
                        ↻
                    </span>
                    Actualiser
                </button>
            </div>

            {/* STATISTIQUES */}
            <div className="manager-request-stats">

                <div className="manager-request-stat-card">
                    <div className="manager-stat-icon total-icon">▤</div>
                    <div>
                        <span className="manager-stat-label">Total des demandes</span>
                        <strong>{statistics.total}</strong>
                    </div>
                </div>

                <div className="manager-request-stat-card">
                    <div className="manager-stat-icon pending-icon">◷</div>
                    <div>
                        <span className="manager-stat-label">En attente</span>
                        <strong>{statistics.pending}</strong>
                    </div>
                </div>

                <div className="manager-request-stat-card">
                    <div className="manager-stat-icon approved-icon">✓</div>
                    <div>
                        <span className="manager-stat-label">Approuvées</span>
                        <strong>{statistics.approved}</strong>
                    </div>
                </div>

                <div className="manager-request-stat-card">
                    <div className="manager-stat-icon correction-icon">!</div>
                    <div>
                        <span className="manager-stat-label">À corriger</span>
                        <strong>{statistics.correction}</strong>
                    </div>
                </div>

            </div>

            {/* LISTE DES DEMANDES */}
            <section className="manager-requests-container">

                <div className="manager-requests-toolbar">

                    <div className="manager-requests-toolbar-title">
                        <h2>Liste des demandes</h2>
                        <span>{pagination.total || 0} demande(s)</span>
                    </div>

                    <div className="manager-request-filters">

                        <div className="manager-request-search">
                            <span>⌕</span>

                            <input
                                type="text"
                                placeholder="Rechercher une demande..."
                                value={search}
                                onChange={handleSearchChange}
                            />
                        </div>

                        <select
                            value={statusFilter}
                            onChange={handleStatusChange}
                            aria-label="Filtrer par statut"
                        >
                            {STATUS_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>
                                    {option.label}
                                </option>
                            ))}
                        </select>

                        <select
                            value={priorityFilter}
                            onChange={handlePriorityChange}
                            aria-label="Filtrer par priorité"
                        >
                            {PRIORITY_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>
                                    {option.label}
                                </option>
                            ))}
                        </select>

                    </div>
                </div>

                {error && (
                    <div className="manager-requests-error">
                        <span>!</span>
                        <p>{error}</p>

                        <button type="button" onClick={() => fetchRequests()}>
                            Réessayer
                        </button>
                    </div>
                )}

                {loading && (
                    <div className="manager-requests-loading">
                        <div className="manager-loading-spinner" />
                        <p>Chargement des demandes...</p>
                    </div>
                )}

                {!loading && !error && (
                    <>
                        {hasRequests ? (
                            <div className="manager-requests-table-wrapper">
                                <table className="manager-requests-table">

                                    <thead>
                                        <tr>
                                            <th>Référence</th>
                                            <th>Demande</th>
                                            <th>Demandeur</th>
                                            <th>Priorité</th>
                                            <th>Statut</th>
                                            <th>Date</th>
                                            <th>Actions</th>
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {filteredRequests.map((request) => {
                                            const status = getStatusConfig(request.status);
                                            const priority = getPriorityConfig(request.priority);

                                            const canProcess = [
                                                "EN_ATTENTE",
                                                "CORRIGER"
                                            ].includes(request.status);

                                            const canEdit = [
                                                "EN_ATTENTE",
                                                "EN_REVISION"
                                            ].includes(request.status);

                                            return (
                                                <tr key={request.id}>
                                                    <td>
                                                        <span className="manager-request-reference">
                                                            {getRequestReference(request)}
                                                        </span>
                                                    </td>

                                                    <td>
                                                        <div className="manager-request-title-cell">
                                                            <strong>{getRequestTitle(request)}</strong>
                                                        </div>
                                                    </td>

                                                    <td>
                                                        <span className="manager-request-requester">
                                                            {getRequesterName(request)}
                                                        </span>
                                                    </td>

                                                    <td>
                                                        <span className={`manager-priority-badge ${priority.className}`}>
                                                            {priority.label}
                                                        </span>
                                                    </td>

                                                    <td>
                                                        <span className={`manager-status-badge ${status.className}`}>
                                                            <span className="status-dot" />
                                                            {status.label}
                                                        </span>
                                                    </td>

                                                    <td>
                                                        <span className="manager-request-date">
                                                            {formatDate(getRequestDate(request))}
                                                        </span>
                                                    </td>

                                                    <td>
                                                        <div className="manager-request-actions">

                                                            <button
                                                                type="button"
                                                                className="manager-action-button details-action"
                                                                title="Voir"
                                                                onClick={() => handleViewDetails(request)}
                                                            >
                                                                <FiEye />
                                                            </button>

                                                            {canEdit && (
                                                                <button
                                                                    type="button"
                                                                    className="manager-action-button edit-action"
                                                                    title="Modifier"
                                                                    onClick={() => openEditModal(request)}
                                                                >
                                                                    <FiEdit2 />
                                                                </button>
                                                            )}

                                                            {canProcess && (
                                                                <>
                                                                    <button
                                                                        type="button"
                                                                        className="manager-action-button approve-action"
                                                                        title="Approuver"
                                                                        onClick={() => openApproveDialog(request)}
                                                                    >
                                                                        ✓
                                                                    </button>

                                                                    <button
                                                                        type="button"
                                                                        className="manager-action-button revision-action"
                                                                        title="Demander une correction"
                                                                        onClick={() => openRevisionModal(request)}
                                                                    >
                                                                        ↩
                                                                    </button>
                                                                </>
                                                            )}

                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>

                                </table>
                            </div>
                        ) : (
                            <div className="manager-requests-empty">
                                <div className="manager-empty-icon">▤</div>
                                <h3>Aucune demande trouvée</h3>
                                <p>
                                    Aucune demande ne correspond aux critères
                                    de recherche sélectionnés.
                                </p>
                            </div>
                        )}
                    </>
                )}

                {!loading && !error && pagination.total > 0 && (
                    <div className="manager-requests-pagination">
                        <span>
                            Page {pagination.page || currentPage} sur {totalPages}
                        </span>

                        <div className="manager-pagination-actions">
                            <button
                                type="button"
                                disabled={currentPage <= 1}
                                onClick={() => setCurrentPage((page) => page - 1)}
                            >
                                Précédent
                            </button>

                            <button
                                type="button"
                                disabled={currentPage >= totalPages}
                                onClick={() => setCurrentPage((page) => page + 1)}
                            >
                                Suivant
                            </button>
                        </div>
                    </div>
                )}

            </section>

            {/* MODAL DE CORRECTION */}
            <Modal
                isOpen={revisionModalOpen}
                onClose={() => setRevisionModalOpen(false)}
                title="Demander une correction"
                subtitle={
                    selectedRequest
                        ? `Demande ${getRequestReference(selectedRequest)}`
                        : ""
                }
                size="medium"
            >
                <div className="manager-revision-form">
                    <label htmlFor="manager-revision-comment">
                        Commentaire et corrections demandées
                        <span className="required-mark"> *</span>
                    </label>

                    <textarea
                        id="manager-revision-comment"
                        rows="5"
                        maxLength="1000"
                        value={revisionComment}
                        onChange={(event) => setRevisionComment(event.target.value)}
                        placeholder="Expliquez clairement les corrections à effectuer..."
                    />

                    <div className="manager-modal-character-count">
                        {revisionComment.length}/1000 caractères
                    </div>

                    <div className="manager-modal-actions">
                        <button
                            type="button"
                            className="manager-modal-cancel"
                            onClick={() => setRevisionModalOpen(false)}
                        >
                            Annuler
                        </button>

                        <button
                            type="button"
                            className="manager-modal-submit"
                            onClick={submitRevisionComment}
                        >
                            Continuer
                        </button>
                    </div>
                </div>
            </Modal>

            {/* MODAL DE MODIFICATION */}
            <Modal
                isOpen={editModalOpen}
                onClose={closeEditModal}
                title="Modifier la demande"
                subtitle={
                    selectedRequest
                        ? `Demande ${getRequestReference(selectedRequest)}`
                        : "Modification des informations et des articles"
                }
                size="large"
                showCloseButton={!editSaving && !addItemSaving}
                closeOnOverlay={!editSaving && !addItemSaving}
                closeOnEscape={!editSaving && !addItemSaving}
            >
                {editLoading ? (
                    <div className="manager-requests-loading">
                        <div className="manager-loading-spinner" />
                        <p>Chargement des informations...</p>
                    </div>
                ) : editingRequest ? (
                    <form
                        className="manager-edit-form"
                        onSubmit={handleSaveChanges}
                    >
                        {/* INFORMATIONS GÉNÉRALES */}
                        <div className="manager-edit-section">
                            <h3>Informations générales</h3>

                            <div className="manager-edit-field">
                                <label htmlFor="manager-edit-title">
                                    Titre de la demande
                                </label>

                                <input
                                    id="manager-edit-title"
                                    type="text"
                                    name="title"
                                    minLength="3"
                                    maxLength="200"
                                    required
                                    value={editingRequest.title}
                                    onChange={handleEditRequestChange}
                                />
                            </div>

                            <div className="manager-edit-field">
                                <label htmlFor="manager-edit-description">
                                    Description
                                </label>

                                <textarea
                                    id="manager-edit-description"
                                    name="description"
                                    rows="4"
                                    maxLength="2000"
                                    value={editingRequest.description}
                                    onChange={handleEditRequestChange}
                                    placeholder="Description de la demande..."
                                />
                            </div>

                            <div className="manager-edit-field">
                                <label htmlFor="manager-edit-priority">
                                    Priorité
                                </label>

                                <select
                                    id="manager-edit-priority"
                                    name="priority"
                                    value={editingRequest.priority}
                                    onChange={handleEditRequestChange}
                                    required
                                >
                                    {ITEM_PRIORITY_OPTIONS.map((option) => (
                                        <option
                                            key={option.value}
                                            value={option.value}
                                        >
                                            {option.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* ARTICLES */}
                        <div className="manager-edit-section">

                            <div className="manager-edit-section-heading">
                                <div>
                                    <h3>Articles de la demande</h3>
                                    <p>
                                        Modifiez les quantités et les notes
                                        des articles existants.
                                    </p>
                                </div>

                                <div className="manager-edit-section-actions">
                                    <span className="manager-edit-item-count">
                                        {editingItems.length} / 50 article(s)
                                    </span>

                                    <button
                                        type="button"
                                        className="manager-add-item-button"
                                        onClick={addItemOpen ? closeAddItemForm : openAddItemForm}
                                        disabled={
                                            addItemSaving ||
                                            editSaving ||
                                            editingItems.length >= 50
                                        }
                                        title="Ajouter un article"
                                    >
                                        {addItemOpen ? <FiX /> : <FiPlus />}
                                        <span>
                                            {addItemOpen ? "Fermer" : "Ajouter"}
                                        </span>
                                    </button>
                                </div>
                            </div>

                            {/* FORMULAIRE D'AJOUT */}
                            {addItemOpen && (
                                <div className="manager-add-item-panel">
                                    <div className="manager-add-item-heading">
                                        <div>
                                            <h4>Ajouter un nouvel article</h4>
                                            <p>
                                                Complétez les informations
                                                du nouvel article.
                                            </p>
                                        </div>
                                    </div>

                                    {addItemLoading ? (
                                        <div className="manager-requests-loading">
                                            <div className="manager-loading-spinner" />
                                            <p>Chargement des départements...</p>
                                        </div>
                                    ) : (
                                        <div className="manager-add-item-fields">

                                            <div className="manager-edit-field manager-add-item-full">
                                                <label htmlFor="manager-new-item-name">
                                                    Nom de l'article
                                                    <span className="required-mark"> *</span>
                                                </label>

                                                <input
                                                    id="manager-new-item-name"
                                                    type="text"
                                                    name="articleName"
                                                    value={newItem.articleName}
                                                    onChange={handleNewItemChange}
                                                    maxLength="200"
                                                    placeholder="Exemple : Ordinateur portable"
                                                    required
                                                />
                                            </div>

                                            <div className="manager-edit-field">
                                                <label htmlFor="manager-new-item-department">
                                                    Département bénéficiaire
                                                    <span className="required-mark"> *</span>
                                                </label>

                                                <select
                                                    id="manager-new-item-department"
                                                    name="beneficiaryDepartmentId"
                                                    value={newItem.beneficiaryDepartmentId}
                                                    onChange={handleNewItemDepartmentChange}
                                                    required
                                                >
                                                    <option value="">
                                                        Sélectionner un département
                                                    </option>

                                                    {addItemDepartments.map((department) => (
                                                        <option
                                                            key={department.id}
                                                            value={department.id}
                                                        >
                                                            {department.name ||
                                                                department.department_name}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>

                                            <div className="manager-edit-field">
                                                <label htmlFor="manager-new-item-category">
                                                    Catégorie
                                                    <span className="required-mark"> *</span>
                                                </label>

                                                <select
                                                    id="manager-new-item-category"
                                                    name="resourceCategoryId"
                                                    value={newItem.resourceCategoryId}
                                                    onChange={handleNewItemChange}
                                                    disabled={
                                                        !newItem.beneficiaryDepartmentId ||
                                                        addItemOptionsLoading
                                                    }
                                                    required
                                                >
                                                    <option value="">
                                                        Sélectionner une catégorie
                                                    </option>

                                                    {addItemCategories.map((category) => (
                                                        <option
                                                            key={category.id}
                                                            value={category.id}
                                                        >
                                                            {category.name ||
                                                                category.category_name}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>

                                            <div className="manager-edit-field">
                                                <label htmlFor="manager-new-item-quantity">
                                                    Quantité
                                                    <span className="required-mark"> *</span>
                                                </label>

                                                <input
                                                    id="manager-new-item-quantity"
                                                    type="number"
                                                    name="quantity"
                                                    min="1"
                                                    max="100"
                                                    step="1"
                                                    value={newItem.quantity}
                                                    onChange={handleNewItemQuantityChange}
                                                    required
                                                />
                                            </div>

                                            <div className="manager-edit-field">
                                                <label htmlFor="manager-new-item-priority">
                                                    Priorité
                                                </label>

                                                <select
                                                    id="manager-new-item-priority"
                                                    name="priority"
                                                    value={newItem.priority}
                                                    onChange={handleNewItemChange}
                                                    required
                                                >
                                                    {ITEM_PRIORITY_OPTIONS.map((option) => (
                                                        <option
                                                            key={option.value}
                                                            value={option.value}
                                                        >
                                                            {option.label}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>

                                            {/* BÉNÉFICIAIRES */}
                                            <div className="manager-edit-field manager-add-item-full">
                                                <label>
                                                    Bénéficiaires
                                                    <span className="required-mark"> *</span>
                                                </label>

                                                <div className="manager-add-item-beneficiaries">
                                                    {!newItem.beneficiaryDepartmentId ? (
                                                        <p className="manager-add-item-hint">
                                                            Sélectionnez d'abord un département.
                                                        </p>
                                                    ) : addItemOptionsLoading ? (
                                                        <p className="manager-add-item-hint">
                                                            Chargement des bénéficiaires...
                                                        </p>
                                                    ) : addItemBeneficiaries.length === 0 ? (
                                                        <p className="manager-add-item-hint">
                                                            Aucun bénéficiaire disponible dans ce département.
                                                        </p>
                                                    ) : (
                                                        <>
                                                            <div className="manager-add-item-beneficiaries-header">
                                                                <span>
                                                                    Sélectionnez les bénéficiaires de cet article.
                                                                </span>

                                                                <strong>
                                                                    {newItem.beneficiaryUserIds.length} / {Number(newItem.quantity) || 0}
                                                                </strong>
                                                            </div>

                                                            <div className="manager-add-item-beneficiaries-list">
                                                                {addItemBeneficiaries.map((beneficiary) => {
                                                                    const beneficiaryId = Number(beneficiary.id);

                                                                    const checked =
                                                                        newItem.beneficiaryUserIds.includes(
                                                                            beneficiaryId
                                                                        );

                                                                    return (
                                                                        <label
                                                                            key={beneficiary.id}
                                                                            className={`manager-add-item-beneficiary ${checked ? "selected" : ""}`}
                                                                        >
                                                                            <input
                                                                                type="checkbox"
                                                                                checked={checked}
                                                                                onChange={() =>
                                                                                    handleBeneficiaryToggle(
                                                                                        beneficiary.id
                                                                                    )
                                                                                }
                                                                            />

                                                                            <span className="manager-beneficiary-checkbox" />

                                                                            <span className="manager-beneficiary-info">
                                                                                <strong>
                                                                                    {getPersonName(beneficiary)}
                                                                                </strong>

                                                                                {beneficiary.email && (
                                                                                    <small>
                                                                                        {beneficiary.email}
                                                                                    </small>
                                                                                )}
                                                                            </span>
                                                                        </label>
                                                                    );
                                                                })}
                                                            </div>
                                                        </>
                                                    )}
                                                </div>
                                            </div>

                                            {/* NOTE */}
                                            <div className="manager-edit-field manager-add-item-full">
                                                <label htmlFor="manager-new-item-note">
                                                    Note
                                                </label>

                                                <textarea
                                                    id="manager-new-item-note"
                                                    name="note"
                                                    rows="3"
                                                    maxLength="500"
                                                    value={newItem.note}
                                                    onChange={handleNewItemChange}
                                                    placeholder="Informations complémentaires..."
                                                />

                                                <div className="manager-modal-character-count">
                                                    {newItem.note.length}/500 caractères
                                                </div>
                                            </div>

                                        </div>
                                    )}

                                    <div className="manager-add-item-actions">
                                        <button
                                            type="button"
                                            className="manager-modal-cancel"
                                            onClick={closeAddItemForm}
                                            disabled={addItemSaving || addItemOptionsLoading}
                                        >
                                            Annuler
                                        </button>

                                        <button
                                            type="button"
                                            className="manager-modal-submit"
                                            onClick={handleAddItem}
                                            disabled={
                                                addItemLoading ||
                                                addItemOptionsLoading ||
                                                addItemSaving
                                            }
                                        >
                                            {addItemSaving
                                                ? "Ajout en cours..."
                                                : (
                                                    <>
                                                        <FiPlus />
                                                        Ajouter l'article
                                                    </>
                                                )}
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* LISTE DES ARTICLES EXISTANTS */}
                            {editingItems.length === 0 ? (
                                <p>Aucun article disponible.</p>
                            ) : (
                                <div className="manager-edit-items">
                                    {editingItems.map((item, index) => (
                                        <div
                                            className="manager-edit-item"
                                            key={item.id}
                                        >
                                            <div className="manager-edit-item-heading">
                                                <div>
                                                    <span className="manager-edit-item-number">
                                                        Article {index + 1}
                                                    </span>

                                                    <h4>
                                                        {item.resource_name ||
                                                            item.article_name ||
                                                            item.category_name ||
                                                            "Article sans nom"}
                                                    </h4>

                                                    {item.category_name && (
                                                        <span className="manager-edit-item-category">
                                                            {item.category_name}
                                                        </span>
                                                    )}
                                                </div>

                                                <button
                                                    type="button"
                                                    className="manager-edit-item-delete"
                                                    onClick={() => openDeleteItemDialog(item)}
                                                    disabled={
                                                        editingItems.length <= 1 ||
                                                        editSaving ||
                                                        addItemSaving
                                                    }
                                                    title={
                                                        editingItems.length <= 1
                                                            ? "Le dernier article ne peut pas être supprimé"
                                                            : "Supprimer cet article"
                                                    }
                                                    aria-label="Supprimer cet article"
                                                >
                                                    <FiTrash2 />
                                                </button>
                                            </div>

                                            <div className="manager-edit-item-fields">
                                                <div className="manager-edit-field">
                                                    <label htmlFor={`item-quantity-${item.id}`}>
                                                        Quantité
                                                    </label>

                                                    <input
                                                        id={`item-quantity-${item.id}`}
                                                        type="number"
                                                        min="1"
                                                        max="10000"
                                                        step="1"
                                                        required
                                                        value={item.quantity}
                                                        onChange={(event) =>
                                                            handleEditItemChange(
                                                                item.id,
                                                                "quantity",
                                                                event.target.value
                                                            )
                                                        }
                                                    />
                                                </div>

                                                <div className="manager-edit-field">
                                                    <label htmlFor={`item-note-${item.id}`}>
                                                        Note
                                                    </label>

                                                    <textarea
                                                        id={`item-note-${item.id}`}
                                                        rows="2"
                                                        maxLength="1000"
                                                        value={item.note || ""}
                                                        onChange={(event) =>
                                                            handleEditItemChange(
                                                                item.id,
                                                                "note",
                                                                event.target.value
                                                            )
                                                        }
                                                        placeholder="Ajouter ou modifier une note..."
                                                    />
                                                </div>
                                            </div>

                                            {item.beneficiary_department_name && (
                                                <div className="manager-edit-item-info">
                                                    <strong>Département bénéficiaire :</strong>{" "}
                                                    {item.beneficiary_department_name}
                                                </div>
                                            )}

                                            {item.beneficiary_name && (
                                                <div className="manager-edit-item-info">
                                                    <strong>Bénéficiaire(s) :</strong>{" "}
                                                    {item.beneficiary_name}
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* ACTIONS */}
                        <div className="manager-modal-actions">
                            <button
                                type="button"
                                className="manager-modal-cancel"
                                onClick={closeEditModal}
                                disabled={editSaving || addItemSaving}
                            >
                                Annuler
                            </button>

                            <button
                                type="submit"
                                className="manager-modal-submit"
                                disabled={
                                    editSaving ||
                                    addItemSaving ||
                                    editingItems.length === 0
                                }
                            >
                                {editSaving
                                    ? "Enregistrement..."
                                    : "Enregistrer les modifications"}
                            </button>
                        </div>
                    </form>
                ) : null}
            </Modal>

            {/* CONFIRMATION : APPROBATION */}
            <ConfirmDialog
                isOpen={dialogType === "approve"}
                onClose={() => {
                    if (dialogLoading) return;
                    setDialogType("");
                    setSelectedRequest(null);
                }}
                onConfirm={handleApprove}
                title="Confirmer l'approbation"
                message={
                    selectedRequest
                        ? `Voulez-vous vraiment approuver la demande ${getRequestReference(selectedRequest)} ? Cette action notifiera le demandeur.`
                        : ""
                }
                variant="success"
                confirmText="Approuver la demande"
                isLoading={dialogLoading}
            />

            {/* CONFIRMATION : RENVOI EN RÉVISION */}
            <ConfirmDialog
                isOpen={dialogType === "revision"}
                onClose={() => {
                    if (dialogLoading) return;
                    setDialogType("");
                }}
                onConfirm={handleRequestRevision}
                title="Confirmer la demande de correction"
                message={
                    selectedRequest
                        ? `Voulez-vous renvoyer la demande ${getRequestReference(selectedRequest)} en révision avec le commentaire fourni ?`
                        : ""
                }
                variant="warning"
                confirmText="Confirmer le renvoi"
                isLoading={dialogLoading}
            />

            {/* CONFIRMATION : SUPPRESSION D'ARTICLE */}
            <ConfirmDialog
                isOpen={Boolean(itemToDelete)}
                onClose={() => {
                    if (dialogLoading) return;
                    setItemToDelete(null);
                }}
                onConfirm={handleDeleteItem}
                title="Supprimer cet article"
                message={
                    itemToDelete
                        ? `Voulez-vous vraiment supprimer « ${itemToDelete.resource_name || itemToDelete.article_name || itemToDelete.category_name || "cet article"} » de cette demande ?`
                        : ""
                }
                variant="danger"
                confirmText="Supprimer l'article"
                isLoading={dialogLoading}
            />

        </div>
    );
};

export default ManagerRequests;
