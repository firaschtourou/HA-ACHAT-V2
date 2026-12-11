
import apiClient from "../apiClient";

const supplierService = {
    async getSuppliers(params = {}) {
        const response = await apiClient.get(
            "/admin/suppliers",
            { params }
        );

        return response.data.data;
    },

    async getSupplierById(id) {
        const response = await apiClient.get(
            `/admin/suppliers/${id}`
        );

        return response.data.data;
    },

    async getCategories() {
        const response = await apiClient.get(
            "/admin/suppliers/categories"
        );

        return response.data.data;
    },

    async createSupplier(payload) {
        const response = await apiClient.post(
            "/admin/suppliers",
            payload
        );

        return response.data.data;
    },

    async updateSupplier(id, payload) {
        const response = await apiClient.put(
            `/admin/suppliers/${id}`,
            payload
        );

        return response.data.data;
    },

    async activateSupplier(id) {
        const response = await apiClient.patch(
            `/admin/suppliers/${id}/activate`
        );

        return response.data.data;
    },

    async deactivateSupplier(id) {
        const response = await apiClient.patch(
            `/admin/suppliers/${id}/deactivate`
        );

        return response.data.data;
    },

    async deleteSupplier(id) {
        const response = await apiClient.delete(
            `/admin/suppliers/${id}`
        );

        return response.data.data;
    },

    async getEligibleSuppliers(requestId) {
        const response = await apiClient.get(
            `/admin/suppliers/requests/${requestId}/eligible-suppliers`
        );

        return response.data.data;
    }
};

export default supplierService;
