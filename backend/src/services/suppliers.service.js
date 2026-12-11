
"use strict";

const repository = require("../repositories/suppliers.repository");
const validator = require("../validators/suppliers.validator");

/*
|--------------------------------------------------------------------------
| Erreurs métier
|--------------------------------------------------------------------------
*/

const createError = (message, statusCode, code) => {
    const error = new Error(message);

    error.statusCode = statusCode;
    error.code = code;

    return error;
};

const supplierNotFoundError = () =>
    createError(
        "Fournisseur introuvable.",
        404,
        "SUPPLIER_NOT_FOUND"
    );

/*
|--------------------------------------------------------------------------
| Vérification de l'existence d'un fournisseur
|--------------------------------------------------------------------------
*/

const getExistingSupplier = async (supplierId) => {
    const supplier = await repository.findById(supplierId);

    if (!supplier) {
        throw supplierNotFoundError();
    }

    return supplier;
};

/*
|--------------------------------------------------------------------------
| Vérification des doublons
|--------------------------------------------------------------------------
*/

const checkDuplicate = async (data, excludeId = null) => {
    const duplicate = await repository.findDuplicate({
        name: data.name,
        email: data.email,
        excludeId,
    });

    if (duplicate) {
        throw createError(
            "Un fournisseur avec ce nom ou cet e-mail existe déjà.",
            409,
            "SUPPLIER_ALREADY_EXISTS"
        );
    }
};

/*
|--------------------------------------------------------------------------
| Liste des fournisseurs
|--------------------------------------------------------------------------
*/

const getAll = async (query = {}) => {
    const filters = validator.validateListQuery(query);
    const result = await repository.findAll(filters);

    const total = Number(result.total) || 0;
    const page = Number(result.page) || 1;
    const limit = Number(result.limit) || 1;

    return {
        items: result.rows,
        pagination: {
            page,
            limit,
            totalItems: total,
            totalPages: Math.ceil(total / limit),
        },
    };
};

/*
|--------------------------------------------------------------------------
| Détails d'un fournisseur
|--------------------------------------------------------------------------
*/

const getById = async (id) => {
    const supplierId = validator.validateId(id);

    return getExistingSupplier(supplierId);
};

/*
|--------------------------------------------------------------------------
| Création d'un fournisseur
|--------------------------------------------------------------------------
*/

const create = async (payload) => {
    const data = validator.validateCreateSupplier(payload);

    await checkDuplicate(data);

    return repository.create(data);
};

/*
|--------------------------------------------------------------------------
| Modification d'un fournisseur
|--------------------------------------------------------------------------
*/

const update = async (id, payload) => {
    const supplierId = validator.validateId(id);
    const data = validator.validateUpdateSupplier(payload);

    await getExistingSupplier(supplierId);
    await checkDuplicate(data, supplierId);

    return repository.update(supplierId, data);
};

/*
|--------------------------------------------------------------------------
| Activation et désactivation
|--------------------------------------------------------------------------
*/

const changeStatus = async (id, status) => {
    const supplierId = validator.validateId(id);
    const normalizedStatus = validator.normalizeStatus(status);

    const existing = await getExistingSupplier(supplierId);

    if (existing.status === normalizedStatus) {
        throw createError(
            normalizedStatus
                ? "Ce fournisseur est déjà actif."
                : "Ce fournisseur est déjà désactivé.",
            409,
            "SUPPLIER_STATUS_UNCHANGED"
        );
    }

    return repository.setStatus(
        supplierId,
        normalizedStatus
    );
};

/*
|--------------------------------------------------------------------------
| Suppression d'un fournisseur
|--------------------------------------------------------------------------
| La suppression doit être sécurisée dans le repository.
| Les références aux consultations et aux devis doivent être
| vérifiées avant toute suppression.
|--------------------------------------------------------------------------
*/


/*
|--------------------------------------------------------------------------
| Suppression sécurisée d'un fournisseur
|--------------------------------------------------------------------------
| - Valide l'identifiant.
| - Vérifie l'existence du fournisseur.
| - Préserve les erreurs métier du repository, notamment HTTP 409.
| - Ne supprime aucune donnée historique.
|--------------------------------------------------------------------------
*/

const remove = async (id) => {
    const supplierId = validator.validateId(id);

    await getExistingSupplier(supplierId);

    if (typeof repository.remove !== "function") {
        throw createError(
            "La suppression n'est pas implémentée dans le repository.",
            501,
            "SUPPLIER_DELETE_NOT_IMPLEMENTED"
        );
    }

    return repository.remove(supplierId);
};


/*
|--------------------------------------------------------------------------
| Catégories de ressources actives
|--------------------------------------------------------------------------
*/

const getCategories = async () => {
    return repository.findActiveCategories();
};

/*
|--------------------------------------------------------------------------
| Fournisseurs éligibles pour une demande
|--------------------------------------------------------------------------
*/

const getEligibleForRequest = async (requestId) => {
    const normalizedRequestId = validator.validateId(requestId);

    return repository.findEligibleForRequest(
        normalizedRequestId
    );
};

/*
|--------------------------------------------------------------------------
| Validation d'une sélection de fournisseurs
|--------------------------------------------------------------------------
*/

const validateEligibleSupplierIds = async (
    requestId,
    supplierIds
) => {
    const normalizedRequestId = validator.validateId(requestId);

    if (!Array.isArray(supplierIds) || supplierIds.length === 0) {
        throw createError(
            "Sélectionnez au moins un fournisseur.",
            400,
            "SUPPLIER_SELECTION_REQUIRED"
        );
    }

    const normalizedIds = supplierIds.map((id) =>
        validator.validateId(id)
    );

    const uniqueIds = [
        ...new Set(normalizedIds.map(String)),
    ];

    if (uniqueIds.length !== normalizedIds.length) {
        throw createError(
            "La sélection contient des fournisseurs en double.",
            400,
            "DUPLICATE_SUPPLIER_IDS"
        );
    }

    const eligibleIds =
        await repository.findEligibleSupplierIds(
            normalizedRequestId,
            normalizedIds
        );

    const eligibleSet = new Set(
        eligibleIds.map(String)
    );

    const allEligible = normalizedIds.every((id) =>
        eligibleSet.has(String(id))
    );

    if (!allEligible) {
        throw createError(
            "Un ou plusieurs fournisseurs sont inactifs ou incompatibles avec les catégories de la demande.",
            422,
            "INELIGIBLE_SUPPLIER"
        );
    }

    return true;
};

/*
|--------------------------------------------------------------------------
| Exports
|--------------------------------------------------------------------------
*/

module.exports = {
    getAll,
    getById,
    create,
    update,
    changeStatus,
    remove,
    getCategories,
    validateEligibleSupplierIds,
    getEligibleForRequest,
};
