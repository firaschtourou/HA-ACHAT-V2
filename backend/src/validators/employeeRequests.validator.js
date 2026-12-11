
"use strict";

/* =========================================================
 * CONSTANTES
 * ======================================================= */

const ALLOWED_PRIORITIES = new Set([
    "FAIBLE",
    "MOYENNE",
    "HAUTE",
    "URGENTE",
]);

const MAX_ITEMS_PER_REQUEST = 50;
const MIN_TITLE_LENGTH = 3;
const MAX_TITLE_LENGTH = 150;
const MIN_DESCRIPTION_LENGTH = 10;
const MAX_DESCRIPTION_LENGTH = 500;
const MAX_ARTICLE_NAME_LENGTH = 200;
const MAX_QUANTITY = 100;
const MAX_NOTE_LENGTH = 500;

const ALLOWED_REQUEST_STATUSES = new Set([
    "ALL",
    "EN_ATTENTE",
    "EN_REVISION",
    "CORRIGER",
    "APPROUVEE",
    "EN_DEVIS",
    "DEVIS_RECU",
    "LIVREE",
]);

/* =========================================================
 * ERREURS DE VALIDATION
 * ======================================================= */

const validationError = (message) => {
    const error = new Error(message);
    error.statusCode = 400;
    return error;
};

/* =========================================================
 * UTILITAIRES DE VALIDATION
 * ======================================================= */

/**
 * Convertit une valeur en entier positif.
 * Accepte les nombres et les chaînes numériques telles que "12".
 */
const normalizePositiveInteger = (value) => {
    if (
        value === undefined ||
        value === null ||
        value === "" ||
        typeof value === "boolean"
    ) {
        return null;
    }

    if (
        typeof value === "string" &&
        !/^[1-9]\d*$/.test(value.trim())
    ) {
        return null;
    }

    const number = Number(value);

    return Number.isSafeInteger(number) && number > 0
        ? number
        : null;
};

const isPositiveInteger = (value) => {
    return normalizePositiveInteger(value) !== null;
};

const validateTitle = (title) => {
    if (typeof title !== "string") {
        throw validationError(
            "Le titre de la demande doit être une chaîne de caractères."
        );
    }

    const normalizedTitle = title.trim();

    if (
        normalizedTitle.length < MIN_TITLE_LENGTH ||
        normalizedTitle.length > MAX_TITLE_LENGTH
    ) {
        throw validationError(
            `Le titre doit contenir entre ${MIN_TITLE_LENGTH} et ${MAX_TITLE_LENGTH} caractères.`
        );
    }

    return normalizedTitle;
};

const validateDescription = (description) => {
    if (typeof description !== "string") {
        throw validationError(
            "La justification doit être une chaîne de caractères."
        );
    }

    const normalizedDescription = description.trim();

    if (
        normalizedDescription.length < MIN_DESCRIPTION_LENGTH ||
        normalizedDescription.length > MAX_DESCRIPTION_LENGTH
    ) {
        throw validationError(
            `La justification doit contenir entre ${MIN_DESCRIPTION_LENGTH} et ${MAX_DESCRIPTION_LENGTH} caractères.`
        );
    }

    return normalizedDescription;
};

const validatePriority = (
    priority,
    label = "La priorité"
) => {
    if (
        typeof priority !== "string" ||
        !ALLOWED_PRIORITIES.has(priority)
    ) {
        throw validationError(
            `${label} est invalide. Valeurs autorisées : FAIBLE, MOYENNE, HAUTE, URGENTE.`
        );
    }

    return priority;
};

const validateQuantity = (value, itemNumber = null) => {
    const quantity = normalizePositiveInteger(value);

    if (
        quantity === null ||
        quantity < 1 ||
        quantity > MAX_QUANTITY
    ) {
        const prefix = itemNumber
            ? `Article n° ${itemNumber} : `
            : "";

        throw validationError(
            `${prefix}la quantité doit être un entier compris entre 1 et ${MAX_QUANTITY}.`
        );
    }

    return quantity;
};

/**
 * Valide le nom libre de l'article.
 * Le nom est indépendant de la catégorie de ressource.
 */
const validateArticleName = (value, itemNumber) => {
    if (typeof value !== "string") {
        throw validationError(
            `Article n° ${itemNumber} : article_name doit être une chaîne de caractères.`
        );
    }

    const articleName = value.trim();

    if (!articleName) {
        throw validationError(
            `Article n° ${itemNumber} : le nom de l'article est obligatoire.`
        );
    }

    if (articleName.length > MAX_ARTICLE_NAME_LENGTH) {
        throw validationError(
            `Article n° ${itemNumber} : le nom de l'article ne doit pas dépasser ${MAX_ARTICLE_NAME_LENGTH} caractères.`
        );
    }

    return articleName;
};

const validateNote = (note, itemNumber) => {
    if (note === undefined || note === null) {
        return null;
    }

    if (typeof note !== "string") {
        throw validationError(
            `Article n° ${itemNumber} : la note doit être une chaîne de caractères.`
        );
    }

    const normalizedNote = note.trim();

    if (normalizedNote.length > MAX_NOTE_LENGTH) {
        throw validationError(
            `Article n° ${itemNumber} : la note ne doit pas dépasser ${MAX_NOTE_LENGTH} caractères.`
        );
    }

    return normalizedNote || null;
};

/* =========================================================
 * VALIDATION DES BÉNÉFICIAIRES
 * ======================================================= */

/**
 * Accepte une liste d'identifiants ou un ancien identifiant unique.
 * Les doublons sont refusés : ils ne sont pas supprimés silencieusement.
 */
const validateBeneficiaryIds = (
    beneficiaryUserIds,
    quantity,
    itemNumber
) => {
    if (
        !Array.isArray(beneficiaryUserIds) ||
        beneficiaryUserIds.length === 0
    ) {
        throw validationError(
            `Article n° ${itemNumber} : sélectionne au moins un bénéficiaire.`
        );
    }

    const normalizedIds = beneficiaryUserIds.map(
        normalizePositiveInteger
    );

    if (normalizedIds.some((id) => id === null)) {
        throw validationError(
            `Article n° ${itemNumber} : chaque identifiant de bénéficiaire doit être un entier positif.`
        );
    }

    const uniqueIds = [...new Set(normalizedIds)];

    if (uniqueIds.length !== normalizedIds.length) {
        throw validationError(
            `Article n° ${itemNumber} : un même bénéficiaire ne peut pas être sélectionné plusieurs fois.`
        );
    }

    if (uniqueIds.length > quantity) {
        throw validationError(
            `Article n° ${itemNumber} : le nombre de bénéficiaires ne peut pas dépasser la quantité demandée (${quantity}).`
        );
    }

    return uniqueIds;
};

/* =========================================================
 * VALIDATION D'UN ARTICLE
 * ======================================================= */

const validateItem = (item, index) => {
    const itemNumber = index + 1;

    if (
        !item ||
        typeof item !== "object" ||
        Array.isArray(item)
    ) {
        throw validationError(
            `L'article n° ${itemNumber} est invalide.`
        );
    }

    /*
     * Les noms camelCase et snake_case sont acceptés
     * pour faciliter la compatibilité avec le frontend.
     */
    const allowedFields = new Set([
        "resource_category_id",
        "resourceCategoryId",

        "article_name",
        "articleName",

        "quantity",

        "beneficiary_department_id",
        "beneficiaryDepartmentId",

        "beneficiary_user_id",
        "beneficiaryUserId",

        "beneficiary_user_ids",
        "beneficiaryUserIds",

        "priority",
        "note",
    ]);

    const unexpectedFields = Object.keys(item).filter(
        (field) => !allowedFields.has(field)
    );

    if (unexpectedFields.length > 0) {
        throw validationError(
            `Article n° ${itemNumber} : champ(s) non autorisé(s) : ${unexpectedFields.join(", ")}.`
        );
    }

    if (
        Object.hasOwn(item, "article_name") &&
        Object.hasOwn(item, "articleName")
    ) {
        throw validationError(
            `Article n° ${itemNumber} : utilise article_name ou articleName, mais pas les deux simultanément.`
        );
    }

    if (
        Object.hasOwn(item, "resource_category_id") &&
        Object.hasOwn(item, "resourceCategoryId")
    ) {
        throw validationError(
            `Article n° ${itemNumber} : utilise resource_category_id ou resourceCategoryId, mais pas les deux simultanément.`
        );
    }

    if (
        Object.hasOwn(item, "beneficiary_department_id") &&
        Object.hasOwn(item, "beneficiaryDepartmentId")
    ) {
        throw validationError(
            `Article n° ${itemNumber} : utilise un seul format pour le département bénéficiaire.`
        );
    }

    const resourceCategoryId = normalizePositiveInteger(
        item.resource_category_id ?? item.resourceCategoryId
    );

    if (resourceCategoryId === null) {
        throw validationError(
            `Article n° ${itemNumber} : resource_category_id doit être un entier positif.`
        );
    }

    const beneficiaryDepartmentId = normalizePositiveInteger(
        item.beneficiary_department_id ??
        item.beneficiaryDepartmentId
    );

    if (beneficiaryDepartmentId === null) {
        throw validationError(
            `Article n° ${itemNumber} : beneficiary_department_id doit être un entier positif.`
        );
    }

    const quantity = validateQuantity(
        item.quantity,
        itemNumber
    );

    const articleName = validateArticleName(
        item.article_name ?? item.articleName,
        itemNumber
    );

    const hasArraySnakeCase = Object.hasOwn(
        item,
        "beneficiary_user_ids"
    );

    const hasArrayCamelCase = Object.hasOwn(
        item,
        "beneficiaryUserIds"
    );

    const hasSingleSnakeCase = Object.hasOwn(
        item,
        "beneficiary_user_id"
    );

    const hasSingleCamelCase = Object.hasOwn(
        item,
        "beneficiaryUserId"
    );

    const hasArray = hasArraySnakeCase || hasArrayCamelCase;
    const hasSingle = hasSingleSnakeCase || hasSingleCamelCase;

    if (hasArraySnakeCase && hasArrayCamelCase) {
        throw validationError(
            `Article n° ${itemNumber} : utilise beneficiary_user_ids ou beneficiaryUserIds, mais pas les deux simultanément.`
        );
    }

    if (hasSingleSnakeCase && hasSingleCamelCase) {
        throw validationError(
            `Article n° ${itemNumber} : utilise beneficiary_user_id ou beneficiaryUserId, mais pas les deux simultanément.`
        );
    }

    if (hasArray && hasSingle) {
        throw validationError(
            `Article n° ${itemNumber} : utilise la liste des bénéficiaires ou l'ancien identifiant unique, pas les deux.`
        );
    }

    let rawBeneficiaryIds;

    if (hasArray) {
        rawBeneficiaryIds = hasArraySnakeCase
            ? item.beneficiary_user_ids
            : item.beneficiaryUserIds;
    } else {
        const legacyId = hasSingleSnakeCase
            ? item.beneficiary_user_id
            : item.beneficiaryUserId;

        rawBeneficiaryIds =
            legacyId === undefined || legacyId === null
                ? []
                : [legacyId];
    }

    const beneficiaryUserIds = validateBeneficiaryIds(
        rawBeneficiaryIds,
        quantity,
        itemNumber
    );

    const priority = validatePriority(
        item.priority === undefined
            ? "MOYENNE"
            : item.priority,
        `La priorité de l'article n° ${itemNumber}`
    );

    const note = validateNote(item.note, itemNumber);

    return {
        resourceCategoryId,
        articleName,
        quantity,
        beneficiaryDepartmentId,
        beneficiaryUserIds,
        priority,
        note,
    };
};

/* =========================================================
 * CRÉATION D'UNE DEMANDE MULTI-ARTICLES
 * ======================================================= */

const validateCreateRequest = (body) => {
    if (
        !body ||
        typeof body !== "object" ||
        Array.isArray(body)
    ) {
        throw validationError(
            "Le corps de la requête est invalide."
        );
    }

    const allowedFields = new Set([
        "title",
        "description",
        "priority",
        "items",
    ]);

    const unexpectedFields = Object.keys(body).filter(
        (field) => !allowedFields.has(field)
    );

    if (unexpectedFields.length > 0) {
        throw validationError(
            `Champ(s) non autorisé(s) : ${unexpectedFields.join(", ")}.`
        );
    }

    const title = validateTitle(body.title);
    const description = validateDescription(body.description);
    const priority = validatePriority(body.priority);

    if (!Array.isArray(body.items)) {
        throw validationError(
            "Le champ items doit être une liste d'articles."
        );
    }

    if (
        body.items.length < 1 ||
        body.items.length > MAX_ITEMS_PER_REQUEST
    ) {
        throw validationError(
            `Une demande doit contenir entre 1 et ${MAX_ITEMS_PER_REQUEST} articles.`
        );
    }

    const items = body.items.map(validateItem);

    return {
        title,
        description,
        priority,
        items,
    };
};

/* =========================================================
 * MODIFICATION D'UNE DEMANDE
 * ======================================================= */

/**
 * Compatible avec le formulaire de modification actuel.
 * Le nom de l'article est facultatif ici, car l'ancien écran
 * ne le transmet pas encore nécessairement.
 */
const validateUpdateRequest = (body) => {
    if (
        !body ||
        typeof body !== "object" ||
        Array.isArray(body)
    ) {
        throw validationError(
            "Le corps de la requête est invalide."
        );
    }

    const allowedFields = new Set([
        "resource_category_id",
        "resourceCategoryId",
        "article_name",
        "articleName",
        "quantity",
        "description",
        "priority",
    ]);

    const unexpectedFields = Object.keys(body).filter(
        (field) => !allowedFields.has(field)
    );

    if (unexpectedFields.length > 0) {
        throw validationError(
            `Champ(s) non autorisé(s) : ${unexpectedFields.join(", ")}.`
        );
    }

    const resourceCategoryId = normalizePositiveInteger(
        body.resource_category_id ?? body.resourceCategoryId
    );

    if (resourceCategoryId === null) {
        throw validationError(
            "resource_category_id doit être un entier positif."
        );
    }

    let articleName;

    if (
        Object.hasOwn(body, "article_name") ||
        Object.hasOwn(body, "articleName")
    ) {
        if (
            Object.hasOwn(body, "article_name") &&
            Object.hasOwn(body, "articleName")
        ) {
            throw validationError(
                "Utilise article_name ou articleName, mais pas les deux simultanément."
            );
        }

        articleName = validateArticleName(
            body.article_name ?? body.articleName,
            1
        );
    }

    const result = {
        resourceCategoryId,
        quantity: validateQuantity(body.quantity),
        description: validateDescription(body.description),
        priority: validatePriority(body.priority),
    };

    if (articleName !== undefined) {
        result.articleName = articleName;
    }

    return result;
};

/**
 * Valide exclusivement les informations générales d'une demande.
 * Aucun champ relatif aux articles ou à la priorité n'est accepté.
 */
const validateUpdateRequestGeneralInfo = (body) => {
    if (
        !body ||
        typeof body !== "object" ||
        Array.isArray(body)
    ) {
        throw validationError(
            "Le corps de la requête est invalide."
        );
    }

    const allowedFields = new Set([
        "title",
        "description",
    ]);

    const unexpectedFields = Object.keys(body).filter(
        (field) => !allowedFields.has(field)
    );

    if (unexpectedFields.length > 0) {
        throw validationError(
            `Champ(s) non autorisé(s) : ${unexpectedFields.join(", ")}.`
        );
    }

    return {
        title: validateTitle(body.title),
        description: validateDescription(body.description),
    };
};

/* =========================================================
 * PAGINATION
 * ======================================================= */


const validateListQuery = (query) => {
    const pageValue = query?.page === undefined
        ? 1
        : normalizePositiveInteger(query.page);

    const limitValue = query?.limit === undefined
        ? 10
        : normalizePositiveInteger(query.limit);

    if (pageValue === null) {
        throw validationError(
            "Le paramètre page doit être un entier positif."
        );
    }

    if (
        limitValue === null ||
        limitValue > 100
    ) {
        throw validationError(
            "Le paramètre limit doit être compris entre 1 et 100."
        );
    }

    const statusValue = String(
        query?.status ?? "ALL"
    ).trim().toUpperCase();

    if (!ALLOWED_REQUEST_STATUSES.has(statusValue)) {
        throw validationError(
            `Statut invalide. Valeurs autorisées : ${[
                ...ALLOWED_REQUEST_STATUSES,
            ].join(", ")}.`
        );
    }

    return {
        page: pageValue,
        limit: limitValue,
        status: statusValue,
    };
};

/* =========================================================
 * IDENTIFIANT DE DEMANDE
 * ======================================================= */

const validateRequestId = (rawId) => {
    const id = normalizePositiveInteger(rawId);

    if (id === null) {
        throw validationError(
            "Identifiant de demande invalide."
        );
    }

    return id;
};

/* =========================================================
 * EXPORTS
 * ======================================================= */

module.exports = {
    validateCreateRequest,
    validateUpdateRequest,
    validateListQuery,
    validateRequestId,
    validateUpdateRequestGeneralInfo,
};
