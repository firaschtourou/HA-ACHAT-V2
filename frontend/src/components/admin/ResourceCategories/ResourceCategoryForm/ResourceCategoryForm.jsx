
import React, { useEffect, useState } from "react";

import {
    FiSave,
    FiX,
    FiTag
} from "react-icons/fi";

import Modal from "../../../common/Modal/Modal";

import "./ResourceCategoryForm.css";

const INITIAL_FORM = {
    name: "",
    description: "",
    department_id: "",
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

    useEffect(() => {
        if (category) {
            setFormData({
                name: category.name || "",
                description: category.description || "",
                department_id: category.department_id
                    ? String(category.department_id)
                    : "",
                status: Boolean(category.status)
            });
        } else {
            setFormData({ ...INITIAL_FORM });
        }

        setErrors({});
        setSubmitError("");
    }, [category]);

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

    const validateForm = () => {
        const newErrors = {};

        const normalizedName = formData.name.trim();
        const normalizedDescription = formData.description.trim();

        if (!normalizedName) {
            newErrors.name = "Le nom de la catégorie est obligatoire.";
        } else if (normalizedName.length > 150) {
            newErrors.name = "Le nom ne doit pas dépasser 150 caractères.";
        }

        if (normalizedDescription.length > 5000) {
            newErrors.description =
                "La description ne doit pas dépasser 5000 caractères.";
        }

        if (!formData.department_id) {
            newErrors.department_id =
                "Veuillez sélectionner un département.";
        } else if (!/^[1-9]\d*$/.test(formData.department_id)) {
            newErrors.department_id = "Département invalide.";
        }

        setErrors(newErrors);

        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = async (event) => {
        event.preventDefault();

        if (!validateForm()) return;

        setSubmitError("");

        try {
            await onSubmit({
                name: formData.name.trim(),
                description: formData.description.trim(),
                department_id: formData.department_id,
                status: formData.status
            });
        } catch (error) {
            setSubmitError(
                error.response?.data?.message ||
                "Une erreur est survenue lors de l'enregistrement."
            );
        }
    };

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
                    ? "Modifiez les informations de cette catégorie."
                    : "Renseignez les informations de la nouvelle catégorie."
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

                    <div className="resource-category-form__field">
                        <label htmlFor="resource-category-department-form">
                            Département <span>*</span>
                        </label>

                        <select
                            id="resource-category-department-form"
                            name="department_id"
                            value={formData.department_id}
                            onChange={handleChange}
                            disabled={isSubmitting}
                            className={
                                errors.department_id ? "is-invalid" : ""
                            }
                        >
                            <option value="">
                                Sélectionner un département
                            </option>

                            {departments.map((department) => (
                                <option
                                    key={department.id}
                                    value={department.id}
                                >
                                    {department.name}
                                </option>
                            ))}
                        </select>

                        {errors.department_id && (
                            <small className="resource-category-form__error">
                                {errors.department_id}
                            </small>
                        )}
                    </div>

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
