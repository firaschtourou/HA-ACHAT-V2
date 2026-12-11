
"use strict";

// ==================================================
// GLOBAL ERROR MIDDLEWARE
// ==================================================

const errorMiddleware = (error, req, res, next) => {

    // Ne pas modifier une réponse déjà envoyée.
    if (res.headersSent) {
        return next(error);
    }

    // Journalisation des erreurs côté serveur.
    console.error("Erreur API :", {
        method: req.method,
        url: req.originalUrl,
        message: error.message,
        code: error.code,
        statusCode: error.statusCode,
    });

    // ==================================================
    // KNOWN APPLICATION ERRORS
    // ==================================================

    const knownErrors = {

        // AUTHENTICATION
        INVALID_CREDENTIALS: {
            status: 401,
            message: "Email ou mot de passe incorrect.",
        },

        ACCOUNT_DISABLED: {
            status: 403,
            message: "Votre compte est désactivé.",
        },

        USER_NOT_FOUND: {
            status: 404,
            message: "Utilisateur introuvable.",
        },

        // PROFILE
        PROFILE_UPDATE_FAILED: {
            status: 500,
            message:
                "Impossible de modifier votre profil. Veuillez réessayer.",
        },

        // PASSWORD
        INVALID_CURRENT_PASSWORD: {
            status: 400,
            message:
                "Le mot de passe actuel est incorrect.",
        },

        PASSWORD_SAME_AS_OLD: {
            status: 400,
            message:
                "Le nouveau mot de passe doit être différent de l'ancien.",
        },

        PASSWORD_UPDATE_FAILED: {
            status: 500,
            message:
                "Impossible de modifier votre mot de passe. Veuillez réessayer.",
        },

        // PASSWORD RESET
        INVALID_RESET_CODE: {
            status: 400,
            message:
                "Code de vérification invalide ou expiré.",
        },

        INVALID_RESET_TOKEN: {
            status: 400,
            message:
                "La session de réinitialisation est invalide ou expirée.",
        },

        PASSWORD_RESET_EMAIL_FAILED: {
            status: 500,
            message:
                "Impossible d'envoyer le code de vérification. Veuillez réessayer.",
        },
    };

    // ==================================================
    // HANDLE KNOWN ERRORS
    // ==================================================

    const knownError = knownErrors[error.message];

    if (knownError) {
        return res.status(knownError.status).json({
            success: false,
            code: error.code || error.message,
            message: knownError.message,
        });
    }

    // ==================================================
    // HANDLE CUSTOM STATUS ERRORS
    // ==================================================

    const statusCode = Number(error.statusCode);

    if (
        Number.isInteger(statusCode) &&
        statusCode >= 400 &&
        statusCode <= 599
    ) {
        return res.status(statusCode).json({
            success: false,
            code: error.code || "APPLICATION_ERROR",
            message:
                statusCode < 500
                    ? error.message
                    : "Une erreur interne est survenue.",
        });
    }

    // ==================================================
    // HANDLE UNEXPECTED ERRORS
    // ==================================================

    return res.status(500).json({
        success: false,
        code: "INTERNAL_SERVER_ERROR",
        message:
            "Une erreur interne est survenue.",
    });
};

module.exports = errorMiddleware;
