
const ALLOWED_LANGUAGES = ["English", "Français", "Arabic"];
const ALLOWED_TIMEZONES = ["Africa/Tunis", "Europe/Paris", "UTC"];
const ALLOWED_DATE_FORMATS = [
    "DD/MM/YYYY",
    "MM/DD/YYYY",
    "YYYY-MM-DD",
];
const ALLOWED_SESSION_DURATIONS = ["1", "4", "8", "24"];
const ALLOWED_PASSWORD_EXPIRATIONS = [
    "30",
    "60",
    "90",
    "180",
    "never",
];

const BOOLEAN_FIELDS = {
    notifications: [
        "emailNotifications",
        "newRequests",
        "requestUpdates",
        "stockAlerts",
        "purchaseUpdates",
    ],
    security: [
        "requireStrongPassword",
        "loginProtection",
    ],
    interface: [
        "compactSidebar",
        "animations",
        "confirmActions",
    ],
};

const hasOwn = (object, key) =>
    Object.prototype.hasOwnProperty.call(object, key);

const isPlainObject = (value) =>
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value);

const fail = (message) => {
    const error = new Error(message);
    error.statusCode = 400;
    throw error;
};

const validateSettings = (settings) => {
    if (!isPlainObject(settings)) {
        fail("Les paramètres doivent être un objet JSON.");
    }

    const sections = [
        "general",
        "notifications",
        "security",
        "interface",
    ];

    for (const section of sections) {
        if (!isPlainObject(settings[section])) {
            fail(`La section "${section}" est obligatoire.`);
        }
    }

    const general = settings.general;

    if (
        typeof general.applicationName !== "string" ||
        !general.applicationName.trim() ||
        general.applicationName.trim().length > 120
    ) {
        fail("Le nom de l'application est invalide (1 à 120 caractères).");
    }

    if (
        typeof general.description !== "string" ||
        general.description.length > 2000
    ) {
        fail("La description est invalide (maximum 2000 caractères).");
    }

    if (!ALLOWED_LANGUAGES.includes(general.language)) {
        fail("La langue sélectionnée n'est pas autorisée.");
    }

    if (!ALLOWED_TIMEZONES.includes(general.timezone)) {
        fail("Le fuseau horaire sélectionné n'est pas autorisé.");
    }

    if (!ALLOWED_DATE_FORMATS.includes(general.dateFormat)) {
        fail("Le format de date sélectionné n'est pas autorisé.");
    }

    for (const [section, fields] of Object.entries(BOOLEAN_FIELDS)) {
        for (const field of fields) {
            if (typeof settings[section][field] !== "boolean") {
                fail(`${section}.${field} doit être un booléen.`);
            }
        }
    }

    if (
        !ALLOWED_SESSION_DURATIONS.includes(
            settings.security.sessionDuration
        )
    ) {
        fail("La durée de session sélectionnée n'est pas autorisée.");
    }

    if (
        !ALLOWED_PASSWORD_EXPIRATIONS.includes(
            settings.security.passwordExpiration
        )
    ) {
        fail("La durée d'expiration du mot de passe n'est pas autorisée.");
    }

    // Refuser les sections et propriétés inconnues.
    const expectedKeys = {
        root: ["general", "notifications", "security", "interface"],
        general: [
            "applicationName",
            "description",
            "language",
            "timezone",
            "dateFormat",
        ],
        notifications: BOOLEAN_FIELDS.notifications,
        security: [
            "sessionDuration",
            "passwordExpiration",
            ...BOOLEAN_FIELDS.security,
        ],
        interface: BOOLEAN_FIELDS.interface,
    };

    for (const key of Object.keys(settings)) {
        if (!expectedKeys.root.includes(key)) {
            fail(`Section inconnue : ${key}.`);
        }
    }

    for (const section of sections) {
        for (const key of Object.keys(settings[section])) {
            if (!expectedKeys[section].includes(key)) {
                fail(`Paramètre inconnu : ${section}.${key}.`);
            }
        }

        for (const key of expectedKeys[section]) {
            if (!hasOwn(settings[section], key)) {
                fail(`Paramètre obligatoire manquant : ${section}.${key}.`);
            }
        }
    }

    return {
        general: {
            applicationName: general.applicationName.trim(),
            description: general.description.trim(),
            language: general.language,
            timezone: general.timezone,
            dateFormat: general.dateFormat,
        },
        notifications: { ...settings.notifications },
        security: { ...settings.security },
        interface: { ...settings.interface },
    };
};

module.exports = {
    validateSettings,
};
