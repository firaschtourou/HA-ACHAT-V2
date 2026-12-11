const authMiddleware = require("./auth.middleware");
const roleMiddleware = require("./role.middleware");

const responsableAchatMiddleware = [
    authMiddleware,
    roleMiddleware("RESPONSABLE_ACHAT"),
];

module.exports = responsableAchatMiddleware;
