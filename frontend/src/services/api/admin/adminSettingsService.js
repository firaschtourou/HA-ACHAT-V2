
import apiClient from "../apiClient";

const adminSettingsService = {
    // Récupérer tous les paramètres
    async getSettings() {
        const response = await apiClient.get("/admin/settings");

        return {
            settings: response.data.data,
            updatedAt: response.data.updatedAt
        };
    },

    // Enregistrer les paramètres
    async saveSettings(settings) {
        const response = await apiClient.put(
            "/admin/settings",
            settings
        );

        return {
            settings: response.data.data,
            updatedAt: response.data.updatedAt
        };
    },

    // Restaurer les paramètres par défaut
    async resetSettings() {
        const response = await apiClient.post(
            "/admin/settings/reset"
        );

        return {
            settings: response.data.data,
            updatedAt: response.data.updatedAt
        };
    },

    // Récupérer les informations système
    async getSystemInfo() {
        const response = await apiClient.get(
            "/admin/settings/system-info"
        );

        return response.data.data;
    }
};

export default adminSettingsService;
