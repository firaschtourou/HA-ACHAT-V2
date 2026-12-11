
const express = require("express");

const controller = require("../controllers/responsableAchat.controller");

const responsableAchatMiddleware = require(
    "../middlewares/responsableAchat.middleware"
);

const quoteUpload = require("../middlewares/quoteUpload.middleware");

const router = express.Router();

// =====================================================
// MIDDLEWARES
// =====================================================

// Protection de toutes les routes Responsable Achat.
router.use(...responsableAchatMiddleware);

// =====================================================
// TABLEAU DE BORD
// =====================================================

router.get(
    "/dashboard",
    controller.getDashboard
);

// =====================================================
// DEMANDES
// =====================================================

// Liste des demandes destinées aux fournisseurs.
router.get(
    "/quotes/requests",
    controller.getRequestsForQuotes
);

// Liste des demandes approuvées.
router.get(
    "/requests/approved",
    controller.getApprovedRequests
);

// Détails d'une demande.
router.get(
    "/requests/:requestId",
    controller.getRequestDetails
);

// =====================================================
// FOURNISSEURS
// =====================================================

router.get(
    "/suppliers",
    controller.getActiveSuppliers
);

// =====================================================
// CONSULTATIONS
// =====================================================

// Liste des consultations.
router.get(
    "/consultations",
    controller.getConsultations
);

// Création d'une consultation.
router.post(
    "/consultations",
    controller.createConsultation
);

// Détails d'une consultation.
router.get(
    "/consultations/:consultationId",
    controller.getConsultationDetails
);

// =====================================================
// DEVIS DES FOURNISSEURS
// =====================================================

// Liste des devis d'une consultation.
router.get(
    "/consultations/:consultationId/quotes",
    controller.getQuotes
);

// Création d'un devis.
router.post(
    "/consultations/:consultationId/quotes",
    controller.createQuote
);

// Comparaison des devis.
router.get(
    "/consultations/:consultationId/comparison",
    controller.getQuoteComparison
);

// Dépôt de pièces jointes sur un devis.
router.post(
    "/consultations/:consultationId/quotes/attachment",
    quoteUpload.array("files", 10),
    controller.uploadQuoteAttachment
);

// Réception du devis d'un fournisseur.
router.post(
    "/consultations/:consultationId/suppliers/:consultationSupplierId/quote-file",
    quoteUpload.array("files", 10),
    controller.receiveSupplierQuote
);

// =====================================================
// EXTRACTION ET VALIDATION DES DEVIS
// =====================================================

// Consultation des données extraites.
router.get(
    "/quotes/:quoteId/extractions",
    controller.getQuoteExtractions
);

// Correction des données extraites.
router.put(
    "/quotes/extractions/:extractionId/review",
    controller.updateQuoteExtractionReview
);

// Confirmation définitive de l'extraction.
router.patch(
    "/quotes/extractions/:extractionId/confirm",
    controller.confirmQuoteExtraction
);

// =====================================================
// ARTICLES SÉLECTIONNÉS PAR LE MANAGER
// =====================================================

// Liste des articles sélectionnés par le Manager.
router.get(
    "/selected-articles",
    controller.getSelectedArticles
);

// =====================================================
// PRISE EN CHARGE DES ARTICLES
// =====================================================

// Confirmation de la prise en charge des articles
// par le Responsable Achat.
//
// IMPORTANT :
// Cette opération enregistre uniquement la prise en charge
// dans PostgreSQL. Elle n'envoie aucun bon de commande.
//
// Le bon de commande est créé et envoyé en dehors de HA.
router.post(
    "/selected-articles/confirm-handling",
    controller.confirmSelectedArticlesHandling
);

// =====================================================
// EMAILS DES CONSULTATIONS
// =====================================================

// Envoi des demandes de devis aux fournisseurs.
// Cette fonctionnalité reste active.
router.post(
    "/consultations/:consultationId/send-emails",
    controller.sendConsultationEmails
);

// Vérification des notifications de rejet Gmail via IMAP.
router.post(
    "/consultations/:consultationId/check-email-delivery",
    controller.checkConsultationEmailDelivery
);

// =====================================================
// RÉCEPTIONS DES ARTICLES
// =====================================================

// Liste des articles pris en charge à réceptionner.
router.get(
    "/purchase-order-receipts",
    controller.getPurchaseOrderReceiptItems
);

// Enregistrement d'une réception partielle ou totale.
router.post(
    "/purchase-order-receipts/:receiptId/receive",
    controller.receivePurchaseOrderItem
);

// Historique des réceptions d'un article.
router.get(
    "/purchase-order-receipts/:receiptId/history",
    controller.getPurchaseOrderReceiptHistory
);

// =====================================================

module.exports = router;
