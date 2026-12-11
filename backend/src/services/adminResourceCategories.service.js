
"use strict";

const pool = require("../config/db");

// -----------------------------------------------------------------------------
// Configuration
// -----------------------------------------------------------------------------

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;
const MAX_NAME_LENGTH = 150;
const MAX_DESCRIPTION_LENGTH = 5000;

// -----------------------------------------------------------------------------
// Erreurs métier
// -----------------------------------------------------------------------------

class ServiceError extends Error {
  constructor(message, statusCode = 500, code = "SERVICE_ERROR", details = null) {
    super(message);
    this.name = "ServiceError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

function badRequest(message) {
  return new ServiceError(message, 400, "VALIDATION_ERROR");
}

function notFound(message = "Catégorie introuvable.") {
  return new ServiceError(message, 404, "NOT_FOUND");
}

function conflict(message, details = null) {
  return new ServiceError(message, 409, "CONFLICT", details);
}

// -----------------------------------------------------------------------------
// Validation
// -----------------------------------------------------------------------------

function parseId(value, field = "id") {
  if (value === undefined || value === null) {
    throw badRequest(`${field} est obligatoire.`);
  }

  const id = String(value).trim();

  if (!/^[1-9]\d*$/.test(id) || id.length > 19) {
    throw badRequest(`${field} doit être un identifiant positif valide.`);
  }

  if (
    id.length === 19 &&
    id.localeCompare("9223372036854775807") > 0
  ) {
    throw badRequest(`${field} dépasse la limite BIGINT de PostgreSQL.`);
  }

  return id;
}

function parseBoolean(value, field = "status") {
  if (value === true || value === "true" || value === "1") return true;
  if (value === false || value === "false" || value === "0") return false;

  throw badRequest(`${field} doit être true ou false.`);
}

function validateName(value) {
  if (typeof value !== "string") {
    throw badRequest("Le nom de la catégorie est obligatoire.");
  }

  const name = value.trim();

  if (!name) {
    throw badRequest("Le nom de la catégorie est obligatoire.");
  }

  if (name.length > MAX_NAME_LENGTH) {
    throw badRequest(
      `Le nom ne doit pas dépasser ${MAX_NAME_LENGTH} caractères.`
    );
  }

  return name;
}

function validateDescription(value) {
  if (value === undefined) return undefined;
  if (value === null) return null;

  if (typeof value !== "string") {
    throw badRequest("La description doit être une chaîne de caractères.");
  }

  const description = value.trim();

  if (description.length > MAX_DESCRIPTION_LENGTH) {
    throw badRequest(
      `La description ne doit pas dépasser ${MAX_DESCRIPTION_LENGTH} caractères.`
    );
  }

  return description || null;
}

function getPagination(query = {}) {
  const rawPage = query.page;
  const rawLimit = query.limit;

  if (rawPage !== undefined && !/^\d+$/.test(String(rawPage))) {
    throw badRequest("Le paramètre page doit être un entier positif.");
  }

  if (rawLimit !== undefined && !/^\d+$/.test(String(rawLimit))) {
    throw badRequest("Le paramètre limit doit être un entier positif.");
  }

  const requestedPage = Number(rawPage ?? DEFAULT_PAGE);
  const requestedLimit = Number(rawLimit ?? DEFAULT_LIMIT);

  if (!Number.isSafeInteger(requestedPage) || requestedPage < 1) {
    throw badRequest("Le paramètre page doit être supérieur à zéro.");
  }

  if (!Number.isSafeInteger(requestedLimit) || requestedLimit < 1) {
    throw badRequest("Le paramètre limit doit être supérieur à zéro.");
  }

  const limit = Math.min(requestedLimit, MAX_LIMIT);

  return {
    page: requestedPage,
    limit,
    offset: (requestedPage - 1) * limit,
  };
}

function validateSearch(search) {
  if (search === undefined || search === null) return "";

  if (typeof search !== "string") {
    throw badRequest("Le paramètre search doit être une chaîne.");
  }

  const value = search.trim();

  if (value.length > 200) {
    throw badRequest("La recherche ne doit pas dépasser 200 caractères.");
  }

  return value;
}

// -----------------------------------------------------------------------------
// Helpers base de données
// -----------------------------------------------------------------------------

async function withTransaction(callback) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await callback(client);

    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("[ResourceCategories] Erreur rollback:", rollbackError);
    }

    throw error;
  } finally {
    client.release();
  }
}

function handleDatabaseError(error) {
  if (error instanceof ServiceError) return error;

  if (error.code === "23505") {
    return conflict("Une catégorie portant ces informations existe déjà.");
  }

  if (error.code === "23503") {
    return conflict(
      "Opération impossible : cette donnée est liée à un autre élément."
    );
  }

  if (error.code === "23502") {
    return badRequest("Un champ obligatoire est manquant.");
  }

  if (error.code === "22P02") {
    return badRequest("Une valeur fournie est invalide.");
  }

  console.error("[ResourceCategories] Erreur SQL:", error);

  return new ServiceError(
    "Une erreur interne est survenue.",
    500,
    "INTERNAL_ERROR"
  );
}

async function ensureDepartmentExists(client, departmentId) {
  const result = await client.query(
    "SELECT id FROM departments WHERE id = $1 LIMIT 1",
    [departmentId]
  );

  if (result.rowCount === 0) {
    throw badRequest("Le département indiqué n'existe pas.");
  }
}

async function findCategory(client, categoryId, { lock = false } = {}) {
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
      ${lock ? "FOR UPDATE OF rc" : ""}
      LIMIT 1
    `,
    [categoryId]
  );

  if (result.rowCount === 0) {
    throw notFound();
  }

  return result.rows[0];
}

// -----------------------------------------------------------------------------
// LISTE : recherche, filtres et pagination
// -----------------------------------------------------------------------------

async function getAllResourceCategories(query = {}) {
  try {
    const { page, limit, offset } = getPagination(query);
    const search = validateSearch(query.search);

    const conditions = [];
    const values = [];

    function addCondition(sql, value) {
      values.push(value);
      conditions.push(sql.replace("?", `$${values.length}`));
    }

    if (search) {
      values.push(`%${search}%`);
      const searchNameIndex = values.length;

      values.push(`%${search}%`);
      const searchDescriptionIndex = values.length;

      conditions.push(
        `(rc.name ILIKE $${searchNameIndex} OR ` +
        `COALESCE(rc.description, '') ILIKE $${searchDescriptionIndex})`
      );
    }

    if (query.department_id !== undefined) {
      const departmentId = parseId(
        query.department_id,
        "department_id"
      );

      addCondition("rc.department_id = ?", departmentId);
    }

    if (query.status !== undefined) {
      const status = parseBoolean(query.status);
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

    const total = Number(countResult.rows[0].total);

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
        ${whereClause}
        ORDER BY rc.name ASC, rc.id ASC
        LIMIT $${values.length + 1}
        OFFSET $${values.length + 2}
      `,
      [...values, limit, offset]
    );

    return {
      items: result.rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  } catch (error) {
    throw handleDatabaseError(error);
  }
}

// -----------------------------------------------------------------------------
// DETAIL
// -----------------------------------------------------------------------------

async function getResourceCategoryById(id) {
  try {
    const categoryId = parseId(id);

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
      throw notFound();
    }

    return result.rows[0];
  } catch (error) {
    throw handleDatabaseError(error);
  }
}

// -----------------------------------------------------------------------------
// CRÉATION
// -----------------------------------------------------------------------------

async function createResourceCategory(data = {}) {
  try {
    const name = validateName(data.name);
    const description = validateDescription(data.description);

    const departmentId = parseId(
      data.department_id,
      "department_id"
    );

    const status =
      data.status === undefined ? true : parseBoolean(data.status);

    return await withTransaction(async (client) => {
      await ensureDepartmentExists(client, departmentId);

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
          name,
          description ?? null,
          status,
          departmentId,
        ]
      );

      return result.rows[0];
    });
  } catch (error) {
    throw handleDatabaseError(error);
  }
}

// -----------------------------------------------------------------------------
// MODIFICATION
// -----------------------------------------------------------------------------

async function updateResourceCategory(id, data = {}) {
  try {
    const categoryId = parseId(id);

    const allowedFields = [
      "name",
      "description",
      "department_id",
      "status",
    ];

    const providedFields = allowedFields.filter((field) =>
      Object.prototype.hasOwnProperty.call(data, field)
    );

    if (providedFields.length === 0) {
      throw badRequest("Aucun champ valide à modifier.");
    }

    return await withTransaction(async (client) => {
      const current = await findCategory(client, categoryId, {
        lock: true,
      });

      const updates = [];
      const values = [];

      function addUpdate(column, value) {
        values.push(value);
        updates.push(`${column} = $${values.length}`);
      }

      if (Object.prototype.hasOwnProperty.call(data, "name")) {
        addUpdate("name", validateName(data.name));
      }

      if (Object.prototype.hasOwnProperty.call(data, "description")) {
        addUpdate(
          "description",
          validateDescription(data.description) ?? null
        );
      }

      if (Object.prototype.hasOwnProperty.call(data, "department_id")) {
        const departmentId = parseId(
          data.department_id,
          "department_id"
        );

        await ensureDepartmentExists(client, departmentId);

        // Une catégorie ne doit pas changer de département si des ressources
        // ou des associations fournisseurs dépendent encore de son département.
        if (String(current.department_id) !== departmentId) {
          const dependencies = await client.query(
            `
              SELECT
                (SELECT COUNT(*)::int FROM resources
                 WHERE category_id = $1) AS resources_count,
                (SELECT COUNT(*)::int FROM supplier_resource_categories
                 WHERE resource_category_id = $1) AS suppliers_count
            `,
            [categoryId]
          );

          const row = dependencies.rows[0];

          if (row.resources_count > 0 || row.suppliers_count > 0) {
            throw conflict(
              "Le département ne peut pas être modifié car la catégorie est utilisée.",
              {
                resources_count: row.resources_count,
                suppliers_count: row.suppliers_count,
              }
            );
          }
        }

        addUpdate("department_id", departmentId);
      }

      if (Object.prototype.hasOwnProperty.call(data, "status")) {
        addUpdate("status", parseBoolean(data.status));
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

      return result.rows[0];
    });
  } catch (error) {
    throw handleDatabaseError(error);
  }
}

// -----------------------------------------------------------------------------
// ACTIVATION / DÉSACTIVATION
// -----------------------------------------------------------------------------

async function updateResourceCategoryStatus(id, statusValue) {
  try {
    const categoryId = parseId(id);
    const status = parseBoolean(statusValue);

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
      throw notFound();
    }

    return result.rows[0];
  } catch (error) {
    throw handleDatabaseError(error);
  }
}

// -----------------------------------------------------------------------------
// SUPPRESSION SÉCURISÉE
// -----------------------------------------------------------------------------

async function deleteResourceCategory(id) {
  try {
    const categoryId = parseId(id);

    return await withTransaction(async (client) => {
      await findCategory(client, categoryId, { lock: true });

      const dependencies = await client.query(
        `
          SELECT
            (SELECT COUNT(*)::int
             FROM resources
             WHERE category_id = $1) AS resources_count,
            (SELECT COUNT(*)::int
             FROM supplier_resource_categories
             WHERE resource_category_id = $1) AS suppliers_count
        `,
        [categoryId]
      );

      const row = dependencies.rows[0];

      if (row.resources_count > 0 || row.suppliers_count > 0) {
        throw conflict(
          "Cette catégorie est utilisée et ne peut pas être supprimée.",
          {
            resources_count: row.resources_count,
            suppliers_count: row.suppliers_count,
            suggestion:
              "Désactive la catégorie ou retire ses associations avant de la supprimer.",
          }
        );
      }

      await client.query(
        "DELETE FROM resource_categories WHERE id = $1",
        [categoryId]
      );

      return { id: categoryId };
    });
  } catch (error) {
    throw handleDatabaseError(error);
  }
}

// -----------------------------------------------------------------------------
// FOURNISSEURS ASSOCIÉS
// -----------------------------------------------------------------------------

async function getCategorySuppliers(id) {
  try {
    const categoryId = parseId(id);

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
      throw notFound();
    }

    const suppliers = await pool.query(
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

    return {
      category: category.rows[0],
      suppliers: suppliers.rows,
      total: suppliers.rowCount,
    };
  } catch (error) {
    throw handleDatabaseError(error);
  }
}

// -----------------------------------------------------------------------------
// EXPORTS
// -----------------------------------------------------------------------------

module.exports = {
  ServiceError,
  getAllResourceCategories,
  getResourceCategoryById,
  createResourceCategory,
  updateResourceCategory,
  updateResourceCategoryStatus,
  deleteResourceCategory,
  getCategorySuppliers,
};
