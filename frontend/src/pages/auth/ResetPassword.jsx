
import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import authService from "../../services/api/authService";
import "./ResetPassword.css";

/* =========================================================
   ICÔNES SVG
========================================================= */

const LockIcon = () => (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect
            x="4"
            y="10"
            width="16"
            height="11"
            rx="2.5"
            stroke="currentColor"
            strokeWidth="1.7"
        />
        <path
            d="M8 10V7a4 4 0 1 1 8 0v3"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
        />
        <path
            d="M12 14.5v2"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
        />
    </svg>
);

const EyeIcon = ({ visible }) => (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        {visible ? (
            <>
                <path
                    d="M3 3l18 18"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                />
                <path
                    d="M10.6 10.7a2 2 0 0 0 2.7 2.7"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                />
                <path
                    d="M9.9 5.2A10.8 10.8 0 0 1 12 5c5.2 0 8.7 4.2 9.7 6-.4.8-1.3 2.1-2.7 3.3M6.2 6.2C4.3 7.4 3 9.2 2.3 11c1 1.8 4.5 6 9.7 6 1 0 2-.2 2.9-.5"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                />
            </>
        ) : (
            <>
                <path
                    d="M2.3 12S5.8 5.5 12 5.5 21.7 12 21.7 12 18.2 18.5 12 18.5 2.3 12 2.3 12Z"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinejoin="round"
                />
                <circle
                    cx="12"
                    cy="12"
                    r="3"
                    stroke="currentColor"
                    strokeWidth="1.7"
                />
            </>
        )}
    </svg>
);

const CheckIcon = () => (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
            d="m5 12.5 4.2 4.2L19 7"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </svg>
);

const AlertIcon = () => (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle
            cx="12"
            cy="12"
            r="9"
            stroke="currentColor"
            strokeWidth="1.8"
        />
        <path
            d="M12 7.5v5.2M12 16.3v.2"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
        />
    </svg>
);

const ArrowLeftIcon = () => (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
            d="M19 12H5m0 0 6 6m-6-6 6-6"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </svg>
);

/* =========================================================
   PAGE RESET PASSWORD
========================================================= */

const ResetPassword = () => {
    const location = useLocation();
    const navigate = useNavigate();

    const resetToken = location.state?.resetToken;
    const email = location.state?.email || "";

    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    /* -----------------------------------------------------
       Vérification du token
    ----------------------------------------------------- */

    useEffect(() => {
        if (!resetToken) {
            navigate("/forgot-password", { replace: true });
        }
    }, [resetToken, navigate]);

    /* -----------------------------------------------------
       Règles de validation
    ----------------------------------------------------- */

    const passwordRules = useMemo(
        () => ({
            minLength: newPassword.length >= 8,
            uppercase: /[A-Z]/.test(newPassword),
            lowercase: /[a-z]/.test(newPassword),
            number: /\d/.test(newPassword),
        }),
        [newPassword]
    );

    const isPasswordValid = Object.values(passwordRules).every(Boolean);

    const passwordsMatch =
        confirmPassword.length > 0 &&
        newPassword === confirmPassword;

    const passwordsDoNotMatch =
        confirmPassword.length > 0 &&
        newPassword !== confirmPassword;

    const canSubmit =
        isPasswordValid &&
        passwordsMatch &&
        !loading;

    /* -----------------------------------------------------
       Soumission du formulaire
    ----------------------------------------------------- */

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError("");

        if (!resetToken) {
            setError(
                "Votre session de réinitialisation est invalide. Veuillez recommencer."
            );
            return;
        }

        if (!isPasswordValid) {
            setError(
                "Votre mot de passe ne respecte pas toutes les exigences de sécurité."
            );
            return;
        }

        if (newPassword !== confirmPassword) {
            setError("Les deux mots de passe ne correspondent pas.");
            return;
        }

        try {
            setLoading(true);

            await authService.resetPassword({
                resetToken,
                newPassword,
                confirmPassword,
            });

            navigate("/login", {
                replace: true,
                state: {
                    passwordResetSuccess: true,
                    email,
                },
            });
        } catch (err) {
            setError(
                err.response?.data?.message ||
                err.message ||
                "Une erreur est survenue lors de la réinitialisation du mot de passe."
            );
        } finally {
            setLoading(false);
        }
    };

    const handlePasswordChange = (event) => {
        setNewPassword(event.target.value);
        setError("");
    };

    const handleConfirmPasswordChange = (event) => {
        setConfirmPassword(event.target.value);
        setError("");
    };

    if (!resetToken) {
        return null;
    }

    return (
        <main className="reset-password-page">
            <div className="reset-password-layout">

                {/* =========================================
                    PANNEAU DE PRÉSENTATION
                ========================================= */}

                <section className="reset-password-showcase">
                    <div className="reset-password-showcase-content">

                        <Link to="/login" className="reset-password-logo">
                            <span className="reset-password-logo-icon">
                                <LockIcon />
                            </span>

                            <span className="reset-password-logo-text">
                                <strong>HA ACHAT</strong>
                                <small>RESOURCE MANAGEMENT</small>
                            </span>
                        </Link>

                        <div className="reset-password-showcase-main">
                            <span className="reset-password-eyebrow">
                                SÉCURITÉ DE VOTRE COMPTE
                            </span>

                            <h1>
                                Protégez votre compte avec
                                <span> un nouveau mot de passe.</span>
                            </h1>

                            <p>
                                Choisissez un mot de passe robuste pour sécuriser
                                votre espace de gestion des ressources et protéger
                                vos informations.
                            </p>

                            <div className="reset-password-steps">

                                <div className="reset-password-step completed">
                                    <span className="reset-password-step-number">
                                        <CheckIcon />
                                    </span>

                                    <div>
                                        <strong>Adresse vérifiée</strong>
                                        <small>
                                            Votre adresse e-mail a été vérifiée.
                                        </small>
                                    </div>
                                </div>

                                <div className="reset-password-step completed">
                                    <span className="reset-password-step-number">
                                        <CheckIcon />
                                    </span>

                                    <div>
                                        <strong>Code confirmé</strong>
                                        <small>
                                            Votre code de sécurité est validé.
                                        </small>
                                    </div>
                                </div>

                                <div className="reset-password-step active">
                                    <span className="reset-password-step-number">
                                        3
                                    </span>

                                    <div>
                                        <strong>Nouveau mot de passe</strong>
                                        <small>
                                            Définissez vos nouveaux identifiants.
                                        </small>
                                    </div>
                                </div>

                            </div>
                        </div>

                        <div className="reset-password-showcase-footer">
                            <span className="reset-password-footer-dot" />
                            Votre sécurité est notre priorité.
                        </div>
                    </div>

                    <div className="reset-password-decoration reset-decoration-one" />
                    <div className="reset-password-decoration reset-decoration-two" />

                    <div className="reset-password-floating-card">
                        <span className="reset-password-floating-icon">
                            <LockIcon />
                        </span>

                        <div>
                            <strong>Protection renforcée</strong>
                            <small>Compte sécurisé</small>
                        </div>

                        <span className="reset-password-floating-status">
                            <CheckIcon />
                        </span>
                    </div>
                </section>

                {/* =========================================
                    PANNEAU DU FORMULAIRE
                ========================================= */}

                <section className="reset-password-form-panel">
                    <div className="reset-password-form-wrapper">

                        <div className="reset-password-mobile-brand">
                            <span className="reset-password-mobile-brand-icon">
                                <LockIcon />
                            </span>

                            <span>
                                <strong>HA ACHAT</strong>
                                <small>RESOURCE MANAGEMENT</small>
                            </span>
                        </div>

                        <header className="reset-password-form-header">
                            <span className="reset-password-section-label">
                                DERNIÈRE ÉTAPE
                            </span>

                            <div className="reset-password-icon">
                                <LockIcon />
                            </div>

                            <h2>Créer un nouveau mot de passe</h2>

                            <p>
                                Votre code a été vérifié. Vous pouvez maintenant
                                choisir un nouveau mot de passe pour votre compte.
                            </p>

                            {email && (
                                <div className="reset-password-email">
                                    <span className="reset-password-email-dot" />
                                    <span>{email}</span>
                                </div>
                            )}
                        </header>

                        <form
                            className="reset-password-form"
                            onSubmit={handleSubmit}
                            noValidate
                        >
                            {/* Nouveau mot de passe */}

                            <div className="reset-password-field">
                                <label htmlFor="newPassword">
                                    Nouveau mot de passe
                                </label>

                                <div className="reset-password-input-wrapper">
                                    <span className="reset-password-input-icon">
                                        <LockIcon />
                                    </span>

                                    <input
                                        id="newPassword"
                                        name="newPassword"
                                        type={showPassword ? "text" : "password"}
                                        placeholder="Saisissez votre nouveau mot de passe"
                                        value={newPassword}
                                        onChange={handlePasswordChange}
                                        autoComplete="new-password"
                                        disabled={loading}
                                        required
                                        aria-invalid={Boolean(error)}
                                    />

                                    <button
                                        type="button"
                                        className="reset-password-toggle"
                                        onClick={() =>
                                            setShowPassword((prev) => !prev)
                                        }
                                        disabled={loading}
                                        aria-label={
                                            showPassword
                                                ? "Masquer le mot de passe"
                                                : "Afficher le mot de passe"
                                        }
                                        aria-pressed={showPassword}
                                    >
                                        <EyeIcon visible={showPassword} />
                                    </button>
                                </div>
                            </div>

                            {/* Règles de sécurité */}

                            <div className="reset-password-rules">
                                <p className="reset-password-rules-title">
                                    Exigences de sécurité
                                </p>

                                <div
                                    className={`reset-password-rule ${
                                        passwordRules.minLength ? "valid" : ""
                                    }`}
                                >
                                    <span className="reset-password-rule-icon">
                                        {passwordRules.minLength ? (
                                            <CheckIcon />
                                        ) : (
                                            "○"
                                        )}
                                    </span>
                                    Au moins 8 caractères
                                </div>

                                <div
                                    className={`reset-password-rule ${
                                        passwordRules.uppercase ? "valid" : ""
                                    }`}
                                >
                                    <span className="reset-password-rule-icon">
                                        {passwordRules.uppercase ? (
                                            <CheckIcon />
                                        ) : (
                                            "○"
                                        )}
                                    </span>
                                    Une lettre majuscule
                                </div>

                                <div
                                    className={`reset-password-rule ${
                                        passwordRules.lowercase ? "valid" : ""
                                    }`}
                                >
                                    <span className="reset-password-rule-icon">
                                        {passwordRules.lowercase ? (
                                            <CheckIcon />
                                        ) : (
                                            "○"
                                        )}
                                    </span>
                                    Une lettre minuscule
                                </div>

                                <div
                                    className={`reset-password-rule ${
                                        passwordRules.number ? "valid" : ""
                                    }`}
                                >
                                    <span className="reset-password-rule-icon">
                                        {passwordRules.number ? (
                                            <CheckIcon />
                                        ) : (
                                            "○"
                                        )}
                                    </span>
                                    Au moins un chiffre
                                </div>
                            </div>

                            {/* Confirmation du mot de passe */}

                            <div className="reset-password-field">
                                <label htmlFor="confirmPassword">
                                    Confirmer le mot de passe
                                </label>

                                <div className="reset-password-input-wrapper">
                                    <span className="reset-password-input-icon">
                                        <LockIcon />
                                    </span>

                                    <input
                                        id="confirmPassword"
                                        name="confirmPassword"
                                        type={
                                            showConfirmPassword
                                                ? "text"
                                                : "password"
                                        }
                                        placeholder="Confirmez votre nouveau mot de passe"
                                        value={confirmPassword}
                                        onChange={handleConfirmPasswordChange}
                                        autoComplete="new-password"
                                        disabled={loading}
                                        required
                                        aria-invalid={passwordsDoNotMatch}
                                    />

                                    <button
                                        type="button"
                                        className="reset-password-toggle"
                                        onClick={() =>
                                            setShowConfirmPassword((prev) => !prev)
                                        }
                                        disabled={loading}
                                        aria-label={
                                            showConfirmPassword
                                                ? "Masquer la confirmation"
                                                : "Afficher la confirmation"
                                        }
                                        aria-pressed={showConfirmPassword}
                                    >
                                        <EyeIcon visible={showConfirmPassword} />
                                    </button>
                                </div>

                                {passwordsMatch && (
                                    <p className="reset-password-match valid">
                                        <CheckIcon />
                                        Les mots de passe correspondent.
                                    </p>
                                )}

                                {passwordsDoNotMatch && (
                                    <p className="reset-password-match invalid">
                                        <AlertIcon />
                                        Les mots de passe ne correspondent pas.
                                    </p>
                                )}
                            </div>

                            {/* Message d'erreur */}

                            {error && (
                                <div
                                    className="reset-password-message error"
                                    role="alert"
                                    aria-live="polite"
                                >
                                    <span className="message-icon">
                                        <AlertIcon />
                                    </span>

                                    <span>{error}</span>
                                </div>
                            )}

                            {/* Bouton de validation */}

                            <button
                                type="submit"
                                className="reset-password-submit"
                                disabled={!canSubmit}
                            >
                                {loading ? (
                                    <>
                                        <span className="reset-password-spinner" />
                                        Réinitialisation en cours...
                                    </>
                                ) : (
                                    <>
                                        Réinitialiser mon mot de passe
                                        <span className="reset-password-submit-arrow">
                                            →
                                        </span>
                                    </>
                                )}
                            </button>
                        </form>

                        <div className="reset-password-back">
                            <Link to="/login">
                                <ArrowLeftIcon />
                                Retour à la connexion
                            </Link>
                        </div>

                        <div className="reset-password-security">
                            <LockIcon />
                            <span>
                                Vos informations sont protégées et sécurisées.
                            </span>
                        </div>

                        <p className="reset-password-footer">
                            © {new Date().getFullYear()} HA ACHAT — Hamadi Abid
                            Resource Management
                        </p>
                    </div>
                </section>
            </div>
        </main>
    );
};

export default ResetPassword;
