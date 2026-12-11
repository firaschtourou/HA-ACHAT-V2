
"use strict";

const service = require("../services/suppliers.service");

/*
|--------------------------------------------------------------------------
| Réponses HTTP standardisées
|--------------------------------------------------------------------------
*/

const sendSuccess = (
    res,
    data,
    {
        status = 200,
        message = "Opération effectuée avec succès.",
    } = {}
) => {
    return res.status(status).json({
        success: true,
        message,
        data,
    });
};

/*
|--------------------------------------------------------------------------
| Gestionnaire asynchrone
|--------------------------------------------------------------------------
*/

const handle = (
    handler,
    {
        status = 200,
        message = "Opération effectuée avec succès.",
    } = {}
) => {
    return async (req, res, next) => {
        try {
            const data = await handler(req);

            return sendSuccess(res, data, {
                status,
                message,
            });
        } catch (error) {
            return next(error);
        }
    };
};

/*
|--------------------------------------------------------------------------
| Consultation des fournisseurs
|--------------------------------------------------------------------------
*/

// GET /suppliers
const getAll = handle(
    (req) => service.getAll(req.query),
    {
        message: "Fournisseurs récupérés avec succès.",
    }
);

// GET /suppliers/:id
const getById = handle(
    (req) => service.getById(req.params.id),
    {
        message: "Fournisseur récupéré avec succès.",
    }
);

/*
|--------------------------------------------------------------------------
| Création et modification
|--------------------------------------------------------------------------
*/

// POST /suppliers
const create = handle(
    (req) => service.create(req.body),
    {
        status: 201,
        message: "Fournisseur créé avec succès.",
    }
);

// PUT /suppliers/:id
const update = handle(
    (req) => service.update(req.params.id, req.body),
    {
        message: "Fournisseur modifié avec succès.",
    }
);

/*
|--------------------------------------------------------------------------
| Gestion du statut
|--------------------------------------------------------------------------
*/

// PATCH /suppliers/:id/deactivate
const deactivate = handle(
    (req) => service.changeStatus(req.params.id, false),
    {
        message: "Fournisseur désactivé avec succès.",
    }
);

// PATCH /suppliers/:id/activate
const activate = handle(
    (req) => service.changeStatus(req.params.id, true),
    {
        message: "Fournisseur activé avec succès.",
    }
);

/*
|--------------------------------------------------------------------------
| Suppression d'un fournisseur
|--------------------------------------------------------------------------
| Nécessite l'implémentation de service.remove(id).
| Le service devra vérifier les références existantes avant
| de supprimer le fournisseur.
*/

// DELETE /suppliers/:id
const remove = handle(
    (req) => service.remove(req.params.id),
    {
        message: "Fournisseur supprimé avec succès.",
    }
);

/*
|--------------------------------------------------------------------------
| Catégories de ressources
|--------------------------------------------------------------------------
*/

// GET /suppliers/categories
const getCategories = handle(
    () => service.getCategories(),
    {
        message: "Catégories récupérées avec succès.",
    }
);

/*
|--------------------------------------------------------------------------
| Fournisseurs éligibles pour une demande
|--------------------------------------------------------------------------
*/

// GET /suppliers/requests/:requestId/eligible-suppliers
const getEligibleForRequest = handle(
    (req) =>
        service.getEligibleForRequest(req.params.requestId),
    {
        message: "Fournisseurs éligibles récupérés avec succès.",
    }
);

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
    deactivate,
    activate,
    remove,
    getCategories,
    getEligibleForRequest,
};
