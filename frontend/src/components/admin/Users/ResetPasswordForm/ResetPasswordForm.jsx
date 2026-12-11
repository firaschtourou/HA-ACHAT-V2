import React, { useState } from "react";
import { FiKey, FiEye, FiEyeOff, FiLock } from "react-icons/fi";

import Modal from "../../../common/Modal/Modal";
import Loading from "../../../common/Loading/Loading";

import "./ResetPasswordForm.css";

const ResetPasswordForm = ({
    user,
    isSubmitting = false,
    onClose,
    onSubmit
}) => {
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmation, setShowConfirmation] = useState(false);
    const [error, setError] = useState("");

    const validatePassword = () => {
        if (!password || !confirmPassword) {
            return "Veuillez remplir les deux champs.";
        }

        if (password.length < 8) {
            return "Le mot de passe doit contenir au moins 8 caractères.";
        }

        if (!/[A-Z]/.test(password)) {
            return "Le mot de passe doit contenir une majuscule.";
        }

        if (!/[a-z]/.test(password)) {
            return "Le mot de passe doit contenir une minuscule.";
        }

        if (!/[0-9]/.test(password)) {
            return "Le mot de passe doit contenir un chiffre.";
        }

        if (password !== confirmPassword) {
            return "Les deux mots de passe ne correspondent pas.";
        }

        return "";
    };

    const handleSubmit = async (event) => {
        event.preventDefault();

        const validationError = validatePassword();

        if (validationError) {
            setError(validationError);
            return;
        }

        setError("");

        try {
            await onSubmit(password);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Impossible de réinitialiser le mot de passe."
            );
        }
    };

    return (
        <Modal
            isOpen={Boolean(user)}
            onClose={onClose}
            title="Réinitialiser le mot de passe"
            subtitle={`Modifier le mot de passe de ${user?.first_name || ""} ${user?.last_name || ""}`}
            size="small"
            closeOnOverlay={!isSubmitting}
            closeOnEscape={!isSubmitting}
            showCloseButton={!isSubmitting}
            footer={
                <div className="reset-password-footer">
                    <button
                        type="button"
                        className="reset-password-cancel"
                        onClick={onClose}
                        disabled={isSubmitting}
                    >
                        Annuler
                    </button>

                    <button
                        type="submit"
                        form="reset-password-form"
                        className="reset-password-submit"
                        disabled={isSubmitting}
                    >
                        {isSubmitting ? (
                            <Loading type="spinner" size="small" color="#ffffff" />
                        ) : (
                            <>
                                <FiKey />
                                Réinitialiser
                            </>
                        )}
                    </button>
                </div>
            }
        >
            <form
                id="reset-password-form"
                className="reset-password-form"
                onSubmit={handleSubmit}
            >
                <div className="reset-password-info">
                    <FiLock />
                    <p>
                        Le nouveau mot de passe doit contenir au moins
                        8 caractères, une majuscule, une minuscule
                        et un chiffre.
                    </p>
                </div>

                <div className="reset-password-field">
                    <label htmlFor="reset-password">
                        Nouveau mot de passe
                    </label>

                    <div className="reset-password-input-wrapper">
                        <input
                            id="reset-password"
                            type={showPassword ? "text" : "password"}
                            value={password}
                            onChange={(event) => {
                                setPassword(event.target.value);
                                setError("");
                            }}
                            placeholder="Saisir le nouveau mot de passe"
                            disabled={isSubmitting}
                            autoComplete="new-password"
                        />

                        <button
                            type="button"
                            onClick={() => setShowPassword((value) => !value)}
                            aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                        >
                            {showPassword ? <FiEyeOff /> : <FiEye />}
                        </button>
                    </div>
                </div>

                <div className="reset-password-field">
                    <label htmlFor="reset-password-confirm">
                        Confirmer le mot de passe
                    </label>

                    <div className="reset-password-input-wrapper">
                        <input
                            id="reset-password-confirm"
                            type={showConfirmation ? "text" : "password"}
                            value={confirmPassword}
                            onChange={(event) => {
                                setConfirmPassword(event.target.value);
                                setError("");
                            }}
                            placeholder="Confirmer le nouveau mot de passe"
                            disabled={isSubmitting}
                            autoComplete="new-password"
                        />

                        <button
                            type="button"
                            onClick={() => setShowConfirmation((value) => !value)}
                            aria-label={showConfirmation ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                        >
                            {showConfirmation ? <FiEyeOff /> : <FiEye />}
                        </button>
                    </div>
                </div>

                {error && (
                    <div className="reset-password-error" role="alert">
                        {error}
                    </div>
                )}
            </form>
        </Modal>
    );
};

export default ResetPasswordForm;
