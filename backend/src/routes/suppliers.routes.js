
const express = require("express");
const controller = require("../controllers/suppliers.controller");
const authMiddleware = require("../middlewares/auth.middleware");
const adminMiddleware = require("../middlewares/admin.middleware");

const router = express.Router();

/*
|--------------------------------------------------------------------------
| Sécurité
|--------------------------------------------------------------------------
| Toutes les routes nécessitent :
| - un JWT valide ;
| - le rôle ADMIN.
*/
router.use(authMiddleware);
router.use(adminMiddleware);

/*
|--------------------------------------------------------------------------
| Catégories de ressources
|--------------------------------------------------------------------------
*/

// Doit rester avant les routes génériques /:id.
router.get("/categories", controller.getCategories);

/*
|--------------------------------------------------------------------------
| Fournisseurs
|--------------------------------------------------------------------------
*/

// Liste des fournisseurs avec filtres éventuels.
router.get("/", controller.getAll);

// Fournisseurs éligibles pour une demande.
router.get(
    "/requests/:requestId/eligible-suppliers",
    controller.getEligibleForRequest
);

// Détails d'un fournisseur.
router.get("/:id", controller.getById);

// Création.
router.post("/", controller.create);

// Modification.
router.put("/:id", controller.update);

// Activation.
router.patch("/:id/activate", controller.activate);

// Désactivation.
router.patch("/:id/deactivate", controller.deactivate);

// Suppression.
router.delete("/:id", controller.remove);

module.exports = router;
