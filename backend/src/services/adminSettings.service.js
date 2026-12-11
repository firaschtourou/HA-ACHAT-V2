
const repository = require("../repositories/adminSettings.repository");
const { validateSettings } = require("../validators/adminSettings.validator");

const DEFAULT_SETTINGS = {
    general: {
        applicationName: "HA Resource Management",
        description:
            "Internal resource and request management platform for Hamadi Abid.",
        language: "English",
        timezone: "Africa/Tunis",
        dateFormat: "DD/MM/YYYY",
    },

    notifications: {
        emailNotifications: true,
        newRequests: true,
        requestUpdates: true,
        stockAlerts: true,
        purchaseUpdates: true,
    },

    security: {
        sessionDuration: "8",
        passwordExpiration: "90",
        requireStrongPassword: true,
        loginProtection: true,
    },

    interface: {
        compactSidebar: false,
        animations: true,
        confirmActions: true,
    },
};

/**
 * Returns settings from PostgreSQL.
 * Initializes the database record if it does not exist.
 */
async function getSettings() {
    let record = await repository.getSettings();

    if (!record) {
        record = await repository.updateSettings(DEFAULT_SETTINGS);
    }

    return record;
}

/**
 * Validates and persists the submitted settings.
 */
async function saveSettings(settings) {
    validateSettings(settings);

    return repository.updateSettings(settings);
}

/**
 * Restores the default settings in PostgreSQL.
 */
async function resetSettings() {
    return repository.updateSettings(DEFAULT_SETTINGS);
}

/**
 * Returns application metadata for the admin page.
 */
function getSystemInfo() {
    return {
        applicationName:
            process.env.APP_NAME || "HA IT Resource Management",
        version: process.env.APP_VERSION || "1.0.0",
        environment: process.env.NODE_ENV || "development",
        storage: "PostgreSQL",
    };
}

module.exports = {
    getSettings,
    saveSettings,
    resetSettings,
    getSystemInfo,
};
