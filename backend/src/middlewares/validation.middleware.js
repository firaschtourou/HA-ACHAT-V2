
"use strict";

// ==================================================
// VALIDATION MIDDLEWARE
// ==================================================

const validationMiddleware = (schema) => {

    return (req, res, next) => {

        try {

            // Vérifier le contenu de la requête.
            const result = schema.safeParse(req.body);

            // ==================================================
            // VALIDATION FAILED
            // ==================================================

            if (!result.success) {

                const errors = result.error.issues.map((issue) => ({
                    field: issue.path.join("."),
                    message: issue.message,
                }));

                return res.status(400).json({
                    success: false,
                    code: "VALIDATION_ERROR",
                    message:
                        "Certaines informations fournies sont invalides.",
                    errors,
                });
            }

            // ==================================================
            // VALIDATION SUCCESS
            // ==================================================

            // Utiliser les données validées et transformées
            // par Zod (trim, normalisation, etc.).
            req.body = result.data;

            return next();

        } catch (error) {

            console.error(
                "Erreur du middleware de validation :",
                error
            );

            return res.status(500).json({
                success: false,
                code: "VALIDATION_INTERNAL_ERROR",
                message:
                    "Une erreur est survenue pendant la validation des données.",
            });
        }
    };
};

module.exports = validationMiddleware;
