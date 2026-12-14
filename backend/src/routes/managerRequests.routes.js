
const express = require("express");

const authMiddleware = require("../middlewares/auth.middleware");
const roleMiddleware = require("../middlewares/role.middleware");

const controller = require("../controllers/managerRequests.controller");

const router = express.Router();

console.log(
    "[MANAGER ROUTES] Fichier managerRequests.routes.js chargé"
);

// Toutes les routes exigent une authentification et le rôle MANAGER.
router.use(authMiddleware);
router.use(roleMiddleware("MANAGER"));

// Tableau de bord
router.get("/dashboard", controller.getDashboard);

// =====================================================
// DÉPARTEMENTS, CATÉGORIES ET BÉNÉFICIAIRES
// =====================================================

router.get(
    "/departments",
    controller.getDepartments
);

router.get(
    "/departments/:departmentId/categories",
    controller.getDepartmentCategories
);

router.get(
    "/departments/:departmentId/beneficiaries",
    controller.getDepartmentBeneficiaries
);

// Suivi des bons de commande et des livraisons
router.get(
    "/purchase-order-receipts",
    controller.getManagerPurchaseOrderReceipts
);

// Demandes
router.get("/requests", controller.getRequests);
router.get("/requests/:id", controller.getRequestById);

router.put("/requests/:id", controller.updateRequest);
router.patch("/requests/:id/approve", controller.approveRequest);
router.patch("/requests/:id/revision", controller.requestRevision);

router.delete("/requests/:id", controller.deleteRequest);
// Ajout d'un article à une demande
router.post(
    "/requests/:id/items",
    controller.createRequestItem
);
router.put(
    "/requests/:id/items/:itemId",
    controller.updateRequestItem
);

router.delete(
    "/requests/:id/items/:itemId",
    controller.deleteRequestItem
);

// Consultation des devis reçus
router.get("/quotes", controller.getManagerQuotes);

// Ouverture ou téléchargement sécurisé d'une pièce jointe
router.get(
    "/quotes/attachments/:attachmentId",
    controller.getManagerQuoteAttachment
);

// Consultation détaillée d'un devis et de ses articles
router.get(
    "/quotes/:quoteId",
    controller.getManagerQuoteById
);

// Enregistrement de la sélection des articles par le Manager
router.patch(
    "/quotes/:quoteId/selection",
    controller.saveManagerQuoteSelection
);

// Consultation globale de tous les devis d'une demande
router.get(
    "/requests/:id/quotes",
    controller.getManagerQuotesByRequestId
);

module.exports = router;
