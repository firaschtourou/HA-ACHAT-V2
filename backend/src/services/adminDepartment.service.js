const departmentRepository = require("../repositories/adminDepartment.repository");

// ==================================================
// NORMALIZATION
// ==================================================

const normalizeName = (
value
) => {
return value.trim();
};

const normalizeCode = (
value
) => {
return value
.trim()
.toUpperCase();
};

const normalizeDescription = (
value
) => {
if (
value === undefined ||
value === null ||
value === ""
) {
return null;
}


return value.trim();


};

const normalizeManagerId = (
value
) => {
if (
value === undefined ||
value === null ||
value === ""
) {
return null;
}


return Number(value);


};

const normalizeStatus = (
value
) => {
if (
value === undefined
) {
return true;
}


return value === true;


};

const normalizeDepartmentId = (
value
) => {
const id = Number(value);


if (
    !Number.isInteger(id) ||
    id <= 0
) {
    const error = new Error(
        "Invalid department ID"
    );

    error.statusCode = 400;

    throw error;
}

return id;


};

// ==================================================
// VALIDATE DEPARTMENT RESPONSIBLE
// ==================================================
//
// Le select peut maintenant contenir :
// - MANAGER
// - RESPONSABLE_ACHAT
//
// Le rôle final sera automatiquement déterminé
// par le département lors de la sauvegarde.
//
// ==================================================

const validateManager = async (
managerId
) => {
if (
managerId === null
) {
return null;
}


const manager =
    await departmentRepository.findManagerById(
        managerId
    );

if (!manager) {
    const error = new Error(
        "Manager not found"
    );

    error.statusCode = 404;

    throw error;
}

const allowedRoles = [
    "MANAGER",
    "RESPONSABLE_ACHAT",
];

if (
    !allowedRoles.includes(
        manager.role
    )
) {
    const error = new Error(
        "Selected user must have the MANAGER or RESPONSABLE_ACHAT role"
    );

    error.statusCode = 400;

    throw error;
}

if (
    manager.status !== true
) {
    const error = new Error(
        "Selected manager is inactive"
    );

    error.statusCode = 400;

    throw error;
}

return manager;


};

// ==================================================
// ENSURE UNIQUE DEPARTMENT
// ==================================================

const ensureUniqueDepartment = async ({
name,
code,
excludeId = null,
}) => {
const existingByName =
await departmentRepository.findDepartmentByName(
name,
excludeId
);


if (
    existingByName
) {
    const error = new Error(
        "A department with this name already exists"
    );

    error.statusCode = 409;

    throw error;
}

const existingByCode =
    await departmentRepository.findDepartmentByCode(
        code,
        excludeId
    );

if (
    existingByCode
) {
    const error = new Error(
        "A department with this code already exists"
    );

    error.statusCode = 409;

    throw error;
}


};

// ==================================================
// GET DEPARTMENTS
// ==================================================

const getDepartments = async (
query = {}
) => {
const page = Math.max(
Number(query.page) || 1,
1
);


const requestedLimit =
    Number(query.limit) || 10;

const limit = Math.min(
    Math.max(
        requestedLimit,
        1
    ),
    100
);

const search =
    typeof query.search === "string" &&
    query.search.trim()
        ? query.search.trim()
        : null;

const roleStatus =
    query.status === "true"
        ? true
        : query.status === "false"
            ? false
            : undefined;

let managerId;

if (
    query.managerId !== undefined &&
    query.managerId !== null &&
    query.managerId !== ""
) {
    managerId =
        Number(
            query.managerId
        );

    if (
        !Number.isInteger(
            managerId
        ) ||
        managerId <= 0
    ) {
        const error = new Error(
            "Invalid manager ID"
        );

        error.statusCode = 400;

        throw error;
    }
}

const sortBy =
    typeof query.sortBy === "string"
        ? query.sortBy
        : "createdAt";

const sortOrder =
    query.sortOrder === "asc"
        ? "asc"
        : "desc";

const result =
    await departmentRepository.findDepartments({
        page,
        limit,
        search,
        status: roleStatus,
        managerId,
        sortBy,
        sortOrder,
    });

const totalPages =
    Math.ceil(
        result.total / limit
    );

return {
    departments:
        result.departments,

    pagination: {
        page,
        limit,
        total:
            result.total,
        totalPages,

        hasNextPage:
            page < totalPages,

        hasPreviousPage:
            page > 1,
    },
};


};

// ==================================================
// GET DEPARTMENT BY ID
// ==================================================

const getDepartmentById = async (
id
) => {
const departmentId =
normalizeDepartmentId(
id
);


const department =
    await departmentRepository.findDepartmentById(
        departmentId
    );

if (!department) {
    const error = new Error(
        "Department not found"
    );

    error.statusCode = 404;

    throw error;
}

return department;


};

// ==================================================
// GET DEPARTMENT RESPONSIBLES
// ==================================================

const getManagers = async () => {
return departmentRepository.findManagers();
};

// ==================================================
// CREATE DEPARTMENT
// ==================================================

const createDepartment = async (
data
) => {
const name =
normalizeName(
data.name
);


const code =
    normalizeCode(
        data.code
    );

const managerId =
    normalizeManagerId(
        data.managerId
    );

const description =
    normalizeDescription(
        data.description
    );

const status =
    normalizeStatus(
        data.status
    );

await ensureUniqueDepartment({
    name,
    code,
});

await validateManager(
    managerId
);

try {
    return await departmentRepository.createDepartment({
        name,
        code,
        managerId,
        description,
        status,
    });
} catch (error) {
    if (
        error.code === "23505"
    ) {
        const duplicateError =
            new Error(
                "Department name or code already exists"
            );

        duplicateError.statusCode =
            409;

        throw duplicateError;
    }

    throw error;
}


};

// ==================================================
// UPDATE DEPARTMENT
// ==================================================

const updateDepartment = async (
id,
data
) => {
const departmentId =
normalizeDepartmentId(
id
);


const existing =
    await departmentRepository.findDepartmentById(
        departmentId
    );

if (!existing) {
    const error = new Error(
        "Department not found"
    );

    error.statusCode = 404;

    throw error;
}

const name =
    normalizeName(
        data.name
    );

const code =
    normalizeCode(
        data.code
    );

const managerId =
    normalizeManagerId(
        data.managerId
    );

const description =
    normalizeDescription(
        data.description
    );

const status =
    data.status === undefined
        ? existing.status
        : data.status === true;

await ensureUniqueDepartment({
    name,
    code,
    excludeId:
        departmentId,
});

await validateManager(
    managerId
);

try {
    return await departmentRepository.updateDepartment(
        departmentId,
        {
            name,
            code,
            managerId,
            description,
            status,
        }
    );
} catch (error) {
    if (
        error.code === "23505"
    ) {
        const duplicateError =
            new Error(
                "Department name or code already exists"
            );

        duplicateError.statusCode =
            409;

        throw duplicateError;
    }

    throw error;
}


};

// ==================================================
// UPDATE DEPARTMENT STATUS
// ==================================================

const updateDepartmentStatus = async (
id,
status
) => {
const departmentId =
normalizeDepartmentId(
id
);


const existing =
    await departmentRepository.findDepartmentById(
        departmentId
    );

if (!existing) {
    const error = new Error(
        "Department not found"
    );

    error.statusCode = 404;

    throw error;
}

return departmentRepository.updateDepartmentStatus(
    departmentId,
    status
);


};

// ==================================================
// DELETE DEPARTMENT
// ==================================================

const deleteDepartment = async (
id
) => {
const departmentId =
normalizeDepartmentId(
id
);


const existing =
    await departmentRepository.findDepartmentById(
        departmentId
    );

if (!existing) {
    const error = new Error(
        "Department not found"
    );

    error.statusCode = 404;

    throw error;
}

const usersCount =
    await departmentRepository.countUsersByDepartment(
        departmentId
    );

if (
    usersCount > 0
) {
    const error = new Error(
        `Cannot delete this department because ${usersCount} user(s) are assigned to it`
    );

    error.statusCode = 409;

    throw error;
}

return departmentRepository.deleteDepartment(
    departmentId
);


};

// ==================================================
// EXPORTS
// ==================================================

module.exports = {
getDepartments,
getDepartmentById,
getManagers,
createDepartment,
updateDepartment,
updateDepartmentStatus,
deleteDepartment,
};
