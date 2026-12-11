
"use strict";

const pool = require("../config/database");

/**
 * Admin Resource Categories Controller
 * ------------------------------------
 * Gestion des catégories de ressources :
 * - Liste, recherche, filtres et pagination
 * - Consultation par identifiant
 * - Création et modification
 * - Activation / désactivation
 * - Suppression sécurisée
 * - Consultation des fournisseurs associés
 *
 * Tables utilisées :
 * - resource_categories
 * - departments
 * - resources
 * - supplier_resource_categories
 * - suppliers
 *
 * Pré-requis :
 * pool doit être une instance de pg.Pool ou exposer une méthode query().
 */

// -----------------------------------------------------------------------------
// Constantes
// -----------------------------------------------------------------------------

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;
const MAX_NAME_LENGTH = 150;
const MAX_DESCRIPTION_LENGTH = 5000;

// -----------------------------------------------------------------------------
// Utilitaires
// -----------------------------------------------------------------------------

/**
 * Réponse JSON standardisée.
 */
function sendSuccess(res, message, data = null, statusCode = 200, meta = null) {
  const response = {
    success: true,
    message,
  };

  if (data !== null) response.data = data;
  if (meta !== null) response.meta = meta;

  return res.status(statusCode).json(response);
}

/**
 * Réponse JSON d'erreur standardisée.
 */
function sendError(res, message, statusCode = 500, details = null) {
  const response = {
    success: false,
    message,
  };

  if (details !== null) response.details = details;

  return res.status(statusCode).json(response);
}

/**
 * Valide un identifiant PostgreSQL bigint sans le convertir en Number.
 * On conserve une chaîne pour éviter les pertes de précision.
 */
function parseId(value) {
  if (typeof value !== "string" && typeof value !== "number") {
    return null;
  }

  const id = String(value).trim();

  if (!/^[1-9]\d*$/.test(id)) return null;

  // PostgreSQL BIGINT : maximum 9223372036854775807.
  if (id.length > 19) return null;

  if (
    id.length === 19 &&
    id.localeCompare("9223372036854775807") > 0
  ) {
    return null;
  }

  return id;
}

/**
 * Convertit un paramètre en booléen.
 * Retourne null si la valeur n'est pas valide.
 */
function parseBoolean(value) {
  if (value === true || value === "true" || value === "1") {
    return true;
  }

  if (value === false || value === "false" || value === "0") {
    return false;
  }

  return null;
}

/**
 * Vérifie qu'un champ texte est bien une chaîne.
 */
function validateText(value, fieldName, maxLength, required = false) {
  if (value === undefined) {
    return required
      ? { valid: false, message: `${fieldName} est obligatoire.` }
      : { valid: true, value: undefined };
  }

  if (value === null && !required) {
    return { valid: true, value: null };
  }

  if (typeof value !== "string") {
    return {
      valid: false,
      message: `${fieldName} doit être une chaîne de caractères.`,
    };
  }

  const normalized = value.trim();

  if (required && !normalized) {
    return { valid: false, message: `${fieldName} est obligatoire.` };
  }

  if (normalized.length > maxLength) {
    return {
      valid: false,
      message: `${fieldName} ne doit pas dépasser ${maxLength} caractères.`,
    };
  }

  return { valid: true, value: normalized };
}

/**
 * Normalise les paramètres de pagination.
 */
function getPagination(query) {
  const requestedPage = Number.parseInt(query.page, 10);
  const requestedLimit = Number.parseInt(query.limit, 10);

  const page =
    Number.isInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : DEFAULT_PAGE;

  const limit =
    Number.isInteger(requestedLimit) && requestedLimit > 0
      ? Math.min(requestedLimit, MAX_LIMIT)
      : DEFAULT_LIMIT;

  return {
    page,
    limit,
    offset: (page - 1) * limit,
  };
}

/**
 * Vérifie qu'un département existe.
 */
async function departmentExists(client, departmentId) {
  const result = await client.query(
    "SELECT id FROM departments WHERE id = $1 LIMIT 1",
    [departmentId]
  );

  return result.rowCount > 0;
}

/**
 * Vérifie si une catégorie existe.
 */
async function findCategoryById(client, categoryId) {
  const result = await client.query(
    `
      SELECT
        rc.id,
        rc.name,
        rc.description,
        rc.status,
        rc.department_id,
        rc.created_at,
        rc.updated_at
      FROM resource_categories rc
      WHERE rc.id = $1
      LIMIT 1
    `,
    [categoryId]
  );

  return result.rows[0] || null;
}

/**
 * Traduit les erreurs PostgreSQL connues en réponses HTTP.
 */
function handleDatabaseError(res, error, operation) {
  // Journaliser l'erreur côté serveur sans exposer les détails SQL au client.
  console.error(`[ResourceCategories] ${operation}:`, error);

  if (error.code === "23505") {
    return sendError(
      res,
      "Une catégorie portant ces informations existe déjà.",
      409
    );
  }

  if (error.code === "23503") {
    return sendError(
      res,
      "Opération impossible : une relation avec une autre donnée existe.",
      409
    );
  }

  if (error.code === "23502") {
    return sendError(
      res,
      "Un champ obligatoire est manquant.",
      400
    );
  }

  if (error.code === "22P02") {
    return sendError(res, "Une valeur fournie est invalide.", 400);
  }

  return sendError(
    res,
    "Une erreur interne est survenue. Réessaie ultérieurement.",
    500
  );
}

// -----------------------------------------------------------------------------
// GET /api/admin/resource-categories
// Liste avec recherche, filtres et pagination
// -----------------------------------------------------------------------------

async function getAllResourceCategories(req, res) {
  try {
    const { page, limit, offset } = getPagination(req.query);
    const conditions = [];
    const values = [];

    const addCondition = (sql, value) => {
      values.push(value);
      conditions.push(sql.replace("?", `$${values.length}`));
    };

    // Recherche par nom ou description.
    if (req.query.search !== undefined) {
      if (typeof req.query.search !== "string") {
        return sendError(res, "Le paramètre search est invalide.", 400);
      }

      const search = req.query.search.trim();

      if (search.length > 200) {
        return sendError(
          res,
          "La recherche ne doit pas dépasser 200 caractères.",
          400
        );
      }

      if (search) {
        addCondition(
          "(rc.name ILIKE ? OR COALESCE(rc.description, '') ILIKE ?)",
          `%${search}%`
        );

        // Le deuxième placeholder doit recevoir sa propre valeur.
        values.push(`%${search}%`);
        conditions[conditions.length - 1] =
          `(rc.name ILIKE $${values.length - 1} OR COALESCE(rc.description, '') ILIKE $${values.length})`;
      }
    }

    // Filtre département.
    if (req.query.department_id !== undefined) {
      const departmentId = parseId(String(req.query.department_id));

      if (!departmentId) {
        return sendError(res, "department_id est invalide.", 400);
      }

      addCondition("rc.department_id = ?", departmentId);
    }

    // Filtre statut : true / false.
    if (req.query.status !== undefined) {
      const status = parseBoolean(req.query.status);

      if (status === null) {
        return sendError(
          res,
          "Le filtre status doit être true ou false.",
          400
        );
      }

      addCondition("rc.status = ?", status);
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    const countResult = await pool.query(
      `
        SELECT COUNT(*)::text AS total
        FROM resource_categories rc
        ${whereClause}
      `,
      values
    );

    const total = Number.parseInt(countResult.rows[0].total, 10) || 0;

    const dataValues = [...values, limit, offset];

    const categoriesResult = await pool.query(
      `
        SELECT
          rc.id,
          rc.name,
          rc.description,
          rc.status,
          rc.department_id,
          d.name AS department_name,
          rc.created_at,
          rc.updated_at,
          (
            SELECT COUNT(*)::int
            FROM resources r
            WHERE r.category_id = rc.id
          ) AS resources_count,
          (
            SELECT COUNT(*)::int
            FROM supplier_resource_categories src
            WHERE src.resource_category_id = rc.id
          ) AS suppliers_count
        FROM resource_categories rc
        LEFT JOIN departments d ON d.id = rc.department_id
        ${whereClause}
        ORDER BY rc.created_at DESC, rc.id DESC
        LIMIT $${values.length + 1}
        OFFSET $${values.length + 2}
      `,
      dataValues
    );

    return sendSuccess(
      res,
      "Catégories récupérées avec succès.",
      categoriesResult.rows,
      200,
      {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      }
    );
  } catch (error) {
    return handleDatabaseError(res, error, "getAllResourceCategories");
  }
}

// -----------------------------------------------------------------------------
// GET /api/admin/resource-categories/:id
// Détail d'une catégorie
// -----------------------------------------------------------------------------

async function getResourceCategoryById(req, res) {
  const categoryId = parseId(req.params.id);

  if (!categoryId) {
    return sendError(res, "Identifiant de catégorie invalide.", 400);
  }

  try {
    const result = await pool.query(
      `
        SELECT
          rc.id,
          rc.name,
          rc.description,
          rc.status,
          rc.department_id,
          d.name AS department_name,
          rc.created_at,
          rc.updated_at,
          (
            SELECT COUNT(*)::int
            FROM resources r
            WHERE r.category_id = rc.id
          ) AS resources_count,
          (
            SELECT COUNT(*)::int
            FROM supplier_resource_categories src
            WHERE src.resource_category_id = rc.id
          ) AS suppliers_count
        FROM resource_categories rc
        LEFT JOIN departments d ON d.id = rc.department_id
        WHERE rc.id = $1
        LIMIT 1
      `,
      [categoryId]
    );

    if (result.rowCount === 0) {
      return sendError(res, "Catégorie introuvable.", 404);
    }

    return sendSuccess(
      res,
      "Catégorie récupérée avec succès.",
      result.rows[0]
    );
  } catch (error) {
    return handleDatabaseError(res, error, "getResourceCategoryById");
  }
}

// -----------------------------------------------------------------------------
// POST /api/admin/resource-categories
// Création
// -----------------------------------------------------------------------------

async function createResourceCategory(req, res) {
  const body = req.body || {};

  const nameResult = validateText(
    body.name,
    "Le nom",
    MAX_NAME_LENGTH,
    true
  );

  if (!nameResult.valid) {
    return sendError(res, nameResult.message, 400);
  }

  const descriptionResult = validateText(
    body.description,
    "La description",
    MAX_DESCRIPTION_LENGTH
  );

  if (!descriptionResult.valid) {
    return sendError(res, descriptionResult.message, 400);
  }

  const departmentId = parseId(
    body.department_id === undefined
      ? ""
      : String(body.department_id)
  );

  if (!departmentId) {
    return sendError(
      res,
      "Un department_id valide est obligatoire.",
      400
    );
  }

  let status = true;

  if (body.status !== undefined) {
    status = parseBoolean(body.status);

    if (status === null) {
      return sendError(res, "Le statut doit être true ou false.", 400);
    }
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const exists = await departmentExists(client, departmentId);

    if (!exists) {
      await client.query("ROLLBACK");
      return sendError(res, "Le département indiqué n'existe pas.", 400);
    }

    // La base peut autoriser plusieurs catégories du même nom.
    // Si le métier exige l'unicité par département, ajoute une contrainte
    // UNIQUE (department_id, name) dans PostgreSQL.
    const result = await client.query(
      `
        INSERT INTO resource_categories (
          name,
          description,
          status,
          department_id,
          created_at,
          updated_at
        )
        VALUES ($1, $2, $3, $4, NOW(), NOW())
        RETURNING
          id,
          name,
          description,
          status,
          department_id,
          created_at,
          updated_at
      `,
      [
        nameResult.value,
        descriptionResult.value ?? null,
        status,
        departmentId,
      ]
    );

    await client.query("COMMIT");

    return sendSuccess(
      res,
      "Catégorie créée avec succès.",
      result.rows[0],
      201
    );
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("[ResourceCategories] rollback:", rollbackError);
    }

    return handleDatabaseError(res, error, "createResourceCategory");
  } finally {
    client.release();
  }
}

// -----------------------------------------------------------------------------
// PUT /api/admin/resource-categories/:id
// Modification complète des champs modifiables
// -----------------------------------------------------------------------------

async function updateResourceCategory(req, res) {
  const categoryId = parseId(req.params.id);

  if (!categoryId) {
    return sendError(res, "Identifiant de catégorie invalide.", 400);
  }

  const body = req.body || {};

  const allowedFields = ["name", "description", "department_id", "status"];
  const providedFields = allowedFields.filter((field) =>
    Object.prototype.hasOwnProperty.call(body, field)
  );

  if (providedFields.length === 0) {
    return sendError(
      res,
      "Fournis au moins un champ à modifier.",
      400
    );
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const currentCategory = await findCategoryById(client, categoryId);

    if (!currentCategory) {
      await client.query("ROLLBACK");
      return sendError(res, "Catégorie introuvable.", 404);
    }

    const updates = [];
    const values = [];

    const addUpdate = (column, value) => {
      values.push(value);
      updates.push(`${column} = $${values.length}`);
    };

    if (Object.prototype.hasOwnProperty.call(body, "name")) {
      const result = validateText(
        body.name,
        "Le nom",
        MAX_NAME_LENGTH,
        true
      );

      if (!result.valid) {
        await client.query("ROLLBACK");
        return sendError(res, result.message, 400);
      }

      addUpdate("name", result.value);
    }

    if (Object.prototype.hasOwnProperty.call(body, "description")) {
      const result = validateText(
        body.description,
        "La description",
        MAX_DESCRIPTION_LENGTH
      );

      if (!result.valid) {
        await client.query("ROLLBACK");
        return sendError(res, result.message, 400);
      }

      addUpdate("description", result.value ?? null);
    }

    if (Object.prototype.hasOwnProperty.call(body, "department_id")) {
      const departmentId = parseId(
        body.department_id === null
          ? ""
          : String(body.department_id)
      );

      if (!departmentId) {
        await client.query("ROLLBACK");
        return sendError(
          res,
          "department_id doit être un identifiant valide.",
          400
        );
      }

      const exists = await departmentExists(client, departmentId);

      if (!exists) {
        await client.query("ROLLBACK");
        return sendError(res, "Le département indiqué n'existe pas.", 400);
      }

      addUpdate("department_id", departmentId);
    }

    if (Object.prototype.hasOwnProperty.call(body, "status")) {
      const status = parseBoolean(body.status);

      if (status === null) {
        await client.query("ROLLBACK");
        return sendError(res, "Le statut doit être true ou false.", 400);
      }

      addUpdate("status", status);
    }

    addUpdate("updated_at", new Date());

    values.push(categoryId);

    const result = await client.query(
      `
        UPDATE resource_categories
        SET ${updates.join(", ")}
        WHERE id = $${values.length}
        RETURNING
          id,
          name,
          description,
          status,
          department_id,
          created_at,
          updated_at
      `,
      values
    );

    await client.query("COMMIT");

    return sendSuccess(
      res,
      "Catégorie modifiée avec succès.",
      result.rows[0]
    );
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("[ResourceCategories] rollback:", rollbackError);
    }

    return handleDatabaseError(res, error, "updateResourceCategory");
  } finally {
    client.release();
  }
}

// -----------------------------------------------------------------------------
// PATCH /api/admin/resource-categories/:id/status
// Activation / désactivation
// -----------------------------------------------------------------------------

async function updateResourceCategoryStatus(req, res) {
  const categoryId = parseId(req.params.id);

  if (!categoryId) {
    return sendError(res, "Identifiant de catégorie invalide.", 400);
  }

  if (!req.body || !Object.prototype.hasOwnProperty.call(req.body, "status")) {
    return sendError(
      res,
      "Le champ status est obligatoire et doit être true ou false.",
      400
    );
  }

  const status = parseBoolean(req.body.status);

  if (status === null) {
    return sendError(res, "Le statut doit être true ou false.", 400);
  }

  try {
    const result = await pool.query(
      `
        UPDATE resource_categories
        SET status = $1, updated_at = NOW()
        WHERE id = $2
        RETURNING
          id,
          name,
          description,
          status,
          department_id,
          created_at,
          updated_at
      `,
      [status, categoryId]
    );

    if (result.rowCount === 0) {
      return sendError(res, "Catégorie introuvable.", 404);
    }

    return sendSuccess(
      res,
      status
        ? "Catégorie activée avec succès."
        : "Catégorie désactivée avec succès.",
      result.rows[0]
    );
  } catch (error) {
    return handleDatabaseError(
      res,
      error,
      "updateResourceCategoryStatus"
    );
  }
}

// -----------------------------------------------------------------------------
// DELETE /api/admin/resource-categories/:id
// Suppression protégée
// -----------------------------------------------------------------------------

async function deleteResourceCategory(req, res) {
  const categoryId = parseId(req.params.id);

  if (!categoryId) {
    return sendError(res, "Identifiant de catégorie invalide.", 400);
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const category = await findCategoryById(client, categoryId);

    if (!category) {
      await client.query("ROLLBACK");
      return sendError(res, "Catégorie introuvable.", 404);
    }

    // Verrouille la catégorie pour réduire les risques de suppression
    // concurrente pendant les vérifications.
    await client.query(
      "SELECT id FROM resource_categories WHERE id = $1 FOR UPDATE",
      [categoryId]
    );

    const resourceCountResult = await client.query(
      `
        SELECT COUNT(*)::int AS count
        FROM resources
        WHERE category_id = $1
      `,
      [categoryId]
    );

    const supplierCountResult = await client.query(
      `
        SELECT COUNT(*)::int AS count
        FROM supplier_resource_categories
        WHERE resource_category_id = $1
      `,
      [categoryId]
    );

    const resourcesCount = resourceCountResult.rows[0].count;
    const suppliersCount = supplierCountResult.rows[0].count;

    if (resourcesCount > 0 || suppliersCount > 0) {
      await client.query("ROLLBACK");

      return sendError(
        res,
        "Cette catégorie ne peut pas être supprimée car elle est encore utilisée.",
        409,
        {
          resources_count: resourcesCount,
          suppliers_count: suppliersCount,
          suggestion:
            "Désactive la catégorie ou retire ses associations avant de la supprimer.",
        }
      );
    }

    await client.query(
      "DELETE FROM resource_categories WHERE id = $1",
      [categoryId]
    );

    await client.query("COMMIT");

    return sendSuccess(res, "Catégorie supprimée avec succès.", {
      id: categoryId,
    });
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("[ResourceCategories] rollback:", rollbackError);
    }

    return handleDatabaseError(res, error, "deleteResourceCategory");
  } finally {
    client.release();
  }
}

// -----------------------------------------------------------------------------
// GET /api/admin/resource-categories/:id/suppliers
// Fournisseurs associés à une catégorie
// -----------------------------------------------------------------------------

async function getCategorySuppliers(req, res) {
  const categoryId = parseId(req.params.id);

  if (!categoryId) {
    return sendError(res, "Identifiant de catégorie invalide.", 400);
  }

  try {
    const category = await pool.query(
      `
        SELECT id, name
        FROM resource_categories
        WHERE id = $1
        LIMIT 1
      `,
      [categoryId]
    );

    if (category.rowCount === 0) {
      return sendError(res, "Catégorie introuvable.", 404);
    }

    const result = await pool.query(
      `
        SELECT
          s.id,
          s.name,
          s.email,
          s.phone,
          s.address,
          s.tax_identifier,
          s.status,
          src.created_at AS associated_at
        FROM supplier_resource_categories src
        INNER JOIN suppliers s ON s.id = src.supplier_id
        WHERE src.resource_category_id = $1
        ORDER BY s.name ASC, s.id ASC
      `,
      [categoryId]
    );

    return sendSuccess(
      res,
      "Fournisseurs associés récupérés avec succès.",
      {
        category: category.rows[0],
        suppliers: result.rows,
        total: result.rowCount,
      }
    );
  } catch (error) {
    return handleDatabaseError(res, error, "getCategorySuppliers");
  }
}

// -----------------------------------------------------------------------------
// Exports : noms compatibles avec adminResourceCategories.routes.js
// -----------------------------------------------------------------------------

module.exports = {
  getAllResourceCategories,
  getResourceCategoryById,
  createResourceCategory,
  updateResourceCategory,
  updateResourceCategoryStatus,
  deleteResourceCategory,
  getCategorySuppliers,
};
