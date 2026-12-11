import apiClient from "./apiClient";

const authService = {
    // Connexion utilisateur
    async login(credentials) {
        const response = await apiClient.post(
            "/auth/login",
            credentials
        );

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
        const response = await apiClient.patch(
            "/auth/profile",
            profileData
        );

        return response.data;
    },

    // Modification du mot de passe
    async changePassword(passwordData) {
        const response = await apiClient.patch(
            "/auth/change-password",
            passwordData
        );

        return response.data;
    }
};

export default authService;
