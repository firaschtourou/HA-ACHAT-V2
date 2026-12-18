
"use strict";

const pool = require("../config/database");

/* =========================================================
   CATÉGORIES ACTIVES D'UN DÉPARTEMENT
   Relation Many-to-Many :
   resource_categories
       -> department_resource_categories
       -> departments
========================================================= */

const findAvailableCategoriesByDepartment = async (
    departmentId,
    db = pool
) => {
    const query = `
        SELECT
            rc.id,
            rc.name,
            rc.description,
            drc.department_id,
            d.name AS department_name
        FROM resource_categories rc
        INNER JOIN department_resource_categories drc
            ON drc.category_id = rc.id
        INNER JOIN departments d
            ON d.id = drc.department_id
        WHERE drc.department_id = $1
          AND rc.status = TRUE
          AND d.status = TRUE
        ORDER BY rc.name ASC, rc.id ASC
    `;

    const { rows } = await db.query(query, [departmentId]);

    return rows;
};

/* =========================================================
   VÉRIFIER QU'UNE CATÉGORIE APPARTIENT À UN DÉPARTEMENT
   Utilisé lors de la création et modification des articles.
========================================================= */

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
            drc.department_id,
            d.name AS department_name
        FROM resource_categories rc
        INNER JOIN department_resource_categories drc
            ON drc.category_id = rc.id
        INNER JOIN departments d
            ON d.id = drc.department_id
        WHERE rc.id = $1
          AND drc.department_id = $2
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

/* =========================================================
   DÉPARTEMENTS ACTIFS
========================================================= */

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

/* =========================================================
   VÉRIFIER UN DÉPARTEMENT ACTIF
========================================================= */

const findActiveDepartmentById = async (
    departmentId,
    db = pool
) => {
    const query = `
        SELECT
            id,
            name,
            code
        FROM departments
        WHERE id = $1
          AND status = TRUE
        LIMIT 1
    `;

    const { rows } = await db.query(query, [departmentId]);

    return rows[0] || null;
};

/* =========================================================
   EXPORTS
========================================================= */

module.exports = {
    findAvailableCategoriesByDepartment,
    findCategoryForDepartment,
    findActiveDepartments,
    findActiveDepartmentById,
};
