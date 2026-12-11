const ROLES =
    require("../constants/roles");

const ALLOWED_ROLES =
    Object.values(ROLES);

// ==================================================
// HELPERS
// ==================================================

const isValidEmail = (email) => {
    return (
        typeof email === "string" &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
            email.trim()
        )
    );
};

const isValidPassword = (
    password
) => {
    return (
        typeof password === "string" &&
        password.length >= 8 &&
        /[A-Z]/.test(password) &&
        /[a-z]/.test(password) &&
        /[0-9]/.test(password)
    );
};

const isValidRole = (role) => {
    return ALLOWED_ROLES.includes(
        role
    );
};

const isValidDepartmentId = (
    departmentId
) => {
    // Département optionnel
    if (
        departmentId === null ||
        departmentId === undefined ||
        departmentId === ""
    ) {
        return true;
    }

    const value =
        Number(departmentId);

    return (
        Number.isInteger(value) &&
        value > 0
    );
};

// ==================================================
// CREATE USER
// ==================================================

const validateCreateUser = (
    req,
    res,
    next
) => {
    const {
        firstName,
        lastName,
        email,
        password,
        role,
        departmentId,
        position,
        status,
    } = req.body;

    // ----------------------------------------------
    // FIRST NAME
    // ----------------------------------------------

    if (
        typeof firstName !== "string" ||
        !firstName.trim()
    ) {
        return res.status(400).json({
            success: false,
            message:
                "First name is required",
        });
    }

    // ----------------------------------------------
    // LAST NAME
    // ----------------------------------------------

    if (
        typeof lastName !== "string" ||
        !lastName.trim()
    ) {
        return res.status(400).json({
            success: false,
            message:
                "Last name is required",
        });
    }

    // ----------------------------------------------
    // EMAIL
    // ----------------------------------------------

    if (!isValidEmail(email)) {
        return res.status(400).json({
            success: false,
            message:
                "A valid email is required",
        });
    }

    // ----------------------------------------------
    // PASSWORD
    // ----------------------------------------------

    if (!isValidPassword(password)) {
        return res.status(400).json({
            success: false,
            message:
                "Password must contain at least 8 characters, one uppercase letter, one lowercase letter and one number",
        });
    }

    // ----------------------------------------------
    // ROLE
    // ----------------------------------------------

    if (!isValidRole(role)) {
        return res.status(400).json({
            success: false,
            message: "Invalid role",
        });
    }

    // ----------------------------------------------
    // DEPARTMENT
    // ----------------------------------------------

    if (
        !isValidDepartmentId(
            departmentId
        )
    ) {
        return res.status(400).json({
            success: false,
            message:
                "Invalid department ID",
        });
    }

    // ----------------------------------------------
    // STATUS
    // ----------------------------------------------
    //
    // Lors de la création :
    // - status peut être absent
    // - s'il existe, il doit être boolean
    //
    // Le service utilise true par défaut.
    // ----------------------------------------------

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

    // ----------------------------------------------
    // POSITION
    // ----------------------------------------------

    if (
        position !== undefined &&
        position !== null &&
        typeof position !== "string"
    ) {
        return res.status(400).json({
            success: false,
            message:
                "Position must be a string",
        });
    }

    next();
};

// ==================================================
// UPDATE USER
// ==================================================

const validateUpdateUser = (
    req,
    res,
    next
) => {
    const {
        firstName,
        lastName,
        email,
        role,
        departmentId,
        position,
        status,
    } = req.body;

    // ----------------------------------------------
    // FIRST NAME
    // ----------------------------------------------

    if (
        typeof firstName !== "string" ||
        !firstName.trim()
    ) {
        return res.status(400).json({
            success: false,
            message:
                "First name is required",
        });
    }

    // ----------------------------------------------
    // LAST NAME
    // ----------------------------------------------

    if (
        typeof lastName !== "string" ||
        !lastName.trim()
    ) {
        return res.status(400).json({
            success: false,
            message:
                "Last name is required",
        });
    }

    // ----------------------------------------------
    // EMAIL
    // ----------------------------------------------

    if (!isValidEmail(email)) {
        return res.status(400).json({
            success: false,
            message:
                "A valid email is required",
        });
    }

    // ----------------------------------------------
    // ROLE
    // ----------------------------------------------

    if (!isValidRole(role)) {
        return res.status(400).json({
            success: false,
            message: "Invalid role",
        });
    }

    // ----------------------------------------------
    // DEPARTMENT
    // ----------------------------------------------

    if (
        !isValidDepartmentId(
            departmentId
        )
    ) {
        return res.status(400).json({
            success: false,
            message:
                "Invalid department ID",
        });
    }

    // ----------------------------------------------
    // STATUS
    // ----------------------------------------------
    //
    // IMPORTANT :
    //
    // status est maintenant OPTIONNEL.
    //
    // Si le frontend l'envoie :
    //     true  -> accepté
    //     false -> accepté
    //
    // S'il ne l'envoie pas :
    //     le service conservera le status
    //     actuel de l'utilisateur.
    // ----------------------------------------------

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

    // ----------------------------------------------
    // POSITION
    // ----------------------------------------------

    if (
        position !== undefined &&
        position !== null &&
        typeof position !== "string"
    ) {
        return res.status(400).json({
            success: false,
            message:
                "Position must be a string",
        });
    }

    next();
};

// ==================================================
// UPDATE STATUS
// ==================================================

const validateStatus = (
    req,
    res,
    next
) => {
    const { status } = req.body;

    // Pour cette route, status est obligatoire
    // et doit absolument être un boolean.

    if (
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

// ==================================================
// RESET PASSWORD
// ==================================================

const validateResetPassword = (
    req,
    res,
    next
) => {
    const { password } = req.body;

    if (!isValidPassword(password)) {
        return res.status(400).json({
            success: false,
            message:
                "Password must contain at least 8 characters, one uppercase letter, one lowercase letter and one number",
        });
    }

    next();
};

// ==================================================
// EXPORTS
// ==================================================

module.exports = {
    validateCreateUser,
    validateUpdateUser,
    validateStatus,
    validateResetPassword,
};
