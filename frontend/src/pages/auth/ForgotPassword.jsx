
import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import authService from "../../services/api/authService";

import "./ForgotPassword.css";

const ForgotPassword = () => {
    const navigate = useNavigate();

    const [email, setEmail] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const handleSubmit = async (event) => {
        event.preventDefault();

        setError("");
        setSuccess("");

        const normalizedEmail = email.trim().toLowerCase();

        if (!normalizedEmail) {
            setError("Veuillez saisir votre adresse e-mail.");
            return;
        }

        setIsSubmitting(true);

        try {
            const response = await authService.forgotPassword(
                normalizedEmail
            );

            const message =
                response.message ||
                "Si un compte correspond à cette adresse e-mail, un code de vérification a été envoyé.";

            setSuccess(message);

            // Passage à l'écran de vérification avec l'e-mail
            navigate("/verify-reset-code", {
                state: {
                    email: normalizedEmail,
                    expiresInSeconds: response.data?.expiresInSeconds
                }
            });

        } catch (err) {
            setError(
                err.response?.data?.message ||
                err.message ||
                "Une erreur est survenue lors de l'envoi du code."
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="forgot-password-page">
            <div className="forgot-password-container">

                {/* Brand */}
                <div className="forgot-password-brand">
                    <h1>HA ACHAT</h1>
                    <p>Hamadi Abid Resource Management</p>
                </div>

                {/* Main card */}
                <div className="forgot-password-card">

                    <div className="forgot-password-icon">
                        <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <rect x="3" y="5" width="18" height="14" rx="2" />
                            <path d="m3 7 9 6 9-6" />
                            <path d="M16 3v4" />
                        </svg>
                    </div>

                    <div className="forgot-password-heading">
                        <h2>Mot de passe oublié ?</h2>

                        <p>
                            Pas d'inquiétude ! Saisissez votre adresse e-mail
                            professionnelle. Nous vous enverrons un code
                            de vérification pour réinitialiser votre mot de passe.
                        </p>
                    </div>

                    <form onSubmit={handleSubmit}>

                        {error && (
                            <div
                                className="forgot-password-message error"
                                role="alert"
                            >
                                <span className="message-icon">!</span>
                                <span>{error}</span>
                            </div>
                        )}

                        {success && (
                            <div
                                className="forgot-password-message success"
                                role="status"
                            >
                                <span className="message-icon">✓</span>
                                <span>{success}</span>
                            </div>
                        )}

                        <div className="forgot-password-field">
                            <label htmlFor="forgot-email">
                                Adresse e-mail
                            </label>

                            <input
                                id="forgot-email"
                                type="email"
                                value={email}
                                onChange={(event) => setEmail(event.target.value)}
                                placeholder="exemple@entreprise.com"
                                autoComplete="email"
                                required
                                disabled={isSubmitting}
                            />
                        </div>

                        <button
                            type="submit"
                            className="forgot-password-submit"
                            disabled={isSubmitting}
                        >
                            {isSubmitting ? (
                                <>
                                    <span className="forgot-password-spinner" />
                                    Envoi en cours...
                                </>
                            ) : (
                                "Envoyer le code de vérification"
                            )}
                        </button>

                    </form>

                    <div className="forgot-password-back">
                        <Link to="/login">
                            <span>←</span>
                            Retour à la connexion
                        </Link>
                    </div>

                </div>

                <p className="forgot-password-footer">
                    © {new Date().getFullYear()} HA ACHAT — Tous droits réservés.
                </p>

            </div>
        </div>
    );
};

export default ForgotPassword;
