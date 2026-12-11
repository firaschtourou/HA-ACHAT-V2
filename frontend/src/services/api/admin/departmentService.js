
import apiClient from "../apiClient";

const departmentService = {
    // Récupérer la liste des départements avec filtres et pagination
    async getDepartments(params = {}) {
        const response = await apiClient.get(
            "/admin/departments",
            { params }
        );

        return response.data.data;
    },

    // Récupérer un département par son ID
    async getDepartmentById(id) {
        const response = await apiClient.get(
            `/admin/departments/${id}`
        );

        return response.data.data;
    },

    // Récupérer les responsables disponibles
    async getManagers() {
        const response = await apiClient.get(
            "/admin/departments/managers"
        );

        return response.data.data;
    },

    // Créer un département
    async createDepartment(departmentData) {
        const response = await apiClient.post(
            "/admin/departments",
            departmentData
        );

        return response.data.data;
    },

    // Modifier un département
    async updateDepartment(id, departmentData) {
        const response = await apiClient.put(
            `/admin/departments/${id}`,
            departmentData
        );

        return response.data.data;
    },

    // Activer ou désactiver un département
    async updateDepartmentStatus(id, status) {
        const response = await apiClient.patch(
            `/admin/departments/${id}/status`,
            { status }
        );

        return response.data.data;
    },

    // Supprimer un département
    async deleteDepartment(id) {
        const response = await apiClient.delete(
            `/admin/departments/${id}`
        );

        return response.data;
    }
};

export default departmentService;
