const express = require("express");

const authController =
    require("../controllers/auth.controller");

const authMiddleware =
    require("../middlewares/auth.middleware");

const validationMiddleware =
    require("../middlewares/validation.middleware");

const {
    loginSchema,
    updateProfileSchema,
    changePasswordSchema,
    forgotPasswordSchema,
    verifyResetCodeSchema,
    resetPasswordSchema,
} = require("../validators/auth.validator");

const router = express.Router();

/*
 * LOGIN
 */
router.post(
    "/login",
    validationMiddleware(loginSchema),
    authController.login
);

/*
 * FORGOT PASSWORD
 */
router.post(
    "/forgot-password",
    validationMiddleware(forgotPasswordSchema),
    authController.forgotPassword
);

/*
 * VERIFY RESET CODE
 */
router.post(
    "/verify-reset-code",
    validationMiddleware(verifyResetCodeSchema),
    authController.verifyResetCode
);

/*
 * RESET PASSWORD
 */
router.post(
    "/reset-password",
    validationMiddleware(resetPasswordSchema),
    authController.resetPassword
);

/*
 * CURRENT USER
 */
router.get(
    "/me",
    authMiddleware,
    authController.me
);

/*
 * LOGOUT
 */
router.post(
    "/logout",
    authMiddleware,
    authController.logout
);

/*
 * CHANGE PASSWORD
 */
router.patch(
    "/change-password",
    authMiddleware,
    validationMiddleware(changePasswordSchema),
    authController.changePassword
);


/*
 * UPDATE PROFILE
 */
router.patch(
    "/profile",
    authMiddleware,
    validationMiddleware(updateProfileSchema),
    authController.updateProfile
);


module.exports = router;
