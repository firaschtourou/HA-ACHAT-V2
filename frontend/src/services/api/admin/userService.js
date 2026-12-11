
import apiClient from "../apiClient";

const userService = {
    // Récupérer les utilisateurs avec filtres et pagination
    async getUsers(params = {}) {
        const response = await apiClient.get("/admin/users", {
            params
        });

        return response.data.data;
    },

    // Récupérer un utilisateur par son ID
    async getUserById(id) {
        const response = await apiClient.get(
            `/admin/users/${id}`
        );

        return response.data.data;
    },

    // Créer un utilisateur
    async createUser(userData) {
        const response = await apiClient.post(
            "/admin/users",
            userData
        );

        return response.data.data;
    },

    // Modifier un utilisateur
    async updateUser(id, userData) {
        const response = await apiClient.put(
            `/admin/users/${id}`,
            userData
        );

        return response.data.data;
    },

    // Activer ou désactiver un utilisateur
    async updateUserStatus(id, status) {
        const response = await apiClient.patch(
            `/admin/users/${id}/status`,
            { status }
        );

        return response.data.data;
    },

    // Réinitialiser le mot de passe
    async resetUserPassword(id, password) {
        const response = await apiClient.patch(
            `/admin/users/${id}/password`,
            { password }
        );

        return response.data.data;
    },

    // Archiver un utilisateur
    async deleteUser(id) {
        const response = await apiClient.delete(
            `/admin/users/${id}`
        );

        return response.data.data;
    }
};

export default userService;
