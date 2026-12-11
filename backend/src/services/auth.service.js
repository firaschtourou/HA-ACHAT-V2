
const authRepository = require("../repositories/auth.repository");

const {
    comparePassword,
    hashPassword,
} = require("../utils/password");

const {
    generateAccessToken,
} = require("../utils/generateToken");

// ==================================================
// SANITIZE USER
// Ne jamais retourner le hash du mot de passe.
// ==================================================

const sanitizeUser = (user) => {
    if (!user) {
        return null;
    }

    const {
        password,
        password_hash,
        ...safeUser
    } = user;

    return safeUser;
};

// ==================================================
// LOGIN
// ==================================================

const login = async (email, password) => {
    const user = await authRepository.findUserByEmail(email);

    if (!user) {
        throw new Error("INVALID_CREDENTIALS");
    }

    if (!user.status) {
        throw new Error("ACCOUNT_DISABLED");
    }

    const passwordValid = await comparePassword(
        password,
        user.password
    );

    if (!passwordValid) {
        throw new Error("INVALID_CREDENTIALS");
    }

    const token = generateAccessToken(user);

    return {
        user: sanitizeUser(user),
        accessToken: token,
    };
};

// ==================================================
// CURRENT USER
// ==================================================

const getCurrentUser = async (userId) => {
    const user = await authRepository.findUserById(userId);

    if (!user) {
        throw new Error("USER_NOT_FOUND");
    }

    if (!user.status) {
        throw new Error("ACCOUNT_DISABLED");
    }

    return sanitizeUser(user);
};

// ==================================================
// UPDATE PROFILE
// Modifie uniquement first_name et last_name.
// ==================================================

const updateProfile = async (
    userId,
    firstName,
    lastName
) => {
    const user = await authRepository.findUserById(userId);

    if (!user) {
        throw new Error("USER_NOT_FOUND");
    }

    if (!user.status) {
        throw new Error("ACCOUNT_DISABLED");
    }

    const updatedUser = await authRepository.updateProfile(
        userId,
        firstName.trim(),
        lastName.trim()
    );

    if (!updatedUser) {
        throw new Error("PROFILE_UPDATE_FAILED");
    }

    return sanitizeUser(updatedUser);
};

// ==================================================
// CHANGE PASSWORD
// ==================================================

const changePassword = async (
    userId,
    currentPassword,
    newPassword
) => {
    const user =
        await authRepository.findUserWithPasswordById(userId);

    if (!user) {
        throw new Error("USER_NOT_FOUND");
    }

    if (!user.status) {
        throw new Error("ACCOUNT_DISABLED");
    }

    const passwordValid = await comparePassword(
        currentPassword,
        user.password
    );

    if (!passwordValid) {
        throw new Error("INVALID_CURRENT_PASSWORD");
    }

    const samePassword = await comparePassword(
        newPassword,
        user.password
    );

    if (samePassword) {
        throw new Error("PASSWORD_SAME_AS_OLD");
    }

    const hashedPassword = await hashPassword(newPassword);

    const updatedUser = await authRepository.updatePassword(
        userId,
        hashedPassword
    );

    if (!updatedUser) {
        throw new Error("PASSWORD_UPDATE_FAILED");
    }

    return sanitizeUser(updatedUser);
};

// ==================================================
// EXPORTS
// ==================================================

module.exports = {
    login,
    getCurrentUser,
    updateProfile,
    changePassword,
};
