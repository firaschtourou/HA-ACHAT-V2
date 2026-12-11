
const express = require("express");

const router = express.Router();

const authMiddleware = require("../middlewares/auth.middleware");
const adminMiddleware = require("../middlewares/admin.middleware");

const controller = require("../controllers/adminSettings.controller");

router.use(authMiddleware);
router.use(adminMiddleware);

// GET /api/admin/settings
router.get("/", controller.getSettings);

// PUT /api/admin/settings
router.put("/", controller.saveSettings);

// POST /api/admin/settings/reset
router.post("/reset", controller.resetSettings);

// GET /api/admin/settings/system-info
router.get("/system-info", controller.getSystemInfo);

module.exports = router;
