
import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import authService from "../../services/api/authService";
import "./ForgotPassword.css";

const ForgotPassword = () => {
    const navigate = useNavigate();

    const [email, setEmail] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState("");

    const handleSubmit = async (event) => {
        event.preventDefault();

        if (isSubmitting) return;

        const normalizedEmail = email.trim().toLowerCase();

        setError("");

        if (!normalizedEmail) {
            setError("Veuillez saisir votre adresse e-mail.");
            return;
        }

        // Vérification simple côté interface avant l'appel API.
        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailPattern.test(normalizedEmail)) {
            setError("Veuillez saisir une adresse e-mail valide.");
            return;
        }

        setIsSubmitting(true);

        try {
            const response = await authService.forgotPassword(
                normalizedEmail
            );

            navigate("/verify-reset-code", {
                replace: true,
                state: {
                    email: normalizedEmail,
                    expiresInSeconds: response.data?.expiresInSeconds,
                },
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

    const handleEmailChange = (event) => {
        setEmail(event.target.value);

        if (error) {
            setError("");
        }
    };

    return (
        <main className="forgot-password-page">
            <div className="forgot-password-layout">

                {/* =================================================
                    PANNEAU GAUCHE — PRÉSENTATION
                ================================================= */}

                <section
                    className="forgot-password-showcase"
                    aria-label="Présentation de HA ACHAT"
                >
                    <div className="showcase-top">
                        <Link
                            to="/login"
                            className="forgot-password-logo"
                            aria-label="HA ACHAT - Retour à la connexion"
                        >
                            <span className="forgot-password-logo-icon">
                                HA
                            </span>

                            <span className="forgot-password-logo-text">
                                <strong>HA ACHAT</strong>
                                <small>RESOURCE MANAGEMENT</small>
                            </span>
                        </Link>

                        <span className="showcase-version">
                            <span className="showcase-version-dot" />
                            ESPACE SÉCURISÉ
                        </span>
                    </div>

                    <div className="showcase-main">
                        <span className="showcase-kicker">
                            RÉCUPÉRATION DU COMPTE
                        </span>

                        <h1>
                            Votre espace de travail,
                            <span> toujours accessible.</span>
                        </h1>

                        <p className="showcase-description">
                            Vous avez oublié votre mot de passe ?
                            Suivez les étapes de vérification pour
                            retrouver votre accès en toute simplicité.
                        </p>

                        <div className="showcase-process">
                            <div className="process-item">
                                <span className="process-number">01</span>

                                <span className="process-content">
                                    <strong>Votre adresse e-mail</strong>
                                    <small>
                                        Indiquez l'adresse associée à votre compte.
                                    </small>
                                </span>

                                <span className="process-check" aria-hidden="true">
                                    <svg viewBox="0 0 24 24">
                                        <path d="m5 12 4 4L19 6" />
                                    </svg>
                                </span>
                            </div>

                            <div className="process-connector" />

                            <div className="process-item">
                                <span className="process-number">02</span>

                                <span className="process-content">
                                    <strong>Code de vérification</strong>
                                    <small>
                                        Recevez un code de sécurité par e-mail.
                                    </small>
                                </span>

                                <span className="process-check" aria-hidden="true">
                                    <svg viewBox="0 0 24 24">
                                        <path d="m5 12 4 4L19 6" />
                                    </svg>
                                </span>
                            </div>

                            <div className="process-connector" />

                            <div className="process-item">
                                <span className="process-number">03</span>

                                <span className="process-content">
                                    <strong>Nouveau mot de passe</strong>
                                    <small>
                                        Choisissez un nouveau mot de passe.
                                    </small>
                                </span>

                                <span className="process-check" aria-hidden="true">
                                    <svg viewBox="0 0 24 24">
                                        <path d="m5 12 4 4L19 6" />
                                    </svg>
                                </span>
                            </div>
                        </div>

                        <div className="showcase-security-card">
                            <div className="security-card-icon">
                                <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.7"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    aria-hidden="true"
                                >
                                    <rect x="4" y="10" width="16" height="11" rx="2" />
                                    <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                                    <path d="M12 14v3" />
                                </svg>
                            </div>

                            <div className="security-card-text">
                                <strong>Vos données sont protégées</strong>
                                <span>
                                    La procédure sécurise l'accès à votre compte.
                                </span>
                            </div>

                            <span className="security-card-indicator" />
                        </div>
                    </div>

                    <footer className="showcase-footer">
                        <span className="showcase-footer-line" />
                        <span>Hamadi Abid Resource Management</span>
                    </footer>

                    <div className="showcase-orb showcase-orb-one" aria-hidden="true" />
                    <div className="showcase-orb showcase-orb-two" aria-hidden="true" />
                </section>

                {/* =================================================
                    PANNEAU DROIT — FORMULAIRE
                ================================================= */}

                <section className="forgot-password-form-panel">
                    <div className="forgot-password-form-wrapper">

                        <div className="forgot-password-mobile-brand">
                            <span className="mobile-brand-icon">HA</span>

                            <span className="mobile-brand-text">
                                <strong>HA ACHAT</strong>
                                <small>RESOURCE MANAGEMENT</small>
                            </span>
                        </div>

                        <div className="form-heading">
                            <div className="form-icon">
                                <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.7"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    aria-hidden="true"
                                >
                                    <rect x="3" y="5" width="18" height="14" rx="2" />
                                    <path d="m3 7 9 6 9-6" />
                                    <path d="M16 3v4" />
                                </svg>
                            </div>

                            <span className="form-eyebrow">
                                ACCÈS À VOTRE COMPTE
                            </span>

                            <h2>Mot de passe oublié ?</h2>

                            <p>
                                Saisissez votre adresse e-mail professionnelle.
                                Nous vous enverrons un code de vérification
                                pour réinitialiser votre mot de passe.
                            </p>
                        </div>

                        <form
                            className="forgot-password-form"
                            onSubmit={handleSubmit}
                            noValidate
                        >
                            {error && (
                                <div
                                    id="forgot-email-error"
                                    className="forgot-password-message"
                                    role="alert"
                                    aria-live="assertive"
                                >
                                    <span className="message-icon">!</span>
                                    <span>{error}</span>
                                </div>
                            )}

                            <div className="forgot-password-field">
                                <label htmlFor="forgot-email">
                                    Adresse e-mail
                                </label>

                                <div className="forgot-password-input-wrapper">
                                    <svg
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.7"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        aria-hidden="true"
                                    >
                                        <rect x="3" y="5" width="18" height="14" rx="2" />
                                        <path d="m3 7 9 6 9-6" />
                                    </svg>

                                    <input
                                        id="forgot-email"
                                        name="email"
                                        type="email"
                                        value={email}
                                        onChange={handleEmailChange}
                                        placeholder="exemple@entreprise.com"
                                        autoComplete="email"
                                        autoCapitalize="none"
                                        spellCheck="false"
                                        required
                                        disabled={isSubmitting}
                                        aria-invalid={Boolean(error)}
                                        aria-describedby={
                                            error ? "forgot-email-error" : undefined
                                        }
                                    />
                                </div>

                                <span className="field-hint">
                                    Utilisez l'adresse e-mail liée à votre compte.
                                </span>
                            </div>

                            <button
                                type="submit"
                                className="forgot-password-submit"
                                disabled={isSubmitting}
                            >
                                {isSubmitting ? (
                                    <>
                                        <span className="forgot-password-spinner" />
                                        <span>Envoi en cours...</span>
                                    </>
                                ) : (
                                    <>
                                        <span>Envoyer le code de vérification</span>

                                        <svg
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="2"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            aria-hidden="true"
                                        >
                                            <path d="M5 12h14" />
                                            <path d="m12 5 7 7-7 7" />
                                        </svg>
                                    </>
                                )}
                            </button>
                        </form>

                        <div className="forgot-password-back">
                            <Link to="/login">
                                <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.8"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    aria-hidden="true"
                                >
                                    <path d="m15 18-6-6 6-6" />
                                    <path d="M9 12h12" />
                                </svg>

                                Retour à la connexion
                            </Link>
                        </div>

                        <div className="forgot-password-security">
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.7"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                            >
                                <rect x="4" y="10" width="16" height="11" rx="2" />
                                <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                            </svg>

                            <span>
                                Connexion protégée · Informations confidentielles
                            </span>
                        </div>
                    </div>

                    <footer className="forgot-password-footer">
                        © {new Date().getFullYear()} HA ACHAT.
                        Tous droits réservés.
                    </footer>
                </section>
            </div>
        </main>
    );
};

export default ForgotPassword;
