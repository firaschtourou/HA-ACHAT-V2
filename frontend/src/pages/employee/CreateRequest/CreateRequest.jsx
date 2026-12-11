
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
    FiPlus,
    FiTrash2,
    FiSend,
    FiArrowLeft,
    FiPackage,
    FiRefreshCw,
    FiAlertCircle,
    FiCheckCircle,
    FiChevronDown,
    FiUsers
} from "react-icons/fi";

import employeeRequestService from "../../../services/api/employee/employeeRequestService";

import "./CreateRequest.css";

/* -------------------------------------------------------------------------- */
/* Configuration                                                              */
/* -------------------------------------------------------------------------- */

const MAX_ITEMS = 50;
const MIN_TITLE_LENGTH = 3;
const MAX_TITLE_LENGTH = 150;
const MIN_DESCRIPTION_LENGTH = 10;
const MAX_DESCRIPTION_LENGTH = 500;
const MAX_QUANTITY = 100;
const MAX_ARTICLE_NAME_LENGTH = 200;
const MAX_NOTE_LENGTH = 500;

const PRIORITIES = [
    { value: "FAIBLE", label: "Faible" },
    { value: "MOYENNE", label: "Moyenne" },
    { value: "HAUTE", label: "Haute" },
    { value: "URGENTE", label: "Urgente" }
];

// Correspondance des priorités avec leurs niveaux numériques.
const PRIORITY_LEVELS = {
    FAIBLE: 1,
    MOYENNE: 2,
    HAUTE: 3,
    URGENTE: 4
};

const PRIORITY_LABELS = {
    1: "FAIBLE",
    2: "MOYENNE",
    3: "HAUTE",
    4: "URGENTE"
};

// Calcul de la priorité globale à partir des priorités des articles.
const calculateGlobalPriority = items => {
    if (!items.length) return "MOYENNE";

    const total = items.reduce(
        (sum, item) => sum + PRIORITY_LEVELS[item.priority],
        0
    );

    const average = Math.round(total / items.length);

    return PRIORITY_LABELS[average] || "MOYENNE";
};

const createItemId = () =>
    `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

const createEmptyItem = () => ({
    id: createItemId(),
    articleName: "",
    resourceCategoryId: "",
    quantity: "1",
    priority: "MOYENNE",
    beneficiaryDepartmentId: "",
    beneficiaryUserIds: [],
    note: "",
    categories: [],
    beneficiaries: [],
    isLoadingOptions: false,
    optionsError: ""
});

/* -------------------------------------------------------------------------- */
/* Component                                                                   */
/* -------------------------------------------------------------------------- */

const CreateRequest = () => {
    const navigate = useNavigate();

    const [departments, setDepartments] = useState([]);
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");

    const [items, setItems] = useState(() => [createEmptyItem()]);

    const [isLoadingDepartments, setIsLoadingDepartments] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [pageError, setPageError] = useState("");
    const [successMessage, setSuccessMessage] = useState("");
    const [validationErrors, setValidationErrors] = useState({});

    const [departmentRetry, setDepartmentRetry] = useState(0);

    // Évite d'appliquer les réponses d'un ancien département.
    const requestVersionsRef = useRef({});

    // Évite plusieurs soumissions simultanées.
    const submittingRef = useRef(false);

    // Permet de nettoyer la navigation différée.
    const navigationTimerRef = useRef(null);

    /* ---------------------------------------------------------------------- */
    /* Chargement des départements                                            */
    /* ---------------------------------------------------------------------- */

    const loadDepartments = useCallback(async () => {
        setIsLoadingDepartments(true);
        setPageError("");

        try {
            const result = await employeeRequestService.getDepartments();

            setDepartments(Array.isArray(result) ? result : []);
        } catch (error) {
            console.error("Erreur chargement départements :", error);

            setDepartments([]);

            setPageError(
                error.response?.data?.message ||
                "Impossible de charger les départements. Veuillez réessayer."
            );
        } finally {
            setIsLoadingDepartments(false);
        }
    }, []);

    useEffect(() => {
        loadDepartments();
    }, [loadDepartments, departmentRetry]);

    useEffect(() => {
        return () => {
            if (navigationTimerRef.current) {
                clearTimeout(navigationTimerRef.current);
            }
        };
    }, []);

    /* ---------------------------------------------------------------------- */
    /* Gestion des erreurs                                                    */
    /* ---------------------------------------------------------------------- */

    const clearValidationError = key => {
        setValidationErrors(previous => {
            if (!previous[key]) return previous;

            const next = { ...previous };
            delete next[key];

            return next;
        });
    };

    const clearItemErrors = itemId => {
        const prefix = `item-${itemId}-`;

        setValidationErrors(previous => {
            const next = { ...previous };

            Object.keys(next).forEach(key => {
                if (key.startsWith(prefix)) {
                    delete next[key];
                }
            });

            return next;
        });
    };

    const getError = key => validationErrors[key] || "";

    /* ---------------------------------------------------------------------- */
    /* Mise à jour des articles                                               */
    /* ---------------------------------------------------------------------- */

    const updateItem = (itemId, changes) => {
        setItems(previous =>
            previous.map(item =>
                item.id === itemId
                    ? { ...item, ...changes }
                    : item
            )
        );
    };

    const handleItemFieldChange = (itemId, field, value) => {
        updateItem(itemId, { [field]: value });

        clearValidationError(`item-${itemId}-${field}`);
    };

    /* ---------------------------------------------------------------------- */
    /* Chargement des catégories et bénéficiaires                             */
    /* ---------------------------------------------------------------------- */

    const handleDepartmentChange = async (itemId, departmentId) => {
        const currentVersion =
            (requestVersionsRef.current[itemId] || 0) + 1;

        requestVersionsRef.current[itemId] = currentVersion;

        clearItemErrors(itemId);

        updateItem(itemId, {
            beneficiaryDepartmentId: departmentId,
            resourceCategoryId: "",
            beneficiaryUserIds: [],
            categories: [],
            beneficiaries: [],
            isLoadingOptions: Boolean(departmentId),
            optionsError: ""
        });

        if (!departmentId) return;

        const [categoriesResult, beneficiariesResult] =
            await Promise.allSettled([
                employeeRequestService.getDepartmentCategories(departmentId),
                employeeRequestService.getDepartmentBeneficiaries(departmentId)
            ]);

        // Une réponse ancienne ne doit jamais remplacer les données actuelles.
        if (
            requestVersionsRef.current[itemId] !== currentVersion
        ) {
            return;
        }

        const categories =
            categoriesResult.status === "fulfilled" &&
            Array.isArray(categoriesResult.value)
                ? categoriesResult.value
                : [];

        const beneficiaries =
            beneficiariesResult.status === "fulfilled" &&
            Array.isArray(beneficiariesResult.value)
                ? beneficiariesResult.value
                : [];

        const errors = [];

        if (categoriesResult.status === "rejected") {
            console.error(
                "Erreur chargement catégories :",
                categoriesResult.reason
            );

            errors.push(
                categoriesResult.reason?.response?.data?.message ||
                "Impossible de charger les catégories."
            );
        }

        if (beneficiariesResult.status === "rejected") {
            console.error(
                "Erreur chargement bénéficiaires :",
                beneficiariesResult.reason
            );

            errors.push(
                beneficiariesResult.reason?.response?.data?.message ||
                "Impossible de charger les bénéficiaires."
            );
        }

        updateItem(itemId, {
            categories,
            beneficiaries,
            isLoadingOptions: false,
            optionsError: errors.join(" ")
        });
    };

    const retryItemOptions = item => {
        if (!item.beneficiaryDepartmentId || isSubmitting) return;

        handleDepartmentChange(
            item.id,
            item.beneficiaryDepartmentId
        );
    };

    /* ---------------------------------------------------------------------- */
    /* Sélection des bénéficiaires                                            */
    /* ---------------------------------------------------------------------- */

    const toggleBeneficiary = (itemId, beneficiaryId) => {
        const id = Number(beneficiaryId);

        if (!Number.isInteger(id) || id <= 0) return;

        setItems(previous =>
            previous.map(item => {
                if (item.id !== itemId) return item;

                const alreadySelected =
                    item.beneficiaryUserIds.includes(id);

                if (alreadySelected) {
                    return {
                        ...item,
                        beneficiaryUserIds:
                            item.beneficiaryUserIds.filter(
                                userId => userId !== id
                            )
                    };
                }

                const quantity = Number(item.quantity);

                if (
                    !Number.isInteger(quantity) ||
                    quantity < 1 ||
                    item.beneficiaryUserIds.length >= quantity
                ) {
                    return item;
                }

                return {
                    ...item,
                    beneficiaryUserIds: [
                        ...item.beneficiaryUserIds,
                        id
                    ]
                };
            })
        );

        clearValidationError(`item-${itemId}-beneficiaries`);
    };

    /* ---------------------------------------------------------------------- */
    /* Ajout et suppression des articles                                      */
    /* ---------------------------------------------------------------------- */

    const handleAddItem = () => {
        if (items.length >= MAX_ITEMS || isSubmitting) return;

        setItems(previous => [
            ...previous,
            createEmptyItem()
        ]);
    };

    const handleRemoveItem = itemId => {
        if (items.length <= 1 || isSubmitting) return;

        // Invalide les éventuelles requêtes en cours pour cet article.
        requestVersionsRef.current[itemId] =
            (requestVersionsRef.current[itemId] || 0) + 1;

        setItems(previous =>
            previous.filter(item => item.id !== itemId)
        );

        clearItemErrors(itemId);
    };

    /* ---------------------------------------------------------------------- */
    /* Validation                                                             */
    /* ---------------------------------------------------------------------- */

    const validateForm = () => {
        const errors = {};

        const normalizedTitle = title.trim();
        const normalizedDescription = description.trim();

        if (
            normalizedTitle.length < MIN_TITLE_LENGTH ||
            normalizedTitle.length > MAX_TITLE_LENGTH
        ) {
            errors.title =
                `Le titre doit contenir entre ${MIN_TITLE_LENGTH} et ${MAX_TITLE_LENGTH} caractères.`;
        }

        if (
            normalizedDescription.length < MIN_DESCRIPTION_LENGTH ||
            normalizedDescription.length > MAX_DESCRIPTION_LENGTH
        ) {
            errors.description =
                `La description doit contenir entre ${MIN_DESCRIPTION_LENGTH} et ${MAX_DESCRIPTION_LENGTH} caractères.`;
        }

        if (items.length < 1 || items.length > MAX_ITEMS) {
            errors.items =
                `La demande doit contenir entre 1 et ${MAX_ITEMS} articles.`;
        }

        items.forEach((item, index) => {
            const prefix = `item-${item.id}-`;

            const articleName = item.articleName.trim();
            const quantity = Number(item.quantity);
            const beneficiaryCount = item.beneficiaryUserIds.length;

            if (!articleName) {
                errors[`${prefix}name`] =
                    `Veuillez saisir le nom de l'article ${index + 1}.`;
            } else if (articleName.length > MAX_ARTICLE_NAME_LENGTH) {
                errors[`${prefix}name`] =
                    `Le nom de l'article ne doit pas dépasser ${MAX_ARTICLE_NAME_LENGTH} caractères.`;
            }

            if (!item.beneficiaryDepartmentId) {
                errors[`${prefix}department`] =
                    "Veuillez sélectionner un département.";
            }

            if (
                !item.resourceCategoryId ||
                !Number.isInteger(Number(item.resourceCategoryId)) ||
                Number(item.resourceCategoryId) <= 0
            ) {
                errors[`${prefix}category`] =
                    "Veuillez sélectionner une catégorie valide.";
            }

            if (
                !Number.isInteger(quantity) ||
                quantity < 1 ||
                quantity > MAX_QUANTITY
            ) {
                errors[`${prefix}quantity`] =
                    `La quantité doit être comprise entre 1 et ${MAX_QUANTITY}.`;
            }

            if (!PRIORITIES.some(
                priority => priority.value === item.priority
            )) {
                errors[`${prefix}priority`] =
                    "Veuillez sélectionner une priorité valide.";
            }

            if (beneficiaryCount === 0) {
                errors[`${prefix}beneficiaries`] =
                    "Sélectionnez au moins un bénéficiaire.";
            } else if (
                Number.isInteger(quantity) &&
                beneficiaryCount > quantity
            ) {
                errors[`${prefix}beneficiaries`] =
                    "Le nombre de bénéficiaires ne peut pas dépasser la quantité.";
            }

            if (
                item.beneficiaryUserIds.some(
                    id => !Number.isInteger(Number(id)) || Number(id) <= 0
                )
            ) {
                errors[`${prefix}beneficiaries`] =
                    "La sélection des bénéficiaires est invalide.";
            }

            if (item.note.length > MAX_NOTE_LENGTH) {
                errors[`${prefix}note`] =
                    `La note ne doit pas dépasser ${MAX_NOTE_LENGTH} caractères.`;
            }

            if (item.isLoadingOptions) {
                errors[`${prefix}options`] =
                    "Veuillez attendre la fin du chargement des options.";
            }

            if (item.optionsError) {
                errors[`${prefix}options`] =
                    "Le chargement des options a échoué. Veuillez réessayer.";
            }
        });

        setValidationErrors(errors);

        return Object.keys(errors).length === 0;
    };

    /* ---------------------------------------------------------------------- */
    /* Soumission                                                             */
    /* ---------------------------------------------------------------------- */

    const handleSubmit = async event => {
        event.preventDefault();

        if (submittingRef.current) return;

        setPageError("");
        setSuccessMessage("");

        if (isLoadingDepartments) {
            setPageError(
                "Veuillez attendre le chargement des départements."
            );
            return;
        }

        if (!validateForm()) {
            setPageError(
                "Veuillez vérifier les informations signalées dans le formulaire."
            );
            return;
        }

        submittingRef.current = true;
        setIsSubmitting(true);

        try {
            const requestData = {
                title: title.trim(),
                description: description.trim(),

                // Priorité globale obligatoire pour le backend.
                priority: calculateGlobalPriority(items),

                // Articles de la demande.
                items: items.map(item => ({
                    articleName: item.articleName.trim(),

                    resourceCategoryId: Number(
                        item.resourceCategoryId
                    ),

                    quantity: Number(item.quantity),

                    // Priorité individuelle de chaque article.
                    priority: item.priority,

                    beneficiaryDepartmentId: Number(
                        item.beneficiaryDepartmentId
                    ),

                    beneficiaryUserIds: item.beneficiaryUserIds.map(
                        Number
                    ),

                    note: item.note.trim()
                }))
            };

            await employeeRequestService.createRequest(requestData);

            setSuccessMessage(
                "Votre demande a été créée avec succès."
            );

            navigationTimerRef.current = setTimeout(() => {
                navigate("/employee/requests");
            }, 1000);
        } catch (error) {
            console.error("Erreur création demande :", error);

            setPageError(
                error.response?.data?.message ||
                "Une erreur est survenue lors de la création de votre demande."
            );
        } finally {
            submittingRef.current = false;
            setIsSubmitting(false);
        }
    };

    /* ---------------------------------------------------------------------- */
    /* Rendu                                                                   */
    /* ---------------------------------------------------------------------- */

    return (
        <div className="employee-create-request">
            {/* En-tête de la page */}
            <div className="create-request-heading">
                <div>
                    <span className="create-request-eyebrow">
                        ESPACE EMPLOYÉ
                    </span>

                    <h2>Nouvelle demande d'achat</h2>

                    <p>
                        Remplissez les informations ci-dessous pour soumettre
                        votre demande d'achat.
                    </p>
                </div>

                <button
                    type="button"
                    className="create-request-back"
                    onClick={() => navigate("/employee/dashboard")}
                    disabled={isSubmitting}
                >
                    <FiArrowLeft />
                    Retour au tableau de bord
                </button>
            </div>

            {/* Erreur générale */}
            {pageError && (
                <div
                    className="create-request-alert error"
                    role="alert"
                >
                    <FiAlertCircle />
                    <span>{pageError}</span>

                    {!departments.length &&
                        !isLoadingDepartments &&
                        !isSubmitting && (
                            <button
                                type="button"
                                onClick={() =>
                                    setDepartmentRetry(value => value + 1)
                                }
                                className="create-request-retry"
                            >
                                Réessayer
                            </button>
                        )}
                </div>
            )}

            {/* Confirmation */}
            {successMessage && (
                <div
                    className="create-request-alert success"
                    role="status"
                >
                    <FiCheckCircle />
                    <span>{successMessage}</span>
                </div>
            )}

            <form onSubmit={handleSubmit} noValidate>
                {/* Informations générales */}
                <section className="create-request-section">
                    <div className="create-request-section-heading">
                        <div className="create-request-section-icon">
                            <FiPackage />
                        </div>

                        <div>
                            <h3>Informations générales</h3>
                            <p>
                                Décrivez votre besoin d'achat.
                            </p>
                        </div>
                    </div>

                    <div className="create-request-fields">
                        <div className="create-request-field">
                            <label htmlFor="request-title">
                                Titre de la demande
                                <span>*</span>
                            </label>

                            <input
                                id="request-title"
                                type="text"
                                value={title}
                                onChange={event => {
                                    setTitle(event.target.value);
                                    clearValidationError("title");
                                }}
                                placeholder="Ex. : Demande de matériel informatique"
                                maxLength={MAX_TITLE_LENGTH}
                                disabled={isSubmitting}
                                aria-invalid={Boolean(getError("title"))}
                            />

                            {getError("title") && (
                                <small className="field-error">
                                    {getError("title")}
                                </small>
                            )}
                        </div>

                        <div className="create-request-field">
                            <label htmlFor="request-description">
                                Description
                                <span>*</span>
                            </label>

                            <textarea
                                id="request-description"
                                value={description}
                                onChange={event => {
                                    setDescription(event.target.value);
                                    clearValidationError("description");
                                }}
                                placeholder="Expliquez le besoin et son contexte..."
                                rows={4}
                                maxLength={MAX_DESCRIPTION_LENGTH}
                                disabled={isSubmitting}
                                aria-invalid={Boolean(
                                    getError("description")
                                )}
                            />

                            <div className="field-footer">
                                {getError("description") ? (
                                    <small className="field-error">
                                        {getError("description")}
                                    </small>
                                ) : (
                                    <span />
                                )}

                                <small>
                                    {description.length}/{MAX_DESCRIPTION_LENGTH}
                                </small>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Articles demandés */}
                <section className="create-request-section">
                    <div className="create-request-section-heading items-heading">
                        <div className="create-request-section-icon">
                            <FiPackage />
                        </div>

                        <div>
                            <h3>Articles demandés</h3>
                            <p>
                                Ajoutez les articles et leurs informations
                                individuelles.
                            </p>
                        </div>

                        <span className="create-request-item-count">
                            {items.length} / {MAX_ITEMS}
                        </span>
                    </div>

                    <div className="create-request-items">
                        {items.map((item, index) => {
                            const prefix = `item-${item.id}`;

                            const selectedBeneficiaries =
                                item.beneficiaries.filter(beneficiary =>
                                    item.beneficiaryUserIds.includes(
                                        Number(beneficiary.id)
                                    )
                                );

                            const canSelectBeneficiaries =
                                Boolean(item.beneficiaryDepartmentId) &&
                                !item.isLoadingOptions &&
                                !isSubmitting;

                            return (
                                <article
                                    className="create-request-item"
                                    key={item.id}
                                >
                                    {/* En-tête de l'article */}
                                    <div className="create-request-item-heading">
                                        <div className="item-number">
                                            {String(index + 1).padStart(2, "0")}
                                        </div>

                                        <div>
                                            <h4>Article {index + 1}</h4>
                                            <p>
                                                Informations et bénéficiaires
                                            </p>
                                        </div>

                                        {items.length > 1 && (
                                            <button
                                                type="button"
                                                className="remove-request-item"
                                                onClick={() =>
                                                    handleRemoveItem(item.id)
                                                }
                                                disabled={isSubmitting}
                                                title="Supprimer cet article"
                                                aria-label={`Supprimer l'article ${index + 1}`}
                                            >
                                                <FiTrash2 />
                                                Supprimer
                                            </button>
                                        )}
                                    </div>

                                    <div className="create-request-item-grid">
                                        {/* Désignation */}
                                        <div className="create-request-field full-width">
                                            <label htmlFor={`${prefix}-name`}>
                                                Désignation de l'article
                                                <span>*</span>
                                            </label>

                                            <input
                                                id={`${prefix}-name`}
                                                type="text"
                                                value={item.articleName}
                                                onChange={event =>
                                                    handleItemFieldChange(
                                                        item.id,
                                                        "articleName",
                                                        event.target.value
                                                    )
                                                }
                                                placeholder="Ex. : Ordinateur portable Dell"
                                                maxLength={MAX_ARTICLE_NAME_LENGTH}
                                                disabled={isSubmitting}
                                                aria-invalid={Boolean(
                                                    getError(`${prefix}-name`)
                                                )}
                                            />

                                            {getError(`${prefix}-name`) && (
                                                <small className="field-error">
                                                    {getError(`${prefix}-name`)}
                                                </small>
                                            )}
                                        </div>

                                        {/* Département */}
                                        <div className="create-request-field">
                                            <label htmlFor={`${prefix}-department`}>
                                                Département bénéficiaire
                                                <span>*</span>
                                            </label>

                                            <select
                                                id={`${prefix}-department`}
                                                value={item.beneficiaryDepartmentId}
                                                onChange={event =>
                                                    handleDepartmentChange(
                                                        item.id,
                                                        event.target.value
                                                    )
                                                }
                                                disabled={
                                                    isSubmitting ||
                                                    isLoadingDepartments
                                                }
                                                aria-invalid={Boolean(
                                                    getError(`${prefix}-department`)
                                                )}
                                            >
                                                <option value="">
                                                    {isLoadingDepartments
                                                        ? "Chargement des départements..."
                                                        : "Sélectionner un département"}
                                                </option>

                                                {departments.map(department => (
                                                    <option
                                                        key={department.id}
                                                        value={department.id}
                                                    >
                                                        {department.name}
                                                    </option>
                                                ))}
                                            </select>

                                            {getError(`${prefix}-department`) && (
                                                <small className="field-error">
                                                    {getError(`${prefix}-department`)}
                                                </small>
                                            )}
                                        </div>

                                        {/* Catégorie */}
                                        <div className="create-request-field">
                                            <label htmlFor={`${prefix}-category`}>
                                                Catégorie de ressource
                                                <span>*</span>
                                            </label>

                                            <select
                                                id={`${prefix}-category`}
                                                value={item.resourceCategoryId}
                                                onChange={event =>
                                                    handleItemFieldChange(
                                                        item.id,
                                                        "resourceCategoryId",
                                                        event.target.value
                                                    )
                                                }
                                                disabled={
                                                    isSubmitting ||
                                                    !item.beneficiaryDepartmentId ||
                                                    item.isLoadingOptions ||
                                                    Boolean(item.optionsError)
                                                }
                                                aria-invalid={Boolean(
                                                    getError(`${prefix}-category`)
                                                )}
                                            >
                                                <option value="">
                                                    {!item.beneficiaryDepartmentId
                                                        ? "Choisir d'abord un département"
                                                        : item.isLoadingOptions
                                                        ? "Chargement..."
                                                        : "Sélectionner une catégorie"}
                                                </option>

                                                {item.categories.map(category => (
                                                    <option
                                                        key={category.id}
                                                        value={category.id}
                                                    >
                                                        {category.name}
                                                    </option>
                                                ))}
                                            </select>

                                            {getError(`${prefix}-category`) && (
                                                <small className="field-error">
                                                    {getError(`${prefix}-category`)}
                                                </small>
                                            )}
                                        </div>

                                        {/* Quantité */}
                                        <div className="create-request-field">
                                            <label htmlFor={`${prefix}-quantity`}>
                                                Quantité
                                                <span>*</span>
                                            </label>

                                            <input
                                                id={`${prefix}-quantity`}
                                                type="number"
                                                min="1"
                                                max={MAX_QUANTITY}
                                                step="1"
                                                value={item.quantity}
                                                onChange={event =>
                                                    handleItemFieldChange(
                                                        item.id,
                                                        "quantity",
                                                        event.target.value
                                                    )
                                                }
                                                disabled={isSubmitting}
                                                aria-invalid={Boolean(
                                                    getError(`${prefix}-quantity`)
                                                )}
                                            />

                                            {getError(`${prefix}-quantity`) && (
                                                <small className="field-error">
                                                    {getError(`${prefix}-quantity`)}
                                                </small>
                                            )}
                                        </div>

                                        {/* Priorité */}
                                        <div className="create-request-field">
                                            <label htmlFor={`${prefix}-priority`}>
                                                Priorité
                                                <span>*</span>
                                            </label>

                                            <select
                                                id={`${prefix}-priority`}
                                                value={item.priority}
                                                onChange={event =>
                                                    handleItemFieldChange(
                                                        item.id,
                                                        "priority",
                                                        event.target.value
                                                    )
                                                }
                                                disabled={isSubmitting}
                                                aria-invalid={Boolean(
                                                    getError(`${prefix}-priority`)
                                                )}
                                            >
                                                {PRIORITIES.map(priority => (
                                                    <option
                                                        key={priority.value}
                                                        value={priority.value}
                                                    >
                                                        {priority.label}
                                                    </option>
                                                ))}
                                            </select>

                                            {getError(`${prefix}-priority`) && (
                                                <small className="field-error">
                                                    {getError(`${prefix}-priority`)}
                                                </small>
                                            )}
                                        </div>

                                        {/* Bénéficiaires */}
                                        <div className="create-request-field full-width">
                                            <label>
                                                Bénéficiaires
                                                <span>*</span>
                                            </label>

                                            <details
                                                className="beneficiary-dropdown"
                                                key={`${item.id}-${item.beneficiaryDepartmentId}`}
                                            >
                                                <summary
                                                    className={`beneficiary-dropdown-trigger ${
                                                        !canSelectBeneficiaries
                                                            ? "disabled"
                                                            : ""
                                                    }`}
                                                    onClick={event => {
                                                        if (!canSelectBeneficiaries) {
                                                            event.preventDefault();
                                                        }
                                                    }}
                                                    aria-disabled={!canSelectBeneficiaries}
                                                >
                                                    <span className="beneficiary-trigger-content">
                                                        <FiUsers />

                                                        <span>
                                                            {!item.beneficiaryDepartmentId
                                                                ? "Sélectionnez d'abord un département"
                                                                : item.isLoadingOptions
                                                                ? "Chargement des utilisateurs..."
                                                                : item.optionsError
                                                                ? "Chargement indisponible"
                                                                : selectedBeneficiaries.length > 0
                                                                ? `${selectedBeneficiaries.length} bénéficiaire(s) sélectionné(s)`
                                                                : "Sélectionner les bénéficiaires"}
                                                        </span>
                                                    </span>

                                                    <span className="beneficiary-trigger-right">
                                                        <span className="beneficiary-dropdown-count">
                                                            {selectedBeneficiaries.length}
                                                        </span>

                                                        <FiChevronDown className="beneficiary-chevron" />
                                                    </span>
                                                </summary>

                                                {item.beneficiaryDepartmentId &&
                                                    !item.isLoadingOptions &&
                                                    !item.optionsError && (
                                                        <div className="beneficiary-dropdown-menu">
                                                            <div className="beneficiary-dropdown-header">
                                                                <strong>
                                                                    Utilisateurs du département
                                                                </strong>

                                                                <small>
                                                                    {item.beneficiaries.length} utilisateur(s)
                                                                </small>
                                                            </div>

                                                            {item.beneficiaries.length > 0 ? (
                                                                <div className="beneficiary-options-list">
                                                                    {item.beneficiaries.map(
                                                                        beneficiary => {
                                                                            const beneficiaryId =
                                                                                Number(beneficiary.id);

                                                                            const isSelected =
                                                                                item.beneficiaryUserIds.includes(
                                                                                    beneficiaryId
                                                                                );

                                                                            const quantityLimitReached =
                                                                                item.beneficiaryUserIds.length >=
                                                                                Number(item.quantity);

                                                                            return (
                                                                                <label
                                                                                    key={beneficiary.id}
                                                                                    className={`beneficiary-option ${
                                                                                        isSelected
                                                                                            ? "selected"
                                                                                            : ""
                                                                                    }`}
                                                                                >
                                                                                    <input
                                                                                        type="checkbox"
                                                                                        checked={isSelected}
                                                                                        onChange={() =>
                                                                                            toggleBeneficiary(
                                                                                                item.id,
                                                                                                beneficiary.id
                                                                                            )
                                                                                        }
                                                                                        disabled={
                                                                                            isSubmitting ||
                                                                                            (
                                                                                                !isSelected &&
                                                                                                quantityLimitReached
                                                                                            )
                                                                                        }
                                                                                    />

                                                                                    <span className="beneficiary-option-info">
                                                                                        <strong>
                                                                                            {beneficiary.first_name}{" "}
                                                                                            {beneficiary.last_name}
                                                                                        </strong>

                                                                                        <small>
                                                                                            {beneficiary.email ||
                                                                                                "Aucun email renseigné"}
                                                                                        </small>
                                                                                    </span>

                                                                                    {isSelected && (
                                                                                        <FiCheckCircle className="beneficiary-selected-icon" />
                                                                                    )}
                                                                                </label>
                                                                            );
                                                                        }
                                                                    )}
                                                                </div>
                                                            ) : (
                                                                <div className="beneficiary-empty">
                                                                    Aucun utilisateur disponible
                                                                    dans ce département.
                                                                </div>
                                                            )}

                                                            <div className="beneficiary-dropdown-footer">
                                                                Sélectionnez un ou plusieurs
                                                                utilisateurs.
                                                            </div>
                                                        </div>
                                                    )}
                                            </details>

                                            {/* Bénéficiaires sélectionnés */}
                                            {selectedBeneficiaries.length > 0 && (
                                                <div className="beneficiary-selected-list">
                                                    {selectedBeneficiaries.map(
                                                        beneficiary => (
                                                            <span
                                                                className="beneficiary-chip"
                                                                key={beneficiary.id}
                                                            >
                                                                <span>
                                                                    {beneficiary.first_name}{" "}
                                                                    {beneficiary.last_name}
                                                                </span>

                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        toggleBeneficiary(
                                                                            item.id,
                                                                            beneficiary.id
                                                                        )
                                                                    }
                                                                    disabled={isSubmitting}
                                                                    aria-label={`Retirer ${beneficiary.first_name} ${beneficiary.last_name}`}
                                                                >
                                                                    ×
                                                                </button>
                                                            </span>
                                                        )
                                                    )}
                                                </div>
                                            )}

                                            <small className="field-hint">
                                                Les utilisateurs proposés appartiennent
                                                au département sélectionné. Le nombre
                                                de bénéficiaires ne peut pas dépasser
                                                la quantité demandée.
                                            </small>

                                            {getError(`${prefix}-beneficiaries`) && (
                                                <small className="field-error">
                                                    {getError(`${prefix}-beneficiaries`)}
                                                </small>
                                            )}
                                        </div>

                                        {/* Note */}
                                        <div className="create-request-field full-width">
                                            <label htmlFor={`${prefix}-note`}>
                                                Note complémentaire
                                            </label>

                                            <textarea
                                                id={`${prefix}-note`}
                                                value={item.note}
                                                onChange={event =>
                                                    handleItemFieldChange(
                                                        item.id,
                                                        "note",
                                                        event.target.value
                                                    )
                                                }
                                                placeholder="Précisions éventuelles sur cet article..."
                                                rows={3}
                                                maxLength={MAX_NOTE_LENGTH}
                                                disabled={isSubmitting}
                                                aria-invalid={Boolean(
                                                    getError(`${prefix}-note`)
                                                )}
                                            />

                                            <div className="field-footer">
                                                {getError(`${prefix}-note`) ? (
                                                    <small className="field-error">
                                                        {getError(`${prefix}-note`)}
                                                    </small>
                                                ) : (
                                                    <span />
                                                )}

                                                <small>
                                                    {item.note.length}/{MAX_NOTE_LENGTH}
                                                </small>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Chargement des options */}
                                    {item.isLoadingOptions && (
                                        <div className="item-options-loading">
                                            <FiRefreshCw className="button-spinner" />
                                            Chargement des catégories et bénéficiaires...
                                        </div>
                                    )}

                                    {/* Erreur des options */}
                                    {item.optionsError && (
                                        <div className="item-options-error">
                                            <FiAlertCircle />

                                            <span>{item.optionsError}</span>

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    retryItemOptions(item)
                                                }
                                                disabled={isSubmitting}
                                            >
                                                Réessayer
                                            </button>
                                        </div>
                                    )}

                                    {getError(`${prefix}-options`) && (
                                        <small className="field-error">
                                            {getError(`${prefix}-options`)}
                                        </small>
                                    )}
                                </article>
                            );
                        })}
                    </div>

                    {/* Ajouter un article */}
                    <button
                        type="button"
                        className="add-request-item"
                        onClick={handleAddItem}
                        disabled={
                            items.length >= MAX_ITEMS ||
                            isSubmitting
                        }
                    >
                        <FiPlus />
                        Ajouter un article
                    </button>

                    {getError("items") && (
                        <small className="field-error">
                            {getError("items")}
                        </small>
                    )}
                </section>

                {/* Actions */}
                <div className="create-request-actions">
                    <button
                        type="button"
                        className="cancel-request-button"
                        onClick={() => navigate("/employee/dashboard")}
                        disabled={isSubmitting}
                    >
                        Annuler
                    </button>

                    <button
                        type="submit"
                        className="submit-request-button"
                        disabled={
                            isSubmitting ||
                            isLoadingDepartments
                        }
                    >
                        {isSubmitting ? (
                            <>
                                <FiRefreshCw className="button-spinner" />
                                Envoi en cours...
                            </>
                        ) : (
                            <>
                                <FiSend />
                                Soumettre la demande
                            </>
                        )}
                    </button>
                </div>
            </form>
        </div>
    );
};

export default CreateRequest;
