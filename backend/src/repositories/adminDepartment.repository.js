const pool = require("../config/database");

// ==================================================
// SHARED DEPARTMENT FIELDS
// ==================================================

const DEPARTMENT_FIELDS = `    d.id,
    d.name,
    d.code,
    d.manager_id,
    d.description,
    d.status,
    d.created_at,
    d.updated_at,
    CASE
        WHEN u.id IS NOT NULL
        THEN CONCAT(u.first_name, ' ', u.last_name)
        ELSE NULL
    END AS manager_name,
    u.email AS manager_email`;

// ==================================================
// FIND DEPARTMENTS
// ==================================================

const findDepartments = async ({
page,
limit,
search,
status,
managerId,
sortBy,
sortOrder,
}) => {
const values = [];
const conditions = [];


let parameterIndex = 1;

// ----------------------------------------------
// SEARCH
// ----------------------------------------------

if (search) {
    conditions.push(`
        (
            LOWER(d.name) LIKE LOWER($${parameterIndex})
            OR LOWER(d.code) LIKE LOWER($${parameterIndex})
            OR LOWER(d.description) LIKE LOWER($${parameterIndex})
            OR LOWER(u.first_name) LIKE LOWER($${parameterIndex})
            OR LOWER(u.last_name) LIKE LOWER($${parameterIndex})
            OR LOWER(u.email) LIKE LOWER($${parameterIndex})
        )
    `);

    values.push(`%${search}%`);
    parameterIndex++;
}

// ----------------------------------------------
// STATUS
// ----------------------------------------------

if (typeof status === "boolean") {
    conditions.push(
        `d.status = $${parameterIndex}`
    );

    values.push(status);
    parameterIndex++;
}

// ----------------------------------------------
// MANAGER
// ----------------------------------------------

if (
    managerId !== undefined &&
    managerId !== null
) {
    conditions.push(
        `d.manager_id = $${parameterIndex}`
    );

    values.push(managerId);
    parameterIndex++;
}

// ----------------------------------------------
// WHERE
// ----------------------------------------------

const whereClause =
    conditions.length > 0
        ? `WHERE ${conditions.join(" AND ")}`
        : "";

// ----------------------------------------------
// SAFE SORT
// ----------------------------------------------

const allowedSortFields = {
    id: "d.id",
    name: "d.name",
    code: "d.code",
    status: "d.status",
    createdAt: "d.created_at",
    updatedAt: "d.updated_at",
    managerName: "manager_name",
};

const safeSortBy =
    allowedSortFields[sortBy] ||
    "d.created_at";

const safeSortOrder =
    sortOrder === "asc"
        ? "ASC"
        : "DESC";

// ----------------------------------------------
// COUNT
// ----------------------------------------------

const countQuery = `
    SELECT
        COUNT(*)::integer AS total
    FROM departments d
    LEFT JOIN users u
        ON u.id = d.manager_id
    ${whereClause}
`;

const countResult =
    await pool.query(
        countQuery,
        values
    );

const total =
    countResult.rows[0].total;

// ----------------------------------------------
// PAGINATION
// ----------------------------------------------

const offset =
    (page - 1) * limit;

const limitParameter =
    parameterIndex;

values.push(limit);
parameterIndex++;

const offsetParameter =
    parameterIndex;

values.push(offset);

// ----------------------------------------------
// DATA
// ----------------------------------------------

const query = `
    SELECT
        ${DEPARTMENT_FIELDS}
    FROM departments d
    LEFT JOIN users u
        ON u.id = d.manager_id
    ${whereClause}
    ORDER BY
        ${safeSortBy} ${safeSortOrder},
        d.id ASC
    LIMIT $${limitParameter}
    OFFSET $${offsetParameter}
`;

const result =
    await pool.query(
        query,
        values
    );

return {
    departments: result.rows,
    total,
};


};

// ==================================================
// FIND DEPARTMENT BY ID
// ==================================================

const findDepartmentById = async (
id
) => {
const result =
await pool.query(
`             SELECT
                ${DEPARTMENT_FIELDS}
            FROM departments d
            LEFT JOIN users u
                ON u.id = d.manager_id
            WHERE d.id = $1
            LIMIT 1
            `,
[id]
);


return result.rows[0] || null;


};

// ==================================================
// FIND DEPARTMENT BY NAME
// ==================================================

const findDepartmentByName = async (
name,
excludeId = null
) => {
const values = [name];


let query = `
    SELECT
        id,
        name,
        code,
        manager_id,
        description,
        status,
        created_at,
        updated_at
    FROM departments
    WHERE LOWER(name) = LOWER($1)
`;

if (excludeId !== null) {
    values.push(excludeId);

    query += `
        AND id <> $2
    `;
}

query += `
    LIMIT 1
`;

const result =
    await pool.query(
        query,
        values
    );

return result.rows[0] || null;


};

// ==================================================
// FIND DEPARTMENT BY CODE
// ==================================================

const findDepartmentByCode = async (
code,
excludeId = null
) => {
const values = [code];


let query = `
    SELECT
        id,
        name,
        code,
        manager_id,
        description,
        status,
        created_at,
        updated_at
    FROM departments
    WHERE LOWER(code) = LOWER($1)
`;

if (excludeId !== null) {
    values.push(excludeId);

    query += `
        AND id <> $2
    `;
}

query += `
    LIMIT 1
`;

const result =
    await pool.query(
        query,
        values
    );

return result.rows[0] || null;


};

// ==================================================
// FIND RESPONSIBLE USER BY ID
// ==================================================
//
// Un responsable de département peut être :
// - MANAGER
// - RESPONSABLE_ACHAT
//
// Le service décidera ensuite quel rôle doit être
// appliqué en fonction du département.
//
// ==================================================

const findManagerById = async (
managerId
) => {
const result =
await pool.query(
`             SELECT
                id,
                first_name,
                last_name,
                email,
                role,
                department_id,
                status
            FROM users
            WHERE id = $1
            LIMIT 1
            `,
[managerId]
);


return result.rows[0] || null;


};

// ==================================================
// FIND AVAILABLE DEPARTMENT RESPONSIBLES
// ==================================================
//
// On retourne les utilisateurs ayant actuellement :
// - MANAGER
// - RESPONSABLE_ACHAT
//
// uniquement s'ils sont actifs.
//
// ==================================================

const findManagers = async () => {
const result =
await pool.query(
`             SELECT
                id,
                first_name,
                last_name,
                email,
                role,
                department_id,
                status
            FROM users
            WHERE role IN (
                'MANAGER',
                'RESPONSABLE_ACHAT'
            )
              AND status = TRUE
            ORDER BY
                first_name ASC,
                last_name ASC,
                id ASC
            `
);


return result.rows;


};

// ==================================================
// COUNT USERS BY DEPARTMENT
// ==================================================

const countUsersByDepartment = async (
departmentId
) => {
const result =
await pool.query(
`             SELECT
                COUNT(*)::integer AS total
            FROM users
            WHERE department_id = $1
            `,
[departmentId]
);


return result.rows[0].total;


};

// ==================================================
// CREATE DEPARTMENT
// ==================================================

const createDepartment = async ({
name,
code,
managerId,
description,
status,
}) => {
const client =
await pool.connect();


try {
    await client.query(
        "BEGIN"
    );

    // ------------------------------------------
    // CREATE DEPARTMENT
    // ------------------------------------------

    const result =
        await client.query(
            `
            INSERT INTO departments (
                name,
                code,
                manager_id,
                description,
                status
            )
            VALUES (
                $1,
                $2,
                $3,
                $4,
                $5
            )
            RETURNING id
            `,
            [
                name,
                code,
                managerId,
                description,
                status,
            ]
        );

    const departmentId =
        result.rows[0].id;

    // ------------------------------------------
    // SYNCHRONIZE MANAGER ROLE
    // ------------------------------------------

    await synchronizeDepartmentManagerRole({
        client,
        departmentId,
        previousManagerId: null,
        newManagerId: managerId,
    });

    await client.query(
        "COMMIT"
    );

    return findDepartmentById(
        departmentId
    );
} catch (error) {
    await client.query(
        "ROLLBACK"
    );

    throw error;
} finally {
    client.release();
}


};

// ==================================================
// UPDATE DEPARTMENT
// ==================================================

const updateDepartment = async (
id,
{
name,
code,
managerId,
description,
status,
}
) => {
const client =
await pool.connect();


try {
    await client.query(
        "BEGIN"
    );

    // ------------------------------------------
    // LOCK CURRENT DEPARTMENT
    // ------------------------------------------

    const existingResult =
        await client.query(
            `
            SELECT
                id,
                manager_id
            FROM departments
            WHERE id = $1
            FOR UPDATE
            `,
            [id]
        );

    if (
        existingResult.rows.length === 0
    ) {
        await client.query(
            "ROLLBACK"
        );

        return null;
    }

    const previousManagerId =
        existingResult.rows[0].manager_id;

    // ------------------------------------------
    // UPDATE DEPARTMENT
    // ------------------------------------------

    const result =
        await client.query(
            `
            UPDATE departments
            SET
                name = $1,
                code = $2,
                manager_id = $3,
                description = $4,
                status = $5,
                updated_at = NOW()
            WHERE id = $6
            RETURNING id
            `,
            [
                name,
                code,
                managerId,
                description,
                status,
                id,
            ]
        );

    if (
        result.rows.length === 0
    ) {
        await client.query(
            "ROLLBACK"
        );

        return null;
    }

    // ------------------------------------------
    // SYNCHRONIZE ROLES
    // ------------------------------------------

    await synchronizeDepartmentManagerRole({
        client,
        departmentId: id,
        previousManagerId,
        newManagerId: managerId,
    });

    await client.query(
        "COMMIT"
    );

    return findDepartmentById(id);
} catch (error) {
    await client.query(
        "ROLLBACK"
    );

    throw error;
} finally {
    client.release();
}


};

// ==================================================
// UPDATE DEPARTMENT STATUS
// ==================================================

const updateDepartmentStatus = async (
id,
status
) => {
const result =
await pool.query(
`             UPDATE departments
            SET
                status = $1,
                updated_at = NOW()
            WHERE id = $2
            RETURNING id
            `,
[
status,
id,
]
);


if (
    result.rows.length === 0
) {
    return null;
}

return findDepartmentById(id);


};

// ==================================================
// DELETE DEPARTMENT
// ==================================================

const deleteDepartment = async (
id
) => {
const result =
await pool.query(
`             DELETE FROM departments
            WHERE id = $1
            RETURNING id
            `,
[id]
);


return result.rows[0] || null;


};

// ==================================================
// NORMALIZE DEPARTMENT NAME
// ==================================================

const normalizeDepartmentText = (
value
) => {
if (
typeof value !== "string"
) {
return "";
}


return value
    .trim()
    .normalize("NFD")
    .replace(
        /[\u0300-\u036f]/g,
        ""
    )
    .toLowerCase();


};

// ==================================================
// CHECK PURCHASE DEPARTMENT
// ==================================================
//
// Le département Achat est identifié par :
// - son nom : Achat
// - OU son code : ACHAT
//
// Cela rend la logique plus robuste.
//
// ==================================================

const isPurchaseDepartment = (
department
) => {
const normalizedName =
normalizeDepartmentText(
department.name
);


const normalizedCode =
    normalizeDepartmentText(
        department.code
    );

return (
    normalizedName === "achat" ||
    normalizedCode === "achat"
);


};

// ==================================================
// SYNCHRONIZE DEPARTMENT MANAGER ROLE
// ==================================================
//
// Règles métier :
//
// Achat
//    => RESPONSABLE_ACHAT
//
// Autre département
//    => MANAGER
//
// Ancien responsable remplacé
//    => MANAGER
//
// Exception :
// Si l'ancien responsable est encore responsable
// d'un autre département, on ne change pas son rôle.
//
// ==================================================

const synchronizeDepartmentManagerRole = async ({
client,
departmentId,
previousManagerId,
newManagerId,
}) => {
// ----------------------------------------------
// GET DEPARTMENT
// ----------------------------------------------


const departmentResult =
    await client.query(
        `
        SELECT
            id,
            name,
            code,
            manager_id
        FROM departments
        WHERE id = $1
        FOR UPDATE
        `,
        [departmentId]
    );

if (
    departmentResult.rows.length === 0
) {
    const error = new Error(
        "Department not found"
    );

    error.statusCode = 404;

    throw error;
}

const department =
    departmentResult.rows[0];

const purchaseDepartment =
    isPurchaseDepartment(
        department
    );

// ----------------------------------------------
// SAME MANAGER
// ----------------------------------------------
//
// Même si le manager ne change pas, son rôle
// doit rester cohérent avec le département.
//
// ----------------------------------------------

if (
    newManagerId !== null &&
    newManagerId !== undefined
) {
    const newRole =
        purchaseDepartment
            ? "RESPONSABLE_ACHAT"
            : "MANAGER";

    await client.query(
        `
        UPDATE users
        SET
            role = $1,
            updated_at = NOW()
        WHERE id = $2
        `,
        [
            newRole,
            newManagerId,
        ]
    );
}

// ----------------------------------------------
// OLD MANAGER
// ----------------------------------------------

if (
    previousManagerId !== null &&
    previousManagerId !== undefined &&
    Number(previousManagerId) !==
        Number(newManagerId)
) {
    // ------------------------------------------
    // Vérifier s'il est encore responsable
    // d'un autre département.
    // ------------------------------------------

    const otherDepartmentResult =
        await client.query(
            `
            SELECT
                COUNT(*)::integer AS total
            FROM departments
            WHERE manager_id = $1
              AND id <> $2
            `,
            [
                previousManagerId,
                departmentId,
            ]
        );

    const otherDepartmentsCount =
        otherDepartmentResult
            .rows[0]
            .total;

    // ------------------------------------------
    // S'il n'est responsable d'aucun autre
    // département, il redevient MANAGER.
    // ------------------------------------------

    if (
        otherDepartmentsCount === 0
    ) {
        await client.query(
            `
            UPDATE users
            SET
                role = 'MANAGER',
                updated_at = NOW()
            WHERE id = $1
            `,
            [previousManagerId]
        );
    }
}


};

// ==================================================
// EXPORTS
// ==================================================

module.exports = {
findDepartments,
findDepartmentById,
findDepartmentByName,
findDepartmentByCode,
findManagerById,
findManagers,
countUsersByDepartment,
createDepartment,
updateDepartment,
updateDepartmentStatus,
deleteDepartment,
synchronizeDepartmentManagerRole,
};
