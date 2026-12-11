
import apiClient from "../apiClient";

const employeeDashboardService = {
    async getDashboard() {
        const response = await apiClient.get("/employee/dashboard");

        return response.data.data;
    }
};

export default employeeDashboardService;
