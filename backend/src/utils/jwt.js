const jwt = require("jsonwebtoken");

const env = require("../config/env");

function generateAccessToken(user) {
    return jwt.sign(
        {
            sub: user.id,
            role: user.role,
            type: "access",
        },
        env.jwtAccessSecret,
        {
            expiresIn:
                env.jwtAccessExpiresIn,
        }
    );
}

function generateRefreshToken(user) {
    return jwt.sign(
        {
            sub: user.id,
            type: "refresh",
        },
        env.jwtRefreshSecret,
        {
            expiresIn:
                env.jwtRefreshExpiresIn,
        }
    );
}

function verifyAccessToken(token) {
    return jwt.verify(
        token,
        env.jwtAccessSecret
    );
}

function verifyRefreshToken(token) {
    return jwt.verify(
        token,
        env.jwtRefreshSecret
    );
}

module.exports = {
    generateAccessToken,
    generateRefreshToken,
    verifyAccessToken,
    verifyRefreshToken,
};
