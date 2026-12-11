
import apiClient from "../apiClient";

const dashboardService = {
    /**
     * Récupère les données du tableau de bord administrateur.
     * Endpoint : GET /api/admin/dashboard
     */
    async getDashboard() {
        const response = await apiClient.get("/admin/dashboard");
        return response.data.data;
    }
};

export default dashboardService;
