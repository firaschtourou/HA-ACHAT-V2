
import apiClient from "../apiClient";

const RESOURCE_CATEGORIES_ENDPOINT = "/admin/resource-categories";

const DEFAULT_PAGINATION = {
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0
};

const resourceCategoryService = {
    // ==========================================
    // LIST
    // ==========================================

    async getResourceCategories(params = {}) {
        const response = await apiClient.get(
            RESOURCE_CATEGORIES_ENDPOINT,
            { params }
        );

        return {
            categories: response.data.data || [],
            pagination: response.data.meta || DEFAULT_PAGINATION
        };
    },

    // ==========================================
    // DETAILS
    // ==========================================

    async getResourceCategoryById(id) {
        const response = await apiClient.get(
            `${RESOURCE_CATEGORIES_ENDPOINT}/${id}`
        );

        return response.data.data;
    },

    // ==========================================
    // ASSOCIATED SUPPLIERS
    // ==========================================

    async getCategorySuppliers(id) {
        const response = await apiClient.get(
            `${RESOURCE_CATEGORIES_ENDPOINT}/${id}/suppliers`
        );

        return response.data.data;
    },

    // ==========================================
    // CREATE
    // ==========================================

    async createResourceCategory(categoryData) {
        const payload = {
            name: categoryData.name,
            description: categoryData.description,
            department_ids: categoryData.department_ids,
            status: categoryData.status
        };

        const response = await apiClient.post(
            RESOURCE_CATEGORIES_ENDPOINT,
            payload
        );

        return response.data.data;
    },

    // ==========================================
    // UPDATE
    // ==========================================

    async updateResourceCategory(id, categoryData) {
        const payload = {
            name: categoryData.name,
            description: categoryData.description,
            department_ids: categoryData.department_ids,
            status: categoryData.status
        };

        const response = await apiClient.put(
            `${RESOURCE_CATEGORIES_ENDPOINT}/${id}`,
            payload
        );

        return response.data.data;
    },

    // ==========================================
    // ACTIVATE / DEACTIVATE
    // ==========================================

    async updateResourceCategoryStatus(id, status) {
        const response = await apiClient.patch(
            `${RESOURCE_CATEGORIES_ENDPOINT}/${id}/status`,
            { status }
        );

        return response.data.data;
    },

    // ==========================================
    // DELETE
    // ==========================================

    async deleteResourceCategory(id) {
        const response = await apiClient.delete(
            `${RESOURCE_CATEGORIES_ENDPOINT}/${id}`
        );

        return response.data;
    }
};

export default resourceCategoryService;
