
import React, {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState
} from "react";

import { useNavigate, useParams } from "react-router-dom";

import {
    FiArrowLeft,
    FiRefreshCw,
    FiFileText,
    FiPackage,
    FiCalendar,
    FiClock,
    FiUser,
    FiUsers,
    FiAlertCircle,
    FiCheckCircle,
    FiXCircle,
    FiMessageSquare,
    FiActivity,
    FiHash,
    FiInfo,
    FiEdit2,
    FiTrash2,
    FiPlus,
    FiX,
    FiSave
} from "react-icons/fi";

import employeeRequestService from "../../../services/api/employee/employeeRequestService";
import ConfirmDialog from "../../../components/common/ConfirmDialog/ConfirmDialog";

import "./RequestDetails.css";

const STATUS_CONFIG = {
    EN_ATTENTE: { label: "En attente", className: "pending", icon: FiClock },
    EN_REVISION: { label: "En révision", className: "review", icon: FiActivity },
    CORRIGER: { label: "À corriger", className: "correction", icon: FiAlertCircle },
    APPROUVEE: { label: "Approuvée", className: "approved", icon: FiCheckCircle },
    EN_DEVIS: { label: "En devis", className: "quote", icon: FiFileText },
    DEVIS_RECU: { label: "Devis reçu", className: "quote-received", icon: FiPackage },
    REFUSEE: { label: "Refusée", className: "rejected", icon: FiXCircle }
};

const PRIORITY_CONFIG = {
    FAIBLE: { label: "Faible", className: "low" },
    MOYENNE: { label: "Moyenne", className: "medium" },
    HAUTE: { label: "Haute", className: "high" },
    URGENTE: { label: "Urgente", className: "urgent" }
};

const getStatusConfig = status =>
    STATUS_CONFIG[status] || {
        label: status || "Non défini",
        className: "unknown",
        icon: FiInfo
    };

const getPriorityConfig = priority =>
    PRIORITY_CONFIG[priority] || {
        label: priority || "Non définie",
        className: "unknown"
    };

const formatDate = date => {
    if (!date) return "Non renseignée";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
        return "Non renseignée";
    }

    return new Intl.DateTimeFormat("fr-FR", {
        day: "2-digit",
        month: "long",
        year: "numeric"
    }).format(parsedDate);
};

const formatDateTime = date => {
    if (!date) return "Non renseignée";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
        return "Non renseignée";
    }

    return new Intl.DateTimeFormat("fr-FR", {
        day: "2-digit",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    }).format(parsedDate);
};

const getFullName = person => {
    if (!person) return "Non renseigné";

    if (typeof person === "string") return person;

    const firstName = person.first_name || person.firstName || "";
    const lastName = person.last_name || person.lastName || "";

    return `${firstName} ${lastName}`.trim() || "Non renseigné";
};

const getItemName = (item, index) =>
    item.article_name ||
    item.articleName ||
    item.title ||
    item.name ||
    `Article ${index + 1}`;

const getItemCategoryId = item =>
    item.resource_category_id ||
    item.resourceCategoryId ||
    item.category_id ||
    "";


const getBeneficiaryIds = item => {
    if (Array.isArray(item.beneficiary_user_ids)) {
        return item.beneficiary_user_ids.map(String);
    }

    if (Array.isArray(item.beneficiaryUserIds)) {
        return item.beneficiaryUserIds.map(String);
    }

    if (Array.isArray(item.beneficiaries)) {
        return item.beneficiaries
            .map(person => person?.id)
            .filter(Boolean)
            .map(String);
    }

    const legacyId =
        item.beneficiary_user_id ||
        item.beneficiaryUserId;

    return legacyId ? [String(legacyId)] : [];
};


const RequestDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();

    const [request, setRequest] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [pageError, setPageError] = useState("");
    const [actionError, setActionError] = useState("");
    const [successMessage, setSuccessMessage] = useState("");
    const [isSaving, setIsSaving] = useState(false);

    const [departments, setDepartments] = useState([]);
    const [categories, setCategories] = useState([]);
    const [beneficiaries, setBeneficiaries] = useState([]);
    const [isLoadingFormData, setIsLoadingFormData] = useState(false);

    const [activeModal, setActiveModal] = useState(null);
    const [editingItem, setEditingItem] = useState(null);
    const [confirmation, setConfirmation] = useState({
        isOpen: false,
        type: null,
        item: null
    });

    const [generalForm, setGeneralForm] = useState({
        title: "",
        description: ""
    });

    const [itemForm, setItemForm] = useState({
        articleName: "",
        resourceCategoryId: "",
        quantity: 1,
        beneficiaryDepartmentId: "",
        beneficiaryUserIds: [],
        note: ""
    });

    const requestVersionRef = useRef(0);

    const loadRequest = useCallback(async (refresh = false) => {
        if (!id) {
            setPageError("Identifiant de demande invalide.");
            setIsLoading(false);
            return;
        }

        const currentVersion = ++requestVersionRef.current;

        if (refresh) {
            setIsRefreshing(true);
        } else {
            setIsLoading(true);
        }

        setPageError("");

        try {
            const data = await employeeRequestService.getRequestById(id);

            if (currentVersion !== requestVersionRef.current) return;

            setRequest(data);
        } catch (error) {
            if (currentVersion !== requestVersionRef.current) return;

            setPageError(
                error.response?.data?.message ||
                "Impossible de charger les détails de cette demande."
            );
        } finally {
            if (currentVersion === requestVersionRef.current) {
                setIsLoading(false);
                setIsRefreshing(false);
            }
        }
    }, [id]);

    useEffect(() => {
        loadRequest();

        return () => {
            requestVersionRef.current += 1;
        };
    }, [loadRequest]);

    const items = useMemo(
        () => Array.isArray(request?.items) ? request.items : [],
        [request]
    );

    const history = useMemo(() => {
        return Array.isArray(request?.history)
            ? [...request.history].sort(
                (a, b) =>
                    new Date(b.created_at || 0) -
                    new Date(a.created_at || 0)
            )
            : [];
    }, [request]);

    const canEdit = ["EN_ATTENTE", "EN_REVISION"].includes(request?.status);
    const canDeleteRequest = request?.status === "EN_ATTENTE";

    const statusConfig = getStatusConfig(request?.status);
    const StatusIcon = statusConfig.icon;

    const handleBack = () => navigate("/employee/requests");

    const loadDepartments = useCallback(async () => {
        try {
            const data = await employeeRequestService.getDepartments();
            setDepartments(Array.isArray(data) ? data : []);
        } catch {
            setActionError("Impossible de charger les départements.");
        }
    }, []);

    useEffect(() => {
        loadDepartments();
    }, [loadDepartments]);

    const loadDepartmentData = async departmentId => {
        if (!departmentId) {
            setCategories([]);
            setBeneficiaries([]);
            return;
        }

        setIsLoadingFormData(true);

        try {
            const [categoryResult, beneficiaryResult] = await Promise.all([
                employeeRequestService.getDepartmentCategories(departmentId),
                employeeRequestService.getDepartmentBeneficiaries(departmentId)
            ]);

            setCategories(Array.isArray(categoryResult) ? categoryResult : []);
            setBeneficiaries(
                Array.isArray(beneficiaryResult) ? beneficiaryResult : []
            );
        } catch (error) {
            setActionError(
                error.response?.data?.message ||
                "Impossible de charger les catégories et les bénéficiaires."
            );
            setCategories([]);
            setBeneficiaries([]);
        } finally {
            setIsLoadingFormData(false);
        }
    };

    const openGeneralModal = () => {
        setActionError("");
        setSuccessMessage("");

        setGeneralForm({
            title: request.title || "",
            description: request.description || ""
        });

        setActiveModal("general");
    };

    const openItemModal = async item => {
        setActionError("");
        setSuccessMessage("");
        setEditingItem(item || null);

        const departmentId = item
            ? String(
                item.beneficiary_department_id ||
                item.beneficiaryDepartmentId ||
                ""
            )
            : "";

        setItemForm({
            articleName: item ? getItemName(item, 0) : "",
            resourceCategoryId: item ? String(getItemCategoryId(item)) : "",
            quantity: item?.quantity || 1,
            beneficiaryDepartmentId: departmentId,
            beneficiaryUserIds: item ? getBeneficiaryIds(item) : [],
            note: item?.note || ""
        });

        setCategories([]);
        setBeneficiaries([]);
        setActiveModal("item");

        if (departmentId) {
            await loadDepartmentData(departmentId);
        }
    };

    const closeModal = () => {
        if (isSaving) return;

        setActiveModal(null);
        setEditingItem(null);
        setActionError("");
    };

    const handleDepartmentChange = async event => {
        const departmentId = event.target.value;

        setItemForm(previous => ({
            ...previous,
            beneficiaryDepartmentId: departmentId,
            resourceCategoryId: "",
            beneficiaryUserIds: []
        }));

        await loadDepartmentData(departmentId);
    };

    const handleBeneficiaryToggle = beneficiaryId => {
        const value = String(beneficiaryId);

        setItemForm(previous => {
            const exists = previous.beneficiaryUserIds.includes(value);

            return {
                ...previous,
                beneficiaryUserIds: exists
                    ? previous.beneficiaryUserIds.filter(id => id !== value)
                    : [...previous.beneficiaryUserIds, value]
            };
        });
    };

    const validateGeneralForm = () => {
        if (generalForm.title.trim().length < 3 ||
            generalForm.title.trim().length > 150) {
            return "Le titre doit contenir entre 3 et 150 caractères.";
        }

        if (generalForm.description.trim().length < 10 ||
            generalForm.description.trim().length > 500) {
            return "La description doit contenir entre 10 et 500 caractères.";
        }

        return "";
    };

    const validateItemForm = () => {
        if (itemForm.articleName.trim().length < 1 ||
            itemForm.articleName.trim().length > 200) {
            return "La désignation doit contenir entre 1 et 200 caractères.";
        }

        if (!itemForm.resourceCategoryId) {
            return "Veuillez sélectionner une catégorie.";
        }

        const quantity = Number(itemForm.quantity);

        if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
            return "La quantité doit être comprise entre 1 et 100.";
        }

        if (!itemForm.beneficiaryDepartmentId) {
            return "Veuillez sélectionner un département bénéficiaire.";
        }

        if (itemForm.beneficiaryUserIds.length === 0) {
            return "Veuillez sélectionner au moins un bénéficiaire.";
        }

        if (itemForm.beneficiaryUserIds.length > quantity) {
            return "Le nombre de bénéficiaires ne peut pas dépasser la quantité.";
        }

        if (itemForm.note.length > 500) {
            return "La note ne doit pas dépasser 500 caractères.";
        }

        return "";
    };

    const handleSaveGeneral = async event => {
        event.preventDefault();

        const validationError = validateGeneralForm();

        if (validationError) {
            setActionError(validationError);
            return;
        }

        setIsSaving(true);
        setActionError("");

        try {
            await employeeRequestService.updateRequestGeneralInfo(id, {
                title: generalForm.title.trim(),
                description: generalForm.description.trim()
            });

            setActiveModal(null);
            setSuccessMessage("Les informations générales ont été modifiées.");
            await loadRequest(true);
        } catch (error) {
            setActionError(
                error.response?.data?.message ||
                "Impossible de modifier les informations générales."
            );
        } finally {
            setIsSaving(false);
        }
    };

    const handleSaveItem = async event => {
        event.preventDefault();

        const validationError = validateItemForm();

        if (validationError) {
            setActionError(validationError);
            return;
        }

        const payload = {
            articleName: itemForm.articleName.trim(),
            resourceCategoryId: Number(itemForm.resourceCategoryId),
            quantity: Number(itemForm.quantity),
            beneficiaryDepartmentId: Number(itemForm.beneficiaryDepartmentId),
            beneficiaryUserIds: itemForm.beneficiaryUserIds.map(Number),
            note: itemForm.note.trim()
        };

        setIsSaving(true);
        setActionError("");

        try {
            if (editingItem) {
                await employeeRequestService.updateRequestItem(
                    id,
                    editingItem.id,
                    payload
                );
                setSuccessMessage("L'article a été modifié.");
            } else {
                await employeeRequestService.addRequestItem(id, payload);
                setSuccessMessage("L'article a été ajouté.");
            }

            setActiveModal(null);
            setEditingItem(null);
            await loadRequest(true);
        } catch (error) {
            setActionError(
                error.response?.data?.message ||
                "Impossible d'enregistrer cet article."
            );
        } finally {
            setIsSaving(false);
        }
    };

    const handleDeleteItem = item => {
        if (items.length <= 1) {
            setActionError(
                "Vous ne pouvez pas supprimer le dernier article de la demande."
            );
            return;
        }

        setActionError("");
        setSuccessMessage("");

        setConfirmation({
            isOpen: true,
            type: "item",
            item
        });
    };

    const handleDeleteRequest = () => {
        if (!canDeleteRequest || isSaving) return;

        setActionError("");
        setSuccessMessage("");

        setConfirmation({
            isOpen: true,
            type: "request",
            item: null
        });
    };

    const handleConfirmDelete = async () => {
        if (!confirmation.type || isSaving) return;

        setIsSaving(true);
        setActionError("");

        try {
            if (confirmation.type === "item") {
                const item = confirmation.item;

                await employeeRequestService.deleteRequestItem(
                    id,
                    item.id
                );

                setConfirmation({
                    isOpen: false,
                    type: null,
                    item: null
                });

                setSuccessMessage("L'article a été supprimé.");

                await loadRequest(true);
            }

            if (confirmation.type === "request") {
                await employeeRequestService.deleteRequest(id);

                navigate("/employee/requests", {
                    replace: true,
                    state: {
                        successMessage: "La demande a été supprimée."
                    }
                });
            }
        } catch (error) {
            setActionError(
                error.response?.data?.message ||
                "Impossible de supprimer cet élément."
            );

            setConfirmation({
                isOpen: false,
                type: null,
                item: null
            });
        } finally {
            setIsSaving(false);
        }
    };

    if (isLoading) {
        return (
            <div className="employee-request-details">
                <div className="request-details-loading">
                    <div className="request-details-spinner" />
                    <h3>Chargement des détails</h3>
                    <p>Veuillez patienter...</p>
                </div>
            </div>
        );
    }

    if (pageError && !request) {
        return (
            <div className="employee-request-details">
                <div className="request-details-error">
                    <div className="request-details-error-icon">
                        <FiAlertCircle />
                    </div>

                    <h2>Impossible d'afficher la demande</h2>
                    <p>{pageError}</p>

                    <div className="request-details-error-actions">
                        <button
                            type="button"
                            className="request-details-secondary-button"
                            onClick={handleBack}
                        >
                            <FiArrowLeft />
                            Retour aux demandes
                        </button>

                        <button
                            type="button"
                            className="request-details-primary-button"
                            onClick={() => loadRequest()}
                        >
                            <FiRefreshCw />
                            Réessayer
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    if (!request) return null;

    return (
        <div className="employee-request-details">

            <div className="request-details-header">
                <div className="request-details-heading">
                    <button
                        type="button"
                        className="request-details-back-button"
                        onClick={handleBack}
                        aria-label="Retour aux demandes"
                    >
                        <FiArrowLeft />
                    </button>

                    <div>
                        <div className="request-details-breadcrumb">
                            Espace employé / Mes demandes / Détails
                        </div>

                        <h1>Détails de la demande</h1>

                        <p>
                            Consultez, modifiez et suivez votre demande.
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    className="request-details-refresh-button"
                    onClick={() => loadRequest(true)}
                    disabled={isRefreshing}
                >
                    <FiRefreshCw className={isRefreshing ? "is-spinning" : ""} />
                    Actualiser
                </button>
            </div>

            {pageError && (
                <div className="request-details-inline-error">
                    <FiAlertCircle />
                    {pageError}
                </div>
            )}

            {actionError && !activeModal && (
                <div className="request-details-inline-error">
                    <FiAlertCircle />
                    <span>{actionError}</span>
                    <button
                        type="button"
                        onClick={() => setActionError("")}
                        aria-label="Fermer"
                    >
                        <FiX />
                    </button>
                </div>
            )}

            {successMessage && (
                <div className="request-details-success">
                    <FiCheckCircle />
                    <span>{successMessage}</span>
                    <button
                        type="button"
                        onClick={() => setSuccessMessage("")}
                        aria-label="Fermer"
                    >
                        <FiX />
                    </button>
                </div>
            )}

            <section className="request-details-summary">
                <div className="request-details-summary-main">
                    <div className="request-details-reference">
                        <FiHash />
                        Référence : {request.request_number || request.id}
                    </div>

                    <h2>{request.title || "Demande sans titre"}</h2>

                    <p className="request-details-description">
                        {request.description || "Aucune description renseignée."}
                    </p>

                    <div className="request-details-summary-meta">
                        <span>
                            <FiCalendar />
                            Créée le {formatDate(request.created_at)}
                        </span>

                        <span>
                            <FiPackage />
                            {items.length} article(s)
                        </span>
                    </div>
                </div>

                <div className="request-details-summary-status">
                    <span className="request-details-status-label">
                        Statut actuel
                    </span>

                    <span className={`request-details-status-badge ${statusConfig.className}`}>
                        <StatusIcon />
                        {statusConfig.label}
                    </span>

                    <span className="request-details-priority-label">
                        Priorité
                    </span>

                    <span className={`request-details-priority-badge ${getPriorityConfig(request.priority).className}`}>
                        {getPriorityConfig(request.priority).label}
                    </span>
                </div>
            </section>

            {canEdit && (
                <section className="request-details-actions">
                    <div>
                        <h3>Actions sur votre demande</h3>
                        <p>
                            Vous pouvez modifier les informations et les articles
                            tant que la demande est en attente ou en révision.
                        </p>
                    </div>

                    <div className="request-details-actions-buttons">
                        <button
                            type="button"
                            className="request-details-secondary-button"
                            onClick={openGeneralModal}
                        >
                            <FiEdit2 />

                        </button>

                        <button
                            type="button"
                            className="request-details-primary-button"
                            onClick={() => openItemModal(null)}
                        >
                            <FiPlus />

                        </button>

                        {canDeleteRequest && (
                            <button
                                type="button"
                                className="request-details-danger-button"
                                onClick={handleDeleteRequest}
                                disabled={isSaving}
                            >
                                <FiTrash2 />

                            </button>
                        )}
                    </div>
                </section>
            )}

            <section className="request-details-section">
                <div className="request-details-section-heading">
                    <div className="request-details-section-icon">
                        <FiInfo />
                    </div>

                    <div>
                        <h2>Informations générales</h2>
                        <p>Informations principales de votre demande</p>
                    </div>
                </div>

                <div className="request-details-info-grid">
                    <div className="request-details-info-card">
                        <span>Référence</span>
                        <strong>{request.request_number || request.id}</strong>
                    </div>

                    <div className="request-details-info-card">
                        <span>Date de création</span>
                        <strong>{formatDateTime(request.created_at)}</strong>
                    </div>

                    <div className="request-details-info-card">
                        <span>Dernière modification</span>
                        <strong>{formatDateTime(request.updated_at)}</strong>
                    </div>

                    <div className="request-details-info-card">
                        <span>Nombre d'articles</span>
                        <strong>{items.length}</strong>
                    </div>
                </div>
            </section>

            <section className="request-details-section">
                <div className="request-details-section-heading">
                    <div className="request-details-section-icon">
                        <FiPackage />
                    </div>

                    <div>
                        <h2>Articles demandés</h2>
                        <p>Liste des articles associés à cette demande</p>
                    </div>

                    <span className="request-details-count">
                        {items.length} article(s)
                    </span>
                </div>

                {items.length === 0 ? (
                    <div className="request-details-empty">
                        <FiPackage />
                        <p>Aucun article disponible.</p>
                    </div>
                ) : (
                    <div className="request-details-items">
                        {items.map((item, index) => {
                            const itemPriority = getPriorityConfig(item.priority);

                            const beneficiaries = Array.isArray(item.beneficiaries)
                                ? item.beneficiaries
                                : item.beneficiary_user_id
                                    ? [{
                                        id: item.beneficiary_user_id,
                                        first_name: item.beneficiary_first_name,
                                        last_name: item.beneficiary_last_name,
                                        email: item.beneficiary_email
                                    }]
                                    : [];

                            return (
                                <article
                                    className="request-details-item"
                                    key={item.id || index}
                                >
                                    <div className="request-details-item-top">
                                        <div className="request-details-item-number">
                                            {String(index + 1).padStart(2, "0")}
                                        </div>

                                        <div className="request-details-item-title">
                                            <h3>{getItemName(item, index)}</h3>
                                            <span>
                                                {item.category_name ||
                                                    item.category ||
                                                    "Catégorie non renseignée"}
                                            </span>
                                        </div>

                                        <span className={`request-details-priority-badge ${itemPriority.className}`}>
                                            {itemPriority.label}
                                        </span>
                                    </div>

                                    {item.description && (
                                        <p className="request-details-item-description">
                                            {item.description}
                                        </p>
                                    )}

                                    <div className="request-details-item-info">
                                        <div>
                                            <FiPackage />
                                            <span>Quantité</span>
                                            <strong>{item.quantity ?? "—"}</strong>
                                        </div>

                                        <div>
                                            <FiUsers />
                                            <span>Département bénéficiaire</span>
                                            <strong>
                                                {item.beneficiary_department_name ||
                                                    item.department_name ||
                                                    "Non renseigné"}
                                            </strong>
                                        </div>
                                    </div>

                                    {beneficiaries.length > 0 && (
                                        <div className="request-details-beneficiaries">
                                            <h4>
                                                <FiUsers />
                                                Bénéficiaires
                                            </h4>

                                            <div className="request-details-beneficiary-list">
                                                {beneficiaries.map((beneficiary, beneficiaryIndex) => (

                                                    <div
                                                        className="request-details-beneficiary"
                                                        key={beneficiary.id || beneficiaryIndex}
                                                    >
                                                        <FiUser />

                                                        <div className="request-details-beneficiary-info">
                                                            <strong>{getFullName(beneficiary)}</strong>

                                                            {beneficiary.email && (
                                                                <small>{beneficiary.email}</small>
                                                            )}
                                                        </div>
                                                    </div>

                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {item.note && (
                                        <div className="request-details-item-note">
                                            <FiMessageSquare />
                                            <p>{item.note}</p>
                                        </div>
                                    )}

                                    {canEdit && (
                                        <div className="request-details-item-actions">
                                            <button
                                                type="button"
                                                className="request-details-secondary-button"
                                                onClick={() => openItemModal(item)}
                                            >
                                                <FiEdit2 />
                                                Modifier
                                            </button>

                                            <button
                                                type="button"
                                                className="request-details-danger-button"
                                                onClick={() => handleDeleteItem(item)}
                                                disabled={items.length <= 1}
                                                title={
                                                    items.length <= 1
                                                        ? "Une demande doit conserver au moins un article."
                                                        : "Supprimer cet article"
                                                }
                                            >
                                                <FiTrash2 />
                                                Supprimer
                                            </button>
                                        </div>
                                    )}
                                </article>
                            );
                        })}
                    </div>
                )}
            </section>

            <section className="request-details-section">
                <div className="request-details-section-heading">
                    <div className="request-details-section-icon">
                        <FiActivity />
                    </div>

                    <div>
                        <h2>Historique de la demande</h2>
                        <p>Suivez les différentes étapes de traitement</p>
                    </div>
                </div>

                {history.length === 0 ? (
                    <div className="request-details-empty">
                        <FiClock />
                        <p>Aucun historique disponible pour le moment.</p>
                    </div>
                ) : (
                    <div className="request-details-timeline">
                        {history.map((entry, index) => {
                            const entryStatus = getStatusConfig(
                                entry.new_status || entry.status
                            );

                            const EntryIcon = entryStatus.icon;

                            return (
                                <div
                                    className="request-details-timeline-item"
                                    key={entry.id || index}
                                >
                                    <div className="request-details-timeline-marker">
                                        <EntryIcon />
                                    </div>

                                    <div className="request-details-timeline-content">
                                        <div className="request-details-timeline-top">
                                            <h3>
                                                {entry.action ||
                                                    entry.description ||
                                                    entryStatus.label}
                                            </h3>

                                            <span>
                                                {formatDateTime(entry.created_at)}
                                            </span>
                                        </div>

                                        {(entry.old_status || entry.new_status) && (
                                            <div className="request-details-history-status">
                                                {entry.old_status && (
                                                    <span>
                                                        {getStatusConfig(entry.old_status).label}
                                                    </span>
                                                )}

                                                {entry.old_status && entry.new_status && (
                                                    <span className="request-details-history-arrow">
                                                        →
                                                    </span>
                                                )}

                                                {entry.new_status && (
                                                    <span className="current">
                                                        {getStatusConfig(entry.new_status).label}
                                                    </span>
                                                )}
                                            </div>
                                        )}

                                        {entry.comment && <p>{entry.comment}</p>}

                                        {entry.user_name && (
                                            <span className="request-details-history-author">
                                                <FiUser />
                                                {entry.user_name}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </section>

            <div className="request-details-footer">
                <button
                    type="button"
                    className="request-details-secondary-button"
                    onClick={handleBack}
                >
                    <FiArrowLeft />
                    Retour à mes demandes
                </button>
            </div>

            {activeModal && (
                <div
                    className="request-details-modal-overlay"
                    onMouseDown={event => {
                        if (event.target === event.currentTarget) closeModal();
                    }}
                >
                    <div
                        className="request-details-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="request-details-modal-title"
                    >
                        <div className="request-details-modal-header">
                            <div>
                                <span>
                                    {activeModal === "general"
                                        ? "Informations de la demande"
                                        : "Gestion des articles"}
                                </span>

                                <h2 id="request-details-modal-title">
                                    {activeModal === "general"
                                        ? "Modifier les informations"
                                        : editingItem
                                            ? "Modifier l'article"
                                            : "Ajouter un article"}
                                </h2>
                            </div>

                            <button
                                type="button"
                                onClick={closeModal}
                                disabled={isSaving}
                                aria-label="Fermer"
                            >
                                <FiX />
                            </button>
                        </div>

                        {actionError && (
                            <div className="request-details-modal-error">
                                <FiAlertCircle />
                                {actionError}
                            </div>
                        )}

                        {activeModal === "general" ? (
                            <form
                                className="request-details-form"
                                onSubmit={handleSaveGeneral}
                            >
                                <label>
                                    Titre de la demande
                                    <input
                                        type="text"
                                        maxLength={150}
                                        value={generalForm.title}
                                        onChange={event =>
                                            setGeneralForm(previous => ({
                                                ...previous,
                                                title: event.target.value
                                            }))
                                        }
                                        required
                                    />
                                    <small>{generalForm.title.length}/150 caractères</small>
                                </label>

                                <label>
                                    Description / justification
                                    <textarea
                                        rows={5}
                                        maxLength={500}
                                        value={generalForm.description}
                                        onChange={event =>
                                            setGeneralForm(previous => ({
                                                ...previous,
                                                description: event.target.value
                                            }))
                                        }
                                        required
                                    />
                                    <small>{generalForm.description.length}/500 caractères</small>
                                </label>

                                <div className="request-details-modal-actions">
                                    <button
                                        type="button"
                                        className="request-details-secondary-button"
                                        onClick={closeModal}
                                        disabled={isSaving}
                                    >
                                        Annuler
                                    </button>

                                    <button
                                        type="submit"
                                        className="request-details-primary-button"
                                        disabled={isSaving}
                                    >
                                        <FiSave />
                                        {isSaving ? "Enregistrement..." : "Enregistrer"}
                                    </button>
                                </div>
                            </form>
                        ) : (
                            <form
                                className="request-details-form"
                                onSubmit={handleSaveItem}
                            >
                                <label>
                                    Désignation de l'article
                                    <input
                                        type="text"
                                        maxLength={200}
                                        value={itemForm.articleName}
                                        onChange={event =>
                                            setItemForm(previous => ({
                                                ...previous,
                                                articleName: event.target.value
                                            }))
                                        }
                                        required
                                    />
                                </label>

                                <label>
                                    Département bénéficiaire
                                    <select
                                        value={itemForm.beneficiaryDepartmentId}
                                        onChange={handleDepartmentChange}
                                        required
                                    >
                                        <option value="">Sélectionner un département</option>
                                        {departments.map(department => (
                                            <option
                                                key={department.id}
                                                value={department.id}
                                            >
                                                {department.name}
                                            </option>
                                        ))}
                                    </select>
                                </label>

                                <label>
                                    Catégorie de ressource
                                    <select
                                        value={itemForm.resourceCategoryId}
                                        onChange={event =>
                                            setItemForm(previous => ({
                                                ...previous,
                                                resourceCategoryId: event.target.value
                                            }))
                                        }
                                        disabled={
                                            !itemForm.beneficiaryDepartmentId ||
                                            isLoadingFormData
                                        }
                                        required
                                    >
                                        <option value="">
                                            {isLoadingFormData
                                                ? "Chargement..."
                                                : "Sélectionner une catégorie"}
                                        </option>

                                        {categories.map(category => (
                                            <option
                                                key={category.id}
                                                value={category.id}
                                            >
                                                {category.name}
                                            </option>
                                        ))}
                                    </select>
                                </label>

                                <label>
                                    Quantité
                                    <input
                                        type="number"
                                        min="1"
                                        max="100"
                                        value={itemForm.quantity}
                                        onChange={event =>
                                            setItemForm(previous => ({
                                                ...previous,
                                                quantity: event.target.value
                                            }))
                                        }
                                        required
                                    />
                                </label>

                                <div className="request-details-beneficiary-field">
                                    <span className="request-details-field-label">
                                        Bénéficiaires
                                    </span>

                                    {!itemForm.beneficiaryDepartmentId ? (
                                        <p className="request-details-field-hint">
                                            Sélectionnez d'abord un département.
                                        </p>
                                    ) : isLoadingFormData ? (
                                        <p className="request-details-field-hint">
                                            Chargement des bénéficiaires...
                                        </p>
                                    ) : beneficiaries.length === 0 ? (
                                        <p className="request-details-field-hint">
                                            Aucun bénéficiaire disponible dans ce département.
                                        </p>
                                    ) : (
                                        <div className="request-details-beneficiary-options">
                                            {beneficiaries.map(person => (
                                                <label
                                                    className="request-details-beneficiary-option"
                                                    key={person.id}
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={itemForm.beneficiaryUserIds.includes(
                                                            String(person.id)
                                                        )}
                                                        onChange={() =>
                                                            handleBeneficiaryToggle(person.id)
                                                        }
                                                    />

                                                    <span>
                                                        {getFullName(person)}
                                                        {person.role && (
                                                            <small>{person.role}</small>
                                                        )}
                                                    </span>
                                                </label>
                                            ))}
                                        </div>
                                    )}

                                    <small>
                                        {itemForm.beneficiaryUserIds.length} bénéficiaire(s)
                                        sélectionné(s).
                                    </small>
                                </div>

                                <label>
                                    Note complémentaire
                                    <textarea
                                        rows={3}
                                        maxLength={500}
                                        value={itemForm.note}
                                        onChange={event =>
                                            setItemForm(previous => ({
                                                ...previous,
                                                note: event.target.value
                                            }))
                                        }
                                    />
                                    <small>{itemForm.note.length}/500 caractères</small>
                                </label>

                                <div className="request-details-modal-actions">
                                    <button
                                        type="button"
                                        className="request-details-secondary-button"
                                        onClick={closeModal}
                                        disabled={isSaving}
                                    >
                                        Annuler
                                    </button>

                                    <button
                                        type="submit"
                                        className="request-details-primary-button"
                                        disabled={isSaving || isLoadingFormData}
                                    >
                                        <FiSave />
                                        {isSaving
                                            ? "Enregistrement..."
                                            : editingItem
                                                ? "Enregistrer les modifications"
                                                : "Ajouter l'article"}
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                </div>
            )}

                        <ConfirmDialog
                isOpen={confirmation.isOpen}
                onClose={() => {
                    if (isSaving) return;

                    setConfirmation({
                        isOpen: false,
                        type: null,
                        item: null
                    });
                }}
                onConfirm={handleConfirmDelete}
                title={
                    confirmation.type === "request"
                        ? "Supprimer la demande"
                        : "Supprimer l'article"
                }
                message={
                    confirmation.type === "request"
                        ? "Voulez-vous vraiment supprimer définitivement cette demande ? Cette action est irréversible."
                        : `Voulez-vous vraiment supprimer l'article « ${
                            confirmation.item
                                ? getItemName(confirmation.item, 0)
                                : ""
                        } » ?`
                }
                variant="danger"
                confirmText="Confirmer la suppression"
                cancelText="Annuler"
                isLoading={isSaving}
            />

        </div>
    );
};

export default RequestDetails;
