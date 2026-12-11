
const pool = require("../config/database");

// ==================================================
// FIND ACTIVE USER BY EMAIL
// ==================================================

const findUserByEmail = async (email) => {
    const result = await pool.query(
        `
        SELECT
            id,
            first_name,
            last_name,
            email,
            status
        FROM users
        WHERE
            LOWER(email) = LOWER($1)
            AND deleted_at IS NULL
        LIMIT 1
        `,
        [email]
    );

    return result.rows[0] || null;
};

// ==================================================
// INVALIDATE ACTIVE TOKENS FOR USER
// ==================================================

const invalidateActiveTokensForUser = async (userId) => {
    await pool.query(
        `
        UPDATE password_reset_tokens
        SET used_at = NOW()
        WHERE user_id = $1
          AND used_at IS NULL
          AND expires_at > NOW()
        `,
        [userId]
    );
};

// ==================================================
// CREATE RESET TOKEN
// ==================================================

const createResetToken = async ({
    userId,
    tokenHash,
    expiresAt,
}) => {
    const result = await pool.query(
        `
        INSERT INTO password_reset_tokens (
            user_id,
            token_hash,
            expires_at
        )
        SELECT
            u.id,
            $2,
            $3
        FROM users u
        WHERE
            u.id = $1
            AND u.deleted_at IS NULL
            AND u.status = TRUE
        RETURNING
            id,
            user_id,
            expires_at,
            created_at
        `,
        [
            userId,
            tokenHash,
            expiresAt,
        ]
    );

    return result.rows[0] || null;
};

// ==================================================
// FIND VALID TOKEN
// ==================================================

const findValidToken = async (tokenHash) => {
    const result = await pool.query(
        `
        SELECT
            t.id,
            t.user_id,
            t.token_hash,
            t.expires_at,
            t.used_at
        FROM password_reset_tokens t
        INNER JOIN users u
            ON u.id = t.user_id
        WHERE
            t.token_hash = $1
            AND t.used_at IS NULL
            AND t.expires_at > NOW()
            AND u.deleted_at IS NULL
            AND u.status = TRUE
        LIMIT 1
        `,
        [tokenHash]
    );

    return result.rows[0] || null;
};

// ==================================================
// REPLACE TOKEN HASH
// ==================================================

const replaceTokenHash = async ({
    id,
    tokenHash,
}) => {
    const result = await pool.query(
        `
        UPDATE password_reset_tokens t
        SET token_hash = $1
        FROM users u
        WHERE
            t.id = $2
            AND t.user_id = u.id
            AND t.used_at IS NULL
            AND t.expires_at > NOW()
            AND u.deleted_at IS NULL
            AND u.status = TRUE
        RETURNING
            t.id,
            t.user_id,
            t.expires_at
        `,
        [
            tokenHash,
            id,
        ]
    );

    return result.rows[0] || null;
};

// ==================================================
// MARK TOKEN AS USED
// ==================================================

const markTokenAsUsed = async (id) => {
    await pool.query(
        `
        UPDATE password_reset_tokens
        SET used_at = NOW()
        WHERE id = $1
          AND used_at IS NULL
        `,
        [id]
    );
};

// ==================================================
// UPDATE USER PASSWORD
// ==================================================

const updateUserPassword = async (userId, passwordHash) => {
    const result = await pool.query(
        `
        UPDATE users
        SET
            password_hash = $1,
            updated_at = NOW()
        WHERE
            id = $2
            AND deleted_at IS NULL
            AND status = TRUE
        RETURNING id
        `,
        [
            passwordHash,
            userId,
        ]
    );

    return result.rows[0] || null;
};

// ==================================================
// DELETE EXPIRED / USED TOKENS
// ==================================================

const deleteExpiredTokens = async () => {
    await pool.query(
        `
        DELETE FROM password_reset_tokens
        WHERE expires_at < NOW()
           OR used_at IS NOT NULL
        `
    );
};

// ==================================================
// EXPORTS
// ==================================================

module.exports = {
    findUserByEmail,
    invalidateActiveTokensForUser,
    createResetToken,
    findValidToken,
    replaceTokenHash,
    markTokenAsUsed,
    updateUserPassword,
    deleteExpiredTokens,
};
