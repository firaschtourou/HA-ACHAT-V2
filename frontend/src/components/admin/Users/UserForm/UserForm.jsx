
import React, { useEffect, useState } from "react";

import {
    FiX,
    FiUser,
    FiMail,
    FiLock,
    FiBriefcase,
    FiSave
} from "react-icons/fi";

import "./UserForm.css";

const INITIAL_FORM = {
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    role: "EMPLOYEE",
    departmentId: "",
    position: "",
    status: true
};

const UserForm = ({
    user = null,
    departments = [],
    isSubmitting = false,
    onClose,
    onSubmit
}) => {
    const isEditing = Boolean(user);

    const [formData, setFormData] = useState(INITIAL_FORM);
    const [error, setError] = useState("");

    useEffect(() => {
        if (user) {
            setFormData({
                firstName: user.first_name || "",
                lastName: user.last_name || "",
                email: user.email || "",
                password: "",
                role: user.role || "EMPLOYEE",
                departmentId: user.department_id
                    ? String(user.department_id)
                    : "",
                position: user.position || "",
                status: Boolean(user.status)
            });
        } else {
            setFormData(INITIAL_FORM);
        }

        setError("");
    }, [user]);

    const handleChange = (event) => {
        const { name, value, type, checked } = event.target;

        setFormData((previous) => ({
            ...previous,
            [name]: type === "checkbox" ? checked : value
        }));

        setError("");
    };

    const validateForm = () => {
        if (!formData.firstName.trim()) {
            return "Le prénom est obligatoire.";
        }

        if (!formData.lastName.trim()) {
            return "Le nom est obligatoire.";
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
            return "Veuillez saisir une adresse email valide.";
        }

        if (!isEditing) {
            const password = formData.password;

            if (
                password.length < 8 ||
                !/[A-Z]/.test(password) ||
                !/[a-z]/.test(password) ||
                !/[0-9]/.test(password)
            ) {
                return "Le mot de passe doit contenir au moins 8 caractères, une majuscule, une minuscule et un chiffre.";
            }
        }

        if (!formData.role) {
            return "Veuillez sélectionner un rôle.";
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
            firstName: formData.firstName.trim(),
            lastName: formData.lastName.trim(),
            email: formData.email.trim().toLowerCase(),
            role: formData.role,
            departmentId: formData.departmentId || null,
            position: formData.position.trim() || null
        };

        if (!isEditing) {
            payload.password = formData.password;
            payload.status = formData.status;
        }

        try {
            await onSubmit(payload);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                err.message ||
                "Une erreur est survenue."
            );
        }
    };

    return (
        <div
            className="user-form-overlay"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget && !isSubmitting) {
                    onClose();
                }
            }}
        >
            <div
                className="user-form-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="user-form-title"
            >
                <div className="user-form-header">
                    <div>
                        <span className="user-form-eyebrow">
                            ADMINISTRATION
                        </span>

                        <h2 id="user-form-title">
                            {isEditing
                                ? "Modifier l'utilisateur"
                                : "Nouvel utilisateur"}
                        </h2>

                        <p>
                            {isEditing
                                ? "Modifiez les informations du compte."
                                : "Renseignez les informations du nouveau compte."}
                        </p>
                    </div>

                    <button
                        type="button"
                        className="user-form-close"
                        onClick={onClose}
                        disabled={isSubmitting}
                        aria-label="Fermer"
                    >
                        <FiX />
                    </button>
                </div>

                <form onSubmit={handleSubmit}>
                    <div className="user-form-body">

                        <div className="user-form-section-title">
                            <FiUser />
                            Informations personnelles
                        </div>

                        <div className="user-form-grid">
                            <div className="user-form-field">
                                <label htmlFor="firstName">
                                    Prénom <span>*</span>
                                </label>

                                <input
                                    id="firstName"
                                    name="firstName"
                                    value={formData.firstName}
                                    onChange={handleChange}
                                    placeholder="Ex : Mohamed"
                                    required
                                />
                            </div>

                            <div className="user-form-field">
                                <label htmlFor="lastName">
                                    Nom <span>*</span>
                                </label>

                                <input
                                    id="lastName"
                                    name="lastName"
                                    value={formData.lastName}
                                    onChange={handleChange}
                                    placeholder="Ex : Ben Ali"
                                    required
                                />
                            </div>
                        </div>

                        <div className="user-form-field">
                            <label htmlFor="email">
                                Adresse email <span>*</span>
                            </label>

                            <div className="user-form-input-icon">
                                <FiMail />

                                <input
                                    id="email"
                                    name="email"
                                    type="email"
                                    value={formData.email}
                                    onChange={handleChange}
                                    placeholder="exemple@entreprise.com"
                                    required
                                />
                            </div>
                        </div>

                        {!isEditing && (
                            <div className="user-form-field">
                                <label htmlFor="password">
                                    Mot de passe <span>*</span>
                                </label>

                                <div className="user-form-input-icon">
                                    <FiLock />

                                    <input
                                        id="password"
                                        name="password"
                                        type="password"
                                        value={formData.password}
                                        onChange={handleChange}
                                        placeholder="Minimum 8 caractères"
                                        required
                                    />
                                </div>

                                <small>
                                    Une majuscule, une minuscule et un chiffre
                                    sont obligatoires.
                                </small>
                            </div>
                        )}

                        <div className="user-form-divider" />

                        <div className="user-form-section-title">
                            <FiBriefcase />
                            Informations professionnelles
                        </div>

                        <div className="user-form-grid">
                            <div className="user-form-field">
                                <label htmlFor="role">
                                    Rôle <span>*</span>
                                </label>

                                <select
                                    id="role"
                                    name="role"
                                    value={formData.role}
                                    onChange={handleChange}
                                    required
                                >
                                    <option value="EMPLOYEE">
                                        Employé
                                    </option>

                                    <option value="MANAGER">
                                        Manager
                                    </option>

                                    <option value="RESPONSABLE_ACHAT">
                                        Responsable Achat
                                    </option>

                                    <option value="ADMIN">
                                        Administrateur
                                    </option>
                                </select>
                            </div>

                            <div className="user-form-field">
                                <label htmlFor="departmentId">
                                    Département
                                </label>

                                <select
                                    id="departmentId"
                                    name="departmentId"
                                    value={formData.departmentId}
                                    onChange={handleChange}
                                >
                                    <option value="">
                                        Aucun département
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
                            </div>
                        </div>

                        <div className="user-form-field">
                            <label htmlFor="position">
                                Poste
                            </label>

                            <input
                                id="position"
                                name="position"
                                value={formData.position}
                                onChange={handleChange}
                                placeholder="Ex : Développeur, Comptable..."
                            />
                        </div>

                        {!isEditing && (
                            <label className="user-form-status">
                                <input
                                    type="checkbox"
                                    name="status"
                                    checked={formData.status}
                                    onChange={handleChange}
                                />

                                <span>
                                    Activer immédiatement ce compte
                                </span>
                            </label>
                        )}

                        {error && (
                            <div className="user-form-error">
                                {error}
                            </div>
                        )}
                    </div>

                    <div className="user-form-footer">
                        <button
                            type="button"
                            className="user-form-cancel"
                            onClick={onClose}
                            disabled={isSubmitting}
                        >
                            Annuler
                        </button>

                        <button
                            type="submit"
                            className="user-form-submit"
                            disabled={isSubmitting}
                        >
                            <FiSave />

                            {isSubmitting
                                ? "Enregistrement..."
                                : isEditing
                                    ? "Enregistrer les modifications"
                                    : "Créer l'utilisateur"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default UserForm;
