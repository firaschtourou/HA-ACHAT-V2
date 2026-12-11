const jwt = require("jsonwebtoken");
const env = require("../config/env");

const generateAccessToken = (user) => {
    return jwt.sign(
        {
            sub: user.id,
            role: user.role,
            departmentId: user.department_id,
        },
        env.jwt.secret,
        {
            expiresIn: env.jwt.expiresIn,
            issuer: "ha-resource-management-api",
            audience: "ha-resource-management-client",
        }
    );
};

const verifyAccessToken = (token) => {
    return jwt.verify(token, env.jwt.secret, {
        issuer: "ha-resource-management-api",
        audience: "ha-resource-management-client",
    });
};

module.exports = {
    generateAccessToken,
    verifyAccessToken,
};
