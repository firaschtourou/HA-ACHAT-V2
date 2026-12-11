const pool = require("../config/database");

const findAvailableCategoriesByDepartment = async (
    departmentId,
    db = pool
) => {
    const query = `
        SELECT
            rc.id,
            rc.name,
            rc.description,
            rc.department_id,
            d.name AS department_name
        FROM resource_categories rc
        INNER JOIN departments d
            ON d.id = rc.department_id
        WHERE rc.department_id = $1
          AND rc.status = TRUE
          AND d.status = TRUE
        ORDER BY rc.name ASC, rc.id ASC
    `;

    const { rows } = await db.query(query, [departmentId]);

    return rows;
};

const findCategoryForDepartment = async (
    categoryId,
    departmentId,
    db = pool
) => {
    const query = `
        SELECT
            rc.id,
            rc.name,
            rc.description,
            rc.department_id,
            d.name AS department_name
        FROM resource_categories rc
        INNER JOIN departments d
            ON d.id = rc.department_id
        WHERE rc.id = $1
          AND rc.department_id = $2
          AND rc.status = TRUE
          AND d.status = TRUE
        LIMIT 1
    `;

    const { rows } = await db.query(query, [
        categoryId,
        departmentId,
    ]);

    return rows[0] || null;
};

const findActiveDepartments = async (db = pool) => {
    const query = `
        SELECT
            id,
            name,
            code
        FROM departments
        WHERE status = TRUE
        ORDER BY name ASC, id ASC
    `;

    const { rows } = await db.query(query);

    return rows;
};


const findActiveDepartmentById = async (departmentId, db = pool) => {
    const query = `
        SELECT id, name, code
        FROM departments
        WHERE id = $1
          AND status = TRUE
        LIMIT 1
    `;

    const { rows } = await db.query(query, [departmentId]);

    return rows[0] || null;
};


module.exports = {
    findAvailableCategoriesByDepartment,
    findCategoryForDepartment,
    findActiveDepartments,
    findActiveDepartmentById,
};
