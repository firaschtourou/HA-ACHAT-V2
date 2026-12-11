
import React, { useEffect, useState } from "react";

import {
    FiSave,
    FiX,
    FiTruck,
    FiMail,
    FiPhone,
    FiMapPin,
    FiHash,
    FiTag
} from "react-icons/fi";

import Modal from "../../../common/Modal/Modal";

import "./SupplierForm.css";

const INITIAL_FORM = {
    name: "",
    email: "",
    phone: "",
    address: "",
    taxIdentifier: "",
    categoryIds: []
};

const SupplierForm = ({
    supplier = null,
    categories = [],
    isSubmitting = false,
    onSubmit,
    onCancel
}) => {
    const [formData, setFormData] = useState(INITIAL_FORM);
    const [errors, setErrors] = useState({});

    const isEditing = Boolean(supplier);

    useEffect(() => {
        if (supplier) {
            setFormData({
                name: supplier.name || "",
                email: supplier.email || "",
                phone: supplier.phone || "",
                address: supplier.address || "",
                taxIdentifier: supplier.taxIdentifier || "",
                categoryIds: (supplier.categories || []).map(
                    (category) => String(category.id)
                )
            });
        } else {
            setFormData(INITIAL_FORM);
        }

        setErrors({});
    }, [supplier]);

    const handleChange = (e) => {
        const { name, value } = e.target;

        setFormData((previous) => ({
            ...previous,
            [name]: value
        }));

        setErrors((previous) => ({
            ...previous,
            [name]: ""
        }));
    };

    const handleCategoryChange = (categoryId) => {
        const normalizedId = String(categoryId);

        setFormData((previous) => {
            const alreadySelected = previous.categoryIds.includes(
                normalizedId
            );

            return {
                ...previous,
                categoryIds: alreadySelected
                    ? previous.categoryIds.filter(
                        (id) => id !== normalizedId
                    )
                    : [...previous.categoryIds, normalizedId]
            };
        });

        setErrors((previous) => ({
            ...previous,
            categoryIds: ""
        }));
    };

    const validateForm = () => {
        const newErrors = {};

        if (!formData.name.trim()) {
            newErrors.name = "Le nom du fournisseur est obligatoire.";
        } else if (formData.name.trim().length < 2) {
            newErrors.name = "Le nom doit contenir au moins 2 caractères.";
        } else if (formData.name.trim().length > 150) {
            newErrors.name = "Le nom ne peut pas dépasser 150 caractères.";
        }

        if (!formData.email.trim()) {
            newErrors.email = "L'adresse e-mail est obligatoire.";
        } else if (formData.email.length > 254) {
            newErrors.email = "L'e-mail ne peut pas dépasser 254 caractères.";
        } else if (
            !/^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?)+$/.test(
                formData.email.trim()
            )
        ) {
            newErrors.email = "Adresse e-mail invalide.";
        }

        if (!formData.phone.trim()) {
            newErrors.phone = "Le téléphone est obligatoire.";
        } else {
            const phone = formData.phone.trim();
            const digits = phone.replace(/\D/g, "");

            if (!/^\+?[\d\s().-]+$/.test(phone)) {
                newErrors.phone = "Format de téléphone invalide.";
            } else if (digits.length < 6 || digits.length > 15) {
                newErrors.phone = "Le téléphone doit contenir entre 6 et 15 chiffres.";
            } else if (phone.length > 30) {
                newErrors.phone = "Le téléphone ne peut pas dépasser 30 caractères.";
            }
        }

        if (formData.address.length > 2000) {
            newErrors.address = "L'adresse ne peut pas dépasser 2000 caractères.";
        }

        if (formData.taxIdentifier.length > 80) {
            newErrors.taxIdentifier = "L'identifiant fiscal ne peut pas dépasser 80 caractères.";
        }

        if (formData.categoryIds.length === 0) {
            newErrors.categoryIds = "Sélectionnez au moins une catégorie.";
        }

        setErrors(newErrors);

        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = (e) => {
        e.preventDefault();

        if (!validateForm()) {
            return;
        }

        const payload = {
            name: formData.name.trim(),
            email: formData.email.trim(),
            phone: formData.phone.trim(),
            address: formData.address.trim() || null,
            taxIdentifier: formData.taxIdentifier.trim() || null,
            categoryIds: formData.categoryIds
        };

        onSubmit?.(payload);
    };

    const handleCancel = () => {
        if (!isSubmitting) {
            onCancel?.();
        }
    };

    const availableCategories = categories.filter(
        (category) => category.status === true
    );

    return (
        <Modal
            isOpen={true}
            onClose={handleCancel}
            title={
                isEditing
                    ? "Modifier le fournisseur"
                    : "Ajouter un fournisseur"
            }
            subtitle={
                isEditing
                    ? "Modifiez les informations du fournisseur."
                    : "Renseignez les informations du nouveau fournisseur."
            }
            size="large"
            closeOnOverlay={!isSubmitting}
            closeOnEscape={!isSubmitting}
            showCloseButton={!isSubmitting}
            footer={
                <div className="supplier-form-footer">
                    <button
                        type="button"
                        className="supplier-form-cancel"
                        onClick={handleCancel}
                        disabled={isSubmitting}
                    >
                        <FiX />
                        Annuler
                    </button>

                    <button
                        type="submit"
                        form="supplier-form"
                        className="supplier-form-submit"
                        disabled={isSubmitting}
                    >
                        <FiSave />
                        {isSubmitting
                            ? "Enregistrement..."
                            : isEditing
                                ? "Enregistrer les modifications"
                                : "Ajouter le fournisseur"}
                    </button>
                </div>
            }
        >
            <form
                id="supplier-form"
                className="supplier-form"
                onSubmit={handleSubmit}
            >
                {/* General information */}

                <div className="supplier-form-section">
                    <div className="supplier-form-section-title">
                        <FiTruck />
                        <h3>Informations générales</h3>
                    </div>

                    <div className="supplier-form-grid">
                        <div className="supplier-form-group full-width">
                            <label htmlFor="supplier-name">
                                Nom du fournisseur
                                <span className="required">*</span>
                            </label>

                            <input
                                id="supplier-name"
                                type="text"
                                name="name"
                                value={formData.name}
                                onChange={handleChange}
                                placeholder="Nom de l'entreprise"
                                maxLength={150}
                                disabled={isSubmitting}
                            />

                            {errors.name && (
                                <span className="supplier-form-error">
                                    {errors.name}
                                </span>
                            )}
                        </div>

                        <div className="supplier-form-group">
                            <label htmlFor="supplier-email">
                                <FiMail />
                                Adresse e-mail
                                <span className="required">*</span>
                            </label>

                            <input
                                id="supplier-email"
                                type="email"
                                name="email"
                                value={formData.email}
                                onChange={handleChange}
                                placeholder="contact@example.com"
                                maxLength={254}
                                disabled={isSubmitting}
                            />

                            {errors.email && (
                                <span className="supplier-form-error">
                                    {errors.email}
                                </span>
                            )}
                        </div>

                        <div className="supplier-form-group">
                            <label htmlFor="supplier-phone">
                                <FiPhone />
                                Téléphone
                                <span className="required">*</span>
                            </label>

                            <input
                                id="supplier-phone"
                                type="tel"
                                name="phone"
                                value={formData.phone}
                                onChange={handleChange}
                                placeholder="+216 XX XXX XXX"
                                maxLength={30}
                                disabled={isSubmitting}
                            />

                            {errors.phone && (
                                <span className="supplier-form-error">
                                    {errors.phone}
                                </span>
                            )}
                        </div>

                        <div className="supplier-form-group full-width">
                            <label htmlFor="supplier-address">
                                <FiMapPin />
                                Adresse
                            </label>

                            <textarea
                                id="supplier-address"
                                name="address"
                                value={formData.address}
                                onChange={handleChange}
                                placeholder="Adresse complète du fournisseur..."
                                maxLength={2000}
                                rows={3}
                                disabled={isSubmitting}
                            />

                            {errors.address && (
                                <span className="supplier-form-error">
                                    {errors.address}
                                </span>
                            )}
                        </div>

                        <div className="supplier-form-group full-width">
                            <label htmlFor="supplier-tax">
                                <FiHash />
                                Identifiant fiscal
                            </label>

                            <input
                                id="supplier-tax"
                                type="text"
                                name="taxIdentifier"
                                value={formData.taxIdentifier}
                                onChange={handleChange}
                                placeholder="Identifiant fiscal"
                                maxLength={80}
                                disabled={isSubmitting}
                            />

                            {errors.taxIdentifier && (
                                <span className="supplier-form-error">
                                    {errors.taxIdentifier}
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                {/* Categories */}

                <div className="supplier-form-section">
                    <div className="supplier-form-section-title">
                        <FiTag />
                        <h3>Catégories de ressources</h3>
                        <span className="required">*</span>
                    </div>

                    <p className="supplier-form-hint">
                        Sélectionnez les catégories de ressources fournies
                        par ce fournisseur.
                    </p>

                    {availableCategories.length === 0 ? (
                        <div className="supplier-no-categories">
                            Aucune catégorie active disponible.
                        </div>
                    ) : (
                        <div className="supplier-category-selection">
                            {availableCategories.map((category) => {
                                const categoryId = String(category.id);

                                return (
                                    <label
                                        key={category.id}
                                        className={`supplier-category-option ${
                                            formData.categoryIds.includes(categoryId)
                                                ? "selected"
                                                : ""
                                        }`}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={formData.categoryIds.includes(
                                                categoryId
                                            )}
                                            onChange={() =>
                                                handleCategoryChange(categoryId)
                                            }
                                            disabled={isSubmitting}
                                        />

                                        <span className="supplier-category-checkbox"></span>

                                        <span className="supplier-category-name">
                                            {category.name}
                                        </span>

                                        {category.departmentName && (
                                            <span className="supplier-category-department">
                                                {category.departmentName}
                                            </span>
                                        )}
                                    </label>
                                );
                            })}
                        </div>
                    )}

                    {errors.categoryIds && (
                        <span className="supplier-form-error">
                            {errors.categoryIds}
                        </span>
                    )}

                    <span className="supplier-category-count">
                        {formData.categoryIds.length} catégorie(s) sélectionnée(s)
                    </span>
                </div>
            </form>
        </Modal>
    );
};

export default SupplierForm;
