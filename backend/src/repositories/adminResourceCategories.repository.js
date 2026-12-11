
"use strict";

const pool = require("../config/db");

// =============================================================================
// Admin Resource Categories Repository
// =============================================================================
// Responsabilités :
// - Accès à resource_categories
// - Recherche, filtres et pagination
// - Accès aux départements
// - Vérification des dépendances
// - Gestion des fournisseurs associés
//
// Ce fichier ne contient ni logique HTTP ni validation métier complexe.
// =============================================================================

const CATEGORY_SELECT = `
  SELECT
    rc.id,
    rc.name,
    rc.description,
    rc.status,
    rc.department_id,
    d.name AS department_name,
    rc.created_at,
    rc.updated_at
  FROM resource_categories rc
  LEFT JOIN departments d ON d.id = rc.department_id
`;

const CATEGORY_WITH_COUNTS_SELECT = `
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
`;

// =============================================================================
// Helpers
// =============================================================================

/**
 * Exécute une requête SQL.
 *
 * @param {object} db - Pool PostgreSQL ou client transactionnel.
 * @param {string} sql - Requête SQL paramétrée.
 * @param {Array} params - Paramètres de la requête.
 * @returns {Promise<object>}
 */
async function query(db, sql, params = []) {
  return db.query(sql, params);
}

/**
 * Construit les conditions WHERE à partir de filtres validés
 * par le service.
 *
 * @param {object} filters
 * @returns {{whereClause: string, values: Array}}
 */
function buildFilters(filters = {}) {
  const conditions = [];
  const values = [];

  function addCondition(sql, value) {
    values.push(value);
    conditions.push(sql.replace("?", `$${values.length}`));
  }

  if (filters.search) {
    values.push(`%${filters.search}%`);
    const nameIndex = values.length;

    values.push(`%${filters.search}%`);
    const descriptionIndex = values.length;

    conditions.push(
      `(rc.name ILIKE $${nameIndex} OR ` +
      `COALESCE(rc.description, '') ILIKE $${descriptionIndex})`
    );
  }

  if (filters.departmentId !== undefined) {
    addCondition("rc.department_id = ?", filters.departmentId);
  }

  if (filters.status !== undefined) {
    addCondition("rc.status = ?", filters.status);
  }

  return {
    whereClause: conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "",
    values,
  };
}

// =============================================================================
// READ
// =============================================================================

/**
 * Liste les catégories avec filtres et pagination.
 *
 * @param {object} filters - search, departmentId, status
 * @param {object} pagination - limit, offset
 */
async function findAll(filters = {}, pagination = {}) {
  const { whereClause, values } = buildFilters(filters);

  const limit = pagination.limit ?? 10;
  const offset = pagination.offset ?? 0;

  const [countResult, categoriesResult] = await Promise.all([
    query(
      pool,
      `
        SELECT COUNT(*)::text AS total
        FROM resource_categories rc
        ${whereClause}
      `,
      values
    ),

    query(
      pool,
      `
        ${CATEGORY_WITH_COUNTS_SELECT}
        ${whereClause}
        ORDER BY rc.name ASC, rc.id ASC
        LIMIT $${values.length + 1}
        OFFSET $${values.length + 2}
      `,
      [...values, limit, offset]
    ),
  ]);

  return {
    items: categoriesResult.rows,
    total: Number(countResult.rows[0].total),
  };
}

/**
 * Recherche une catégorie par identifiant.
 */
async function findById(id, db = pool) {
  const result = await query(
    db,
    `
      ${CATEGORY_WITH_COUNTS_SELECT}
      WHERE rc.id = $1
      LIMIT 1
    `,
    [id]
  );

  return result.rows[0] || null;
}

/**
 * Vérifie si un département existe.
 */
async function departmentExists(departmentId, db = pool) {
  const result = await query(
    db,
    `
      SELECT 1
      FROM departments
      WHERE id = $1
      LIMIT 1
    `,
    [departmentId]
  );

  return result.rowCount > 0;
}

// =============================================================================
// CREATE
// =============================================================================

/**
 * Insère une catégorie.
 *
 * @param {object} data
 * @param {object} db - Pool ou client transactionnel.
 */
async function create(data, db = pool) {
  const result = await query(
    db,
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
      data.name,
      data.description ?? null,
      data.status ?? true,
      data.departmentId,
    ]
  );

  return result.rows[0];
}

// =============================================================================
// UPDATE
// =============================================================================

/**
 * Met à jour uniquement les colonnes autorisées.
 *
 * Le service doit déjà avoir validé les valeurs.
 * Les noms de colonnes proviennent exclusivement de cette liste blanche.
 */
async function update(id, changes, db = pool) {
  const allowedColumns = {
    name: "name",
    description: "description",
    status: "status",
    departmentId: "department_id",
  };

  const assignments = [];
  const values = [];

  for (const [key, value] of Object.entries(changes)) {
    const column = allowedColumns[key];

    if (!column) continue;

    values.push(value);
    assignments.push(`${column} = $${values.length}`);
  }

  if (assignments.length === 0) {
    return findById(id, db);
  }

  values.push(id);

  const result = await query(
    db,
    `
      UPDATE resource_categories
      SET ${assignments.join(", ")},
          updated_at = NOW()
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

  return result.rows[0] || null;
}

/**
 * Modifie uniquement le statut.
 */
async function updateStatus(id, status, db = pool) {
  const result = await query(
    db,
    `
      UPDATE resource_categories
      SET status = $1,
          updated_at = NOW()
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
    [status, id]
  );

  return result.rows[0] || null;
}

// =============================================================================
// DEPENDENCIES
// =============================================================================

/**
 * Retourne le nombre de ressources et de fournisseurs liés à une catégorie.
 */
async function getDependencies(id, db = pool) {
  const result = await query(
    db,
    `
      SELECT
        (
          SELECT COUNT(*)::int
          FROM resources
          WHERE category_id = $1
        ) AS resources_count,
        (
          SELECT COUNT(*)::int
          FROM supplier_resource_categories
          WHERE resource_category_id = $1
        ) AS suppliers_count
    `,
    [id]
  );

  return result.rows[0];
}

/**
 * Supprime une catégorie.
 *
 * Le service doit vérifier les dépendances avant l'appel.
 * Les contraintes FK de PostgreSQL restent une protection supplémentaire.
 */
async function remove(id, db = pool) {
  const result = await query(
    db,
    `
      DELETE FROM resource_categories
      WHERE id = $1
      RETURNING id
    `,
    [id]
  );

  return result.rows[0] || null;
}

// =============================================================================
// SUPPLIERS
// =============================================================================

/**
 * Retourne les fournisseurs associés à une catégorie.
 */
async function findSuppliersByCategoryId(id, db = pool) {
  const result = await query(
    db,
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
      INNER JOIN suppliers s
        ON s.id = src.supplier_id
      WHERE src.resource_category_id = $1
      ORDER BY s.name ASC, s.id ASC
    `,
    [id]
  );

  return result.rows;
}

// =============================================================================
// TRANSACTIONS
// =============================================================================

/**
 * Exécute une opération dans une transaction PostgreSQL.
 *
 * Toutes les requêtes de la transaction utilisent le même client.
 */
async function transaction(callback) {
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
      console.error(
        "[ResourceCategoriesRepository] Erreur rollback:",
        rollbackError
      );
    }

    throw error;
  } finally {
    client.release();
  }
}

// =============================================================================
// EXPORTS
// =============================================================================

module.exports = {
  findAll,
  findById,
  departmentExists,
  create,
  update,
  updateStatus,
  getDependencies,
  remove,
  findSuppliersByCategoryId,
  transaction,
};
