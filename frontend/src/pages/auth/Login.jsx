import React, { useState } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import useAuth from "../../hooks/useAuth";

import "./Login.css";

const Login = () => {
    const navigate = useNavigate();
    const { login } = useAuth();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState("");
    const location = useLocation();

    const resetSuccess = location.state?.passwordResetSuccess;

    const handleSubmit = async (event) => {
        event.preventDefault();

        setError("");
        setIsSubmitting(true);

        try {
            const user = await login({
                email: email.trim(),
                password
            });

            const roleRoutes = {
                EMPLOYEE: "/employee/dashboard",
                MANAGER: "/manager/dashboard",
                RESPONSABLE_ACHAT: "/purchase/dashboard",
                ADMIN: "/admin/dashboard"
            };

            const destination = roleRoutes[user.role];

            if (!destination) {
                setError("Votre rôle utilisateur n'est pas reconnu.");
                return;
            }

            navigate(destination, { replace: true });

        } catch (error) {
            setError(
                error.response?.data?.message ||
                error.message ||
                "Une erreur est survenue lors de la connexion."
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="login-page">
            <div className="login-container">

                <div className="login-brand">
                    <h1>HA ACHAT</h1>
                    <p>Hamadi Abid Resource Management</p>
                </div>

                <div className="login-card">
                    <h2>Bienvenue</h2>

                    <p className="login-subtitle">
                        Connectez-vous à votre espace de travail.
                    </p>

                    <form onSubmit={handleSubmit}>

                        {resetSuccess && (
                            <div className="login-success" role="status">
                                Votre mot de passe a été réinitialisé avec succès.
                                Vous pouvez maintenant vous connecter.
                            </div>
                        )}

                        {error && (
                            <div className="login-error" role="alert">
                                {error}
                            </div>
                        )}

                        <div className="login-field">
                            <label htmlFor="email">
                                Adresse e-mail
                            </label>

                            <input
                                id="email"
                                type="email"
                                value={email}
                                onChange={(event) => setEmail(event.target.value)}
                                placeholder="exemple@entreprise.com"
                                autoComplete="email"
                                required
                                disabled={isSubmitting}
                            />
                        </div>

                        <div className="login-field">
                            <label htmlFor="password">
                                Mot de passe
                            </label>

                            <div className="password-input-wrapper">
                                <input
                                    id="password"
                                    type={showPassword ? "text" : "password"}
                                    value={password}
                                    onChange={(event) => setPassword(event.target.value)}
                                    placeholder="Votre mot de passe"
                                    autoComplete="current-password"
                                    required
                                    disabled={isSubmitting}
                                />

                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    disabled={isSubmitting}
                                >
                                    {showPassword ? "Masquer" : "Afficher"}
                                </button>
                            </div>
                        </div>

                        <div className="login-options">
                            <Link to="/forgot-password">
                                Mot de passe oublié ?
                            </Link>
                        </div>

                        <button
                            type="submit"
                            className="login-submit"
                            disabled={isSubmitting}
                        >
                            {isSubmitting
                                ? "Connexion en cours..."
                                : "Se connecter"}
                        </button>

                    </form>
                </div>

                <p className="login-footer">
                    © {new Date().getFullYear()} HA ACHAT — Tous droits réservés.
                </p>

            </div>
        </div>
    );
};

export default Login;
