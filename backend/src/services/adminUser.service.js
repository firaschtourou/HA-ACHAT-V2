
const adminUserRepository =
    require("../repositories/adminUser.repository");

const {
    hashPassword,
} = require("../utils/password");

const ROLES =
    require("../constants/roles");

// ==================================================
// CONSTANTS
// ==================================================

const ALLOWED_ROLES = Object.values(ROLES);

// ==================================================
// HELPERS
// ==================================================

const normalizeEmail = (email) => {
    if (
        typeof email !== "string" ||
        !email.trim()
    ) {
        throw new Error("INVALID_EMAIL");
    }

    return email.trim().toLowerCase();
};

const normalizeText = (value, field) => {
    if (
        typeof value !== "string" ||
        !value.trim()
    ) {
        throw new Error(
            `INVALID_${field.toUpperCase()}`
        );
    }

    return value.trim();
};

const normalizeNullableText = (value) => {
    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        return null;
    }

    if (typeof value !== "string") {
        throw new Error("INVALID_TEXT");
    }

    return value.trim() || null;
};

const validateRole = (role) => {
    if (!ALLOWED_ROLES.includes(role)) {
        throw new Error("INVALID_ROLE");
    }

    return role;
};

const validatePassword = (password) => {
    if (
        typeof password !== "string" ||
        password.length < 8
    ) {
        throw new Error("WEAK_PASSWORD");
    }

    if (!/[A-Z]/.test(password)) {
        throw new Error("WEAK_PASSWORD");
    }

    if (!/[a-z]/.test(password)) {
        throw new Error("WEAK_PASSWORD");
    }

    if (!/[0-9]/.test(password)) {
        throw new Error("WEAK_PASSWORD");
    }

    return password;
};

const normalizeDepartmentId = (departmentId) => {
    if (
        departmentId === null ||
        departmentId === undefined ||
        departmentId === ""
    ) {
        return null;
    }

    const value = Number(departmentId);

    if (
        !Number.isInteger(value) ||
        value <= 0
    ) {
        throw new Error("INVALID_DEPARTMENT_ID");
    }

    return value;
};

const normalizeStatus = (status) => {
    if (typeof status !== "boolean") {
        throw new Error("INVALID_STATUS");
    }

    return status;
};

const normalizeUserId = (id) => {
    const userId = Number(id);

    if (
        !Number.isSafeInteger(userId) ||
        userId <= 0
    ) {
        throw new Error("INVALID_USER_ID");
    }

    return userId;
};

// ==================================================
// GET USERS
// ==================================================

const getUsers = async ({
    page = 1,
    limit = 10,
    search = "",
    role = null,
    status = null,
    departmentId = null,
    sortBy = "createdAt",
    sortOrder = "desc",
}) => {
    const parsedPage = Number(page);
    const parsedLimit = Number(limit);

    if (
        !Number.isInteger(parsedPage) ||
        parsedPage < 1
    ) {
        throw new Error("INVALID_PAGE");
    }

    if (
        !Number.isInteger(parsedLimit) ||
        parsedLimit < 1 ||
        parsedLimit > 100
    ) {
        throw new Error("INVALID_LIMIT");
    }

    if (role) {
        validateRole(role);
    }

    let parsedStatus = null;

    if (
        status !== null &&
        status !== undefined &&
        status !== ""
    ) {
        if (
            status === true ||
            status === "true"
        ) {
            parsedStatus = true;
        } else if (
            status === false ||
            status === "false"
        ) {
            parsedStatus = false;
        } else {
            throw new Error("INVALID_STATUS");
        }
    }

    let parsedDepartmentId = null;

    if (
        departmentId !== null &&
        departmentId !== undefined &&
        departmentId !== ""
    ) {
        parsedDepartmentId =
            normalizeDepartmentId(departmentId);
    }

    const result =
        await adminUserRepository.findUsers({
            page: parsedPage,
            limit: parsedLimit,
            search:
                typeof search === "string"
                    ? search.trim()
                    : "",
            role,
            status: parsedStatus,
            departmentId: parsedDepartmentId,
            sortBy,
            sortOrder,
        });

    const totalPages = Math.ceil(
        result.total / parsedLimit
    );

    return {
        users: result.users,
        pagination: {
            page: parsedPage,
            limit: parsedLimit,
            total: result.total,
            totalPages,
        },
    };
};

// ==================================================
// GET USER
// ==================================================

const getUserById = async (id) => {
    const userId = normalizeUserId(id);

    const user =
        await adminUserRepository.findUserById(userId);

    if (!user) {
        throw new Error("USER_NOT_FOUND");
    }

    return user;
};

// ==================================================
// CREATE USER
// ==================================================

const createUser = async ({
    firstName,
    lastName,
    email,
    password,
    role,
    departmentId = null,
    position = null,
    status = true,
}) => {
    const normalizedFirstName =
        normalizeText(firstName, "first_name");

    const normalizedLastName =
        normalizeText(lastName, "last_name");

    const normalizedEmail =
        normalizeEmail(email);

    const normalizedRole =
        validateRole(role);

    const normalizedPassword =
        validatePassword(password);

    const normalizedDepartmentId =
        normalizeDepartmentId(departmentId);

    const normalizedPosition =
        normalizeNullableText(position);

    const normalizedStatus =
        normalizeStatus(status);

    // Recherche également parmi les utilisateurs archivés.
    const existingUser =
        await adminUserRepository.findUserByEmail(
            normalizedEmail
        );

    if (existingUser) {
        throw new Error("EMAIL_ALREADY_EXISTS");
    }

    const passwordHash =
        await hashPassword(normalizedPassword);

    return adminUserRepository.createUser({
        firstName: normalizedFirstName,
        lastName: normalizedLastName,
        email: normalizedEmail,
        passwordHash,
        role: normalizedRole,
        departmentId: normalizedDepartmentId,
        position: normalizedPosition,
        status: normalizedStatus,
    });
};

// ==================================================
// UPDATE USER
// ==================================================

const updateUser = async (
    id,
    data,
    currentAdminId
) => {
    const userId = normalizeUserId(id);

    if (!data || typeof data !== "object") {
        throw new Error("INVALID_USER_DATA");
    }

    // Vérifier que l'utilisateur existe et n'est pas archivé.
    const existingUser =
        await adminUserRepository.findUserById(userId);

    if (!existingUser) {
        throw new Error("USER_NOT_FOUND");
    }

    // Normalisation.
    const normalizedFirstName =
        normalizeText(data.firstName, "first_name");

    const normalizedLastName =
        normalizeText(data.lastName, "last_name");

    const normalizedEmail =
        normalizeEmail(data.email);

    const normalizedRole =
        validateRole(data.role);

    const normalizedDepartmentId =
        normalizeDepartmentId(data.departmentId);

    const normalizedPosition =
        normalizeNullableText(data.position);

    let normalizedStatus = existingUser.status;

    if (data.status !== undefined) {
        normalizedStatus = normalizeStatus(data.status);
    }

    // Vérification unicité email.
    const emailOwner =
        await adminUserRepository.findUserByEmail(
            normalizedEmail
        );

    if (
        emailOwner &&
        Number(emailOwner.id) !== userId
    ) {
        throw new Error("EMAIL_ALREADY_EXISTS");
    }

    // Protection administrateur connecté.
    if (Number(currentAdminId) === userId) {
        if (normalizedStatus === false) {
            throw new Error(
                "CANNOT_DISABLE_CURRENT_ADMIN"
            );
        }

        if (normalizedRole !== ROLES.ADMIN) {
            throw new Error(
                "CANNOT_CHANGE_OWN_ADMIN_ROLE"
            );
        }
    }

    const updatedUser =
        await adminUserRepository.updateUser(
            userId,
            {
                firstName: normalizedFirstName,
                lastName: normalizedLastName,
                email: normalizedEmail,
                role: normalizedRole,
                departmentId: normalizedDepartmentId,
                position: normalizedPosition,
                status: normalizedStatus,
            }
        );

    if (!updatedUser) {
        throw new Error("USER_NOT_FOUND");
    }

    return updatedUser;
};

// ==================================================
// UPDATE STATUS
// ==================================================

const updateUserStatus = async (
    id,
    status,
    currentAdminId
) => {
    const userId = normalizeUserId(id);

    const normalizedStatus =
        normalizeStatus(status);

    if (Number(currentAdminId) === userId) {
        throw new Error("CANNOT_CHANGE_OWN_STATUS");
    }

    const user =
        await adminUserRepository.findUserById(userId);

    if (!user) {
        throw new Error("USER_NOT_FOUND");
    }

    const updatedUser =
        await adminUserRepository.updateUserStatus(
            userId,
            normalizedStatus
        );

    if (!updatedUser) {
        throw new Error("USER_NOT_FOUND");
    }

    return updatedUser;
};

// ==================================================
// RESET USER PASSWORD
// ==================================================

const resetUserPassword = async (id, password) => {
    const userId = normalizeUserId(id);

    const normalizedPassword =
        validatePassword(password);

    const user =
        await adminUserRepository.findUserById(userId);

    if (!user) {
        throw new Error("USER_NOT_FOUND");
    }

    const passwordHash =
        await hashPassword(normalizedPassword);

    const updatedUser =
        await adminUserRepository.updateUserPassword(
            userId,
            passwordHash
        );

    if (!updatedUser) {
        throw new Error("USER_NOT_FOUND");
    }

    return {
        success: true,
    };
};

// ==================================================
// ARCHIVE USER
// ==================================================

const deleteUser = async (
    id,
    currentAdminId
) => {
    const userId = normalizeUserId(id);

    // Protection contre l'archivage de soi-même.
    if (Number(currentAdminId) === userId) {
        throw new Error(
            "CANNOT_DELETE_CURRENT_ADMIN"
        );
    }

    // Vérifier que l'utilisateur existe et n'est pas déjà archivé.
    const user =
        await adminUserRepository.findUserById(userId);

    if (!user) {
        throw new Error("USER_NOT_FOUND");
    }

    // Archivage logique.
    const archivedUser =
        await adminUserRepository.archiveUser(userId);

    if (!archivedUser) {
        throw new Error("USER_NOT_FOUND");
    }

    return {
        id: archivedUser.id,
        deletedAt: archivedUser.deleted_at,
    };
};

// ==================================================
// EXPORTS
// ==================================================

module.exports = {
    getUsers,
    getUserById,
    createUser,
    updateUser,
    updateUserStatus,
    resetUserPassword,
    deleteUser,
};
