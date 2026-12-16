
import apiClient from "../apiClient";

const BASE_URL = "/responsable-achat";

// =========================================
// HELPERS
// =========================================

const buildFormData = (files) => {
    const formData = new FormData();

    Array.from(files || []).forEach((file) => {
        formData.append("files", file);
    });

    return formData;
};

const responsableAchatService = {
    // =========================================
    // DASHBOARD
    // =========================================

    async getDashboard() {
        const response = await apiClient.get(
            `${BASE_URL}/dashboard`
        );

        return response.data;
    },

    // =========================================
    // DEMANDES
    // =========================================

    async getApprovedRequests(params = {}) {
        const response = await apiClient.get(
            `${BASE_URL}/requests/approved`,
            { params }
        );

        return response.data;
    },

    async getRequestDetails(requestId) {
        const response = await apiClient.get(
            `${BASE_URL}/requests/${requestId}`
        );

        return response.data;
    },

    async getRequestsForQuotes(params = {}) {
        const response = await apiClient.get(
            `${BASE_URL}/quotes/requests`,
            { params }
        );

        return response.data;
    },

    // =========================================
    // FOURNISSEURS
    // =========================================

    async getActiveSuppliers(params = {}) {
        const response = await apiClient.get(
            `${BASE_URL}/suppliers`,
            { params }
        );

        return response.data;
    },

    // =========================================
    // CONSULTATIONS
    // =========================================

    async getConsultations(params = {}) {
        const response = await apiClient.get(
            `${BASE_URL}/consultations`,
            { params }
        );

        return response.data;
    },

    async getConsultationDetails(consultationId) {
        const response = await apiClient.get(
            `${BASE_URL}/consultations/${consultationId}`
        );

        return response.data;
    },

    async createConsultation(data) {
        const response = await apiClient.post(
            `${BASE_URL}/consultations`,
            data
        );

        return response.data;
    },

    // =========================================
    // DEVIS
    // =========================================

    async getQuotes(consultationId, params = {}) {
        const response = await apiClient.get(
            `${BASE_URL}/consultations/${consultationId}/quotes`,
            { params }
        );

        return response.data;
    },

    async createQuote(consultationId, data) {
        const response = await apiClient.post(
            `${BASE_URL}/consultations/${consultationId}/quotes`,
            data
        );

        return response.data;
    },

    async getQuoteComparison(consultationId) {
        const response = await apiClient.get(
            `${BASE_URL}/consultations/${consultationId}/comparison`
        );

        return response.data;
    },

    async uploadQuoteAttachments(consultationId, files) {
        const formData = buildFormData(files);

        const response = await apiClient.post(
            `${BASE_URL}/consultations/${consultationId}/quotes/attachment`,
            formData
        );

        return response.data;
    },

    
    async receiveSupplierQuote(
        consultationId,
        consultationSupplierId,
        files
    ) {
        const formData = buildFormData(files);

        const response = await apiClient.post(
            `${BASE_URL}/consultations/${consultationId}/suppliers/${consultationSupplierId}/quote-file`,
            formData,
            {
                timeout: 120000 // 2 minutes
            }
        );

        return response.data;
    },


    // =========================================
    // EXTRACTION DES DEVIS
    // =========================================

    async getQuoteExtractions(quoteId) {
        const response = await apiClient.get(
            `${BASE_URL}/quotes/${quoteId}/extractions`
        );

        return response.data;
    },

    async updateQuoteExtractionReview(extractionId, data) {
        const response = await apiClient.put(
            `${BASE_URL}/quotes/extractions/${extractionId}/review`,
            data
        );

        return response.data;
    },

    async confirmQuoteExtraction(extractionId, data = {}) {
        const response = await apiClient.patch(
            `${BASE_URL}/quotes/extractions/${extractionId}/confirm`,
            data
        );

        return response.data;
    },

    // =========================================
    // ARTICLES SÉLECTIONNÉS PAR LE MANAGER
    // =========================================

    async getSelectedArticles(params = {}) {
        const response = await apiClient.get(
            `${BASE_URL}/selected-articles`,
            { params }
        );

        return response.data;
    },

    // =========================================
    // PRISE EN CHARGE DES ARTICLES
    // =========================================

    async confirmSelectedArticlesHandling(data) {
        const response = await apiClient.post(
            `${BASE_URL}/selected-articles/confirm-handling`,
            data
        );

        return response.data;
    },

    // =========================================
    // EMAILS FOURNISSEURS
    // =========================================

    async sendConsultationEmails(consultationId, data = {}) {
        const response = await apiClient.post(
            `${BASE_URL}/consultations/${consultationId}/send-emails`,
            data
        );

        return response.data;
    },

    async checkConsultationEmailDelivery(consultationId, data = {}) {
        const response = await apiClient.post(
            `${BASE_URL}/consultations/${consultationId}/check-email-delivery`,
            data
        );

        return response.data;
    },

    // =========================================
    // RÉCEPTIONS
    // =========================================

    async getPurchaseOrderReceiptItems(params = {}) {
        const response = await apiClient.get(
            `${BASE_URL}/purchase-order-receipts`,
            { params }
        );

        return response.data;
    },

    async receivePurchaseOrderItem(receiptId, data) {
        const response = await apiClient.post(
            `${BASE_URL}/purchase-order-receipts/${receiptId}/receive`,
            data
        );

        return response.data;
    },

    async getPurchaseOrderReceiptHistory(receiptId) {
        const response = await apiClient.get(
            `${BASE_URL}/purchase-order-receipts/${receiptId}/history`
        );

        return response.data;
    }
};

export default responsableAchatService;
