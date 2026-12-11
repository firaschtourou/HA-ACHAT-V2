
const pool = require("../config/database");

// ==================================================
// SELECT FIELDS
// ==================================================

const USER_FIELDS = `
    u.id,
    u.first_name,
    u.last_name,
    u.email,
    u.role,
    u.department_id,
    d.name AS department_name,
    u.position,
    u.status,
    u.deleted_at,
    u.created_at,
    u.updated_at
`;

// ==================================================
// FIND ALL USERS
// ==================================================

const findUsers = async ({
    page,
    limit,
    search,
    role,
    status,
    departmentId,
    sortBy,
    sortOrder,
}) => {
    const values = [];
    const conditions = ["u.deleted_at IS NULL"];

    let parameterIndex = 1;

    // SEARCH
    if (search) {
        conditions.push(`
            (
                LOWER(u.first_name) LIKE LOWER($${parameterIndex})
                OR LOWER(u.last_name) LIKE LOWER($${parameterIndex})
                OR LOWER(u.email) LIKE LOWER($${parameterIndex})
                OR LOWER(u.position) LIKE LOWER($${parameterIndex})
                OR LOWER(d.name) LIKE LOWER($${parameterIndex})
            )
        `);

        values.push(`%${search}%`);
        parameterIndex++;
    }

    // ROLE
    if (role) {
        conditions.push(`u.role = $${parameterIndex}`);

        values.push(role);
        parameterIndex++;
    }

    // STATUS
    if (typeof status === "boolean") {
        conditions.push(`u.status = $${parameterIndex}`);

        values.push(status);
        parameterIndex++;
    }

    // DEPARTMENT
    if (
        departmentId !== null &&
        departmentId !== undefined
    ) {
        conditions.push(
            `u.department_id = $${parameterIndex}`
        );

        values.push(departmentId);
        parameterIndex++;
    }

    const whereClause = `
        WHERE ${conditions.join(" AND ")}
    `;

    // SORT
    const allowedSortFields = {
        id: "u.id",
        firstName: "u.first_name",
        lastName: "u.last_name",
        email: "u.email",
        role: "u.role",
        status: "u.status",
        createdAt: "u.created_at",
        updatedAt: "u.updated_at",
        department: "d.name",
    };

    const safeSortBy =
        allowedSortFields[sortBy] || "u.created_at";

    const safeSortOrder =
        sortOrder === "asc" ? "ASC" : "DESC";

    // COUNT
    const countQuery = `
        SELECT COUNT(*)::integer AS total
        FROM users u
        LEFT JOIN departments d
            ON d.id = u.department_id
        ${whereClause}
    `;

    const countResult = await pool.query(
        countQuery,
        values
    );

    const total = countResult.rows[0].total;

    // PAGINATION
    const offset = (page - 1) * limit;

    const limitParameter = parameterIndex;
    values.push(limit);
    parameterIndex++;

    const offsetParameter = parameterIndex;
    values.push(offset);

    // USERS
    const query = `
        SELECT
            ${USER_FIELDS}
        FROM users u
        LEFT JOIN departments d
            ON d.id = u.department_id
        ${whereClause}
        ORDER BY ${safeSortBy} ${safeSortOrder}
        LIMIT $${limitParameter}
        OFFSET $${offsetParameter}
    `;

    const result = await pool.query(query, values);

    return {
        users: result.rows,
        total,
    };
};

// ==================================================
// FIND USER BY ID
// ==================================================
// Exclusivement les utilisateurs non archivés.
// ==================================================

const findUserById = async (id) => {
    const result = await pool.query(
        `
        SELECT
            ${USER_FIELDS}
        FROM users u
        LEFT JOIN departments d
            ON d.id = u.department_id
        WHERE
            u.id = $1
            AND u.deleted_at IS NULL
        LIMIT 1
        `,
        [id]
    );

    return result.rows[0] || null;
};

// ==================================================
// FIND USER WITH PASSWORD
// ==================================================

const findUserByIdWithPassword = async (id) => {
    const result = await pool.query(
        `
        SELECT
            u.id,
            u.first_name,
            u.last_name,
            u.email,
            u.password_hash,
            u.role,
            u.department_id,
            d.name AS department_name,
            u.position,
            u.status,
            u.deleted_at,
            u.created_at,
            u.updated_at
        FROM users u
        LEFT JOIN departments d
            ON d.id = u.department_id
        WHERE
            u.id = $1
            AND u.deleted_at IS NULL
        LIMIT 1
        `,
        [id]
    );

    return result.rows[0] || null;
};

// ==================================================
// FIND USER BY EMAIL
// ==================================================
// IMPORTANT :
// Ne PAS filtrer deleted_at ici.
//
// Un email appartenant à un utilisateur archivé
// reste réservé et ne peut pas être réutilisé.
// ==================================================

const findUserByEmail = async (email) => {
    const result = await pool.query(
        `
        SELECT
            ${USER_FIELDS}
        FROM users u
        LEFT JOIN departments d
            ON d.id = u.department_id
        WHERE LOWER(u.email) = LOWER($1)
        LIMIT 1
        `,
        [email]
    );

    return result.rows[0] || null;
};

// ==================================================
// CREATE USER
// ==================================================

const createUser = async ({
    firstName,
    lastName,
    email,
    passwordHash,
    role,
    departmentId,
    position,
    status,
}) => {
    const result = await pool.query(
        `
        INSERT INTO users (
            first_name,
            last_name,
            email,
            password_hash,
            role,
            department_id,
            position,
            status
        )
        VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8
        )
        RETURNING id
        `,
        [
            firstName,
            lastName,
            email,
            passwordHash,
            role,
            departmentId,
            position,
            status,
        ]
    );

    return findUserById(result.rows[0].id);
};

// ==================================================
// UPDATE USER
// ==================================================

const updateUser = async (
    id,
    {
        firstName,
        lastName,
        email,
        role,
        departmentId,
        position,
        status,
    }
) => {
    const result = await pool.query(
        `
        UPDATE users
        SET
            first_name = $1,
            last_name = $2,
            email = $3,
            role = $4,
            department_id = $5,
            position = $6,
            status = $7,
            updated_at = NOW()
        WHERE
            id = $8
            AND deleted_at IS NULL
        RETURNING id
        `,
        [
            firstName,
            lastName,
            email,
            role,
            departmentId,
            position,
            status,
            id,
        ]
    );

    if (result.rows.length === 0) {
        return null;
    }

    return findUserById(id);
};

// ==================================================
// UPDATE PASSWORD
// ==================================================

const updateUserPassword = async (
    id,
    passwordHash
) => {
    const result = await pool.query(
        `
        UPDATE users
        SET
            password_hash = $1,
            updated_at = NOW()
        WHERE
            id = $2
            AND deleted_at IS NULL
        RETURNING id
        `,
        [
            passwordHash,
            id,
        ]
    );

    return result.rows[0] || null;
};

// ==================================================
// UPDATE STATUS
// ==================================================

const updateUserStatus = async (
    id,
    status
) => {
    const result = await pool.query(
        `
        UPDATE users
        SET
            status = $1,
            updated_at = NOW()
        WHERE
            id = $2
            AND deleted_at IS NULL
        RETURNING id
        `,
        [
            status,
            id,
        ]
    );

    if (result.rows.length === 0) {
        return null;
    }

    return findUserById(id);
};

// ==================================================
// ARCHIVE USER (SOFT DELETE)
// ==================================================
//
// Aucun DELETE physique.
//
// - Les données utilisateur sont conservées.
// - Les relations avec les demandes sont conservées.
// - Les bénéficiaires restent liés à l'utilisateur.
// - Les historiques restent intacts.
// - Les tokens de réinitialisation sont invalidés.
// ==================================================

const archiveUser = async (id) => {
    const result = await pool.query(
        `
        WITH archived_user AS (
            UPDATE users
            SET
                deleted_at = NOW(),
                updated_at = NOW()
            WHERE
                id = $1
                AND deleted_at IS NULL
            RETURNING id, deleted_at
        ),
        invalidated_tokens AS (
            UPDATE password_reset_tokens t
            SET used_at = NOW()
            FROM archived_user au
            WHERE
                t.user_id = au.id
                AND t.used_at IS NULL
                AND t.expires_at > NOW()
            RETURNING t.id
        )
        SELECT
            au.id,
            au.deleted_at
        FROM archived_user au
        `,
        [id]
    );

    return result.rows[0] || null;
};

// ==================================================
// EXPORTS
// ==================================================

module.exports = {
    findUsers,
    findUserById,
    findUserByIdWithPassword,
    findUserByEmail,
    createUser,
    updateUser,
    updateUserPassword,
    updateUserStatus,
    archiveUser,
};
