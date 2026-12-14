
import apiClient from "../apiClient";

const managerRequestsService = {
    // =========================================
    // REQUESTS
    // =========================================

    async getRequests(params = {}) {
        const response = await apiClient.get("/manager/requests", {
            params
        });

        return {
            items: response.data.data,
            department: response.data.department,
            pagination: response.data.pagination
        };
    },

    async getRequestById(requestId) {
        const response = await apiClient.get(
            `/manager/requests/${requestId}`
        );

        return response.data.data;
    },

    async getDepartments() {
        const response = await apiClient.get("/manager/departments");
        return response.data.data;
    },

    async getDepartmentCategories(departmentId) {
        const response = await apiClient.get(
            `/manager/departments/${departmentId}/categories`
        );

        return response.data.data;
    },

    async getDepartmentBeneficiaries(departmentId) {
        const response = await apiClient.get(
            `/manager/departments/${departmentId}/beneficiaries`
        );

        return response.data.data;
    },

    async updateRequest(requestId, requestData) {
        const response = await apiClient.put(
            `/manager/requests/${requestId}`,
            requestData
        );

        return response.data.data;
    },

    async approveRequest(requestId, comment = "") {
        const response = await apiClient.patch(
            `/manager/requests/${requestId}/approve`,
            { comment }
        );

        return response.data.data;
    },

    async requestRevision(requestId, comment) {
        const response = await apiClient.patch(
            `/manager/requests/${requestId}/revision`,
            { comment }
        );

        return response.data.data;
    },

    async deleteRequest(requestId) {
        const response = await apiClient.delete(
            `/manager/requests/${requestId}`
        );

        return response.data.data;
    },

    async createRequestItem(requestId, itemData) {
        const response = await apiClient.post(
            `/manager/requests/${requestId}/items`,
            itemData
        );

        return response.data.data;
    },

    async updateRequestItem(requestId, itemId, itemData) {
        const response = await apiClient.put(
            `/manager/requests/${requestId}/items/${itemId}`,
            itemData
        );

        return response.data.data;
    },

    async deleteRequestItem(requestId, itemId) {
        const response = await apiClient.delete(
            `/manager/requests/${requestId}/items/${itemId}`
        );

        return response.data.data;
    },

    // =========================================
    // PURCHASE ORDER TRACKING
    // =========================================

    async getPurchaseOrderReceipts() {
        const response = await apiClient.get(
            "/manager/purchase-order-receipts"
        );

        return {
            items: response.data.data || [],
            count: response.data.count || 0
        };
    },

    // =========================================
    // QUOTES
    // =========================================

    async getQuotes() {
        const response = await apiClient.get("/manager/quotes");
        return response.data.data;
    },

    async getQuoteById(quoteId) {
        const response = await apiClient.get(
            `/manager/quotes/${quoteId}`
        );

        return response.data.data;
    },

    async getQuotesByRequestId(requestId) {
        const response = await apiClient.get(
            `/manager/requests/${requestId}/quotes`
        );

        return response.data.data;
    },

    async saveQuoteSelection(quoteId, items) {
        const response = await apiClient.patch(
            `/manager/quotes/${quoteId}/selection`,
            { items }
        );

        return response.data.data;
    },

    async getQuoteAttachment(attachmentId) {
        const response = await apiClient.get(
            `/manager/quotes/attachments/${attachmentId}`,
            {
                responseType: "blob"
            }
        );

        return response.data;
    }
};

export default managerRequestsService;
