
import React, { useCallback, useEffect, useState } from "react";

import {
    FiSettings,
    FiGlobe,
    FiBell,
    FiShield,
    FiMonitor,
    FiServer,
    FiSave,
    FiRotateCcw,
    FiCheckCircle,
    FiAlertCircle,
    FiClock,
    FiCalendar,
    FiDatabase,
    FiInfo
} from "react-icons/fi";

import { useToast } from "../../../context/ToastContext";
import adminSettingsService from "../../../services/api/admin/adminSettingsService";

import "./AdminSettings.css";

// ========================================
// DEFAULT SETTINGS
// ========================================

const DEFAULT_SETTINGS = {
    general: {
        applicationName: "HA Resource Management",
        description:
            "Internal resource and request management platform for Hamadi Abid.",
        language: "English",
        timezone: "Africa/Tunis",
        dateFormat: "DD/MM/YYYY"
    },

    notifications: {
        emailNotifications: true,
        newRequests: true,
        requestUpdates: true,
        stockAlerts: true,
        purchaseUpdates: true
    },

    security: {
        sessionDuration: "8",
        passwordExpiration: "90",
        requireStrongPassword: true,
        loginProtection: true
    },

    interface: {
        compactSidebar: false,
        animations: true,
        confirmActions: true
    }
};

// ========================================
// SETTINGS NAVIGATION
// ========================================

const SETTINGS_SECTIONS = [
    {
        id: "general",
        label: "Général",
        description: "Configuration de l'application",
        icon: FiGlobe
    },
    {
        id: "notifications",
        label: "Notifications",
        description: "Préférences de notification",
        icon: FiBell
    },
    {
        id: "security",
        label: "Sécurité",
        description: "Protection et accès",
        icon: FiShield
    },
    {
        id: "interface",
        label: "Interface",
        description: "Personnalisation visuelle",
        icon: FiMonitor
    },
    {
        id: "system",
        label: "Système",
        description: "Informations techniques",
        icon: FiServer
    }
];

// ========================================
// REUSABLE COMPONENTS
// ========================================

const SettingsSectionHeader = ({ icon: Icon, title, description }) => (
    <div className="settings-section-header">
        <div className="settings-section-icon">
            <Icon />
        </div>

        <div>
            <h2>{title}</h2>
            <p>{description}</p>
        </div>
    </div>
);

const SettingsField = ({
    label,
    description,
    children,
    className = ""
}) => (
    <div className={`settings-field ${className}`}>
        <div className="settings-field-information">
            <label>{label}</label>
            {description && <p>{description}</p>}
        </div>

        <div className="settings-field-control">
            {children}
        </div>
    </div>
);

const SettingsToggle = ({
    label,
    description,
    checked,
    onChange,
    disabled = false
}) => (
    <div className="settings-toggle-item">
        <div className="settings-toggle-information">
            <span>{label}</span>
            {description && <p>{description}</p>}
        </div>

        <label className="settings-switch">
            <input
                type="checkbox"
                checked={checked}
                onChange={(event) => onChange(event.target.checked)}
                disabled={disabled}
            />

            <span className="settings-switch-slider" />
        </label>
    </div>
);

// ========================================
// MAIN COMPONENT
// ========================================

const AdminSettings = () => {
    const toast = useToast();

    const [settings, setSettings] = useState(DEFAULT_SETTINGS);
    const [originalSettings, setOriginalSettings] = useState(
        DEFAULT_SETTINGS
    );

    const [systemInfo, setSystemInfo] = useState(null);
    const [updatedAt, setUpdatedAt] = useState(null);

    const [activeSection, setActiveSection] = useState("general");

    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [isResetting, setIsResetting] = useState(false);

    // ========================================
    // LOAD SETTINGS
    // ========================================

    const fetchSettings = useCallback(async () => {
        setIsLoading(true);

        try {
            const [settingsResult, systemResult] = await Promise.all([
                adminSettingsService.getSettings(),
                adminSettingsService.getSystemInfo()
            ]);

            setSettings(settingsResult.settings);
            setOriginalSettings(settingsResult.settings);
            setUpdatedAt(settingsResult.updatedAt);
            setSystemInfo(systemResult);
        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                "Impossible de charger les paramètres."
            );
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchSettings();
    }, [fetchSettings]);

    // ========================================
    // UPDATE SETTINGS
    // ========================================

    const updateSetting = (section, field, value) => {
        setSettings((previous) => ({
            ...previous,
            [section]: {
                ...previous[section],
                [field]: value
            }
        }));
    };

    // ========================================
    // CHECK CHANGES
    // ========================================

    const hasChanges =
        JSON.stringify(settings) !== JSON.stringify(originalSettings);

    // ========================================
    // SAVE SETTINGS
    // ========================================

    const handleSave = async () => {
        setIsSaving(true);

        try {
            const result = await adminSettingsService.saveSettings(settings);

            setSettings(result.settings);
            setOriginalSettings(result.settings);
            setUpdatedAt(result.updatedAt);

            toast.success("Les paramètres ont été enregistrés avec succès.");
        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                "Une erreur est survenue lors de l'enregistrement."
            );
        } finally {
            setIsSaving(false);
        }
    };

    // ========================================
    // RESET SETTINGS
    // ========================================

    const handleReset = async () => {
        const confirmed = window.confirm(
            "Voulez-vous vraiment restaurer tous les paramètres par défaut ?"
        );

        if (!confirmed) return;

        setIsResetting(true);

        try {
            const result = await adminSettingsService.resetSettings();

            setSettings(result.settings);
            setOriginalSettings(result.settings);
            setUpdatedAt(result.updatedAt);

            toast.success("Les paramètres par défaut ont été restaurés.");
        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                "Impossible de réinitialiser les paramètres."
            );
        } finally {
            setIsResetting(false);
        }
    };

    // ========================================
    // FORMAT DATE
    // ========================================

    const formatUpdatedAt = (date) => {
        if (!date) return "Non disponible";

        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) {
            return "Non disponible";
        }

        return parsedDate.toLocaleString("fr-FR", {
            dateStyle: "medium",
            timeStyle: "short"
        });
    };

    // ========================================
    // RENDER GENERAL SETTINGS
    // ========================================

    const renderGeneralSettings = () => (
        <>
            <SettingsSectionHeader
                icon={FiGlobe}
                title="Paramètres généraux"
                description="Configurez les informations principales de votre application."
            />

            <div className="settings-card">
                <div className="settings-card-heading">
                    <h3>Identité de l'application</h3>
                    <p>Personnalisez les informations générales de la plateforme.</p>
                </div>

                <div className="settings-fields">
                    <SettingsField
                        label="Nom de l'application"
                        description="Nom affiché dans la plateforme."
                    >
                        <input
                            type="text"
                            value={settings.general.applicationName}
                            maxLength={120}
                            onChange={(event) =>
                                updateSetting(
                                    "general",
                                    "applicationName",
                                    event.target.value
                                )
                            }
                            placeholder="Nom de l'application"
                        />
                    </SettingsField>

                    <SettingsField
                        label="Description"
                        description="Courte présentation de votre plateforme."
                    >
                        <textarea
                            value={settings.general.description}
                            maxLength={2000}
                            rows={4}
                            onChange={(event) =>
                                updateSetting(
                                    "general",
                                    "description",
                                    event.target.value
                                )
                            }
                            placeholder="Description de l'application"
                        />
                    </SettingsField>
                </div>
            </div>

            <div className="settings-card">
                <div className="settings-card-heading">
                    <h3>Langue et région</h3>
                    <p>Définissez les préférences régionales de l'application.</p>
                </div>

                <div className="settings-fields">
                    <SettingsField
                        label="Langue"
                        description="Langue configurée pour l'application."
                    >
                        <select
                            value={settings.general.language}
                            onChange={(event) =>
                                updateSetting(
                                    "general",
                                    "language",
                                    event.target.value
                                )
                            }
                        >
                            <option value="English">English</option>
                            <option value="Français">Français</option>
                            <option value="Arabic">العربية</option>
                        </select>
                    </SettingsField>

                    <SettingsField
                        label="Fuseau horaire"
                        description="Fuseau horaire utilisé par la plateforme."
                    >
                        <select
                            value={settings.general.timezone}
                            onChange={(event) =>
                                updateSetting(
                                    "general",
                                    "timezone",
                                    event.target.value
                                )
                            }
                        >
                            <option value="Africa/Tunis">
                                Africa/Tunis
                            </option>
                            <option value="Europe/Paris">
                                Europe/Paris
                            </option>
                            <option value="UTC">UTC</option>
                        </select>
                    </SettingsField>

                    <SettingsField
                        label="Format de date"
                        description="Format utilisé pour afficher les dates."
                    >
                        <select
                            value={settings.general.dateFormat}
                            onChange={(event) =>
                                updateSetting(
                                    "general",
                                    "dateFormat",
                                    event.target.value
                                )
                            }
                        >
                            <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                            <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                            <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                        </select>
                    </SettingsField>
                </div>
            </div>
        </>
    );

    // ========================================
    // RENDER NOTIFICATION SETTINGS
    // ========================================

    const renderNotificationSettings = () => (
        <>
            <SettingsSectionHeader
                icon={FiBell}
                title="Notifications"
                description="Gérez les événements pour lesquels vous souhaitez recevoir des notifications."
            />

            <div className="settings-card">
                <div className="settings-card-heading">
                    <h3>Préférences de notification</h3>
                    <p>Activez ou désactivez les différents types de notifications.</p>
                </div>

                <div className="settings-toggle-list">
                    <SettingsToggle
                        label="Notifications par e-mail"
                        description="Activer les notifications envoyées par e-mail."
                        checked={settings.notifications.emailNotifications}
                        onChange={(value) =>
                            updateSetting("notifications", "emailNotifications", value)
                        }
                    />

                    <SettingsToggle
                        label="Nouvelles demandes"
                        description="Être informé lorsqu'une nouvelle demande est créée."
                        checked={settings.notifications.newRequests}
                        onChange={(value) =>
                            updateSetting("notifications", "newRequests", value)
                        }
                    />

                    <SettingsToggle
                        label="Mises à jour des demandes"
                        description="Recevoir les changements concernant les demandes."
                        checked={settings.notifications.requestUpdates}
                        onChange={(value) =>
                            updateSetting("notifications", "requestUpdates", value)
                        }
                    />

                    <SettingsToggle
                        label="Alertes de stock"
                        description="Être informé des alertes liées aux ressources."
                        checked={settings.notifications.stockAlerts}
                        onChange={(value) =>
                            updateSetting("notifications", "stockAlerts", value)
                        }
                    />

                    <SettingsToggle
                        label="Mises à jour des achats"
                        description="Recevoir les notifications concernant les achats."
                        checked={settings.notifications.purchaseUpdates}
                        onChange={(value) =>
                            updateSetting("notifications", "purchaseUpdates", value)
                        }
                    />
                </div>
            </div>

            <div className="settings-information-note">
                <FiInfo />
                <p>
                    Ces préférences sont enregistrées dans les paramètres de
                    l'application. Leur application effective aux envois
                    d'e-mails dépend de l'intégration côté backend.
                </p>
            </div>
        </>
    );

    // ========================================
    // RENDER SECURITY SETTINGS
    // ========================================

    const renderSecuritySettings = () => (
        <>
            <SettingsSectionHeader
                icon={FiShield}
                title="Sécurité"
                description="Configurez les règles de sécurité et de protection des comptes."
            />

            <div className="settings-card">
                <div className="settings-card-heading">
                    <h3>Gestion des sessions</h3>
                    <p>Définissez la durée de validité des sessions utilisateur.</p>
                </div>

                <div className="settings-fields">
                    <SettingsField
                        label="Durée de session"
                        description="Durée avant expiration d'une session."
                    >
                        <select
                            value={settings.security.sessionDuration}
                            onChange={(event) =>
                                updateSetting(
                                    "security",
                                    "sessionDuration",
                                    event.target.value
                                )
                            }
                        >
                            <option value="1">1 heure</option>
                            <option value="4">4 heures</option>
                            <option value="8">8 heures</option>
                            <option value="24">24 heures</option>
                        </select>
                    </SettingsField>
                </div>
            </div>

            <div className="settings-card">
                <div className="settings-card-heading">
                    <h3>Politique des mots de passe</h3>
                    <p>Définissez les exigences applicables aux mots de passe.</p>
                </div>

                <div className="settings-fields">
                    <SettingsField
                        label="Expiration du mot de passe"
                        description="Période avant expiration du mot de passe."
                    >
                        <select
                            value={settings.security.passwordExpiration}
                            onChange={(event) =>
                                updateSetting(
                                    "security",
                                    "passwordExpiration",
                                    event.target.value
                                )
                            }
                        >
                            <option value="30">30 jours</option>
                            <option value="60">60 jours</option>
                            <option value="90">90 jours</option>
                            <option value="180">180 jours</option>
                            <option value="never">Jamais</option>
                        </select>
                    </SettingsField>
                </div>

                <div className="settings-toggle-list">
                    <SettingsToggle
                        label="Exiger un mot de passe fort"
                        description="Imposer les exigences de complexité du mot de passe."
                        checked={settings.security.requireStrongPassword}
                        onChange={(value) =>
                            updateSetting(
                                "security",
                                "requireStrongPassword",
                                value
                            )
                        }
                    />

                    <SettingsToggle
                        label="Protection de connexion"
                        description="Activer l'option de protection des connexions."
                        checked={settings.security.loginProtection}
                        onChange={(value) =>
                            updateSetting(
                                "security",
                                "loginProtection",
                                value
                            )
                        }
                    />
                </div>
            </div>
        </>
    );

    // ========================================
    // RENDER INTERFACE SETTINGS
    // ========================================

    const renderInterfaceSettings = () => (
        <>
            <SettingsSectionHeader
                icon={FiMonitor}
                title="Interface"
                description="Personnalisez certains comportements visuels de votre espace de travail."
            />

            <div className="settings-card">
                <div className="settings-card-heading">
                    <h3>Personnalisation</h3>
                    <p>Configurez les préférences d'affichage de l'interface.</p>
                </div>

                <div className="settings-toggle-list">
                    <SettingsToggle
                        label="Barre latérale compacte"
                        description="Utiliser une barre latérale avec un affichage réduit."
                        checked={settings.interface.compactSidebar}
                        onChange={(value) =>
                            updateSetting("interface", "compactSidebar", value)
                        }
                    />

                    <SettingsToggle
                        label="Animations"
                        description="Autoriser les animations et transitions de l'interface."
                        checked={settings.interface.animations}
                        onChange={(value) =>
                            updateSetting("interface", "animations", value)
                        }
                    />

                    <SettingsToggle
                        label="Confirmation des actions"
                        description="Demander une confirmation avant certaines actions."
                        checked={settings.interface.confirmActions}
                        onChange={(value) =>
                            updateSetting("interface", "confirmActions", value)
                        }
                    />
                </div>
            </div>

            <div className="settings-information-note">
                <FiInfo />
                <p>
                    Ces options enregistrent les préférences de l'interface.
                    Leur application visuelle doit être reliée aux composants
                    concernés.
                </p>
            </div>
        </>
    );

    // ========================================
    // RENDER SYSTEM INFORMATION
    // ========================================

    const renderSystemSettings = () => (
        <>
            <SettingsSectionHeader
                icon={FiServer}
                title="Informations système"
                description="Consultez les informations techniques de votre plateforme."
            />

            <div className="settings-system-status">
                <div className="settings-system-status-icon">
                    <FiCheckCircle />
                </div>

                <div>
                    <strong>Informations de l'application</strong>
                    <p>Données communiquées par le serveur backend.</p>
                </div>
            </div>

            <div className="settings-system-grid">
                <div className="settings-system-card">
                    <div className="settings-system-card-icon">
                        <FiSettings />
                    </div>

                    <span>Application</span>
                    <strong>
                        {systemInfo?.applicationName || "—"}
                    </strong>
                </div>

                <div className="settings-system-card">
                    <div className="settings-system-card-icon">
                        <FiInfo />
                    </div>

                    <span>Version</span>
                    <strong>
                        {systemInfo?.version || "—"}
                    </strong>
                </div>

                <div className="settings-system-card">
                    <div className="settings-system-card-icon">
                        <FiServer />
                    </div>

                    <span>Environnement</span>
                    <strong>
                        {systemInfo?.environment || "—"}
                    </strong>
                </div>

                <div className="settings-system-card">
                    <div className="settings-system-card-icon">
                        <FiDatabase />
                    </div>

                    <span>Stockage</span>
                    <strong>
                        {systemInfo?.storage || "—"}
                    </strong>
                </div>
            </div>

            <div className="settings-card settings-system-details">
                <div className="settings-card-heading">
                    <h3>État de la configuration</h3>
                    <p>Informations relatives à la dernière sauvegarde.</p>
                </div>

                <div className="settings-system-detail-row">
                    <span>
                        <FiCalendar />
                        Dernière modification
                    </span>

                    <strong>{formatUpdatedAt(updatedAt)}</strong>
                </div>

                <div className="settings-system-detail-row">
                    <span>
                        <FiDatabase />
                        Base de données
                    </span>

                    <strong>PostgreSQL</strong>
                </div>
            </div>
        </>
    );

    // ========================================
    // ACTIVE CONTENT
    // ========================================

    const renderActiveSection = () => {
        switch (activeSection) {
            case "general":
                return renderGeneralSettings();

            case "notifications":
                return renderNotificationSettings();

            case "security":
                return renderSecuritySettings();

            case "interface":
                return renderInterfaceSettings();

            case "system":
                return renderSystemSettings();

            default:
                return renderGeneralSettings();
        }
    };

    // ========================================
    // LOADING
    // ========================================

    if (isLoading) {
        return (
            <div className="admin-settings-loading">
                <div className="settings-loading-spinner" />
                <h3>Chargement des paramètres</h3>
                <p>Veuillez patienter...</p>
            </div>
        );
    }

    // ========================================
    // MAIN RENDER
    // ========================================

    return (
        <div className="admin-settings-page">

            {/* PAGE HEADER */}

            <div className="admin-settings-header">
                <div className="admin-settings-title">
                    <div className="admin-settings-title-icon">
                        <FiSettings />
                    </div>

                    <div>
                        <span className="admin-settings-eyebrow">
                            ADMINISTRATION
                        </span>

                        <h1>Paramètres</h1>

                        <p>
                            Gérez la configuration et les préférences de votre
                            plateforme.
                        </p>
                    </div>
                </div>

                <div className="admin-settings-header-actions">
                    <button
                        type="button"
                        className="settings-reset-button"
                        onClick={handleReset}
                        disabled={isResetting || isSaving}
                    >
                        <FiRotateCcw className={isResetting ? "settings-spinning" : ""} />
                        {isResetting ? "Réinitialisation..." : "Réinitialiser"}
                    </button>

                    {activeSection !== "system" && (
                        <button
                            type="button"
                            className="settings-save-button"
                            onClick={handleSave}
                            disabled={!hasChanges || isSaving || isResetting}
                        >
                            <FiSave />
                            {isSaving ? "Enregistrement..." : "Enregistrer"}
                        </button>
                    )}
                </div>
            </div>

            {/* SAVE STATUS */}

            <div className="admin-settings-meta">
                <div className="settings-meta-item">
                    <FiClock />
                    <span>
                        Dernière sauvegarde : {formatUpdatedAt(updatedAt)}
                    </span>
                </div>

                {hasChanges && activeSection !== "system" && (
                    <div className="settings-unsaved-indicator">
                        <span />
                        Modifications non enregistrées
                    </div>
                )}
            </div>

            {/* MAIN CONTENT */}

            <div className="admin-settings-layout">

                {/* SIDEBAR */}

                <aside className="settings-sidebar">
                    <div className="settings-sidebar-heading">
                        CONFIGURATION
                    </div>

                    <nav className="settings-navigation">
                        {SETTINGS_SECTIONS.map((section) => {
                            const Icon = section.icon;
                            const isActive = activeSection === section.id;

                            return (
                                <button
                                    type="button"
                                    key={section.id}
                                    className={`settings-nav-item ${
                                        isActive ? "active" : ""
                                    }`}
                                    onClick={() => setActiveSection(section.id)}
                                >
                                    <span className="settings-nav-icon">
                                        <Icon />
                                    </span>

                                    <span className="settings-nav-text">
                                        <strong>{section.label}</strong>
                                        <small>{section.description}</small>
                                    </span>

                                    {isActive && (
                                        <span className="settings-nav-indicator" />
                                    )}
                                </button>
                            );
                        })}
                    </nav>

                    <div className="settings-sidebar-footer">
                        <FiShield />
                        <span>Accès administrateur</span>
                    </div>
                </aside>

                {/* CONTENT */}

                <main className="settings-content">
                    {renderActiveSection()}
                </main>
            </div>

            {/* BOTTOM SAVE BAR */}

            {activeSection !== "system" && (
                <div className="settings-bottom-bar">
                    <div className="settings-bottom-status">
                        {hasChanges ? (
                            <>
                                <FiAlertCircle />
                                <span>Vous avez des modifications non enregistrées.</span>
                            </>
                        ) : (
                            <>
                                <FiCheckCircle />
                                <span>Tous les paramètres sont à jour.</span>
                            </>
                        )}
                    </div>

                    <div className="settings-bottom-actions">
                        <button
                            type="button"
                            className="settings-discard-button"
                            onClick={() => setSettings(originalSettings)}
                            disabled={!hasChanges || isSaving || isResetting}
                        >
                            Annuler
                        </button>

                        <button
                            type="button"
                            className="settings-save-button"
                            onClick={handleSave}
                            disabled={!hasChanges || isSaving || isResetting}
                        >
                            <FiSave />
                            {isSaving ? "Enregistrement..." : "Enregistrer les modifications"}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminSettings;
