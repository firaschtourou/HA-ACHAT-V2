
import React, { useEffect, useState } from "react";
import {
    FiBriefcase,
    FiHash,
    FiUser,
    FiFileText,
    FiCheckCircle
} from "react-icons/fi";

import Modal from "../../../common/Modal/Modal";
import Loading from "../../../common/Loading/Loading";

import "./DepartmentForm.css";

const INITIAL_FORM = {
    name: "",
    code: "",
    managerId: "",
    description: "",
    status: true
};

const DepartmentForm = ({
    department = null,
    managers = [],
    isSubmitting = false,
    onClose,
    onSubmit
}) => {
    const [formData, setFormData] = useState(INITIAL_FORM);
    const [error, setError] = useState("");

    const isEditing = Boolean(department);

    useEffect(() => {
        if (department) {
            setFormData({
                name: department.name || "",
                code: department.code || "",
                managerId: department.manager_id
                    ? String(department.manager_id)
                    : "",
                description: department.description || "",
                status: department.status ?? true
            });
        } else {
            setFormData(INITIAL_FORM);
        }

        setError("");
    }, [department]);

    const handleChange = (event) => {
        const { name, value, type, checked } = event.target;

        setFormData((current) => ({
            ...current,
            [name]: type === "checkbox" ? checked : value
        }));

        setError("");
    };

    const validateForm = () => {
        if (!formData.name.trim()) {
            return "Veuillez saisir le nom du département.";
        }

        if (formData.name.trim().length < 2) {
            return "Le nom doit contenir au moins 2 caractères.";
        }

        if (formData.name.trim().length > 150) {
            return "Le nom ne doit pas dépasser 150 caractères.";
        }

        if (!formData.code.trim()) {
            return "Veuillez saisir le code du département.";
        }

        const normalizedCode = formData.code.trim().toUpperCase();

        if (!/^[A-Z0-9_-]{2,50}$/.test(normalizedCode)) {
            return "Le code doit contenir entre 2 et 50 caractères : lettres, chiffres, tirets ou underscores.";
        }

        if (formData.description.trim().length > 2000) {
            return "La description ne doit pas dépasser 2000 caractères.";
        }

        return "";
    };

    const handleSubmit = async (event) => {
        event.preventDefault();

        const validationError = validateForm();

        if (validationError) {
            setError(validationError);
            return;
        }

        const payload = {
            name: formData.name.trim(),
            code: formData.code.trim().toUpperCase(),
            managerId: formData.managerId || null,
            description: formData.description.trim(),
            status: formData.status
        };

        setError("");

        try {
            await onSubmit(payload);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                err.message ||
                "Impossible d'enregistrer le département."
            );
        }
    };

    return (
        <Modal
            isOpen
            onClose={onClose}
            title={
                isEditing
                    ? "Modifier le département"
                    : "Nouveau département"
            }
            subtitle={
                isEditing
                    ? "Modifier les informations du département."
                    : "Ajouter un nouveau département à l'organisation."
            }
            size="medium"
            closeOnOverlay={!isSubmitting}
            closeOnEscape={!isSubmitting}
            showCloseButton={!isSubmitting}
            footer={
                <div className="department-form-footer">
                    <button
                        type="button"
                        className="department-form-cancel"
                        onClick={onClose}
                        disabled={isSubmitting}
                    >
                        Annuler
                    </button>

                    <button
                        type="submit"
                        form="department-form"
                        className="department-form-submit"
                        disabled={isSubmitting}
                    >
                        {isSubmitting ? (
                            <Loading
                                type="spinner"
                                size="small"
                                color="#ffffff"
                            />
                        ) : (
                            <>
                                <FiCheckCircle />
                                {isEditing ? "Enregistrer" : "Créer le département"}
                            </>
                        )}
                    </button>
                </div>
            }
        >
            <form
                id="department-form"
                className="department-form"
                onSubmit={handleSubmit}
            >
                <div className="department-form-grid">
                    <div className="department-form-field">
                        <label htmlFor="department-name">
                            Nom du département <span>*</span>
                        </label>

                        <div className="department-form-input-wrapper">
                            <FiBriefcase />

                            <input
                                id="department-name"
                                type="text"
                                name="name"
                                value={formData.name}
                                onChange={handleChange}
                                placeholder="Ex : Informatique"
                                maxLength={150}
                                disabled={isSubmitting}
                            />
                        </div>
                    </div>

                    <div className="department-form-field">
                        <label htmlFor="department-code">
                            Code du département <span>*</span>
                        </label>

                        <div className="department-form-input-wrapper">
                            <FiHash />

                            <input
                                id="department-code"
                                type="text"
                                name="code"
                                value={formData.code}
                                onChange={handleChange}
                                placeholder="Ex : IT"
                                maxLength={50}
                                disabled={isSubmitting}
                            />
                        </div>

                        <small>
                            Lettres majuscules, chiffres, tirets et underscores.
                        </small>
                    </div>
                </div>

                <div className="department-form-field">
                    <label htmlFor="department-manager">
                        Responsable
                    </label>

                    <div className="department-form-input-wrapper">
                        <FiUser />

                        <select
                            id="department-manager"
                            name="managerId"
                            value={formData.managerId}
                            onChange={handleChange}
                            disabled={isSubmitting}
                        >
                            <option value="">
                                Aucun responsable
                            </option>

                            {managers.map((manager) => (
                                <option
                                    key={manager.id}
                                    value={manager.id}
                                >
                                    {manager.first_name} {manager.last_name}
                                    {" — "}
                                    {manager.role === "RESPONSABLE_ACHAT"
                                        ? "Responsable Achat"
                                        : "Manager"}
                                </option>
                            ))}
                        </select>
                    </div>

                    <small>
                        Seuls les managers et responsables achat actifs sont disponibles.
                    </small>
                </div>

                <div className="department-form-field">
                    <label htmlFor="department-description">
                        Description
                    </label>

                    <div className="department-form-textarea-wrapper">
                        <FiFileText />

                        <textarea
                            id="department-description"
                            name="description"
                            value={formData.description}
                            onChange={handleChange}
                            placeholder="Décrivez brièvement ce département..."
                            rows={4}
                            maxLength={2000}
                            disabled={isSubmitting}
                        />
                    </div>
                </div>

                <label className="department-form-status">
                    <input
                        type="checkbox"
                        name="status"
                        checked={formData.status}
                        onChange={handleChange}
                        disabled={isSubmitting}
                    />

                    <span className="department-form-status-toggle" />

                    <span className="department-form-status-label">
                        Département actif
                    </span>
                </label>

                {error && (
                    <div className="department-form-error" role="alert">
                        {error}
                    </div>
                )}
            </form>
        </Modal>
    );
};

export default DepartmentForm;
