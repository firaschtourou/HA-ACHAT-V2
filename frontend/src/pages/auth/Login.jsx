
import React, { useState } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import useAuth from "../../hooks/useAuth";

import "./Login.css";

/* =========================================================
   ICÔNES SVG
========================================================= */

const BrandIcon = () => (
    <span className="login-brand-icon" aria-hidden="true">
        <span />
        <span />
        <span />
    </span>
);

const EmailIcon = () => (
    <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m3 7 9 6 9-6" />
    </svg>
);

const LockIcon = () => (
    <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="4" y="10" width="16" height="11" rx="2" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
        <path d="M12 14v3" />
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

const ArrowIcon = () => (
    <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 12h14M13 6l6 6-6 6" />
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

/* =========================================================
   LOGIN PAGE
========================================================= */

const Login = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { login } = useAuth();

    const [email, setEmail] = useState(
        location.state?.email || ""
    );

    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState("");

    const resetSuccess = location.state?.passwordResetSuccess;

    /* =====================================================
       CONNEXION
    ===================================================== */

    const handleSubmit = async (event) => {
        event.preventDefault();

        if (isSubmitting) return;

        const normalizedEmail = email.trim();

        if (!normalizedEmail || !password) {
            setError("Veuillez renseigner votre adresse e-mail et votre mot de passe.");
            return;
        }

        setError("");
        setIsSubmitting(true);

        try {
            const user = await login({
                email: normalizedEmail,
                password,
            });

            const roleRoutes = {
                EMPLOYEE: "/employee/dashboard",
                MANAGER: "/manager/dashboard",
                RESPONSABLE_ACHAT: "/responsable-achat/dashboard",
                ADMIN: "/admin/dashboard",
            };

            const destination = roleRoutes[user?.role];

            if (!destination) {
                setError("Votre rôle utilisateur n'est pas reconnu.");
                return;
            }

            navigate(destination, { replace: true });

        } catch (err) {
            setError(
                err.response?.data?.message ||
                err.message ||
                "Une erreur est survenue lors de la connexion."
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    /* =====================================================
       CHANGEMENT DES CHAMPS
    ===================================================== */

    const handleEmailChange = (event) => {
        setEmail(event.target.value);

        if (error) setError("");
    };

    const handlePasswordChange = (event) => {
        setPassword(event.target.value);

        if (error) setError("");
    };

    /* =====================================================
       RENDER
    ===================================================== */

    return (
        <main className="login-page">

            {/* Décoration de fond */}
            <div className="login-background login-background--orange" />
            <div className="login-background login-background--teal" />

            <div className="login-layout">

                {/* =================================================
                    PANNEAU DE PRÉSENTATION
                ================================================= */}

                <aside className="login-showcase">

                    <div className="login-showcase-inner">

                        {/* Logo */}
                        <Link
                            to="/login"
                            className="login-brand"
                            aria-label="HA ACHAT - Accueil"
                        >
                            <BrandIcon />

                            <span className="login-brand-text">
                                <strong>HA ACHAT</strong>
                                <small>RESOURCE MANAGEMENT</small>
                            </span>
                        </Link>

                        {/* Présentation */}
                        <div className="login-showcase-main">

                            <span className="login-eyebrow">
                                PLATEFORME DE GESTION
                            </span>

                            <h1>
                                Une gestion
                                <span> plus simple,</span>
                                <br />
                                plus efficace.
                            </h1>

                            <p className="login-showcase-description">
                                Centralisez vos demandes, organisez vos achats
                                et gardez une vision claire de vos ressources
                                au sein d'une seule plateforme.
                            </p>

                            {/* Points forts */}
                            <div className="login-features">

                                <div className="login-feature">
                                    <span className="login-feature-icon">
                                        <CheckIcon />
                                    </span>

                                    <div>
                                        <strong>Gestion centralisée</strong>
                                        <span>
                                            Retrouvez vos demandes dans un seul espace.
                                        </span>
                                    </div>
                                </div>

                                <div className="login-feature">
                                    <span className="login-feature-icon">
                                        <CheckIcon />
                                    </span>

                                    <div>
                                        <strong>Suivi des achats</strong>
                                        <span>
                                            Suivez les opérations et leur avancement.
                                        </span>
                                    </div>
                                </div>

                                <div className="login-feature">
                                    <span className="login-feature-icon">
                                        <CheckIcon />
                                    </span>

                                    <div>
                                        <strong>Meilleure visibilité</strong>
                                        <span>
                                            Accédez aux informations essentielles.
                                        </span>
                                    </div>
                                </div>

                            </div>

                        </div>

                        {/* Carte informative */}
                        <div className="login-showcase-card">

                            <div className="login-showcase-card-icon">
                                <ShieldIcon />
                            </div>

                            <div className="login-showcase-card-text">
                                <strong>Un espace de travail unifié</strong>
                                <span>
                                    Toutes vos opérations, au même endroit.
                                </span>
                            </div>

                            <span className="login-showcase-card-status">
                                <i />
                                Actif
                            </span>

                        </div>

                        {/* Footer du panneau */}
                        <div className="login-showcase-footer">
                            <span>Organisation</span>
                            <i />
                            <span>Suivi</span>
                            <i />
                            <span>Performance</span>
                        </div>

                    </div>

                </aside>

                {/* =================================================
                    PANNEAU DE CONNEXION
                ================================================= */}

                <section className="login-panel">

                    <div className="login-panel-inner">

                        {/* Logo mobile */}
                        <div className="login-mobile-brand">
                            <BrandIcon />

                            <span className="login-brand-text">
                                <strong>HA ACHAT</strong>
                                <small>RESOURCE MANAGEMENT</small>
                            </span>
                        </div>

                        {/* En-tête */}
                        <header className="login-heading">

                            <span className="login-heading-label">
                                ESPACE SÉCURISÉ
                            </span>

                            <h2>Bienvenue !</h2>

                            <p>
                                Connectez-vous pour accéder à votre espace
                                de travail.
                            </p>

                        </header>

                        {/* Formulaire */}
                        <form
                            className="login-form"
                            onSubmit={handleSubmit}
                        >

                            {/* Confirmation de réinitialisation */}
                            {resetSuccess && (
                                <div
                                    className="login-alert login-alert--success"
                                    role="status"
                                >
                                    <span className="login-alert-icon">
                                        <CheckIcon />
                                    </span>

                                    <div>
                                        <strong>
                                            Mot de passe réinitialisé
                                        </strong>

                                        <span>
                                            Votre mot de passe a été modifié.
                                            Vous pouvez maintenant vous connecter.
                                        </span>
                                    </div>
                                </div>
                            )}

                            {/* Erreur */}
                            {error && (
                                <div
                                    className="login-alert login-alert--error"
                                    role="alert"
                                >
                                    <span className="login-alert-icon">
                                        !
                                    </span>

                                    <div>
                                        <strong>Connexion impossible</strong>
                                        <span>{error}</span>
                                    </div>
                                </div>
                            )}

                            {/* Adresse e-mail */}
                            <div className="login-field">

                                <label htmlFor="login-email">
                                    Adresse e-mail
                                </label>

                                <div className="login-input-wrapper">

                                    <span className="login-input-icon">
                                        <EmailIcon />
                                    </span>

                                    <input
                                        id="login-email"
                                        name="email"
                                        type="email"
                                        value={email}
                                        onChange={handleEmailChange}
                                        placeholder="nom@entreprise.com"
                                        autoComplete="email"
                                        autoCapitalize="none"
                                        spellCheck="false"
                                        required
                                        disabled={isSubmitting}
                                    />

                                </div>

                            </div>

                            {/* Mot de passe */}
                            <div className="login-field">

                                <div className="login-label-row">

                                    <label htmlFor="login-password">
                                        Mot de passe
                                    </label>

                                    <Link
                                        to="/forgot-password"
                                        className="login-forgot-link"
                                        tabIndex={isSubmitting ? -1 : 0}
                                    >
                                        Mot de passe oublié ?
                                    </Link>

                                </div>

                                <div className="login-input-wrapper">

                                    <span className="login-input-icon">
                                        <LockIcon />
                                    </span>

                                    <input
                                        id="login-password"
                                        name="password"
                                        type={showPassword ? "text" : "password"}
                                        value={password}
                                        onChange={handlePasswordChange}
                                        placeholder="Entrez votre mot de passe"
                                        autoComplete="current-password"
                                        required
                                        disabled={isSubmitting}
                                    />

                                    <button
                                        type="button"
                                        className="login-password-toggle"
                                        onClick={() =>
                                            setShowPassword((current) => !current)
                                        }
                                        disabled={isSubmitting}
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

                            {/* Bouton de connexion */}
                            <button
                                type="submit"
                                className="login-submit"
                                disabled={isSubmitting}
                            >

                                {isSubmitting ? (
                                    <>
                                        <span className="login-spinner" />
                                        <span>Connexion en cours...</span>
                                    </>
                                ) : (
                                    <>
                                        <span>Se connecter</span>
                                        <ArrowIcon />
                                    </>
                                )}

                            </button>

                        </form>

                        {/* Note de sécurité */}
                        <div className="login-security-note">
                            <ShieldIcon />

                            <span>
                                Votre espace de travail est protégé.
                            </span>
                        </div>

                    </div>

                    {/* Footer */}
                    <footer className="login-footer">

                        <span>
                            © {new Date().getFullYear()} HA ACHAT.
                            Tous droits réservés.
                        </span>

                        <span className="login-footer-version">
                            RESOURCE MANAGEMENT
                        </span>

                    </footer>

                </section>

            </div>

        </main>
    );
};

export default Login;
