
import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import authService from "../../services/api/authService";

import "./VerifyResetCode.css";

const VerifyResetCode = () => {
    const navigate = useNavigate();
    const location = useLocation();

    const email = location.state?.email || "";

    const [code, setCode] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isResending, setIsResending] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [remainingSeconds, setRemainingSeconds] = useState(
        location.state?.expiresInSeconds || 0
    );

    const inputRef = useRef(null);

    // Redirection si l'utilisateur arrive directement sans e-mail
    useEffect(() => {
        if (!email) {
            navigate("/forgot-password", { replace: true });
        }
    }, [email, navigate]);

    // Compte à rebours
    useEffect(() => {
        if (remainingSeconds <= 0) return;

        const timer = setInterval(() => {
            setRemainingSeconds((previous) =>
                previous > 0 ? previous - 1 : 0
            );
        }, 1000);

        return () => clearInterval(timer);
    }, [remainingSeconds > 0]);

    const formatTime = (seconds) => {
        const minutes = Math.floor(seconds / 60);
        const remaining = seconds % 60;

        return `${String(minutes).padStart(2, "0")}:${String(
            remaining
        ).padStart(2, "0")}`;
    };

    // Saisie du code : chiffres uniquement, maximum 6 caractères
    const handleCodeChange = (event) => {
        const value = event.target.value
            .replace(/\D/g, "")
            .slice(0, 6);

        setCode(value);
        setError("");
    };

    // Vérification du code
    const handleSubmit = async (event) => {
        event.preventDefault();

        setError("");
        setSuccess("");

        if (!/^\d{6}$/.test(code)) {
            setError("Veuillez saisir un code de vérification valide à 6 chiffres.");
            return;
        }

        setIsSubmitting(true);

        try {
            const response = await authService.verifyResetCode({
                email,
                code
            });

            const resetToken = response.data?.resetToken;

            if (!resetToken) {
                throw new Error(
                    "Le serveur n'a pas retourné le jeton de réinitialisation."
                );
            }

            setSuccess("Code vérifié avec succès.");

            navigate("/reset-password", {
                replace: true,
                state: {
                    resetToken,
                    email
                }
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

    // Renvoyer un nouveau code
    const handleResendCode = async () => {
        setError("");
        setSuccess("");
        setIsResending(true);

        try {
            const response = await authService.forgotPassword(email);

            setCode("");
            setRemainingSeconds(
                response.data?.expiresInSeconds || 0
            );

            setSuccess(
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
        <div className="verify-code-page">
            <div className="verify-code-container">

                {/* Brand */}
                <div className="verify-code-brand">
                    <h1>HA ACHAT</h1>
                    <p>Hamadi Abid Resource Management</p>
                </div>

                {/* Card */}
                <div className="verify-code-card">

                    <div className="verify-code-icon">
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
                            <path d="m16 11 2 2 4-4" />
                        </svg>
                    </div>

                    <div className="verify-code-heading">
                        <h2>Vérification de votre e-mail</h2>

                        <p>
                            Nous avons envoyé un code de vérification à
                            l'adresse suivante :
                        </p>

                        <div className="verify-code-email">
                            {email}
                        </div>

                        <p className="verify-code-instruction">
                            Saisissez le code à 6 chiffres pour continuer.
                        </p>
                    </div>

                    <form onSubmit={handleSubmit}>

                        {error && (
                            <div
                                className="verify-code-message error"
                                role="alert"
                            >
                                <span className="message-icon">!</span>
                                <span>{error}</span>
                            </div>
                        )}

                        {success && (
                            <div
                                className="verify-code-message success"
                                role="status"
                            >
                                <span className="message-icon">✓</span>
                                <span>{success}</span>
                            </div>
                        )}

                        <div className="verify-code-field">
                            <label htmlFor="verification-code">
                                Code de vérification
                            </label>

                            <input
                                ref={inputRef}
                                id="verification-code"
                                type="text"
                                inputMode="numeric"
                                autoComplete="one-time-code"
                                value={code}
                                onChange={handleCodeChange}
                                placeholder="000000"
                                maxLength={6}
                                required
                                disabled={isSubmitting}
                            />

                            <div className="verify-code-counter">
                                <span>{code.length}/6 chiffres</span>
                                {remainingSeconds > 0 && (
                                    <span>
                                        Expire dans :{" "}
                                        <strong>
                                            {formatTime(remainingSeconds)}
                                        </strong>
                                    </span>
                                )}
                            </div>
                        </div>

                        <button
                            type="submit"
                            className="verify-code-submit"
                            disabled={isSubmitting || code.length !== 6}
                        >
                            {isSubmitting ? (
                                <>
                                    <span className="verify-code-spinner" />
                                    Vérification en cours...
                                </>
                            ) : (
                                "Vérifier le code"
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
                            {isResending
                                ? "Envoi en cours..."
                                : "Renvoyer le code"}
                        </button>
                    </div>

                    <div className="verify-code-back">
                        <Link to="/forgot-password">
                            <span>←</span>
                            Modifier l'adresse e-mail
                        </Link>
                    </div>

                </div>

                <p className="verify-code-footer">
                    © {new Date().getFullYear()} HA ACHAT — Tous droits réservés.
                </p>

            </div>
        </div>
    );
};

export default VerifyResetCode;
