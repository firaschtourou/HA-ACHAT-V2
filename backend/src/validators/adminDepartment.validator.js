const validateDepartmentName = (name) => {
return (
typeof name === "string" &&
name.trim().length >= 2 &&
name.trim().length <= 150
);
};

const validateDepartmentCode = (code) => {
return (
typeof code === "string" &&
/^[A-Z0-9_-]{2,50}$/.test(
code.trim().toUpperCase()
)
);
};

const validateDescription = (description) => {
if (
description === undefined ||
description === null ||
description === ""
) {
return true;
}


return (
    typeof description === "string" &&
    description.trim().length <= 2000
);


};

const validateManagerId = (managerId) => {
if (
managerId === undefined ||
managerId === null ||
managerId === ""
) {
return true;
}


const value = Number(managerId);

return (
    Number.isInteger(value) &&
    value > 0
);


};

const validateCreateDepartment = (
req,
res,
next
) => {
const {
name,
code,
managerId,
description,
status,
} = req.body;


if (!validateDepartmentName(name)) {
    return res.status(400).json({
        success: false,
        message:
            "Department name is required and must contain between 2 and 150 characters",
    });
}

if (!validateDepartmentCode(code)) {
    return res.status(400).json({
        success: false,
        message:
            "Department code must contain between 2 and 50 uppercase letters, numbers, underscores or hyphens",
    });
}

if (!validateManagerId(managerId)) {
    return res.status(400).json({
        success: false,
        message:
            "Invalid manager ID",
    });
}

if (!validateDescription(description)) {
    return res.status(400).json({
        success: false,
        message:
            "Description must not exceed 2000 characters",
    });
}

if (
    status !== undefined &&
    typeof status !== "boolean"
) {
    return res.status(400).json({
        success: false,
        message:
            "Status must be a boolean",
    });
}

next();


};

const validateUpdateDepartment = (
req,
res,
next
) => {
const {
name,
code,
managerId,
description,
status,
} = req.body;


if (!validateDepartmentName(name)) {
    return res.status(400).json({
        success: false,
        message:
            "Department name is required and must contain between 2 and 150 characters",
    });
}

if (!validateDepartmentCode(code)) {
    return res.status(400).json({
        success: false,
        message:
            "Department code must contain between 2 and 50 uppercase letters, numbers, underscores or hyphens",
    });
}

if (!validateManagerId(managerId)) {
    return res.status(400).json({
        success: false,
        message:
            "Invalid manager ID",
    });
}

if (!validateDescription(description)) {
    return res.status(400).json({
        success: false,
        message:
            "Description must not exceed 2000 characters",
    });
}

if (
    status !== undefined &&
    typeof status !== "boolean"
) {
    return res.status(400).json({
        success: false,
        message:
            "Status must be a boolean",
    });
}

next();


};

const validateDepartmentStatus = (
req,
res,
next
) => {
const { status } = req.body;


if (typeof status !== "boolean") {
    return res.status(400).json({
        success: false,
        message:
            "Status must be a boolean",
    });
}

next();


};

module.exports = {
validateCreateDepartment,
validateUpdateDepartment,
validateDepartmentStatus,
};
