const departmentService = require("../services/adminDepartment.service");

const getDepartments = async (
req,
res,
next
) => {
try {
const result =
await departmentService.getDepartments(
req.query
);


    return res.status(200).json({
        success: true,
        data: result,
    });
} catch (error) {
    next(error);
}


};

const getDepartmentById = async (
req,
res,
next
) => {
try {
const department =
await departmentService.getDepartmentById(
req.params.id
);


    return res.status(200).json({
        success: true,
        data: department,
    });
} catch (error) {
    next(error);
}


};

const getManagers = async (
req,
res,
next
) => {
try {
const managers =
await departmentService.getManagers();


    return res.status(200).json({
        success: true,
        data: managers,
    });
} catch (error) {
    next(error);
}


};

const createDepartment = async (
req,
res,
next
) => {
try {
const department =
await departmentService.createDepartment(
req.body
);


    return res.status(201).json({
        success: true,
        message:
            "Department created successfully",
        data: department,
    });
} catch (error) {
    next(error);
}


};

const updateDepartment = async (
req,
res,
next
) => {
try {
const department =
await departmentService.updateDepartment(
req.params.id,
req.body
);


    return res.status(200).json({
        success: true,
        message:
            "Department updated successfully",
        data: department,
    });
} catch (error) {
    next(error);
}


};

const updateDepartmentStatus = async (
req,
res,
next
) => {
try {
const department =
await departmentService.updateDepartmentStatus(
req.params.id,
req.body.status
);


    return res.status(200).json({
        success: true,
        message:
            "Department status updated successfully",
        data: department,
    });
} catch (error) {
    next(error);
}


};

const deleteDepartment = async (
req,
res,
next
) => {
try {
await departmentService.deleteDepartment(
req.params.id
);


    return res.status(200).json({
        success: true,
        message:
            "Department deleted successfully",
    });
} catch (error) {
    next(error);
}


};

module.exports = {
getDepartments,
getDepartmentById,
getManagers,
createDepartment,
updateDepartment,
updateDepartmentStatus,
deleteDepartment,
};
