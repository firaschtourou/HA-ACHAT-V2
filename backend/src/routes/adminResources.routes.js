const express = require("express");

const adminResourceController =
    require("../controllers/adminResources.controller");

const authMiddleware =
    require("../middlewares/auth.middleware");

const adminMiddleware =
    require("../middlewares/admin.middleware");

const router = express.Router();

/*
|--------------------------------------------------------------------------
| ADMIN RESOURCE CATEGORIES
|--------------------------------------------------------------------------
|
| Toutes les routes sont protégées :
|
| JWT
| ↓
| ADMIN
|
|--------------------------------------------------------------------------
*/

router.use(authMiddleware);
router.use(adminMiddleware);

// ============================================================
// GET ALL RESOURCE CATEGORIES
// ============================================================

router.get(
    "/",
    adminResourceController.getResourceCategories
);

// ============================================================
// GET RESOURCE CATEGORY BY ID
// ============================================================

router.get(
    "/:id",
    adminResourceController.getResourceCategoryById
);

// ============================================================
// CREATE RESOURCE CATEGORY
// ============================================================

router.post(
    "/",
    adminResourceController.createResourceCategory
);

// ============================================================
// UPDATE RESOURCE CATEGORY
// ============================================================

router.put(
    "/:id",
    adminResourceController.updateResourceCategory
);

// ============================================================
// DEACTIVATE RESOURCE CATEGORY
// ============================================================

router.delete(
    "/:id",
    adminResourceController.deleteResourceCategory
);

// ============================================================
// ACTIVATE RESOURCE CATEGORY
// ============================================================

router.patch(
    "/:id/activate",
    adminResourceController.activateResourceCategory
);

module.exports = router;
