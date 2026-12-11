const adminUserService =
    require("../services/adminUser.service");

const {
    successResponse,
} = require("../utils/response");

// ==================================================
// GET USERS
// ==================================================

const getUsers = async (
    req,
    res,
    next
) => {
    try {
        const {
            page,
            limit,
            search,
            role,
            status,
            departmentId,
            sortBy,
            sortOrder,
        } = req.query;

        const result =
            await adminUserService.getUsers({
                page,
                limit,
                search,
                role,
                status,
                departmentId,
                sortBy,
                sortOrder,
            });

        return successResponse(
            res,
            200,
            "Users retrieved successfully.",
            result
        );
    } catch (error) {
        next(error);
    }
};

// ==================================================
// GET USER BY ID
// ==================================================

const getUserById = async (
    req,
    res,
    next
) => {
    try {
        const user =
            await adminUserService.getUserById(
                req.params.id
            );

        return successResponse(
            res,
            200,
            "User retrieved successfully.",
            user
        );
    } catch (error) {
        next(error);
    }
};

// ==================================================
// CREATE USER
// ==================================================

const createUser = async (
    req,
    res,
    next
) => {
    try {
        const user =
            await adminUserService.createUser(
                req.body
            );

        return successResponse(
            res,
            201,
            "User created successfully.",
            user
        );
    } catch (error) {
        next(error);
    }
};

// ==================================================
// UPDATE USER
// ==================================================

const updateUser = async (
    req,
    res,
    next
) => {
    try {
        const user =
            await adminUserService.updateUser(
                req.params.id,
                req.body,
                req.user.id
            );

        return successResponse(
            res,
            200,
            "User updated successfully.",
            user
        );
    } catch (error) {
        next(error);
    }
};

// ==================================================
// UPDATE STATUS
// ==================================================

const updateUserStatus = async (
    req,
    res,
    next
) => {
    try {
        const user =
            await adminUserService.updateUserStatus(
                req.params.id,
                req.body.status,
                req.user.id
            );

        return successResponse(
            res,
            200,
            "User status updated successfully.",
            user
        );
    } catch (error) {
        next(error);
    }
};

// ==================================================
// RESET USER PASSWORD
// ==================================================

const resetUserPassword = async (
    req,
    res,
    next
) => {
    try {
        const result =
            await adminUserService.resetUserPassword(
                req.params.id,
                req.body.password
            );

        return successResponse(
            res,
            200,
            "User password reset successfully.",
            result
        );
    } catch (error) {
        next(error);
    }
};

// ==================================================
// DELETE USER
// ==================================================

const deleteUser = async (
    req,
    res,
    next
) => {
    try {
        const result =
            await adminUserService.deleteUser(
                req.params.id,
                req.user.id
            );

        return successResponse(
            res,
            200,
            "User deleted successfully.",
            result
        );
    } catch (error) {
        next(error);
    }
};

module.exports = {
    getUsers,
    getUserById,
    createUser,
    updateUser,
    updateUserStatus,
    resetUserPassword,
    deleteUser,
};
