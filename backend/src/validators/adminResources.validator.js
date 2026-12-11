/**
 * Admin Resource Validators
 * -------------------------
 * Validation layer for resource category administration.
 *
 * Responsibilities:
 * - Validate IDs
 * - Validate pagination
 * - Validate search filters
 * - Validate create payload
 * - Validate update payload
 *
 * No database access here.
 */

// ============================================================
// CONSTANTS
// ============================================================

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;

const MAX_LIMIT = 100;

const MAX_SEARCH_LENGTH = 150;

const MIN_NAME_LENGTH = 2;
const MAX_NAME_LENGTH = 150;

const MAX_DESCRIPTION_LENGTH = 1000;

// ============================================================
// ERROR HELPER
// ============================================================

const createValidationError = (
    message,
    code = "VALIDATION_ERROR"
) => {
    const error = new Error(message);

    error.statusCode = 400;
    error.code = code;

    return error;
};

// ============================================================
// ID
// ============================================================

/**
 * Validate and normalize a PostgreSQL bigint ID.
 *
 * @param {number|string} id
 * @returns {number}
 */
const validateId = (id) => {
    if (
        id === undefined ||
        id === null ||
        String(id).trim() === ""
    ) {
        throw createValidationError(
            "Resource category ID is required.",
            "RESOURCE_CATEGORY_ID_REQUIRED"
        );
    }

    const normalizedId = String(id).trim();

    if (!/^\d+$/.test(normalizedId)) {
        throw createValidationError(
            "Resource category ID must be a positive integer.",
            "INVALID_RESOURCE_CATEGORY_ID"
        );
    }

    const numericId = Number(normalizedId);

    if (
        !Number.isSafeInteger(numericId) ||
        numericId <= 0
    ) {
        throw createValidationError(
            "Resource category ID must be a positive integer.",
            "INVALID_RESOURCE_CATEGORY_ID"
        );
    }

    return numericId;
};

// ============================================================
// PAGE
// ============================================================

const normalizePage = (page) => {
    if (
        page === undefined ||
        page === null ||
        String(page).trim() === ""
    ) {
        return DEFAULT_PAGE;
    }

    const value = Number(page);

    if (
        !Number.isInteger(value) ||
        value <= 0
    ) {
        throw createValidationError(
            "Page must be a positive integer.",
            "INVALID_PAGE"
        );
    }

    return value;
};

// ============================================================
// LIMIT
// ============================================================

const normalizeLimit = (limit) => {
    if (
        limit === undefined ||
        limit === null ||
        String(limit).trim() === ""
    ) {
        return DEFAULT_LIMIT;
    }

    const value = Number(limit);

    if (
        !Number.isInteger(value) ||
        value <= 0
    ) {
        throw createValidationError(
            "Limit must be a positive integer.",
            "INVALID_LIMIT"
        );
    }

    if (value > MAX_LIMIT) {
        throw createValidationError(
            `Limit cannot exceed ${MAX_LIMIT}.`,
            "LIMIT_TOO_LARGE"
        );
    }

    return value;
};

// ============================================================
// SEARCH
// ============================================================

const normalizeSearch = (search) => {
    if (
        search === undefined ||
        search === null
    ) {
        return "";
    }

    if (typeof search !== "string") {
        throw createValidationError(
            "Search must be a string.",
            "INVALID_SEARCH"
        );
    }

    const normalizedSearch = search
        .trim()
        .replace(/\s+/g, " ");

    if (
        normalizedSearch.length >
        MAX_SEARCH_LENGTH
    ) {
        throw createValidationError(
            `Search cannot exceed ${MAX_SEARCH_LENGTH} characters.`,
            "SEARCH_TOO_LONG"
        );
    }

    return normalizedSearch;
};

// ============================================================
// STATUS
// ============================================================

const normalizeStatus = (status) => {
    if (
        status === undefined ||
        status === null ||
        status === ""
    ) {
        return undefined;
    }

    if (typeof status === "boolean") {
        return status;
    }

    if (typeof status === "string") {
        const normalizedStatus =
            status.trim().toLowerCase();

        if (normalizedStatus === "true") {
            return true;
        }

        if (normalizedStatus === "false") {
            return false;
        }
    }

    throw createValidationError(
        "Status must be true or false.",
        "INVALID_STATUS"
    );
};

// ============================================================
// LIST QUERY
// ============================================================

/**
 * Validate list query parameters.
 *
 * Example:
 *
 * GET /api/admin/resources?page=1&limit=100
 *
 * Returns:
 * {
 *     page: 1,
 *     limit: 100,
 *     offset: 0,
 *     search: "",
 *     status: undefined
 * }
 */
const validateListQuery = (query = {}) => {
    if (
        query === null ||
        typeof query !== "object" ||
        Array.isArray(query)
    ) {
        throw createValidationError(
            "Invalid list query.",
            "INVALID_LIST_QUERY"
        );
    }

    const page = normalizePage(
        query.page
    );

    const limit = normalizeLimit(
        query.limit
    );

    const search = normalizeSearch(
        query.search
    );

    const status = normalizeStatus(
        query.status
    );

    const offset =
        (page - 1) * limit;

    return {
        page,
        limit,
        offset,
        search,
        status,
    };
};

// ============================================================
// NAME
// ============================================================

const normalizeName = (name) => {
    if (
        name === undefined ||
        name === null
    ) {
        throw createValidationError(
            "Resource category name is required.",
            "RESOURCE_CATEGORY_NAME_REQUIRED"
        );
    }

    if (typeof name !== "string") {
        throw createValidationError(
            "Resource category name must be a string.",
            "INVALID_RESOURCE_CATEGORY_NAME"
        );
    }

    const normalizedName = name
        .trim()
        .replace(/\s+/g, " ");

    if (
        normalizedName.length <
        MIN_NAME_LENGTH
    ) {
        throw createValidationError(
            `Resource category name must contain at least ${MIN_NAME_LENGTH} characters.`,
            "RESOURCE_CATEGORY_NAME_TOO_SHORT"
        );
    }

    if (
        normalizedName.length >
        MAX_NAME_LENGTH
    ) {
        throw createValidationError(
            `Resource category name cannot exceed ${MAX_NAME_LENGTH} characters.`,
            "RESOURCE_CATEGORY_NAME_TOO_LONG"
        );
    }

    return normalizedName;
};

// ============================================================
// DESCRIPTION
// ============================================================

const normalizeDescription = (
    description
) => {
    if (
        description === undefined ||
        description === null ||
        description === ""
    ) {
        return null;
    }

    if (typeof description !== "string") {
        throw createValidationError(
            "Description must be a string.",
            "INVALID_RESOURCE_CATEGORY_DESCRIPTION"
        );
    }

    const normalizedDescription =
        description.trim();

    if (
        normalizedDescription.length === 0
    ) {
        return null;
    }

    if (
        normalizedDescription.length >
        MAX_DESCRIPTION_LENGTH
    ) {
        throw createValidationError(
            `Description cannot exceed ${MAX_DESCRIPTION_LENGTH} characters.`,
            "RESOURCE_CATEGORY_DESCRIPTION_TOO_LONG"
        );
    }

    return normalizedDescription;
};

// ============================================================
// CREATE
// ============================================================

/**
 * Validate create payload.
 *
 * Accepted:
 * {
 *     name: string,
 *     description?: string|null,
 *     status?: boolean
 * }
 */
const validateCreateResourceCategory = (
    payload = {}
) => {
    if (
        payload === null ||
        typeof payload !== "object" ||
        Array.isArray(payload)
    ) {
        throw createValidationError(
            "Invalid resource category data.",
            "INVALID_RESOURCE_CATEGORY_DATA"
        );
    }

    const name = normalizeName(
        payload.name
    );

    const description =
        normalizeDescription(
            payload.description
        );

    let status = true;

    if (
        payload.status !== undefined
    ) {
        status = normalizeStatus(
            payload.status
        );

        if (status === undefined) {
            status = true;
        }
    }

    return {
        name,
        description,
        status,
    };
};

// ============================================================
// UPDATE
// ============================================================

/**
 * Validate update payload.
 *
 * At least one of:
 * - name
 * - description
 * - status
 *
 * must be provided.
 */
const validateUpdateResourceCategory = (
    payload = {}
) => {
    if (
        payload === null ||
        typeof payload !== "object" ||
        Array.isArray(payload)
    ) {
        throw createValidationError(
            "Invalid resource category data.",
            "INVALID_RESOURCE_CATEGORY_DATA"
        );
    }

    const data = {};

    // --------------------------------------------------------
    // NAME
    // --------------------------------------------------------

    if (
        Object.prototype.hasOwnProperty.call(
            payload,
            "name"
        )
    ) {
        data.name = normalizeName(
            payload.name
        );
    }

    // --------------------------------------------------------
    // DESCRIPTION
    // --------------------------------------------------------

    if (
        Object.prototype.hasOwnProperty.call(
            payload,
            "description"
        )
    ) {
        data.description =
            normalizeDescription(
                payload.description
            );
    }

    // --------------------------------------------------------
    // STATUS
    // --------------------------------------------------------

    if (
        Object.prototype.hasOwnProperty.call(
            payload,
            "status"
        )
    ) {
        const status =
            normalizeStatus(
                payload.status
            );

        if (status === undefined) {
            throw createValidationError(
                "Status must be true or false.",
                "INVALID_STATUS"
            );
        }

        data.status = status;
    }

    // --------------------------------------------------------
    // NOTHING TO UPDATE
    // --------------------------------------------------------

    if (
        Object.keys(data).length === 0
    ) {
        throw createValidationError(
            "At least one field must be provided for update.",
            "NO_UPDATE_FIELDS"
        );
    }

    return data;
};

// ============================================================
// EXPORT
// ============================================================

module.exports = {
    validateId,
    validateListQuery,
    validateCreateResourceCategory,
    validateUpdateResourceCategory,
};
