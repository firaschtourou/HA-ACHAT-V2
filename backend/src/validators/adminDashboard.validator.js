
const validateDashboardQuery = (req, res, next) => {
    const allowedParameters = new Set();

    const receivedParameters = Object.keys(req.query);
    const unsupportedParameters = receivedParameters.filter(
        (parameter) => !allowedParameters.has(parameter)
    );

    if (unsupportedParameters.length > 0) {
        return res.status(400).json({
            success: false,
            message: "Paramètres de requête non pris en charge.",
            errors: unsupportedParameters.map((parameter) => ({
                field: parameter,
                message: `Le paramètre "${parameter}" n'est pas autorisé.`,
            })),
        });
    }

    next();
};

module.exports = {
    validateDashboardQuery,
};
