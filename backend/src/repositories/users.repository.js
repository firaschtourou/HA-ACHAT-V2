const pool = require("../config/database");

const findUserByEmail = async (email) => {
    const query = `
        SELECT
            u.id,
            u.first_name,
            u.last_name,
            u.email,
            u.password,
            u.role,
            u.department_id,
            u.status,
            d.name AS department_name
        FROM users u
        LEFT JOIN departments d
            ON d.id = u.department_id
        WHERE LOWER(u.email) = LOWER($1)
        LIMIT 1
    `;

    const result = await pool.query(query, [email]);

    return result.rows[0] || null;
};

const findUserById = async (id) => {
    const query = `
        SELECT
            u.id,
            u.first_name,
            u.last_name,
            u.email,
            u.role,
            u.department_id,
            u.status,
            d.name AS department_name
        FROM users u
        LEFT JOIN departments d
            ON d.id = u.department_id
        WHERE u.id = $1
        LIMIT 1
    `;

    const result = await pool.query(query, [id]);

    return result.rows[0] || null;
};

const findUserWithPasswordById = async (id) => {
    const query = `
        SELECT
            id,
            first_name,
            last_name,
            email,
            password,
            role,
            department_id,
            status
        FROM users
        WHERE id = $1
        LIMIT 1
    `;

    const result = await pool.query(query, [id]);

    return result.rows[0] || null;
};

const updatePassword = async (userId, hashedPassword) => {
    const query = `
        UPDATE users
        SET
            password = $1,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $2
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

module.exports = {
    findUserByEmail,
    findUserById,
    findUserWithPasswordById,
    updatePassword,
};
