
const express = require("express");

const router = express.Router();

const authMiddleware =
    require("../middlewares/auth.middleware");

const adminMiddleware =
    require("../middlewares/admin.middleware");

const adminResourceCategoriesController =
    require("../controllers/adminResourceCategories.controller");

// ========================================
// Authentication & Authorization
// ========================================

router.use(authMiddleware);
router.use(adminMiddleware);

// ========================================
// Resource Categories
// ========================================

// GET /api/admin/resource-categories
// Récupérer les catégories avec pagination et filtres.
router.get(
    "/",
    adminResourceCategoriesController.getAllResourceCategories
);

// GET /api/admin/resource-categories/:id/suppliers
// IMPORTANT: must be before /:id
// Récupérer les fournisseurs associés à une catégorie.
router.get(
    "/:id/suppliers",
    adminResourceCategoriesController.getCategorySuppliers
);

// GET /api/admin/resource-categories/:id
// Récupérer une catégorie par son identifiant.
router.get(
    "/:id",
    adminResourceCategoriesController.getResourceCategoryById
);

// POST /api/admin/resource-categories
// Créer une catégorie.
router.post(
    "/",
    adminResourceCategoriesController.createResourceCategory
);

// PUT /api/admin/resource-categories/:id
// Modifier une catégorie.
router.put(
    "/:id",
    adminResourceCategoriesController.updateResourceCategory
);

// PATCH /api/admin/resource-categories/:id/status
// Activer ou désactiver une catégorie.
router.patch(
    "/:id/status",
    adminResourceCategoriesController.updateResourceCategoryStatus
);

// DELETE /api/admin/resource-categories/:id
// Supprimer une catégorie.
router.delete(
    "/:id",
    adminResourceCategoriesController.deleteResourceCategory
);

module.exports = router;
