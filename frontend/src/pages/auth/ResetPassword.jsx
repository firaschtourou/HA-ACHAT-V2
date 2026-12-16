
import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import authService from "../../services/api/authService";

import "./ResetPassword.css";

const ResetPassword = () => {
    const navigate = useNavigate();
    const location = useLocation();

    const resetToken = location.state?.resetToken;
    const email = location.state?.email || "";

    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState("");

    // Redirection si aucun resetToken n'est disponible
    useEffect(() => {
        if (!resetToken) {
            navigate("/forgot-password", { replace: true });
        }
    }, [resetToken, navigate]);

    // Vérification des règles du mot de passe
    const passwordRules = useMemo(() => ({
        minLength: newPassword.length >= 8,
        uppercase: /[A-Z]/.test(newPassword),
        lowercase: /[a-z]/.test(newPassword),
        number: /\d/.test(newPassword)
    }), [newPassword]);

    const isPasswordValid = Object.values(passwordRules).every(Boolean);

    const passwordsMatch =
        confirmPassword.length > 0 &&
        newPassword === confirmPassword;

    const handleSubmit = async (event) => {
        event.preventDefault();

        setError("");

        if (!isPasswordValid) {
            setError(
                "Votre mot de passe ne respecte pas toutes les règles de sécurité."
            );
            return;
        }

        if (newPassword !== confirmPassword) {
            setError("Les deux mots de passe ne correspondent pas.");
            return;
        }

        setIsSubmitting(true);

        try {
            await authService.resetPassword({
                resetToken,
                newPassword,
                confirmPassword
            });

            // Retour à la connexion après succès
            navigate("/login", {
                replace: true,
                state: {
                    passwordResetSuccess: true,
                    email
                }
            });

        } catch (err) {
            setError(
                err.response?.data?.message ||
                err.message ||
                "Une erreur est survenue lors de la réinitialisation du mot de passe."
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    if (!resetToken) {
        return null;
    }

    const renderRule = (isValid, label) => (
        <div
            className={`reset-password-rule ${isValid ? "valid" : ""}`}
            key={label}
        >
            <span className="reset-password-rule-icon">
                {isValid ? "✓" : "○"}
            </span>
            <span>{label}</span>
        </div>
    );

    return (
        <div className="reset-password-page">
            <div className="reset-password-container">

                {/* Brand */}
                <div className="reset-password-brand">
                    <h1>HA ACHAT</h1>
                    <p>Hamadi Abid Resource Management</p>
                </div>

                {/* Main card */}
                <div className="reset-password-card">

                    <div className="reset-password-icon">
                        <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <rect x="4" y="10" width="16" height="11" rx="2" />
                            <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                            <path d="M12 14v3" />
                        </svg>
                    </div>

                    <div className="reset-password-heading">
                        <h2>Nouveau mot de passe</h2>

                        <p>
                            Choisissez un nouveau mot de passe sécurisé
                            pour accéder à votre espace HA ACHAT.
                        </p>

                        {email && (
                            <div className="reset-password-email">
                                {email}
                            </div>
                        )}
                    </div>

                    <form onSubmit={handleSubmit}>

                        {error && (
                            <div
                                className="reset-password-message error"
                                role="alert"
                            >
                                <span className="message-icon">!</span>
                                <span>{error}</span>
                            </div>
                        )}

                        {/* New password */}
                        <div className="reset-password-field">
                            <label htmlFor="new-password">
                                Nouveau mot de passe
                            </label>

                            <div className="reset-password-input-wrapper">
                                <input
                                    id="new-password"
                                    type={showPassword ? "text" : "password"}
                                    value={newPassword}
                                    onChange={(event) => {
                                        setNewPassword(event.target.value);
                                        setError("");
                                    }}
                                    placeholder="Saisissez votre nouveau mot de passe"
                                    autoComplete="new-password"
                                    required
                                    disabled={isSubmitting}
                                />

                                <button
                                    type="button"
                                    className="reset-password-toggle"
                                    onClick={() =>
                                        setShowPassword((previous) => !previous)
                                    }
                                    disabled={isSubmitting}
                                    aria-label={
                                        showPassword
                                            ? "Masquer le mot de passe"
                                            : "Afficher le mot de passe"
                                    }
                                >
                                    {showPassword ? "Masquer" : "Afficher"}
                                </button>
                            </div>
                        </div>

                        {/* Password rules */}
                        <div className="reset-password-rules">
                            <p className="reset-password-rules-title">
                                Votre mot de passe doit contenir :
                            </p>

                            {renderRule(
                                passwordRules.minLength,
                                "Au moins 8 caractères"
                            )}

                            {renderRule(
                                passwordRules.uppercase,
                                "Au moins une lettre majuscule"
                            )}

                            {renderRule(
                                passwordRules.lowercase,
                                "Au moins une lettre minuscule"
                            )}

                            {renderRule(
                                passwordRules.number,
                                "Au moins un chiffre"
                            )}
                        </div>

                        {/* Confirm password */}
                        <div className="reset-password-field confirm-field">
                            <label htmlFor="confirm-password">
                                Confirmer le nouveau mot de passe
                            </label>

                            <div className="reset-password-input-wrapper">
                                <input
                                    id="confirm-password"
                                    type={
                                        showConfirmPassword
                                            ? "text"
                                            : "password"
                                    }
                                    value={confirmPassword}
                                    onChange={(event) => {
                                        setConfirmPassword(event.target.value);
                                        setError("");
                                    }}
                                    placeholder="Confirmez votre mot de passe"
                                    autoComplete="new-password"
                                    required
                                    disabled={isSubmitting}
                                />

                                <button
                                    type="button"
                                    className="reset-password-toggle"
                                    onClick={() =>
                                        setShowConfirmPassword(
                                            (previous) => !previous
                                        )
                                    }
                                    disabled={isSubmitting}
                                    aria-label={
                                        showConfirmPassword
                                            ? "Masquer la confirmation"
                                            : "Afficher la confirmation"
                                    }
                                >
                                    {showConfirmPassword
                                        ? "Masquer"
                                        : "Afficher"}
                                </button>
                            </div>

                            {confirmPassword && (
                                <div
                                    className={`reset-password-match ${
                                        passwordsMatch ? "valid" : "invalid"
                                    }`}
                                >
                                    {passwordsMatch
                                        ? "✓ Les mots de passe correspondent."
                                        : "✕ Les mots de passe ne correspondent pas."}
                                </div>
                            )}
                        </div>

                        <button
                            type="submit"
                            className="reset-password-submit"
                            disabled={
                                isSubmitting ||
                                !isPasswordValid ||
                                !passwordsMatch
                            }
                        >
                            {isSubmitting ? (
                                <>
                                    <span className="reset-password-spinner" />
                                    Réinitialisation en cours...
                                </>
                            ) : (
                                "Enregistrer le nouveau mot de passe"
                            )}
                        </button>

                    </form>

                    <div className="reset-password-back">
                        <Link to="/login">
                            <span>←</span>
                            Retour à la connexion
                        </Link>
                    </div>

                </div>

                <p className="reset-password-footer">
                    © {new Date().getFullYear()} HA ACHAT — Tous droits réservés.
                </p>

            </div>
        </div>
    );
};

export default ResetPassword;
