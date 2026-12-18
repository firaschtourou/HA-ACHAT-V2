
import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import authService from "../../services/api/authService";
import "./VerifyResetCode.css";

const VerifyResetCode = () => {
    const navigate = useNavigate();
    const location = useLocation();

    const email = location.state?.email || "";
    const initialExpiresIn = Number(location.state?.expiresInSeconds) || 0;

    const [code, setCode] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isResending, setIsResending] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [remainingSeconds, setRemainingSeconds] = useState(initialExpiresIn);

    const inputRef = useRef(null);

    // Rediriger si l'utilisateur arrive sans adresse e-mail.
    useEffect(() => {
        if (!email) {
            navigate("/forgot-password", { replace: true });
        }
    }, [email, navigate]);

    // Compte à rebours : un seul intervalle actif.
    useEffect(() => {
        if (remainingSeconds <= 0) return undefined;

        const timer = window.setInterval(() => {
            setRemainingSeconds((previous) => Math.max(previous - 1, 0));
        }, 1000);

        return () => window.clearInterval(timer);
    }, [remainingSeconds > 0]);

    const formatTime = (seconds) => {
        const minutes = Math.floor(seconds / 60);
        const remaining = seconds % 60;

        return `${String(minutes).padStart(2, "0")}:${String(
            remaining
        ).padStart(2, "0")}`;
    };

    // Accepter uniquement les chiffres, avec un maximum de 6 caractères.
    const handleCodeChange = (event) => {
        const value = event.target.value.replace(/\D/g, "").slice(0, 6);

        setCode(value);
        setError("");
        setSuccess("");
    };

    // Vérifier le code reçu par e-mail.
    const handleSubmit = async (event) => {
        event.preventDefault();

        if (isSubmitting || isResending) return;

        setError("");
        setSuccess("");

        if (!/^\d{6}$/.test(code)) {
            setError(
                "Veuillez saisir un code de vérification valide à 6 chiffres."
            );
            inputRef.current?.focus();
            return;
        }

        setIsSubmitting(true);

        try {
            const response = await authService.verifyResetCode({
                email,
                code,
            });

            const resetToken = response.data?.resetToken;

            if (!resetToken) {
                throw new Error(
                    "Le serveur n'a pas retourné le jeton de réinitialisation."
                );
            }

            navigate("/reset-password", {
                replace: true,
                state: {
                    resetToken,
                    email,
                },
            });
        } catch (err) {
            setError(
                err.response?.data?.message ||
                err.message ||
                "Le code est incorrect ou a expiré."
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    // Demander un nouveau code.
    const handleResendCode = async () => {
        if (isResending || isSubmitting) return;

        setError("");
        setSuccess("");
        setIsResending(true);

        try {
            const response = await authService.forgotPassword(email);

            setCode("");
            setRemainingSeconds(
                Number(response.data?.expiresInSeconds) || 0
            );

            setSuccess(
                response.data?.message ||
                response.message ||
                "Si un compte correspond à cette adresse e-mail, un nouveau code a été envoyé."
            );

            inputRef.current?.focus();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                err.message ||
                "Impossible de renvoyer le code. Veuillez réessayer."
            );
        } finally {
            setIsResending(false);
        }
    };

    if (!email) {
        return null;
    }

    return (
        <main className="verify-code-page">
            <div className="verify-code-layout">

                {/* =================================================
                    PANNEAU GAUCHE — PRÉSENTATION
                ================================================= */}

                <section
                    className="verify-code-showcase"
                    aria-label="Étapes de récupération du compte"
                >
                    <div className="verify-showcase-top">
                        <Link
                            to="/login"
                            className="verify-code-logo"
                            aria-label="HA ACHAT - Retour à la connexion"
                        >
                            <span className="verify-code-logo-icon">
                                HA
                            </span>

                            <span className="verify-code-logo-text">
                                <strong>HA ACHAT</strong>
                                <small>RESOURCE MANAGEMENT</small>
                            </span>
                        </Link>

                        <span className="verify-showcase-status">
                            <span />
                            ESPACE SÉCURISÉ
                        </span>
                    </div>

                    <div className="verify-showcase-main">
                        <span className="verify-showcase-kicker">
                            RÉCUPÉRATION DU COMPTE
                        </span>

                        <h1>
                            Une dernière étape pour
                            <span> sécuriser votre compte.</span>
                        </h1>

                        <p className="verify-showcase-description">
                            Confirmez votre adresse e-mail grâce au code
                            reçu. Cette vérification protège votre compte
                            avant la création d'un nouveau mot de passe.
                        </p>

                        <div className="verify-showcase-process">

                            <div className="verify-process-item completed">
                                <span className="verify-process-number">
                                    <svg viewBox="0 0 24 24" aria-hidden="true">
                                        <path d="m5 12 4 4L19 6" />
                                    </svg>
                                </span>

                                <span className="verify-process-content">
                                    <strong>Adresse e-mail renseignée</strong>
                                    <small>
                                        Votre demande a été prise en compte.
                                    </small>
                                </span>

                                <span className="verify-process-check">✓</span>
                            </div>

                            <div className="verify-process-connector" />

                            <div className="verify-process-item active">
                                <span className="verify-process-number">02</span>

                                <span className="verify-process-content">
                                    <strong>Vérification du code</strong>
                                    <small>
                                        Confirmez votre adresse e-mail.
                                    </small>
                                </span>

                                <span className="verify-process-current">
                                    EN COURS
                                </span>
                            </div>

                            <div className="verify-process-connector" />

                            <div className="verify-process-item">
                                <span className="verify-process-number">03</span>

                                <span className="verify-process-content">
                                    <strong>Nouveau mot de passe</strong>
                                    <small>
                                        Choisissez un nouveau mot de passe.
                                    </small>
                                </span>
                            </div>

                        </div>

                        <div className="verify-showcase-security">
                            <span className="verify-showcase-security-icon">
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
                            </span>

                            <span>
                                <strong>Vérification sécurisée</strong>
                                <small>
                                    Ne partagez jamais votre code avec quelqu'un.
                                </small>
                            </span>

                            <i />
                        </div>
                    </div>

                    <footer className="verify-showcase-footer">
                        <span />
                        Hamadi Abid Resource Management
                    </footer>

                    <div
                        className="verify-showcase-orb verify-showcase-orb-one"
                        aria-hidden="true"
                    />
                    <div
                        className="verify-showcase-orb verify-showcase-orb-two"
                        aria-hidden="true"
                    />
                </section>

                {/* =================================================
                    PANNEAU DROIT — FORMULAIRE
                ================================================= */}

                <section className="verify-code-form-panel">
                    <div className="verify-code-form-wrapper">

                        <div className="verify-code-mobile-brand">
                            <span className="mobile-brand-icon">HA</span>

                            <span className="mobile-brand-text">
                                <strong>HA ACHAT</strong>
                                <small>RESOURCE MANAGEMENT</small>
                            </span>
                        </div>

                        <div className="verify-code-form-header">

                            <div className="verify-code-icon">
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
                                    <path d="m16 11 2 2 4-4" />
                                </svg>
                            </div>

                            <span className="verify-code-section-label">
                                ÉTAPE 02 — VÉRIFICATION
                            </span>

                            <h2>Vérifiez votre e-mail</h2>

                            <p>
                                Nous avons envoyé un code de vérification
                                à l'adresse e-mail suivante :
                            </p>

                            <div className="verify-code-email">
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

                                <span>{email}</span>
                            </div>

                            <p className="verify-code-instruction">
                                Saisissez le code à 6 chiffres pour continuer.
                            </p>
                        </div>

                        <form
                            className="verify-code-form"
                            onSubmit={handleSubmit}
                            noValidate
                        >
                            {error && (
                                <div
                                    className="verify-code-message error"
                                    role="alert"
                                    aria-live="assertive"
                                >
                                    <span className="message-icon">!</span>
                                    <span>{error}</span>
                                </div>
                            )}

                            {success && (
                                <div
                                    className="verify-code-message success"
                                    role="status"
                                    aria-live="polite"
                                >
                                    <span className="message-icon">✓</span>
                                    <span>{success}</span>
                                </div>
                            )}

                            <div className="verify-code-field">
                                <div className="verify-code-label-row">
                                    <label htmlFor="verification-code">
                                        Code de vérification
                                    </label>

                                    <span className="verify-code-digit-count">
                                        {code.length}/6 chiffres
                                    </span>
                                </div>

                                <input
                                    ref={inputRef}
                                    id="verification-code"
                                    name="verificationCode"
                                    type="text"
                                    inputMode="numeric"
                                    autoComplete="one-time-code"
                                    pattern="[0-9]{6}"
                                    value={code}
                                    onChange={handleCodeChange}
                                    placeholder="000000"
                                    maxLength={6}
                                    required
                                    disabled={isSubmitting || isResending}
                                    aria-label="Code de vérification à six chiffres"
                                    aria-invalid={Boolean(error)}
                                    aria-describedby="verify-code-counter"
                                />

                                <div
                                    className="verify-code-counter"
                                    id="verify-code-counter"
                                >
                                    {remainingSeconds > 0 ? (
                                        <>
                                            <span>Validité du code</span>

                                            <strong>
                                                <svg
                                                    viewBox="0 0 24 24"
                                                    aria-hidden="true"
                                                >
                                                    <circle cx="12" cy="12" r="9" />
                                                    <path d="M12 7v5l3 2" />
                                                </svg>

                                                {formatTime(remainingSeconds)}
                                            </strong>
                                        </>
                                    ) : (
                                        <>
                                            <span>
                                                Le code a peut-être expiré.
                                            </span>

                                            <strong className="expired">
                                                Expiré
                                            </strong>
                                        </>
                                    )}
                                </div>
                            </div>

                            <button
                                type="submit"
                                className="verify-code-submit"
                                disabled={
                                    isSubmitting ||
                                    isResending ||
                                    code.length !== 6
                                }
                            >
                                {isSubmitting ? (
                                    <>
                                        <span className="verify-code-spinner" />
                                        Vérification en cours...
                                    </>
                                ) : (
                                    <>
                                        <span>Vérifier le code</span>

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

                        <div className="verify-code-resend">
                            <p>Vous n'avez pas reçu le code ?</p>

                            <button
                                type="button"
                                onClick={handleResendCode}
                                disabled={isResending || isSubmitting}
                            >
                                {isResending ? (
                                    <>
                                        <span className="verify-resend-spinner" />
                                        Envoi en cours...
                                    </>
                                ) : (
                                    "Renvoyer le code"
                                )}
                            </button>
                        </div>

                        <div className="verify-code-back">
                            <Link to="/forgot-password">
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

                                Modifier l'adresse e-mail
                            </Link>
                        </div>

                        <div className="verify-code-security">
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
                                Ne partagez jamais votre code de vérification.
                            </span>
                        </div>
                    </div>

                    <footer className="verify-code-footer">
                        © {new Date().getFullYear()} HA ACHAT.
                        Tous droits réservés.
                    </footer>
                </section>
            </div>
        </main>
    );
};

export default VerifyResetCode;
