const authService = require("../services/auth.service");
const passwordResetService = require("../services/passwordReset.service");

const { successResponse } = require("../utils/response");

// ==================================================
// LOGIN
// ==================================================

const login = async (req, res, next) => {
    try {
        const { email, password } = req.body;

        const result = await authService.login(
            email,
            password
        );

        return successResponse(
            res,
            200,
            "Connexion réussie.",
            result
        );
    } catch (error) {
        next(error);
    }
};

// ==================================================
// CURRENT USER
// ==================================================

const me = async (req, res, next) => {
    try {
        const user =
            await authService.getCurrentUser(
                req.user.id
            );

        return successResponse(
            res,
            200,
            "Utilisateur récupéré avec succès.",
            user
        );
    } catch (error) {
        next(error);
    }
};

 // ==================================================
 // UPDATE PROFILE
 // ==================================================

const updateProfile = async (req, res, next) => {
    try {
        const { firstName, lastName } = req.body;

        const user = await authService.updateProfile(
            req.user.id,
            firstName,
            lastName
        );

        return successResponse(
            res,
            200,
            "Profil modifié avec succès.",
            user
        );
    } catch (error) {
        next(error);
    }
};

// ==================================================
// LOGOUT
// ==================================================

const logout = async (req, res, next) => {
    try {
        return successResponse(
            res,
            200,
            "Déconnexion réussie."
        );
    } catch (error) {
        next(error);
    }
};

// ==================================================
// CHANGE PASSWORD
// ==================================================

const changePassword = async (req, res, next) => {
    try {
        const {
            currentPassword,
            newPassword,
            confirmPassword,
        } = req.body;

        const result =
            await authService.changePassword(
                req.user.id,
                currentPassword,
                newPassword,
                confirmPassword
            );

        return successResponse(
            res,
            200,
            "Mot de passe modifié avec succès.",
            result
        );
    } catch (error) {
        next(error);
    }
};

// ==================================================
// FORGOT PASSWORD
// ==================================================

const forgotPassword = async (req, res, next) => {
    try {
        const { email } = req.body;

        const result =
            await passwordResetService.forgotPassword(
                email
            );

        return successResponse(
            res,
            200,
            result.message,
            {
                expiresInSeconds:
                    result.expiresInSeconds,
            }
        );
    } catch (error) {
        next(error);
    }
};

// ==================================================
// VERIFY RESET CODE
// ==================================================

const verifyResetCode = async (req, res, next) => {
    try {
        const {
            email,
            code,
        } = req.body;

        const result =
            await passwordResetService.verifyResetCode(
                email,
                code
            );

        return successResponse(
            res,
            200,
            "Code de vérification validé avec succès.",
            {
                resetToken: result.resetToken,
            }
        );
    } catch (error) {
        next(error);
    }
};

// ==================================================
// RESET PASSWORD
// ==================================================

const resetPassword = async (req, res, next) => {
    try {
        const {
            resetToken,
            newPassword,
            confirmPassword,
        } = req.body;

        const result =
            await passwordResetService.resetPassword(
                resetToken,
                newPassword,
                confirmPassword
            );

        return successResponse(
            res,
            200,
            "Mot de passe réinitialisé avec succès.",
            result
        );
    } catch (error) {
        next(error);
    }
};

// ==================================================
// EXPORTS
// ==================================================

module.exports = {
    login,
    me,
    logout,
    changePassword,
    forgotPassword,
    verifyResetCode,
    resetPassword,
    updateProfile,
};
