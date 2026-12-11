
const express = require("express");

const authMiddleware = require("../middlewares/auth.middleware");
const roleMiddleware = require("../middlewares/role.middleware");

const employeeRequestsController = require(
    "../controllers/employeeRequests.controller"
);

const router = express.Router();

// Toutes les routes nécessitent un employé authentifié.
router.use(authMiddleware);
router.use(roleMiddleware("EMPLOYEE"));

// Catégories disponibles pour le département.
router.get(
    "/resources",
    employeeRequestsController.getResources
);

router.get(
    "/dashboard",
    employeeRequestsController.getDashboard
);

// Créer une demande.
router.post(
    "/requests",
    employeeRequestsController.createRequest
);

// Consulter ses demandes.
router.get(
    "/requests",
    employeeRequestsController.getMyRequests
);

// Consulter une demande.
router.get(
    "/requests/:id",
    employeeRequestsController.getMyRequestById
);

router.get(
    "/departments",
    employeeRequestsController.getDepartments
);

router.get(
    "/departments/:departmentId/categories",
    employeeRequestsController.getDepartmentCategories
);

router.get(
    "/departments/:departmentId/beneficiaries",
    employeeRequestsController.getDepartmentBeneficiaries
);


// Modifier une demande en attente.
router.put(
    "/requests/:id",
    employeeRequestsController.updateMyRequest
);

// Supprimer une demande en attente.
router.delete(
    "/requests/:id",
    employeeRequestsController.deleteMyRequest
);


router.post(
    "/requests/:id/items",
    employeeRequestsController.addRequestItem
);

router.patch(
    "/requests/:id/items/:itemId",
    employeeRequestsController.updateRequestItem
);

router.delete(
    "/requests/:id/items/:itemId",
    employeeRequestsController.deleteRequestItem
);
// Suivi des bons de commande de l'employé connecté.
router.get(
    "/purchase-order-receipts",
    employeeRequestsController.getMyPurchaseOrderReceipts
);

// Modifier uniquement le titre et la justification.
router.patch(
    "/requests/:id/general",
    employeeRequestsController.updateMyRequestGeneralInfo
);

module.exports = router;
