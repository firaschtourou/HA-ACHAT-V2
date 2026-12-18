
import React, { useEffect, useState } from "react";

import {
    FiSave,
    FiX,
    FiTag,
    FiCheck
} from "react-icons/fi";

import Modal from "../../../common/Modal/Modal";

import "./ResourceCategoryForm.css";

const INITIAL_FORM = {
    name: "",
    description: "",
    department_ids: [],
    status: true
};

const ResourceCategoryForm = ({
    category = null,
    departments = [],
    isSubmitting = false,
    onSubmit,
    onCancel
}) => {
    const [formData, setFormData] = useState(INITIAL_FORM);
    const [errors, setErrors] = useState({});
    const [submitError, setSubmitError] = useState("");

    const isEditing = Boolean(category);

    // --------------------------------------------------
    // INITIALISATION
    // --------------------------------------------------

    useEffect(() => {
        if (category) {
            // Nouvelle structure Many-to-Many.
            let departmentIds = [];

            if (Array.isArray(category.department_ids)) {
                departmentIds = category.department_ids;
            } else if (Array.isArray(category.departments)) {
                departmentIds = category.departments.map(
                    (department) => department.id
                );
            } else if (category.department_id) {
                // Compatibilité avec les anciennes réponses API.
                departmentIds = [category.department_id];
            }

            setFormData({
                name: category.name || "",
                description: category.description || "",
                department_ids: [
                    ...new Set(
                        departmentIds
                            .filter((id) => id !== null && id !== undefined)
                            .map(String)
                    )
                ],
                status: Boolean(category.status)
            });
        } else {
            setFormData({ ...INITIAL_FORM });
        }

        setErrors({});
        setSubmitError("");
    }, [category]);

    // --------------------------------------------------
    // CHAMPS TEXTE
    // --------------------------------------------------

    const handleChange = (event) => {
        const { name, value, type, checked } = event.target;

        setFormData((previous) => ({
            ...previous,
            [name]: type === "checkbox" ? checked : value
        }));

        setErrors((previous) => ({
            ...previous,
            [name]: ""
        }));

        setSubmitError("");
    };

    // --------------------------------------------------
    // SÉLECTION DES DÉPARTEMENTS
    // --------------------------------------------------

    const handleDepartmentToggle = (departmentId) => {
        const normalizedId = String(departmentId);

        setFormData((previous) => {
            const isSelected = previous.department_ids.includes(
                normalizedId
            );

            const nextIds = isSelected
                ? previous.department_ids.filter(
                    (id) => id !== normalizedId
                )
                : [...previous.department_ids, normalizedId];

            return {
                ...previous,
                department_ids: nextIds
            };
        });

        setErrors((previous) => ({
            ...previous,
            department_ids: ""
        }));

        setSubmitError("");
    };

    const handleSelectAllDepartments = () => {
        const allIds = departments.map(
            (department) => String(department.id)
        );

        const allSelected =
            allIds.length > 0 &&
            allIds.every((id) =>
                formData.department_ids.includes(id)
            );

        setFormData((previous) => ({
            ...previous,
            department_ids: allSelected ? [] : allIds
        }));

        setErrors((previous) => ({
            ...previous,
            department_ids: ""
        }));

        setSubmitError("");
    };

    // --------------------------------------------------
    // VALIDATION
    // --------------------------------------------------

    const validateForm = () => {
        const newErrors = {};

        const normalizedName = formData.name.trim();
        const normalizedDescription = formData.description.trim();

        if (!normalizedName) {
            newErrors.name =
                "Le nom de la catégorie est obligatoire.";
        } else if (normalizedName.length > 150) {
            newErrors.name =
                "Le nom ne doit pas dépasser 150 caractères.";
        }

        if (normalizedDescription.length > 5000) {
            newErrors.description =
                "La description ne doit pas dépasser 5000 caractères.";
        }

        if (formData.department_ids.length === 0) {
            newErrors.department_ids =
                "Veuillez sélectionner au moins un département.";
        }

        const invalidDepartment = formData.department_ids.some(
            (id) => !/^[1-9]\d*$/.test(id)
        );

        if (invalidDepartment) {
            newErrors.department_ids =
                "Un identifiant de département est invalide.";
        }

        setErrors(newErrors);

        return Object.keys(newErrors).length === 0;
    };

    // --------------------------------------------------
    // SOUMISSION
    // --------------------------------------------------

    const handleSubmit = async (event) => {
        event.preventDefault();

        if (!validateForm()) return;

        setSubmitError("");

        try {
            await onSubmit({
                name: formData.name.trim(),
                description: formData.description.trim(),
                department_ids: formData.department_ids,
                status: formData.status
            });
        } catch (error) {
            setSubmitError(
                error.response?.data?.message ||
                "Une erreur est survenue lors de l'enregistrement."
            );
        }
    };

    // --------------------------------------------------
    // RENDU
    // --------------------------------------------------

    const allDepartmentsSelected =
        departments.length > 0 &&
        departments.every((department) =>
            formData.department_ids.includes(String(department.id))
        );

    return (
        <Modal
            isOpen={true}
            onClose={onCancel}
            title={
                isEditing
                    ? "Modifier la catégorie"
                    : "Nouvelle catégorie"
            }
            subtitle={
                isEditing
                    ? "Modifiez les informations et les départements associés."
                    : "Créez une catégorie et associez-la aux départements concernés."
            }
            size="medium"
            closeOnOverlay={!isSubmitting}
            closeOnEscape={!isSubmitting}
            showCloseButton={!isSubmitting}
            footer={
                <>
                    <button
                        type="button"
                        className="resource-category-form__cancel"
                        onClick={onCancel}
                        disabled={isSubmitting}
                    >
                        <FiX />
                        Annuler
                    </button>

                    <button
                        type="submit"
                        form="resource-category-form"
                        className="resource-category-form__submit"
                        disabled={isSubmitting}
                    >
                        <FiSave />

                        {isSubmitting
                            ? "Enregistrement..."
                            : isEditing
                                ? "Enregistrer les modifications"
                                : "Créer la catégorie"}
                    </button>
                </>
            }
        >
            <form
                id="resource-category-form"
                className="resource-category-form"
                onSubmit={handleSubmit}
            >
                <div className="resource-category-form__body">

                    {submitError && (
                        <div className="resource-category-form__submit-error">
                            {submitError}
                        </div>
                    )}

                    {/* NOM */}
                    <div className="resource-category-form__field">
                        <label htmlFor="resource-category-name">
                            Nom de la catégorie <span>*</span>
                        </label>

                        <input
                            id="resource-category-name"
                            type="text"
                            name="name"
                            value={formData.name}
                            onChange={handleChange}
                            placeholder="Ex : Matériel informatique"
                            maxLength={150}
                            disabled={isSubmitting}
                            className={errors.name ? "is-invalid" : ""}
                        />

                        {errors.name && (
                            <small className="resource-category-form__error">
                                {errors.name}
                            </small>
                        )}
                    </div>

                    {/* DESCRIPTION */}
                    <div className="resource-category-form__field">
                        <label htmlFor="resource-category-description">
                            Description
                        </label>

                        <textarea
                            id="resource-category-description"
                            name="description"
                            value={formData.description}
                            onChange={handleChange}
                            placeholder="Décrivez cette catégorie..."
                            maxLength={5000}
                            rows={4}
                            disabled={isSubmitting}
                            className={
                                errors.description ? "is-invalid" : ""
                            }
                        />

                        <div className="resource-category-form__character-count">
                            {formData.description.length}/5000
                        </div>

                        {errors.description && (
                            <small className="resource-category-form__error">
                                {errors.description}
                            </small>
                        )}
                    </div>

                    {/* DÉPARTEMENTS */}
                    <div className="resource-category-form__field">

                        <div className="resource-category-form__department-heading">
                            <label>
                                Départements associés <span>*</span>
                            </label>

                            <span className="resource-category-form__department-count">
                                {formData.department_ids.length} sélectionné(s)
                            </span>
                        </div>

                        <div className="resource-category-form__department-info">
                            <FiTag />

                            <p>
                                Une même catégorie peut être utilisée
                                par plusieurs départements.
                            </p>
                        </div>

                        {departments.length > 0 ? (
                            <div
                                className={`resource-category-form__departments ${
                                    errors.department_ids ? "is-invalid" : ""
                                }`}
                            >
                                <button
                                    type="button"
                                    className="resource-category-form__select-all"
                                    onClick={handleSelectAllDepartments}
                                    disabled={isSubmitting}
                                >
                                    {allDepartmentsSelected
                                        ? "Tout désélectionner"
                                        : "Sélectionner tous les départements"}
                                </button>

                                <div className="resource-category-form__department-list">
                                    {departments.map((department) => {
                                        const departmentId = String(
                                            department.id
                                        );

                                        const isSelected =
                                            formData.department_ids.includes(
                                                departmentId
                                            );

                                        return (
                                            <label
                                                key={department.id}
                                                className={`resource-category-form__department-option ${
                                                    isSelected ? "is-selected" : ""
                                                }`}
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={isSelected}
                                                    onChange={() =>
                                                        handleDepartmentToggle(
                                                            departmentId
                                                        )
                                                    }
                                                    disabled={isSubmitting}
                                                />

                                                <span className="resource-category-form__department-checkbox">
                                                    {isSelected && <FiCheck />}
                                                </span>

                                                <span className="resource-category-form__department-name">
                                                    {department.name}
                                                </span>
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>
                        ) : (
                            <div className="resource-category-form__no-departments">
                                Aucun département disponible.
                            </div>
                        )}

                        {errors.department_ids && (
                            <small className="resource-category-form__error">
                                {errors.department_ids}
                            </small>
                        )}
                    </div>

                    {/* STATUT */}
                    <div className="resource-category-form__status">
                        <div>
                            <strong>Statut de la catégorie</strong>

                            <p>
                                Une catégorie inactive ne sera plus disponible
                                pour les nouvelles opérations.
                            </p>
                        </div>

                        <label className="resource-category-form__switch">
                            <input
                                type="checkbox"
                                name="status"
                                checked={formData.status}
                                onChange={handleChange}
                                disabled={isSubmitting}
                            />

                            <span className="resource-category-form__slider" />
                        </label>
                    </div>

                </div>
            </form>
        </Modal>
    );
};

export default ResourceCategoryForm;
