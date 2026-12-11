
import apiClient from "../apiClient";

const employeeRequestService = {
    // =====================================================
    // DÉPARTEMENTS
    // =====================================================

    async getDepartments() {
        const response = await apiClient.get("/employee/departments");

        return response.data.data;
    },

    // =====================================================
    // CATÉGORIES
    // =====================================================

    async getDepartmentCategories(departmentId) {
        const response = await apiClient.get(
            `/employee/departments/${departmentId}/categories`
        );

        return response.data.data;
    },

    // =====================================================
    // BÉNÉFICIAIRES
    // =====================================================

    async getDepartmentBeneficiaries(departmentId) {
        const response = await apiClient.get(
            `/employee/departments/${departmentId}/beneficiaries`
        );

        return response.data.data;
    },

    // =====================================================
    // CRÉATION D'UNE DEMANDE
    // =====================================================

    async createRequest(requestData) {
        const response = await apiClient.post(
            "/employee/requests",
            requestData
        );

        return response.data.data;
    },

    // =====================================================
    // LISTE DES DEMANDES
    // =====================================================

    async getMyRequests(params = {}) {
        const response = await apiClient.get(
            "/employee/requests",
            { params }
        );

        return {
            items: response.data.data,
            pagination: response.data.pagination
        };
    },

    // =====================================================
    // DÉTAILS D'UNE DEMANDE
    // =====================================================

    async getRequestById(requestId) {
        const response = await apiClient.get(
            `/employee/requests/${requestId}`
        );

        return response.data.data;
    },

    // =====================================================
    // MODIFICATION DES INFORMATIONS GÉNÉRALES
    // PATCH /employee/requests/:id/general
    // =====================================================

    async updateRequestGeneralInfo(requestId, data) {
        const response = await apiClient.patch(
            `/employee/requests/${requestId}/general`,
            data
        );

        return response.data.data;
    },

    // =====================================================
    // AJOUT D'UN ARTICLE
    // POST /employee/requests/:id/items
    // =====================================================

    async addRequestItem(requestId, itemData) {
        const response = await apiClient.post(
            `/employee/requests/${requestId}/items`,
            itemData
        );

        return response.data.data;
    },

    // =====================================================
    // MODIFICATION D'UN ARTICLE
    // PATCH /employee/requests/:id/items/:itemId
    // =====================================================

    async updateRequestItem(requestId, itemId, itemData) {
        const response = await apiClient.patch(
            `/employee/requests/${requestId}/items/${itemId}`,
            itemData
        );

        return response.data.data;
    },

    // =====================================================
    // SUPPRESSION D'UN ARTICLE
    // DELETE /employee/requests/:id/items/:itemId
    // =====================================================

    async deleteRequestItem(requestId, itemId) {
        const response = await apiClient.delete(
            `/employee/requests/${requestId}/items/${itemId}`
        );

        return response.data.data;
    },

    // =====================================================
    // SUPPRESSION D'UNE DEMANDE
    // DELETE /employee/requests/:id
    // =====================================================

    async deleteRequest(requestId) {
        const response = await apiClient.delete(
            `/employee/requests/${requestId}`
        );

        return response.data.data;
    },

    // =====================================================
    // SUIVI DES BONS DE COMMANDE ET DES RÉCEPTIONS
    // GET /employee/purchase-order-receipts
    // =====================================================

    async getMyPurchaseOrderReceipts() {
        const response = await apiClient.get(
            "/employee/purchase-order-receipts"
        );

        return response.data.data;
    }

};

export default employeeRequestService;
