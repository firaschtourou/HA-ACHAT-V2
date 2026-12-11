const express = require("express");

const adminUserController =
    require("../controllers/adminUser.controller");

const authMiddleware =
    require("../middlewares/auth.middleware");

const adminMiddleware =
    require("../middlewares/admin.middleware");

const {
    validateCreateUser,
    validateUpdateUser,
    validateStatus,
    validateResetPassword,
} =
    require("../validators/adminUser.Validator");

const router = express.Router();

/*
|--------------------------------------------------------------------------
| ADMIN USERS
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

// ==================================================
// GET ALL USERS
// ==================================================

router.get(
    "/",
    adminUserController.getUsers
);

// ==================================================
// GET USER BY ID
// ==================================================

router.get(
    "/:id",
    adminUserController.getUserById
);

// ==================================================
// CREATE USER
// ==================================================

router.post(
    "/",
    validateCreateUser,
    adminUserController.createUser
);

// ==================================================
// UPDATE USER
// ==================================================

router.put(
    "/:id",
    validateUpdateUser,
    adminUserController.updateUser
);

// ==================================================
// UPDATE STATUS
// ==================================================

router.patch(
    "/:id/status",
    validateStatus,
    adminUserController.updateUserStatus
);

// ==================================================
// RESET USER PASSWORD
// ==================================================

router.patch(
    "/:id/password",
    validateResetPassword,
    adminUserController.resetUserPassword
);

// ==================================================
// DELETE USER
// ==================================================

router.delete(
    "/:id",
    adminUserController.deleteUser
);

module.exports = router;
