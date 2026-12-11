
const {
    verifyAccessToken,
} = require("../utils/generateToken");

const authRepository = require("../repositories/auth.repository");

const authMiddleware = async (req, res, next) => {
    try {
        // ==========================================
        // 1. Vérifier le header Authorization
        // ==========================================

        const authorization = req.headers.authorization;

        if (!authorization) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        const [scheme, token, ...extraParts] =
            authorization.trim().split(/\s+/);

        if (
            scheme !== "Bearer" ||
            !token ||
            extraParts.length > 0
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid authorization format",
            });
        }

        // ==========================================
        // 2. Vérifier le JWT
        // ==========================================

        let decoded;

        try {
            decoded = verifyAccessToken(token);
        } catch (error) {
            if (
                error.name === "JsonWebTokenError" ||
                error.name === "TokenExpiredError" ||
                error.name === "NotBeforeError"
            ) {
                return res.status(401).json({
                    success: false,
                    message: "Invalid or expired token",
                });
            }

            throw error;
        }

        if (!decoded || !decoded.sub) {
            return res.status(401).json({
                success: false,
                message: "Invalid authentication token",
            });
        }

        const userId = Number(decoded.sub);

        if (
            !Number.isSafeInteger(userId) ||
            userId <= 0
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid authentication token",
            });
        }

        // ==========================================
        // 3. Vérifier le compte dans PostgreSQL
        // ==========================================
        //
        // Cette recherche vérifie :
        // - l'existence du compte ;
        // - deleted_at IS NULL.
        //
        // Les informations retournées proviennent
        // de la base de données et non du JWT.
        // ==========================================

        const user =
            await authRepository.findActiveUserAccess(userId);

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Account unavailable",
                code: "ACCOUNT_UNAVAILABLE",
            });
        }

        // ==========================================
        // 4. Vérifier le statut du compte
        // ==========================================

        if (user.status !== true) {
            return res.status(403).json({
                success: false,
                message: "Account disabled",
                code: "ACCOUNT_DISABLED",
            });
        }

        // ==========================================
        // 5. Définir l'utilisateur authentifié
        // ==========================================
        //
        // Utiliser les données actuelles de la BD.
        // Cela évite les anciens rôles/départements
        // conservés dans un JWT déjà délivré.
        // ==========================================

        req.user = {
            id: user.id,
            role: user.role,
            departmentId: user.department_id,
        };

        // ==========================================
        // 6. Continuer
        // ==========================================

        return next();

    } catch (error) {
        // Une erreur de base de données ou une erreur
        // interne ne doit pas être transformée en 401.
        return next(error);
    }
};

module.exports = authMiddleware;
