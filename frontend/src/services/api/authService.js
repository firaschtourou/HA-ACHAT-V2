
import apiClient from "./apiClient";

const authService = {
    // Connexion utilisateur
    async login(credentials) {
        const response = await apiClient.post("/auth/login", credentials);
        return response.data;
    },

    // Récupération de l'utilisateur connecté
    async getCurrentUser() {
        const response = await apiClient.get("/auth/me");
        return response.data;
    },

    // Déconnexion utilisateur
    async logout() {
        const response = await apiClient.post("/auth/logout");
        return response.data;
    },

    // Modification du profil
    async updateProfile(profileData) {
        const response = await apiClient.patch("/auth/profile", profileData);
        return response.data;
    },

    // Modification du mot de passe connecté
    async changePassword(passwordData) {
        const response = await apiClient.patch(
            "/auth/change-password",
            passwordData
        );
        return response.data;
    },

    // Étape 1 : demander un code de réinitialisation
    async forgotPassword(email) {
        const response = await apiClient.post("/auth/forgot-password", {
            email
        });
        return response.data;
    },

    // Étape 2 : vérifier le code reçu par e-mail
    async verifyResetCode({ email, code }) {
        const response = await apiClient.post(
            "/auth/verify-reset-code",
            { email, code }
        );
        return response.data;
    },

    // Étape 3 : enregistrer le nouveau mot de passe
    async resetPassword({ resetToken, newPassword, confirmPassword }) {
        const response = await apiClient.post(
            "/auth/reset-password",
            { resetToken, newPassword, confirmPassword }
        );
        return response.data;
    }
};

export default authService;
