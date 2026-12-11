/**
 * Admin Resource Repository
 * -------------------------
 * Database access layer for resource_categories.
 *
 * IMPORTANT:
 * - No business rules here.
 * - Only PostgreSQL access.
 * - All user-provided values are parameterized.
 * - Dynamic fields are strictly whitelisted.
 */

const pool = require("../config/database");

// ============================================================
// SELECT COLUMNS
// ============================================================

const RESOURCE_CATEGORY_COLUMNS = `
    id,
    name,
    description,
    status,
    created_at
`;

// ============================================================
// FIND ALL
// ============================================================

/**
 * Get all resource categories with:
 * - pagination
 * - search
 * - status filtering
 *
 * @param {Object} params
 * @param {number} params.page
 * @param {number} params.limit
 * @param {number} params.offset
 * @param {string} params.search
 * @param {boolean|undefined} params.status
 *
 * @returns {Promise<Object>}
 */
const findAll = async ({
    page = 1,
    limit = 20,
    offset = 0,
    search = "",
    status,
}) => {
    const values = [];
    const conditions = [];

    // --------------------------------------------------------
    // Search
    // --------------------------------------------------------

    if (search && search.trim() !== "") {
        values.push(`%${search.trim()}%`);

        const searchIndex = values.length;

        conditions.push(`
            (
                rc.name ILIKE $${searchIndex}
                OR rc.description ILIKE $${searchIndex}
            )
        `);
    }

    // --------------------------------------------------------
    // Status filter
    // --------------------------------------------------------

    if (status !== undefined) {
        values.push(status);

        const statusIndex = values.length;

        conditions.push(`
            rc.status = $${statusIndex}
        `);
    }

    // --------------------------------------------------------
    // WHERE
    // --------------------------------------------------------

    const whereClause =
        conditions.length > 0
            ? `WHERE ${conditions.join(" AND ")}`
            : "";

    // --------------------------------------------------------
    // Pagination
    // --------------------------------------------------------

    values.push(limit);
    const limitIndex = values.length;

    values.push(offset);
    const offsetIndex = values.length;

    // --------------------------------------------------------
    // Query
    // --------------------------------------------------------

    const query = `
        SELECT
            ${RESOURCE_CATEGORY_COLUMNS},
            COUNT(*) OVER() AS total_count
        FROM resource_categories rc
        ${whereClause}
        ORDER BY rc.id DESC
        LIMIT $${limitIndex}
        OFFSET $${offsetIndex};
    `;

    const result = await pool.query(query, values);

    // --------------------------------------------------------
    // Total
    // --------------------------------------------------------

    const total =
        result.rows.length > 0
            ? Number(result.rows[0].total_count)
            : 0;

    // --------------------------------------------------------
    // Remove total_count from returned rows
    // --------------------------------------------------------

    const rows = result.rows.map((row) => {
        const { total_count, ...category } = row;

        return category;
    });

    return {
        rows,
        total,
        page,
        limit,
    };
};

// ============================================================
// FIND BY ID
// ============================================================

/**
 * Find one resource category by ID.
 *
 * @param {number} id
 * @returns {Promise<Object|null>}
 */
const findById = async (id) => {
    const query = `
        SELECT
            ${RESOURCE_CATEGORY_COLUMNS}
        FROM resource_categories
        WHERE id = $1
        LIMIT 1;
    `;

    const result = await pool.query(query, [id]);

    return result.rows[0] || null;
};

// ============================================================
// FIND BY NAME
// ============================================================

/**
 * Find a resource category by name.
 *
 * Comparison is:
 * - case-insensitive
 * - whitespace-insensitive
 *
 * Example:
 * "Ordinateur"
 * "ordinateur"
 * "  Ordinateur  "
 *
 * are considered the same.
 *
 * @param {string} name
 * @param {number|null} excludeId
 * @returns {Promise<Object|null>}
 */
const findByName = async (name, excludeId = null) => {
    const values = [name];

    let query = `
        SELECT
            ${RESOURCE_CATEGORY_COLUMNS}
        FROM resource_categories
        WHERE LOWER(TRIM(name)) = LOWER(TRIM($1))
    `;

    // --------------------------------------------------------
    // Exclude current record during update
    // --------------------------------------------------------

    if (excludeId !== null && excludeId !== undefined) {
        values.push(excludeId);

        query += `
            AND id <> $2
        `;
    }

    query += `
        LIMIT 1;
    `;

    const result = await pool.query(query, values);

    return result.rows[0] || null;
};

// ============================================================
// CREATE
// ============================================================

/**
 * Create a resource category.
 *
 * @param {Object} data
 * @param {string} data.name
 * @param {string|null} data.description
 * @param {boolean} data.status
 *
 * @returns {Promise<Object>}
 */
const create = async ({
    name,
    description = null,
    status = true,
}) => {
    const query = `
        INSERT INTO resource_categories (
            name,
            description,
            status
        )
        VALUES ($1, $2, $3)
        RETURNING
            ${RESOURCE_CATEGORY_COLUMNS};
    `;

    const result = await pool.query(query, [
        name,
        description,
        status,
    ]);

    return result.rows[0];
};

// ============================================================
// UPDATE
// ============================================================

/**
 * Update a resource category.
 *
 * Only these fields can be updated:
 * - name
 * - description
 * - status
 *
 * @param {number} id
 * @param {Object} data
 * @returns {Promise<Object|null>}
 */
const update = async (id, data) => {
    const allowedFields = {
        name: "name",
        description: "description",
        status: "status",
    };

    const fields = [];
    const values = [];

    // --------------------------------------------------------
    // Build dynamic SET clause safely
    // --------------------------------------------------------

    for (const [key, value] of Object.entries(data)) {
        if (!Object.prototype.hasOwnProperty.call(
            allowedFields,
            key
        )) {
            continue;
        }

        values.push(value);

        fields.push(
            `${allowedFields[key]} = $${values.length}`
        );
    }

    // Nothing to update
    if (fields.length === 0) {
        return null;
    }

    // --------------------------------------------------------
    // ID parameter
    // --------------------------------------------------------

    values.push(id);

    const idIndex = values.length;

    // --------------------------------------------------------
    // Query
    // --------------------------------------------------------

    const query = `
        UPDATE resource_categories
        SET
            ${fields.join(", ")}
        WHERE id = $${idIndex}
        RETURNING
            ${RESOURCE_CATEGORY_COLUMNS};
    `;

    const result = await pool.query(query, values);

    return result.rows[0] || null;
};

// ============================================================
// DEACTIVATE
// ============================================================

/**
 * Soft delete a resource category.
 *
 * The database record is NOT physically deleted.
 * status becomes FALSE.
 *
 * @param {number} id
 * @returns {Promise<Object|null>}
 */
const deactivate = async (id) => {
    const query = `
        UPDATE resource_categories
        SET status = FALSE
        WHERE id = $1
        RETURNING
            ${RESOURCE_CATEGORY_COLUMNS};
    `;

    const result = await pool.query(query, [id]);

    return result.rows[0] || null;
};

// ============================================================
// ACTIVATE
// ============================================================

/**
 * Activate a resource category.
 *
 * @param {number} id
 * @returns {Promise<Object|null>}
 */
const activate = async (id) => {
    const query = `
        UPDATE resource_categories
        SET status = TRUE
        WHERE id = $1
        RETURNING
            ${RESOURCE_CATEGORY_COLUMNS};
    `;

    const result = await pool.query(query, [id]);

    return result.rows[0] || null;
};

// ============================================================
// EXPORT
// ============================================================

module.exports = {
    findAll,
    findById,
    findByName,
    create,
    update,
    deactivate,
    activate,
};
