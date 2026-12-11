
const express = require("express");

const authMiddleware = require("../middlewares/auth.middleware");
const adminMiddleware = require("../middlewares/admin.middleware");

const {
    getDashboard,
} = require("../controllers/adminDashboard.controller");

const {
    validateDashboardQuery,
} = require("../validators/adminDashboard.validator");

const router = express.Router();

router.use(authMiddleware);
router.use(adminMiddleware);

router.get("/", validateDashboardQuery, getDashboard);

module.exports = router;
