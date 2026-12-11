
import apiClient from "../apiClient";

const RESOURCE_CATEGORIES_ENDPOINT = "/admin/resource-categories";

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
            pagination: response.data.meta || {
                page: 1,
                limit: 10,
                total: 0,
                totalPages: 0
            }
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
        const response = await apiClient.post(
            RESOURCE_CATEGORIES_ENDPOINT,
            categoryData
        );

        return response.data.data;
    },

    // ==========================================
    // UPDATE
    // ==========================================

    async updateResourceCategory(id, categoryData) {
        const response = await apiClient.put(
            `${RESOURCE_CATEGORIES_ENDPOINT}/${id}`,
            categoryData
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
