
const pool = require("../config/database");

const getSettings = async () => {
    const result = await pool.query(
        `SELECT settings, updated_at
         FROM app_settings
         WHERE id = 1`
    );

    return result.rows[0] || null;
};

const updateSettings = async (settings) => {
    const result = await pool.query(
        `INSERT INTO app_settings (id, settings, updated_at)
         VALUES (1, $1::jsonb, NOW())
         ON CONFLICT (id)
         DO UPDATE SET
             settings = EXCLUDED.settings,
             updated_at = NOW()
         RETURNING settings, updated_at`,
        [JSON.stringify(settings)]
    );

    return result.rows[0];
};

module.exports = {
    getSettings,
    updateSettings,
};
