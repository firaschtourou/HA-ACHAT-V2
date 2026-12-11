
const express = require("express");

const authMiddleware = require("../middlewares/auth.middleware");
const controller = require("../controllers/notifications.controller");

const router = express.Router();

router.use(authMiddleware);

router.get("/", controller.getNotifications);
router.get("/unread-count", controller.getUnreadCount);
router.patch("/read-all", controller.markAllAsRead);
router.patch("/:id/read", controller.markAsRead);

module.exports = router;
