
import apiClient from "../apiClient";

const managerDashboardService = {
    async getDashboard() {
        const response = await apiClient.get("/manager/dashboard");

        return response.data.data;
    }
};

export default managerDashboardService;
