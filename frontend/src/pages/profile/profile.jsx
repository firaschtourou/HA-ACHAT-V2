
import React, { useEffect, useState } from "react";
import useAuth from "../../hooks/useAuth";
import authService from "../../services/api/authService";

import "./Profile.css";

/* =========================================================
   ICÔNES SVG
========================================================= */

const UserIcon = () => (
    <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21a8 8 0 0 1 16 0" />
    </svg>
);

const MailIcon = () => (
    <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m3 7 9 6 9-6" />
    </svg>
);

const LockIcon = () => (
    <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="4" y="10" width="16" height="11" rx="2" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </svg>
);

const EyeIcon = ({ visible }) => (
    <svg viewBox="0 0 24 24" aria-hidden="true">
        {visible ? (
            <>
                <path d="M3 3l18 18" />
                <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                <path d="M9.9 5.2A11 11 0 0 1 12 5c5 0 8.5 4.5 9 7-.2 1.1-1.2 2.7-2.8 4" />
                <path d="M6.2 6.2C3.8 7.8 2.3 10.1 2 12c.5 2.5 4 7 10 7 1.1 0 2.1-.2 3-.5" />
            </>
        ) : (
            <>
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                <circle cx="12" cy="12" r="3" />
            </>
        )}
    </svg>
);

const CheckIcon = () => (
    <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="m5 12 4 4L19 6" />
    </svg>
);

const ShieldIcon = () => (
    <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
        <path d="m9 12 2 2 4-4" />
    </svg>
);

const AlertIcon = () => (
    <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v4m0 4h.01" />
    </svg>
);

/* =========================================================
   UTILITAIRES
========================================================= */

const getErrorMessage = (error, fallback) => {
    return (
        error?.response?.data?.message ||
        error?.response?.data?.error ||
        error?.message ||
        fallback
    );
};

const getFirstName = (user) =>
    user?.first_name || user?.firstName || "";

const getLastName = (user) =>
    user?.last_name || user?.lastName || "";

const getInitials = (firstName, lastName) => {
    const first = firstName?.trim()?.charAt(0) || "";
    const last = lastName?.trim()?.charAt(0) || "";

    return `${first}${last}`.toUpperCase() || "U";
};

const getRoleLabel = (role) => {
    const roles = {
        EMPLOYEE: "Employé",
        MANAGER: "Manager",
        RESPONSABLE_ACHAT: "Responsable Achat",
        ADMIN: "Administrateur",
    };

    return roles[role] || role || "Utilisateur";
};

/* =========================================================
   PROFILE PAGE
========================================================= */

const Profile = () => {
    const {
        user,
        updateUser,
        refreshUser,
    } = useAuth();

    /* =====================================================
       INFORMATIONS PERSONNELLES
    ===================================================== */

    const [firstName, setFirstName] = useState(getFirstName(user));
    const [lastName, setLastName] = useState(getLastName(user));

    const [profileLoading, setProfileLoading] = useState(false);
    const [profileError, setProfileError] = useState("");
    const [profileSuccess, setProfileSuccess] = useState("");

    /* =====================================================
       MOT DE PASSE
    ===================================================== */

    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const [showCurrentPassword, setShowCurrentPassword] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const [passwordLoading, setPasswordLoading] = useState(false);
    const [passwordError, setPasswordError] = useState("");
    const [passwordSuccess, setPasswordSuccess] = useState("");

    /* =====================================================
       SYNCHRONISATION AVEC AUTH CONTEXT
    ===================================================== */

    useEffect(() => {
        setFirstName(getFirstName(user));
        setLastName(getLastName(user));
    }, [user]);

    /* =====================================================
       MODIFICATION DU PROFIL
    ===================================================== */

    const handleProfileSubmit = async (event) => {
        event.preventDefault();

        if (profileLoading) return;

        const normalizedFirstName = firstName.trim();
        const normalizedLastName = lastName.trim();

        if (!normalizedFirstName || !normalizedLastName) {
            setProfileError("Veuillez renseigner votre prénom et votre nom.");
            setProfileSuccess("");
            return;
        }

        if (
            normalizedFirstName.length > 100 ||
            normalizedLastName.length > 100
        ) {
            setProfileError("Le prénom et le nom ne doivent pas dépasser 100 caractères.");
            setProfileSuccess("");
            return;
        }

        setProfileError("");
        setProfileSuccess("");
        setProfileLoading(true);

        try {
            await authService.updateProfile({
                firstName: normalizedFirstName,
                lastName: normalizedLastName,
            });

            // Actualiser les informations depuis le backend.
            try {
                await refreshUser();
            } catch {
                // La modification est déjà enregistrée.
                // On actualise localement si le rechargement échoue.
                updateUser({
                    first_name: normalizedFirstName,
                    last_name: normalizedLastName,
                    firstName: normalizedFirstName,
                    lastName: normalizedLastName,
                });
            }

            setProfileSuccess("Vos informations personnelles ont été mises à jour.");
        } catch (error) {
            setProfileError(
                getErrorMessage(
                    error,
                    "Une erreur est survenue lors de la modification du profil."
                )
            );
        } finally {
            setProfileLoading(false);
        }
    };

    /* =====================================================
       MODIFICATION DU MOT DE PASSE
    ===================================================== */

    const handlePasswordSubmit = async (event) => {
        event.preventDefault();

        if (passwordLoading) return;

        setPasswordError("");
        setPasswordSuccess("");

        if (!currentPassword || !newPassword || !confirmPassword) {
            setPasswordError("Veuillez remplir tous les champs du mot de passe.");
            return;
        }

        if (newPassword.length < 8 || newPassword.length > 128) {
            setPasswordError("Le nouveau mot de passe doit contenir entre 8 et 128 caractères.");
            return;
        }

        if (
            !/[A-Z]/.test(newPassword) ||
            !/[a-z]/.test(newPassword) ||
            !/[0-9]/.test(newPassword)
        ) {
            setPasswordError(
                "Le nouveau mot de passe doit contenir une majuscule, une minuscule et un chiffre."
            );
            return;
        }

        if (newPassword !== confirmPassword) {
            setPasswordError("Les deux nouveaux mots de passe ne correspondent pas.");
            return;
        }

        if (currentPassword === newPassword) {
            setPasswordError("Le nouveau mot de passe doit être différent de l'ancien.");
            return;
        }

        setPasswordLoading(true);

        try {
            await authService.changePassword({
                currentPassword,
                newPassword,
                confirmPassword,
            });

            setCurrentPassword("");
            setNewPassword("");
            setConfirmPassword("");

            setShowCurrentPassword(false);
            setShowNewPassword(false);
            setShowConfirmPassword(false);

            setPasswordSuccess("Votre mot de passe a été modifié avec succès.");
        } catch (error) {
            setPasswordError(
                getErrorMessage(
                    error,
                    "Une erreur est survenue lors du changement de mot de passe."
                )
            );
        } finally {
            setPasswordLoading(false);
        }
    };

    /* =====================================================
       DONNÉES AFFICHÉES
    ===================================================== */

    const email = user?.email || "";
    const roleLabel = getRoleLabel(user?.role);
    const initials = getInitials(firstName, lastName);

    /* =====================================================
       RENDER
    ===================================================== */

    return (
        <main className="profile-page">

            {/* En-tête de page */}
            <header className="profile-page-header">
                <div>
                    <span className="profile-eyebrow">
                        PARAMÈTRES DU COMPTE
                    </span>

                    <h1>Mon profil</h1>

                    <p>
                        Consultez et gérez vos informations personnelles
                        et les paramètres de sécurité de votre compte.
                    </p>
                </div>
            </header>

            {/* Présentation utilisateur */}
            <section className="profile-identity-card">

                <div className="profile-avatar">
                    {initials}
                </div>

                <div className="profile-identity-info">
                    <h2>
                        {`${firstName} ${lastName}`.trim() || "Utilisateur"}
                    </h2>

                    <span>{email}</span>
                </div>

                <div className="profile-role">
                    <span className="profile-role-dot" />
                    {roleLabel}
                </div>

            </section>

            <div className="profile-content">

                {/* =================================================
                    INFORMATIONS PERSONNELLES
                ================================================= */}

                <section className="profile-card">

                    <div className="profile-card-header">

                        <div className="profile-card-icon profile-card-icon--orange">
                            <UserIcon />
                        </div>

                        <div>
                            <h2>Informations personnelles</h2>
                            <p>
                                Gérez les informations associées à votre compte.
                            </p>
                        </div>

                    </div>

                    <form
                        className="profile-form"
                        onSubmit={handleProfileSubmit}
                    >

                        {profileError && (
                            <div
                                className="profile-alert profile-alert--error"
                                role="alert"
                            >
                                <AlertIcon />
                                <span>{profileError}</span>
                            </div>
                        )}

                        {profileSuccess && (
                            <div
                                className="profile-alert profile-alert--success"
                                role="status"
                            >
                                <CheckIcon />
                                <span>{profileSuccess}</span>
                            </div>
                        )}

                        <div className="profile-fields-grid">

                            <div className="profile-field">
                                <label htmlFor="profile-first-name">
                                    Prénom
                                </label>

                                <input
                                    id="profile-first-name"
                                    name="firstName"
                                    type="text"
                                    value={firstName}
                                    onChange={(event) => {
                                        setFirstName(event.target.value);
                                        setProfileError("");
                                        setProfileSuccess("");
                                    }}
                                    placeholder="Votre prénom"
                                    maxLength={100}
                                    autoComplete="given-name"
                                    disabled={profileLoading}
                                    required
                                />
                            </div>

                            <div className="profile-field">
                                <label htmlFor="profile-last-name">
                                    Nom
                                </label>

                                <input
                                    id="profile-last-name"
                                    name="lastName"
                                    type="text"
                                    value={lastName}
                                    onChange={(event) => {
                                        setLastName(event.target.value);
                                        setProfileError("");
                                        setProfileSuccess("");
                                    }}
                                    placeholder="Votre nom"
                                    maxLength={100}
                                    autoComplete="family-name"
                                    disabled={profileLoading}
                                    required
                                />
                            </div>

                            <div className="profile-field profile-field--full">
                                <label htmlFor="profile-email">
                                    Adresse e-mail
                                </label>

                                <div className="profile-input-with-icon">
                                    <span className="profile-input-icon">
                                        <MailIcon />
                                    </span>

                                    <input
                                        id="profile-email"
                                        name="email"
                                        type="email"
                                        value={email}
                                        readOnly
                                        disabled
                                        aria-describedby="profile-email-help"
                                    />
                                </div>

                                <small id="profile-email-help">
                                    L'adresse e-mail ne peut pas être modifiée depuis cette page.
                                </small>
                            </div>

                        </div>

                        <div className="profile-form-footer">
                            <button
                                type="submit"
                                className="profile-primary-button"
                                disabled={profileLoading}
                            >
                                {profileLoading ? (
                                    <>
                                        <span className="profile-spinner" />
                                        Enregistrement...
                                    </>
                                ) : (
                                    "Enregistrer les modifications"
                                )}
                            </button>
                        </div>

                    </form>

                </section>

                {/* =================================================
                    SÉCURITÉ / MOT DE PASSE
                ================================================= */}

                <section className="profile-card">

                    <div className="profile-card-header">

                        <div className="profile-card-icon profile-card-icon--teal">
                            <ShieldIcon />
                        </div>

                        <div>
                            <h2>Sécurité du compte</h2>
                            <p>
                                Modifiez votre mot de passe pour protéger votre compte.
                            </p>
                        </div>

                    </div>

                    <form
                        className="profile-form"
                        onSubmit={handlePasswordSubmit}
                    >

                        {passwordError && (
                            <div
                                className="profile-alert profile-alert--error"
                                role="alert"
                            >
                                <AlertIcon />
                                <span>{passwordError}</span>
                            </div>
                        )}

                        {passwordSuccess && (
                            <div
                                className="profile-alert profile-alert--success"
                                role="status"
                            >
                                <CheckIcon />
                                <span>{passwordSuccess}</span>
                            </div>
                        )}

                        <div className="profile-fields-grid">

                            {/* Ancien mot de passe */}
                            <div className="profile-field profile-field--full">
                                <label htmlFor="profile-current-password">
                                    Mot de passe actuel
                                </label>

                                <div className="profile-input-with-icon">
                                    <span className="profile-input-icon">
                                        <LockIcon />
                                    </span>

                                    <input
                                        id="profile-current-password"
                                        name="currentPassword"
                                        type={showCurrentPassword ? "text" : "password"}
                                        value={currentPassword}
                                        onChange={(event) => {
                                            setCurrentPassword(event.target.value);
                                            setPasswordError("");
                                            setPasswordSuccess("");
                                        }}
                                        placeholder="Saisissez votre mot de passe actuel"
                                        autoComplete="current-password"
                                        disabled={passwordLoading}
                                        required
                                    />

                                    <button
                                        type="button"
                                        className="profile-password-toggle"
                                        onClick={() =>
                                            setShowCurrentPassword((value) => !value)
                                        }
                                        aria-label={
                                            showCurrentPassword
                                                ? "Masquer le mot de passe"
                                                : "Afficher le mot de passe"
                                        }
                                    >
                                        <EyeIcon visible={showCurrentPassword} />
                                    </button>
                                </div>
                            </div>

                            {/* Nouveau mot de passe */}
                            <div className="profile-field profile-field--full">
                                <label htmlFor="profile-new-password">
                                    Nouveau mot de passe
                                </label>

                                <div className="profile-input-with-icon">
                                    <span className="profile-input-icon">
                                        <LockIcon />
                                    </span>

                                    <input
                                        id="profile-new-password"
                                        name="newPassword"
                                        type={showNewPassword ? "text" : "password"}
                                        value={newPassword}
                                        onChange={(event) => {
                                            setNewPassword(event.target.value);
                                            setPasswordError("");
                                            setPasswordSuccess("");
                                        }}
                                        placeholder="Saisissez votre nouveau mot de passe"
                                        autoComplete="new-password"
                                        minLength={8}
                                        maxLength={128}
                                        disabled={passwordLoading}
                                        required
                                    />

                                    <button
                                        type="button"
                                        className="profile-password-toggle"
                                        onClick={() =>
                                            setShowNewPassword((value) => !value)
                                        }
                                        aria-label={
                                            showNewPassword
                                                ? "Masquer le mot de passe"
                                                : "Afficher le mot de passe"
                                        }
                                    >
                                        <EyeIcon visible={showNewPassword} />
                                    </button>
                                </div>

                                <small>
                                    8 à 128 caractères, avec au moins une majuscule,
                                    une minuscule et un chiffre.
                                </small>
                            </div>

                            {/* Confirmation */}
                            <div className="profile-field profile-field--full">
                                <label htmlFor="profile-confirm-password">
                                    Confirmer le nouveau mot de passe
                                </label>

                                <div className="profile-input-with-icon">
                                    <span className="profile-input-icon">
                                        <LockIcon />
                                    </span>

                                    <input
                                        id="profile-confirm-password"
                                        name="confirmPassword"
                                        type={showConfirmPassword ? "text" : "password"}
                                        value={confirmPassword}
                                        onChange={(event) => {
                                            setConfirmPassword(event.target.value);
                                            setPasswordError("");
                                            setPasswordSuccess("");
                                        }}
                                        placeholder="Confirmez votre nouveau mot de passe"
                                        autoComplete="new-password"
                                        disabled={passwordLoading}
                                        required
                                    />

                                    <button
                                        type="button"
                                        className="profile-password-toggle"
                                        onClick={() =>
                                            setShowConfirmPassword((value) => !value)
                                        }
                                        aria-label={
                                            showConfirmPassword
                                                ? "Masquer le mot de passe"
                                                : "Afficher le mot de passe"
                                        }
                                    >
                                        <EyeIcon visible={showConfirmPassword} />
                                    </button>
                                </div>
                            </div>

                        </div>

                        <div className="profile-form-footer">
                            <button
                                type="submit"
                                className="profile-primary-button"
                                disabled={passwordLoading}
                            >
                                {passwordLoading ? (
                                    <>
                                        <span className="profile-spinner" />
                                        Modification en cours...
                                    </>
                                ) : (
                                    "Modifier le mot de passe"
                                )}
                            </button>
                        </div>

                    </form>

                </section>

            </div>

            {/* Note de sécurité */}
            <div className="profile-security-note">
                <ShieldIcon />

                <div>
                    <strong>Protection de votre compte</strong>
                    <span>
                        Ne partagez jamais votre mot de passe avec une autre personne.
                    </span>
                </div>
            </div>

        </main>
    );
};

export default Profile;
