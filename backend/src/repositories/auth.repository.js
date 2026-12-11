
const pool = require("../config/database");

// ==================================================
// FIND ACTIVE USER BY EMAIL
// ==================================================

const findUserByEmail = async (email) => {
    const query = `
        SELECT
            u.id,
            u.first_name,
            u.last_name,
            u.email,
            u.password_hash AS password,
            u.role,
            u.department_id,
            u.status,
            d.name AS department_name
        FROM users u
        LEFT JOIN departments d
            ON d.id = u.department_id
        WHERE
            LOWER(u.email) = LOWER($1)
            AND u.deleted_at IS NULL
        LIMIT 1
    `;

    const result = await pool.query(query, [email]);

    return result.rows[0] || null;
};

// ==================================================
// FIND ACTIVE USER BY ID
// ==================================================

const findUserById = async (id) => {
    const query = `
        SELECT
            u.id,
            u.first_name,
            u.last_name,
            u.email,
            u.password_hash AS password,
            u.role,
            u.department_id,
            u.status,
            d.name AS department_name
        FROM users u
        LEFT JOIN departments d
            ON d.id = u.department_id
        WHERE
            u.id = $1
            AND u.deleted_at IS NULL
        LIMIT 1
    `;

    const result = await pool.query(query, [id]);

    return result.rows[0] || null;
};

// ==================================================
// FIND ACTIVE USER WITH PASSWORD BY ID
// ==================================================

const findUserWithPasswordById = async (id) => {
    const query = `
        SELECT
            id,
            first_name,
            last_name,
            email,
            password_hash AS password,
            role,
            department_id,
            status
        FROM users
        WHERE
            id = $1
            AND deleted_at IS NULL
        LIMIT 1
    `;

    const result = await pool.query(query, [id]);

    return result.rows[0] || null;
};

// ==================================================
// CHECK USER ACCESS
// ==================================================


/**
 * Vérifier qu'un utilisateur peut encore accéder
 * à l'application.
 *
 * Un utilisateur archivé ne peut plus utiliser
 * son ancien JWT.
 */
const findActiveUserAccess = async (id) => {
    const result = await pool.query(
        `
        SELECT
            id,
            status,
            role,
            department_id
        FROM users
        WHERE
            id = $1
            AND deleted_at IS NULL
        LIMIT 1
        `,
        [id]
    );

    return result.rows[0] || null;
};

// ==================================================
// UPDATE USER PROFILE
// ==================================================

const updateProfile = async (userId, firstName, lastName) => {
    const query = `
        WITH updated_user AS (
            UPDATE users
            SET
                first_name = $1,
                last_name = $2,
                updated_at = CURRENT_TIMESTAMP
            WHERE
                id = $3
                AND deleted_at IS NULL
            RETURNING
                id,
                first_name,
                last_name,
                email,
                role,
                department_id,
                status
        )
        SELECT
            u.id,
            u.first_name,
            u.last_name,
            u.email,
            u.role,
            u.department_id,
            u.status,
            d.name AS department_name
        FROM updated_user u
        LEFT JOIN departments d
            ON d.id = u.department_id
    `;

    const result = await pool.query(query, [
        firstName,
        lastName,
        userId,
    ]);

    return result.rows[0] || null;
};

// ==================================================
// UPDATE PASSWORD
// ==================================================

const updatePassword = async (userId, hashedPassword) => {
    const query = `
        UPDATE users
        SET
            password_hash = $1,
            updated_at = CURRENT_TIMESTAMP
        WHERE
            id = $2
            AND deleted_at IS NULL
        RETURNING
            id,
            first_name,
            last_name,
            email,
            role,
            department_id,
            status
    `;

    const result = await pool.query(query, [
        hashedPassword,
        userId,
    ]);

    return result.rows[0] || null;
};


// ==================================================
// EXPORTS
// ==================================================

module.exports = {
    findUserByEmail,
    findUserById,
    findUserWithPasswordById,
    findActiveUserAccess,
    updateProfile,
    updatePassword,
};
