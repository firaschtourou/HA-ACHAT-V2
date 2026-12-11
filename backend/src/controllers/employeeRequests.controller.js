
const employeeRequestsService = require(
    "../services/employeeRequests.service"
);

const {
    validateCreateRequest,
    validateUpdateRequest,
    validateUpdateRequestGeneralInfo,
    validateListQuery,
    validateRequestId,
} = require("../validators/employeeRequests.validator");

const handleError = (res, error) => {
    const statusCode = Number.isInteger(error.statusCode)
        ? error.statusCode
        : 500;

    if (statusCode >= 500) {
        console.error("[EmployeeRequestsController]", error);
    }

    return res.status(statusCode).json({
        success: false,
        message: statusCode >= 500
            ? "Une erreur interne est survenue."
            : error.message,
    });
};

const getResources = async (req, res) => {
    try {
        const data = await employeeRequestsService
            .getEmployeeCategories(req.user.id);

        return res.status(200).json({
            success: true,
            message: "Catégories disponibles récupérées.",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

const createRequest = async (req, res) => {
    try {
        const input = validateCreateRequest(req.body);
        const data = await employeeRequestsService
            .createEmployeeRequest(req.user.id, input);

        return res.status(201).json({
            success: true,
            message: "Votre demande a été créée avec succès.",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

const getMyRequests = async (req, res) => {
    try {
        const pagination = validateListQuery(req.query);

        const result = await employeeRequestsService
            .getEmployeeRequests(req.user.id, pagination);

        return res.status(200).json({
            success: true,
            message: "Vos demandes ont été récupérées.",
            data: result.items,
            pagination: {
                page: result.page,
                limit: result.limit,
                total: result.total,
                totalPages: result.totalPages,
            },
        });
    } catch (error) {
        return handleError(res, error);
    }
};

const getMyRequestById = async (req, res) => {
    try {
        const requestId = validateRequestId(req.params.id);
        const data = await employeeRequestsService
            .getEmployeeRequestDetails(req.user.id, requestId);

        return res.status(200).json({
            success: true,
            message: "Détail de la demande récupéré.",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

const updateMyRequest = async (req, res) => {
    try {
        const requestId = validateRequestId(req.params.id);
        const input = validateUpdateRequest(req.body);
        const data = await employeeRequestsService
            .updateEmployeeRequest(req.user.id, requestId, input);

        return res.status(200).json({
            success: true,
            message: "Votre demande a été modifiée avec succès.",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

const deleteMyRequest = async (req, res) => {
    try {
        const requestId = validateRequestId(req.params.id);
        const data = await employeeRequestsService
            .deleteEmployeeRequest(req.user.id, requestId);

        return res.status(200).json({
            success: true,
            message: "Votre demande a été supprimée avec succès.",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

const getDashboard = async (req, res) => {
    try {
        const data = await employeeRequestsService
            .getEmployeeDashboard(req.user.id);

        return res.status(200).json({
            success: true,
            message: "Tableau de bord récupéré.",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

const getDepartments = async (req, res) => {
    try {
        const data = await employeeRequestsService
            .getEmployeeDepartments(req.user.id);

        return res.status(200).json({
            success: true,
            message: "Départements actifs récupérés.",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

const getDepartmentCategories = async (req, res) => {
    try {
        const data = await employeeRequestsService
            .getDepartmentCategories(
                req.user.id,
                req.params.departmentId
            );

        return res.status(200).json({
            success: true,
            message: "Catégories du département récupérées.",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

const getDepartmentBeneficiaries = async (req, res) => {
    try {
        const data = await employeeRequestsService
            .getDepartmentBeneficiaries(
                req.user.id,
                req.params.departmentId
            );

        return res.status(200).json({
            success: true,
            message: "Bénéficiaires du département récupérés.",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

/**
 * Valide le corps d'une opération d'ajout ou de modification
 * d'article. Accepte camelCase et snake_case.
 */
const validateRequestItemPayload = (body) => {
    const badRequest = (message) => {
        const error = new Error(message);
        error.statusCode = 400;
        return error;
    };

    if (!body || typeof body !== "object" || Array.isArray(body)) {
        throw badRequest("Le corps de la requête est invalide.");
    }

    const read = (camel, snake) =>
        body[camel] ?? body[snake];

    const articleName = String(
        read("articleName", "article_name") ?? ""
    ).trim();

    const resourceCategoryId = Number(
        read("resourceCategoryId", "resource_category_id")
    );

    const quantity = Number(body.quantity);

    const beneficiaryDepartmentId = Number(
        read("beneficiaryDepartmentId", "beneficiary_department_id")
    );

    const rawBeneficiaryIds =
        read("beneficiaryUserIds", "beneficiary_user_ids");

    const beneficiaryUserIds = Array.isArray(rawBeneficiaryIds)
        ? rawBeneficiaryIds.map(Number)
        : [
            Number(
                read("beneficiaryUserId", "beneficiary_user_id")
            )
        ];

    const note = body.note ?? "";

    const isPositiveInteger = (value) =>
        Number.isSafeInteger(value) && value > 0;

    if (!articleName) {
        throw badRequest("Le nom de l'article est obligatoire.");
    }

    if (articleName.length > 200) {
        throw badRequest(
            "Le nom de l'article ne doit pas dépasser 200 caractères."
        );
    }

    if (
        !isPositiveInteger(resourceCategoryId) ||
        !isPositiveInteger(quantity) ||
        quantity > 100 ||
        !isPositiveInteger(beneficiaryDepartmentId)
    ) {
        throw badRequest(
            "La catégorie, la quantité ou le département est invalide."
        );
    }

    if (
        beneficiaryUserIds.length === 0 ||
        beneficiaryUserIds.some(
            (id) => !isPositiveInteger(id)
        ) ||
        new Set(beneficiaryUserIds).size !== beneficiaryUserIds.length
    ) {
        throw badRequest("La liste des bénéficiaires est invalide.");
    }

    if (beneficiaryUserIds.length > quantity) {
        throw badRequest(
            "Le nombre de bénéficiaires ne peut pas dépasser la quantité."
        );
    }

    if (typeof note !== "string" || note.length > 500) {
        throw badRequest(
            "La note doit contenir 500 caractères maximum."
        );
    }

    return {
        articleName,
        resourceCategoryId,
        quantity,
        beneficiaryDepartmentId,
        beneficiaryUserIds,
        // Compatibilité avec les anciens appels du service.
        beneficiaryUserId: beneficiaryUserIds[0],
        note: note.trim() || null,
    };
};


const addRequestItem = async (req, res) => {
    try {
        const requestId = validateRequestId(req.params.id);
        const input = validateRequestItemPayload(req.body);

        const result = await employeeRequestsService.addEmployeeRequestItem(
            req.user.id,
            requestId,
            input
        );

        return res.status(201).json({
            success: true,
            message: "Article ajouté avec succès.",
            data: result,
        });
    } catch (error) {
        return handleError(res, error);
    }
};


const updateRequestItem = async (req, res) => {
    try {
        const requestId = validateRequestId(req.params.id);
        const itemId = validateRequestId(req.params.itemId);
        const input = validateRequestItemPayload(req.body);

        const data = await employeeRequestsService
            .updateEmployeeRequestItem(
                req.user.id,
                requestId,
                itemId,
                input
            );

        return res.status(200).json({
            success: true,
            message: "L'article a été modifié avec succès.",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

const deleteRequestItem = async (req, res) => {
    try {
        const requestId = validateRequestId(req.params.id);
        const itemId = validateRequestId(req.params.itemId);

        const data = await employeeRequestsService
            .deleteEmployeeRequestItem(
                req.user.id,
                requestId,
                itemId
            );

        return res.status(200).json({
            success: true,
            message: "L'article a été supprimé de la demande.",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

/**
 * Consulter les bons de commande et les réceptions
 * associés aux demandes de l'employé authentifié.
 */
const getMyPurchaseOrderReceipts = async (req, res) => {
    try {
        const data = await employeeRequestsService
            .getMyPurchaseOrderReceipts(req.user.id);

        return res.status(200).json({
            success: true,
            message: "Suivi de vos bons de commande récupéré.",
            count: data.length,
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

/**
 * Modifier exclusivement le titre et la justification
 * d'une demande appartenant à l'employé connecté.
 */
const updateMyRequestGeneralInfo = async (req, res) => {
    try {
        const requestId = validateRequestId(req.params.id);

        const input = validateUpdateRequestGeneralInfo(req.body);

        const data = await employeeRequestsService
            .updateEmployeeRequestGeneralInfo(
                req.user.id,
                requestId,
                input
            );

        return res.status(200).json({
            success: true,
            message: "Les informations générales de votre demande ont été modifiées avec succès.",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

module.exports = {
    getResources,
    createRequest,
    getMyRequests,
    getMyRequestById,
    updateMyRequest,
    deleteMyRequest,
    getDashboard,
    getDepartments,
    getDepartmentBeneficiaries,
    getDepartmentCategories,
    addRequestItem,
    updateRequestItem,
    deleteRequestItem,
    getMyPurchaseOrderReceipts,
    updateMyRequestGeneralInfo,
};
