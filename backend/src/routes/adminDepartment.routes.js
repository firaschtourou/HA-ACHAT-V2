const express = require("express");

const router = express.Router();

const authMiddleware =
require("../middlewares/auth.middleware");

const adminMiddleware =
require("../middlewares/admin.middleware");

const departmentController =
require("../controllers/adminDepartment.controller");

const {
validateCreateDepartment,
validateUpdateDepartment,
validateDepartmentStatus,
} =
require("../validators/adminDepartment.validator");

// ========================================
// Authentication & Authorization
// ========================================

router.use(authMiddleware);
router.use(adminMiddleware);

// ========================================
// Managers
// IMPORTANT: must be before /:id
// ========================================

router.get(
"/managers",
departmentController.getManagers
);

// ========================================
// Departments
// ========================================

router.get(
"/",
departmentController.getDepartments
);

router.get(
"/:id",
departmentController.getDepartmentById
);

router.post(
"/",
validateCreateDepartment,
departmentController.createDepartment
);

router.put(
"/:id",
validateUpdateDepartment,
departmentController.updateDepartment
);

router.patch(
"/:id/status",
validateDepartmentStatus,
departmentController.updateDepartmentStatus
);

router.delete(
"/:id",
departmentController.deleteDepartment
);

module.exports = router;
