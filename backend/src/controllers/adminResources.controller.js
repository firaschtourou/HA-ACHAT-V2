/**
 * Admin Resource Controller
 * -------------------------
 * HTTP layer for resource category administration.
 *
 * Responsibilities:
 * - Read HTTP request
 * - Call service
 * - Return HTTP response
 * - Forward errors through the controller response
 *
 * Business logic stays inside the service.
 */

const adminResourceService =
    require("../services/adminResources.service");

// ============================================================
// SUCCESS RESPONSE
// ============================================================

const successResponse = (
    res,
    data,
    message = "Operation completed successfully.",
    statusCode = 200
) => {
    return res.status(statusCode).json({
        success: true,
        message,
        data,
    });
};

// ============================================================
// ERROR RESPONSE
// ============================================================

const errorResponse = (res, error) => {
    const statusCode =
        Number.isInteger(error.statusCode)
            ? error.statusCode
            : 500;

    const response = {
        success: false,
        message:
            error.message ||
            "An unexpected server error occurred.",
    };

    if (error.code) {
        response.code = error.code;
    }

    return res.status(statusCode).json(response);
};

// ============================================================
// GET ALL RESOURCE CATEGORIES
// ============================================================

const getResourceCategories = async (req, res) => {
    try {
        const result =
            await adminResourceService.getResourceCategories(
                req.query
            );

        return successResponse(
            res,
            result,
            "Resource categories retrieved successfully."
        );
    } catch (error) {
        return errorResponse(res, error);
    }
};

// ============================================================
// GET RESOURCE CATEGORY BY ID
// ============================================================

const getResourceCategoryById = async (req, res) => {
    try {
        const result =
            await adminResourceService.getResourceCategoryById(
                req.params.id
            );

        return successResponse(
            res,
            result,
            "Resource category retrieved successfully."
        );
    } catch (error) {
        return errorResponse(res, error);
    }
};

// ============================================================
// CREATE RESOURCE CATEGORY
// ============================================================

const createResourceCategory = async (req, res) => {
    try {
        const result =
            await adminResourceService.createResourceCategory(
                req.body
            );

        return successResponse(
            res,
            result,
            "Resource category created successfully.",
            201
        );
    } catch (error) {
        return errorResponse(res, error);
    }
};

// ============================================================
// UPDATE RESOURCE CATEGORY
// ============================================================

const updateResourceCategory = async (req, res) => {
    try {
        const result =
            await adminResourceService.updateResourceCategory(
                req.params.id,
                req.body
            );

        return successResponse(
            res,
            result,
            "Resource category updated successfully."
        );
    } catch (error) {
        return errorResponse(res, error);
    }
};

// ============================================================
// DEACTIVATE RESOURCE CATEGORY
// ============================================================

const deleteResourceCategory = async (req, res) => {
    try {
        const result =
            await adminResourceService.deleteResourceCategory(
                req.params.id
            );

        return successResponse(
            res,
            result,
            "Resource category deactivated successfully."
        );
    } catch (error) {
        return errorResponse(res, error);
    }
};

// ============================================================
// ACTIVATE RESOURCE CATEGORY
// ============================================================

const activateResourceCategory = async (req, res) => {
    try {
        const result =
            await adminResourceService.activateResourceCategory(
                req.params.id
            );

        return successResponse(
            res,
            result,
            "Resource category activated successfully."
        );
    } catch (error) {
        return errorResponse(res, error);
    }
};

// ============================================================
// EXPORT
// ============================================================

module.exports = {
    getResourceCategories,
    getResourceCategoryById,
    createResourceCategory,
    updateResourceCategory,
    deleteResourceCategory,
    activateResourceCategory,
};
