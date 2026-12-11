
"use strict";

/*
|--------------------------------------------------------------------------
| Erreurs de validation
|--------------------------------------------------------------------------
*/

const createError = (
    message,
    code = "VALIDATION_ERROR",
    statusCode = 400
) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    error.code = code;
    return error;
};

/*
|--------------------------------------------------------------------------
| Identifiants
|--------------------------------------------------------------------------
*/

const validateId = (id) => {
    const value = String(id ?? "").trim();

    if (!/^[1-9]\d*$/.test(value)) {
        throw createError(
            "Identifiant invalide.",
            "INVALID_ID"
        );
    }

    // Conserver les BIGINT en chaîne pour éviter les pertes
    // de précision lors de leur transmission à PostgreSQL.
    return value;
};

/*
|--------------------------------------------------------------------------
| Normalisation des textes
|--------------------------------------------------------------------------
*/

const normalizeText = (
    value,
    field,
    maxLength,
    required = false,
    minLength = 1
) => {
    if (value === undefined || value === null) {
        if (required) {
            throw createError(
                `${field} est obligatoire.`,
                "REQUIRED_FIELD"
            );
        }

        return null;
    }

    if (typeof value !== "string") {
        throw createError(
            `${field} doit être un texte.`,
            "INVALID_TEXT"
        );
    }

    const normalized = value
        .trim()
        .replace(/\s+/g, " ");

    if (!normalized) {
        if (required) {
            throw createError(
                `${field} est obligatoire.`,
                "REQUIRED_FIELD"
            );
        }

        return null;
    }

    if (normalized.length < minLength) {
        throw createError(
            `${field} doit contenir au moins ${minLength} caractère(s).`,
            "TEXT_TOO_SHORT"
        );
    }

    if (normalized.length > maxLength) {
        throw createError(
            `${field} ne peut pas dépasser ${maxLength} caractères.`,
            "TEXT_TOO_LONG"
        );
    }

    return normalized;
};

/*
|--------------------------------------------------------------------------
| E-mail
|--------------------------------------------------------------------------
*/

const normalizeEmail = (value, required = true) => {
    const email = normalizeText(
        value,
        "L'e-mail",
        254,
        required
    );

    if (!email) {
        return null;
    }

    // Contrôle pragmatique pour une adresse e-mail usuelle.
    const emailPattern =
        /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?)+$/;

    if (
        email.length > 254 ||
        !emailPattern.test(email) ||
        email.split("@")[0].length > 64
    ) {
        throw createError(
            "Adresse e-mail invalide.",
            "INVALID_EMAIL"
        );
    }

    return email.toLowerCase();
};

/*
|--------------------------------------------------------------------------
| Téléphone
|--------------------------------------------------------------------------
*/

const normalizePhone = (value, required = true) => {
    const phone = normalizeText(
        value,
        "Le téléphone",
        30,
        required
    );

    if (!phone) {
        return null;
    }

    // Accepte les numéros internationaux et les séparateurs
    // usuels : +, espaces, parenthèses, points et tirets.
    if (!/^\+?[\d\s().-]+$/.test(phone)) {
        throw createError(
            "Format de téléphone invalide.",
            "INVALID_PHONE"
        );
    }

    const digits = phone.replace(/\D/g, "");

    if (digits.length < 6 || digits.length > 15) {
        throw createError(
            "Le téléphone doit contenir entre 6 et 15 chiffres.",
            "INVALID_PHONE_LENGTH"
        );
    }

    return phone;
};

/*
|--------------------------------------------------------------------------
| Statut
|--------------------------------------------------------------------------
*/

const normalizeStatus = (value) => {
    if (typeof value === "boolean") {
        return value;
    }

    if (value === "true") {
        return true;
    }

    if (value === "false") {
        return false;
    }

    throw createError(
        "Le statut doit être true ou false.",
        "INVALID_STATUS"
    );
};

/*
|--------------------------------------------------------------------------
| Catégories
|--------------------------------------------------------------------------
*/

const normalizeCategoryIds = (value, required = true) => {
    if (value === undefined || value === null) {
        if (required) {
            throw createError(
                "Sélectionnez au moins une catégorie de ressource.",
                "SUPPLIER_CATEGORY_REQUIRED"
            );
        }

        return [];
    }

    if (!Array.isArray(value)) {
        throw createError(
            "categoryIds doit être un tableau.",
            "INVALID_CATEGORY_IDS"
        );
    }

    const ids = value.map((id) => validateId(id));

    if (new Set(ids).size !== ids.length) {
        throw createError(
            "Une catégorie ne peut pas être sélectionnée deux fois.",
            "DUPLICATE_CATEGORY_IDS"
        );
    }

    if (required && ids.length === 0) {
        throw createError(
            "Sélectionnez au moins une catégorie de ressource.",
            "SUPPLIER_CATEGORY_REQUIRED"
        );
    }

    return ids;
};

/*
|--------------------------------------------------------------------------
| Validation de la requête de liste
|--------------------------------------------------------------------------
*/

const validateListQuery = (query = {}) => {
    if (
        !query ||
        typeof query !== "object" ||
        Array.isArray(query)
    ) {
        throw createError(
            "Paramètres de recherche invalides.",
            "INVALID_QUERY"
        );
    }

    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 20);

    if (!Number.isSafeInteger(page) || page < 1) {
        throw createError(
            "La page doit être un entier positif.",
            "INVALID_PAGE"
        );
    }

    if (
        !Number.isSafeInteger(limit) ||
        limit < 1 ||
        limit > 100
    ) {
        throw createError(
            "La limite doit être comprise entre 1 et 100.",
            "INVALID_LIMIT"
        );
    }

    let status;

    if (
        query.status !== undefined &&
        query.status !== ""
    ) {
        if (
            query.status === "true" ||
            query.status === true
        ) {
            status = true;
        } else if (
            query.status === "false" ||
            query.status === false
        ) {
            status = false;
        } else {
            throw createError(
                "Filtre de statut invalide.",
                "INVALID_STATUS_FILTER"
            );
        }
    }

    const search = String(query.search ?? "").trim();

    if (search.length > 150) {
        throw createError(
            "La recherche ne peut pas dépasser 150 caractères.",
            "SEARCH_TOO_LONG"
        );
    }

    return {
        page,
        limit,
        offset: (page - 1) * limit,
        search,
        status,
    };
};

/*
|--------------------------------------------------------------------------
| Validation du corps de requête
|--------------------------------------------------------------------------
*/

const validatePayload = (payload) => {
    if (
        !payload ||
        typeof payload !== "object" ||
        Array.isArray(payload)
    ) {
        throw createError(
            "Données fournisseur invalides.",
            "INVALID_SUPPLIER_PAYLOAD"
        );
    }

    return payload;
};

/*
|--------------------------------------------------------------------------
| Création d'un fournisseur
|--------------------------------------------------------------------------
*/

const validateCreateSupplier = (payload = {}) => {
    validatePayload(payload);

    return {
        name: normalizeText(
            payload.name,
            "Le nom du fournisseur",
            150,
            true,
            2
        ),

        email: normalizeEmail(payload.email, true),

        phone: normalizePhone(payload.phone, true),

        address: normalizeText(
            payload.address,
            "L'adresse",
            2000
        ),

        taxIdentifier: normalizeText(
            payload.taxIdentifier,
            "L'identifiant fiscal",
            80
        ),

        categoryIds: normalizeCategoryIds(
            payload.categoryIds,
            true
        ),
    };
};

/*
|--------------------------------------------------------------------------
| Modification d'un fournisseur
|--------------------------------------------------------------------------
| Les champs obligatoires sont vérifiés s'ils sont présents
| dans le payload. Les champs absents restent inchangés.
|--------------------------------------------------------------------------
*/

const validateUpdateSupplier = (payload = {}) => {
    validatePayload(payload);

    const allowedFields = [
        "name",
        "email",
        "phone",
        "address",
        "taxIdentifier",
        "categoryIds",
    ];

    const providedFields = allowedFields.filter(
        (field) =>
            Object.prototype.hasOwnProperty.call(
                payload,
                field
            )
    );

    if (providedFields.length === 0) {
        throw createError(
            "Aucune donnée valide à modifier.",
            "NO_UPDATE_FIELDS"
        );
    }

    const data = {};

    if (
        Object.prototype.hasOwnProperty.call(
            payload,
            "name"
        )
    ) {
        data.name = normalizeText(
            payload.name,
            "Le nom du fournisseur",
            150,
            true,
            2
        );
    }

    if (
        Object.prototype.hasOwnProperty.call(
            payload,
            "email"
        )
    ) {
        data.email = normalizeEmail(
            payload.email,
            true
        );
    }

    if (
        Object.prototype.hasOwnProperty.call(
            payload,
            "phone"
        )
    ) {
        data.phone = normalizePhone(
            payload.phone,
            true
        );
    }

    if (
        Object.prototype.hasOwnProperty.call(
            payload,
            "address"
        )
    ) {
        data.address = normalizeText(
            payload.address,
            "L'adresse",
            2000
        );
    }

    if (
        Object.prototype.hasOwnProperty.call(
            payload,
            "taxIdentifier"
        )
    ) {
        data.taxIdentifier = normalizeText(
            payload.taxIdentifier,
            "L'identifiant fiscal",
            80
        );
    }

    if (
        Object.prototype.hasOwnProperty.call(
            payload,
            "categoryIds"
        )
    ) {
        data.categoryIds = normalizeCategoryIds(
            payload.categoryIds,
            true
        );
    }

    return data;
};

/*
|--------------------------------------------------------------------------
| Exports
|--------------------------------------------------------------------------
*/

module.exports = {
    validateId,
    normalizeText,
    normalizeEmail,
    normalizePhone,
    normalizeStatus,
    normalizeCategoryIds,
    validateListQuery,
    validateCreateSupplier,
    validateUpdateSupplier,
};
