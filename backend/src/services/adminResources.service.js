/**
 * Admin Resource Service
 * ----------------------
 * Business logic for resource category administration.
 *
 * Controller -> Service -> Repository
 */

const adminResourceRepository = require("../repositories/adminResources.repository");

const {
  validateId,
  validateCreateResourceCategory,
  validateUpdateResourceCategory,
  validateListQuery,
} = require("../validators/adminResources.validator");

/**
 * Create application error.
 */
const createError = (message, statusCode, code) => {
  const error = new Error(message);

  error.statusCode = statusCode;
  error.code = code;

  return error;
};

/**
 * Get paginated resource categories.
 */
const getResourceCategories = async (query) => {
  const filters = validateListQuery(query);

  const result =
    await adminResourceRepository.findAll(filters);

  const totalPages =
    result.limit > 0
      ? Math.ceil(result.total / result.limit)
      : 0;

  return {
    items: result.rows,
    pagination: {
      page: result.page,
      limit: result.limit,
      totalItems: result.total,
      totalPages,
      hasNextPage: result.page < totalPages,
      hasPreviousPage: result.page > 1,
    },
  };
};

/**
 * Get one resource category.
 */
const getResourceCategoryById = async (id) => {
  const categoryId = validateId(id);

  const category =
    await adminResourceRepository.findById(categoryId);

  if (!category) {
    throw createError(
      "Resource category not found.",
      404,
      "RESOURCE_CATEGORY_NOT_FOUND"
    );
  }

  return category;
};

/**
 * Create a resource category.
 */
const createResourceCategory = async (payload) => {
  const data =
    validateCreateResourceCategory(payload);

  const existing =
    await adminResourceRepository.findByName(data.name);

  if (existing) {
    throw createError(
      "A resource category with this name already exists.",
      409,
      "RESOURCE_CATEGORY_ALREADY_EXISTS"
    );
  }

  const category =
    await adminResourceRepository.create(data);

  return category;
};

/**
 * Update a resource category.
 */
const updateResourceCategory = async (id, payload) => {
  const categoryId = validateId(id);

  const data =
    validateUpdateResourceCategory(payload);

  const existing =
    await adminResourceRepository.findById(categoryId);

  if (!existing) {
    throw createError(
      "Resource category not found.",
      404,
      "RESOURCE_CATEGORY_NOT_FOUND"
    );
  }

  if (data.name) {
    const duplicate =
      await adminResourceRepository.findByName(
        data.name,
        categoryId
      );

    if (duplicate) {
      throw createError(
        "A resource category with this name already exists.",
        409,
        "RESOURCE_CATEGORY_ALREADY_EXISTS"
      );
    }
  }

  const updated =
    await adminResourceRepository.update(
      categoryId,
      data
    );

  if (!updated) {
    throw createError(
      "Resource category could not be updated.",
      500,
      "RESOURCE_CATEGORY_UPDATE_FAILED"
    );
  }

  return updated;
};

/**
 * Deactivate a resource category.
 */
const deleteResourceCategory = async (id) => {
  const categoryId = validateId(id);

  const existing =
    await adminResourceRepository.findById(categoryId);

  if (!existing) {
    throw createError(
      "Resource category not found.",
      404,
      "RESOURCE_CATEGORY_NOT_FOUND"
    );
  }

  if (!existing.status) {
    throw createError(
      "Resource category is already inactive.",
      409,
      "RESOURCE_CATEGORY_ALREADY_INACTIVE"
    );
  }

  const deleted =
    await adminResourceRepository.deactivate(
      categoryId
    );

  if (!deleted) {
    throw createError(
      "Resource category could not be deactivated.",
      500,
      "RESOURCE_CATEGORY_DELETE_FAILED"
    );
  }

  return deleted;
};

/**
 * Activate a resource category.
 */
const activateResourceCategory = async (id) => {
  const categoryId = validateId(id);

  const existing =
    await adminResourceRepository.findById(categoryId);

  if (!existing) {
    throw createError(
      "Resource category not found.",
      404,
      "RESOURCE_CATEGORY_NOT_FOUND"
    );
  }

  if (existing.status) {
    throw createError(
      "Resource category is already active.",
      409,
      "RESOURCE_CATEGORY_ALREADY_ACTIVE"
    );
  }

  const activated =
    await adminResourceRepository.activate(
      categoryId
    );

  if (!activated) {
    throw createError(
      "Resource category could not be activated.",
      500,
      "RESOURCE_CATEGORY_ACTIVATE_FAILED"
    );
  }

  return activated;
};

module.exports = {
  getResourceCategories,
  getResourceCategoryById,
  createResourceCategory,
  updateResourceCategory,
  deleteResourceCategory,
  activateResourceCategory,
};
