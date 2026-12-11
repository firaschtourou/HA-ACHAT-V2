const ROLES = require("../constants/roles");

const adminMiddleware = (req, res, next) => {
    try {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        if (req.user.role !== ROLES.ADMIN) {
            return res.status(403).json({
                success: false,
                message: "Admin access required",
            });
        }

        next();
    } catch (error) {
        next(error);
    }
};

module.exports = adminMiddleware;
