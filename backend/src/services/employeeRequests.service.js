
"use strict";

const crypto = require("crypto");
const pool = require("../config/database");

const employeeRequestsRepository = require(
    "../repositories/employeeRequests.repository"
);

const employeeResourcesRepository = require(
    "../repositories/employeeResources.repository"
);
const notificationsService = require("./notifications.service");


/* =========================================================
 * CONSTANTES ET UTILITAIRES
 * ======================================================= */

const ALLOWED_PRIORITIES = new Set([
    "FAIBLE",
    "MOYENNE",
    "HAUTE",
    "URGENTE",
]);

const MAX_REQUEST_ITEMS = 50;
const MAX_ITEM_QUANTITY = 100;
const MAX_ARTICLE_NAME_LENGTH = 200;
const MAX_NOTE_LENGTH = 500;

const createError = (message, statusCode = 400) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

const isPositiveInteger = (value) => {
    const number = Number(value);

    return Number.isSafeInteger(number) && number > 0;
};

const normalizeId = (value) => {
    if (value === null || value === undefined || value === "") {
        return null;
    }

    const number = Number(value);

    return Number.isSafeInteger(number) && number > 0
        ? number
        : null;
};

const normalizeText = (value) => {
    return typeof value === "string" ? value.trim() : "";
};

const normalizeArticleName = (item, fallback = "") => {
    const rawValue =
        item?.articleName ??
        item?.article_name ??
        fallback;

    const articleName = normalizeText(rawValue);

    if (!articleName) {
        throw createError(
            "Le nom de l'article est obligatoire.",
            400
        );
    }

    if (articleName.length > MAX_ARTICLE_NAME_LENGTH) {
        throw createError(
            `Le nom de l'article ne doit pas dépasser ${MAX_ARTICLE_NAME_LENGTH} caractères.`,
            400
        );
    }

    return articleName;
};

const normalizeNote = (value, fieldLabel = "La note") => {
    if (value === undefined || value === null) {
        return null;
    }

    if (typeof value !== "string") {
        throw createError(`${fieldLabel} doit être un texte valide.`, 400);
    }

    if (value.length > MAX_NOTE_LENGTH) {
        throw createError(
            `${fieldLabel} ne doit pas dépasser ${MAX_NOTE_LENGTH} caractères.`,
            400
        );
    }

    return value.trim() || null;
};

const validatePriority = (priority, message = "La priorité est invalide.") => {
    if (!ALLOWED_PRIORITIES.has(priority)) {
        throw createError(message, 400);
    }

    return priority;
};

const generateRequestNumber = () => {
    const year = new Date().getFullYear();
    const randomPart = crypto
        .randomBytes(6)
        .toString("hex")
        .toUpperCase();

    return `REQ-${year}-${randomPart}`;
};

/**
 * Annule la transaction sans masquer l'erreur d'origine
 * si le rollback échoue lui-même.
 */
const rollbackQuietly = async (client) => {
    try {
        await client.query("ROLLBACK");
    } catch (rollbackError) {
        // L'erreur originale doit être conservée.
    }
};

const validateEmployeeAccount = (employee) => {
    if (
        !employee ||
        employee.role !== "EMPLOYEE" ||
        employee.user_status !== true
    ) {
        throw createError(
            "Compte employé invalide ou inactif.",
            403
        );
    }

    if (
        !employee.department_id ||
        employee.department_status !== true
    ) {
        throw createError(
            "Votre compte n'est associé à aucun département actif.",
            409
        );
    }

    return employee;
};

const notifyManagerAboutRequestChange = async (
    client,
    employee,
    request,
    action
) => {
    const managerId = normalizeId(employee?.manager_id);

    if (!managerId || !request?.id || !action?.title || !action?.message) {
        return;
    }

    const employeeName = [
        employee.first_name,
        employee.last_name,
    ]
        .filter(Boolean)
        .join(" ") || "Un employé";

    const requestReference =
        request.request_number || `#${request.id}`;

    await notificationsService.createNotification(client, {
        userId: managerId,
        title: action.title,
        message:
            `${employeeName} ${action.message} ` +
            `la demande ${requestReference}.`,
        type: "DEMANDE",
    });
};

/* =========================================================
 * CATÉGORIES DISPONIBLES POUR L'EMPLOYÉ
 * ======================================================= */

const getEmployeeCategories = async (userId) => {
    const employeeId = normalizeId(userId);

    if (!employeeId) {
        throw createError("Utilisateur invalide.", 401);
    }

    const employee = await employeeRequestsRepository
        .findActiveEmployee(pool, employeeId);

    validateEmployeeAccount(employee);

    return employeeResourcesRepository
        .findAvailableCategoriesByDepartment(
            employee.department_id
        );
};

/* =========================================================
 * CRÉATION D'UNE DEMANDE AVEC PLUSIEURS ARTICLES
 * ======================================================= */

/**
 * Crée une demande et toutes ses lignes dans une seule transaction.
 *
 * Chaque ligne peut contenir :
 * - resourceCategoryId
 * - articleName ou article_name
 * - quantity
 * - priority
 * - beneficiaryDepartmentId
 * - beneficiaryUserIds : tableau d'identifiants
 * - note
 *
 * La demande est créée uniquement si toutes les lignes
 * et tous les bénéficiaires sont valides.
 */
const PRIORITY_VALUES = {
    FAIBLE: 1,
    MOYENNE: 2,
    HAUTE: 3,
    URGENTE: 4,
};

/**
 * Calcule la priorité globale d'une demande à partir
 * de la moyenne des priorités individuelles des articles.
 *
 * Arrondi : au niveau le plus proche.
 * En cas de demi-valeur, arrondi vers le niveau supérieur.
 */
const calculateAveragePriority = (items) => {
    if (!Array.isArray(items) || items.length === 0) {
        return "MOYENNE";
    }

    const total = items.reduce((sum, item) => {
        const priorityValue = PRIORITY_VALUES[item.priority];

        if (!priorityValue) {
            throw createError(
                "Une priorité d'article est invalide.",
                400
            );
        }

        return sum + priorityValue;
    }, 0);

    const average = total / items.length;

    const roundedAverage = Math.min(
        4,
        Math.max(1, Math.round(average))
    );

    return (
        Object.entries(PRIORITY_VALUES).find(
            ([, value]) => value === roundedAverage
        )?.[0] || "MOYENNE"
    );
};


const createEmployeeRequest = async (userId, input) => {
    const employeeId = normalizeId(userId);

    if (!employeeId) {
        throw createError("Utilisateur invalide.", 401);
    }

    // --------------------------------------------------
    // 1. Validation des informations générales
    // --------------------------------------------------

    if (
        !input ||
        typeof input.title !== "string" ||
        input.title.trim().length < 3 ||
        input.title.trim().length > 150
    ) {
        throw createError(
            "Le titre doit contenir entre 3 et 150 caractères.",
            400
        );
    }

    if (
        typeof input.description !== "string" ||
        input.description.trim().length < 10 ||
        input.description.trim().length > 500
    ) {
        throw createError(
            "La justification doit contenir entre 10 et 500 caractères.",
            400
        );
    }

    if (
        !Array.isArray(input.items) ||
        input.items.length < 1 ||
        input.items.length > MAX_REQUEST_ITEMS
    ) {
        throw createError(
            `La demande doit contenir entre 1 et ${MAX_REQUEST_ITEMS} articles.`,
            400
        );
    }

    const title = input.title.trim();
    const description = input.description.trim();

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // --------------------------------------------------
        // 2. Vérification de l'employé
        // --------------------------------------------------

        const employee = await employeeRequestsRepository
            .findActiveEmployee(client, employeeId);

        validateEmployeeAccount(employee);

        // --------------------------------------------------
        // 3. Vérification du manager responsable
        // --------------------------------------------------

        if (
            !employee.manager_id ||
            employee.manager_role !== "MANAGER" ||
            employee.manager_status !== true
        ) {
            throw createError(
                "Aucun manager actif n'est configuré pour votre département.",
                409
            );
        }

        // --------------------------------------------------
        // 4. Validation complète des articles
        // --------------------------------------------------

        const validatedItems = [];

        for (let index = 0; index < input.items.length; index += 1) {
            const item = input.items[index];
            const articleNumber = index + 1;

            if (
                !item ||
                typeof item !== "object" ||
                Array.isArray(item)
            ) {
                throw createError(
                    `Les données de l'article ${articleNumber} sont invalides.`,
                    400
                );
            }

            const resourceCategoryId = normalizeId(
                item.resourceCategoryId ??
                item.resource_category_id
            );

            const quantity = Number(item.quantity);

            const beneficiaryDepartmentId = normalizeId(
                item.beneficiaryDepartmentId ??
                item.beneficiary_department_id
            );

            // Priorité individuelle de l'article.
            const priority = item.priority || "MOYENNE";

            if (
                !resourceCategoryId ||
                !Number.isSafeInteger(quantity) ||
                quantity < 1 ||
                quantity > MAX_ITEM_QUANTITY ||
                !beneficiaryDepartmentId
            ) {
                throw createError(
                    `La catégorie, la quantité ou le département de l'article ${articleNumber} est invalide.`,
                    400
                );
            }

            validatePriority(
                priority,
                `La priorité de l'article ${articleNumber} est invalide.`
            );

            const articleName = normalizeArticleName(item);

            const note = normalizeNote(
                item.note,
                `La note de l'article ${articleNumber}`
            );

            // --------------------------------------------------
            // 4.1. Récupération des bénéficiaires
            // --------------------------------------------------

            let rawBeneficiaryIds =
                item.beneficiaryUserIds ??
                item.beneficiary_user_ids;

            // Compatibilité avec l'ancien format.
            if (
                !Array.isArray(rawBeneficiaryIds) &&
                item.beneficiaryUserId !== undefined
            ) {
                rawBeneficiaryIds = [item.beneficiaryUserId];
            }

            if (
                !Array.isArray(rawBeneficiaryIds) ||
                rawBeneficiaryIds.length < 1
            ) {
                throw createError(
                    `Sélectionne au moins un bénéficiaire pour l'article ${articleNumber}.`,
                    400
                );
            }

            const beneficiaryUserIds = rawBeneficiaryIds.map(
                normalizeId
            );

            if (beneficiaryUserIds.some((id) => !id)) {
                throw createError(
                    `Un bénéficiaire de l'article ${articleNumber} possède un identifiant invalide.`,
                    400
                );
            }

            // Suppression des doublons interdite :
            // on signale l'erreur au lieu de les supprimer silencieusement.
            const uniqueBeneficiaryIds = [
                ...new Set(beneficiaryUserIds),
            ];

            if (
                uniqueBeneficiaryIds.length !==
                beneficiaryUserIds.length
            ) {
                throw createError(
                    `Un bénéficiaire ne peut pas être sélectionné plusieurs fois pour l'article ${articleNumber}.`,
                    400
                );
            }

            // La quantité doit couvrir tous les bénéficiaires.
            if (uniqueBeneficiaryIds.length > quantity) {
                throw createError(
                    `L'article ${articleNumber} ne peut pas avoir plus de bénéficiaires distincts que sa quantité.`,
                    400
                );
            }

            // --------------------------------------------------
            // 4.2. Vérification de la catégorie
            // --------------------------------------------------

            const category = await employeeResourcesRepository
                .findCategoryForDepartment(
                    resourceCategoryId,
                    beneficiaryDepartmentId,
                    client
                );

            if (!category) {
                throw createError(
                    `La catégorie de l'article ${articleNumber} est introuvable, inactive ou indisponible pour le département destinataire.`,
                    400
                );
            }

            // --------------------------------------------------
            // 4.3. Vérification des bénéficiaires
            // --------------------------------------------------

            const beneficiaries = [];

            for (const beneficiaryUserId of uniqueBeneficiaryIds) {
                const beneficiary =
                    await employeeRequestsRepository
                        .findActiveBeneficiaryForDepartment(
                            client,
                            beneficiaryUserId,
                            beneficiaryDepartmentId
                        );

                if (!beneficiary) {
                    throw createError(
                        `Un bénéficiaire de l'article ${articleNumber} est inactif ou n'appartient pas au département sélectionné.`,
                        400
                    );
                }

                beneficiaries.push(beneficiary);
            }

            validatedItems.push({
                category,
                articleName,
                quantity,
                priority,
                note,
                beneficiaryDepartmentId,
                beneficiaries,
            });
        }

        // --------------------------------------------------
        // 5. Calcul de la priorité globale
        // --------------------------------------------------

        // Le calcul est effectué exclusivement à partir
        // des priorités individuelles validées côté backend.
        const globalPriority = calculateAveragePriority(
            validatedItems
        );

        // --------------------------------------------------
        // 6. Création de la demande principale
        // --------------------------------------------------

        const request = await employeeRequestsRepository.createRequest(
            client,
            {
                requestNumber: generateRequestNumber(),
                userId: employee.id,
                departmentId: employee.department_id,
                title,
                description,

                // Priorité calculée côté serveur.
                priority: globalPriority,
            }
        );

        if (!request) {
            throw createError(
                "La demande n'a pas pu être créée.",
                500
            );
        }

        // --------------------------------------------------
        // 7. Création des articles et de leurs bénéficiaires
        // --------------------------------------------------

        const createdItems = [];

        for (const item of validatedItems) {
            const firstBeneficiary = item.beneficiaries[0];

            const createdItem =
                await employeeRequestsRepository.createRequestItem(
                    client,
                    {
                        requestId: request.id,
                        resourceCategoryId: item.category.id,
                        articleName: item.articleName,
                        quantity: item.quantity,

                        // Chaque article garde sa propre priorité.
                        priority: item.priority,

                        note: item.note,
                        beneficiaryDepartmentId:
                            item.beneficiaryDepartmentId,

                        // Compatibilité avec l'ancien modèle.
                        beneficiaryUserId: firstBeneficiary.id,
                    }
                );

            if (!createdItem) {
                throw createError(
                    `L'article "${item.articleName}" n'a pas pu être créé.`,
                    500
                );
            }

            const beneficiaryIds = item.beneficiaries.map(
                (beneficiary) => beneficiary.id
            );

            await employeeRequestsRepository
                .createRequestItemBeneficiaries(
                    client,
                    createdItem.id,
                    beneficiaryIds
                );

            createdItems.push({
                ...createdItem,

                article_name:
                    createdItem.article_name || item.articleName,

                beneficiary_user_ids: beneficiaryIds,

                beneficiaries: item.beneficiaries.map(
                    (beneficiary) => ({
                        id: beneficiary.id,
                        first_name: beneficiary.first_name,
                        last_name: beneficiary.last_name,
                        email: beneficiary.email,
                    })
                ),

                priority: item.priority,
            });
        }

        // --------------------------------------------------
        // 8. Historique initial de la demande
        // --------------------------------------------------

        await employeeRequestsRepository.createStatusHistory(
            client,
            {
                requestId: request.id,
                userId: employee.id,
            }
        );

        // --------------------------------------------------
        // 9. Notification du manager
        // --------------------------------------------------

        const articleNames = createdItems
            .map((item) => item.article_name)
            .filter(Boolean);

        const articleSummary = articleNames.length
            ? articleNames.join(", ")
            : validatedItems
                .map((item) => item.category.name)
                .filter(Boolean)
                .join(", ");

        await notificationsService.createNotification(client, {
            userId: employee.manager_id,
            title: "Nouvelle demande de ressources",
            message:
                `${employee.first_name} ${employee.last_name} ` +
                `a soumis la demande ${request.request_number}, ` +
                `contenant ${createdItems.length} article(s) : ` +
                `${articleSummary}.`,
            type: "DEMANDE",
        });

        // --------------------------------------------------
        // 10. Validation définitive de la transaction
        // --------------------------------------------------

        await client.query("COMMIT");

        return {
            ...request,

            // Garantit que la priorité calculée est renvoyée.
            priority: globalPriority,

            items: createdItems,
        };

    } catch (error) {
        await rollbackQuietly(client);
        throw error;

    } finally {
        client.release();
    }
};


/* =========================================================
 * LISTE DES DEMANDES DE L'EMPLOYÉ
 * ======================================================= */


const getEmployeeRequests = async (
    employeeId,
    {
        page = 1,
        limit = 10,
        status = "ALL",
    } = {}
) => {
    const safePage = Math.max(
        Number.parseInt(page, 10) || 1,
        1
    );

    const safeLimit = Math.min(
        Math.max(Number.parseInt(limit, 10) || 10, 1),
        100
    );

    const offset = (safePage - 1) * safeLimit;

    const normalizedStatus = String(status || "ALL")
        .trim()
        .toUpperCase();

    const result = await employeeRequestsRepository.findRequestsByEmployee(
        pool,
        employeeId,
        safeLimit,
        offset,
        normalizedStatus
    );

    return {
        items: result.items,
        total: result.total,
        page: safePage,
        limit: safeLimit,
        totalPages: Math.ceil(result.total / safeLimit),
    };
};


/* =========================================================
 * DÉTAIL D'UNE DEMANDE
 * ======================================================= */

const getEmployeeRequestDetails = async (userId, requestId) => {
    const employeeId = normalizeId(userId);
    const parsedRequestId = normalizeId(requestId);

    if (!employeeId) {
        throw createError("Utilisateur invalide.", 401);
    }

    if (!parsedRequestId) {
        throw createError("Identifiant de demande invalide.", 400);
    }

    const employee = await employeeRequestsRepository
        .findActiveEmployee(pool, employeeId);

    validateEmployeeAccount(employee);

    const request = await employeeRequestsRepository
        .findRequestDetailsByEmployee(
            pool,
            employeeId,
            parsedRequestId
        );

    if (!request) {
        throw createError("Demande introuvable.", 404);
    }

    return request;
};

/* =========================================================
 * MODIFICATION DE LA DEMANDE PRINCIPALE
 * ======================================================= */

/**
 * Compatibilité avec l'ancien formulaire de modification,
 * qui gère une seule ligne.
 *
 * La modification conserve le nom de l'article existant si
 * le formulaire ne transmet pas articleName.
 */
const updateEmployeeRequest = async (userId, requestId, input) => {
    const employeeId = normalizeId(userId);
    const parsedRequestId = normalizeId(requestId);

    if (!employeeId) {
        throw createError("Utilisateur invalide.", 401);
    }

    if (!parsedRequestId) {
        throw createError("Identifiant de demande invalide.", 400);
    }

    if (!input || typeof input !== "object") {
        throw createError("Données de modification invalides.", 400);
    }

    if (
        typeof input.description !== "string" ||
        input.description.trim().length < 10 ||
        input.description.trim().length > 500
    ) {
        throw createError(
            "La justification doit contenir entre 10 et 500 caractères.",
            400
        );
    }

    validatePriority(
        input.priority,
        "La priorité générale est invalide."
    );

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const employee = await employeeRequestsRepository
            .findActiveEmployee(client, employeeId);

        validateEmployeeAccount(employee);

        const request = await employeeRequestsRepository
            .findRequestForUpdate(
                client,
                employeeId,
                parsedRequestId
            );

        if (!request) {
            throw createError("Demande introuvable.", 404);
        }

        if (!["EN_ATTENTE", "EN_REVISION"].includes(request.status)) {
            throw createError(
                "Cette demande ne peut plus être modifiée dans son statut actuel.",
                409
            );
        }

        const items = await employeeRequestsRepository
            .findRequestItemsForUpdate(
                client,
                parsedRequestId
            );

        if (items.length !== 1) {
            throw createError(
                "Cette demande ne contient pas une seule ligne de ressource modifiable avec cet ancien formulaire.",
                409
            );
        }

        const currentItem = items[0];

        const resourceCategoryId = normalizeId(
            input.resourceCategoryId ??
            input.resource_category_id
        );

        const quantity = Number(input.quantity);

        if (
            !resourceCategoryId ||
            !Number.isSafeInteger(quantity) ||
            quantity < 1 ||
            quantity > MAX_ITEM_QUANTITY
        ) {
            throw createError(
                "La catégorie ou la quantité est invalide.",
                400
            );
        }

        const category = await employeeResourcesRepository
            .findCategoryForDepartment(
                resourceCategoryId,
                employee.department_id,
                client
            );

        if (!category) {
            throw createError(
                "Catégorie introuvable, inactive ou non autorisée pour votre département.",
                403
            );
        }

        const articleName = normalizeArticleName(
            input,
            currentItem.article_name || category.name
        );

        const note = normalizeNote(
            input.note !== undefined
                ? input.note
                : currentItem.note
        );

        const title =
            typeof input.title === "string" &&
            input.title.trim().length >= 3 &&
            input.title.trim().length <= 150
                ? input.title.trim()
                : request.title;

        const updatedRequest =
            await employeeRequestsRepository.updateRequest(
                client,
                {
                    requestId: parsedRequestId,
                    userId: employeeId,
                    title,
                    description: input.description.trim(),
                    priority: input.priority,
                }
            );

        if (!updatedRequest) {
            throw createError(
                "La demande n'a pas pu être modifiée. Actualisez la page et réessayez.",
                409
            );
        }

        const updatedItem =
            await employeeRequestsRepository.updateRequestItem(
                client,
                {
                    itemId: currentItem.id,
                    requestId: parsedRequestId,
                    resourceCategoryId: category.id,
                    articleName,
                    quantity,
                    note,
                    beneficiaryDepartmentId:
                        currentItem.beneficiary_department_id ||
                        employee.department_id,
                    beneficiaryUserId:
                        currentItem.beneficiary_user_id || employeeId,
                }
            );

        if (!updatedItem) {
            throw createError(
                "La ligne de ressource n'a pas pu être modifiée.",
                409
            );
        }

        const newStatus = await markRequestAsCorrected(
            client,
            request,
            employee
        );

        // Si la demande n'était pas en révision,
        // notifier le manager de la modification.
        if (request.status !== "EN_REVISION") {
            await notifyManagerAboutRequestChange(
                client,
                employee,
                request,
                {
                    title: "Demande modifiée",
                    message: "a modifié",
                }
            );
        }

        await client.query("COMMIT");

        return {
            ...updatedRequest,
            request_status: newStatus,
            items: [
                {
                    ...updatedItem,
                    article_name:
                        updatedItem.article_name || articleName,
                },
            ],
        };
    } catch (error) {
        await rollbackQuietly(client);
        throw error;
    } finally {
        client.release();
    }
};

/* =========================================================
 * NORMALISATION DES DONNÉES D'UN ARTICLE
 * ======================================================= */

/**
 * Utilisée par les opérations d'ajout et de modification d'un article.
 *
 * Le bénéficiaire unique reste pris en charge pour la compatibilité
 * avec les anciens formulaires.
 *
 * Si articleName est absent sur un ancien formulaire, le nom de la
 * catégorie sera utilisé comme valeur de repli après validation.
 */
const normalizeRequestItemInput = (input) => {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
        throw createError("Les données de l'article sont invalides.", 400);
    }

    const resourceCategoryId = normalizeId(
        input.resourceCategoryId ??
        input.resource_category_id
    );

    const quantity = Number(input.quantity);

    const beneficiaryDepartmentId = normalizeId(
        input.beneficiaryDepartmentId ??
        input.beneficiary_department_id
    );

    const rawBeneficiaryIds =
        input.beneficiaryUserIds ??
        input.beneficiary_user_ids;

    const beneficiaryUserIds = Array.isArray(rawBeneficiaryIds)
        ? rawBeneficiaryIds.map(normalizeId)
        : [
            normalizeId(
                input.beneficiaryUserId ??
                input.beneficiary_user_id
            )
        ];

    const articleName = normalizeText(
        input.articleName ??
        input.article_name ??
        ""
    );

    const priority = input.priority || "MOYENNE";

    if (!resourceCategoryId) {
        throw createError("La catégorie de l'article est obligatoire.", 400);
    }

    if (
        !Number.isSafeInteger(quantity) ||
        quantity < 1 ||
        quantity > MAX_ITEM_QUANTITY
    ) {
        throw createError(
            `La quantité doit être comprise entre 1 et ${MAX_ITEM_QUANTITY}.`,
            400
        );
    }

    if (!beneficiaryDepartmentId) {
        throw createError("Le département destinataire est obligatoire.", 400);
    }

    validatePriority(
        priority,
        "La priorité de l'article est invalide."
    );

    if (
        beneficiaryUserIds.length === 0 ||
        beneficiaryUserIds.some((id) => !id)
    ) {
        throw createError("La liste des bénéficiaires est invalide.", 400);
    }

    if (
        new Set(beneficiaryUserIds).size !== beneficiaryUserIds.length
    ) {
        throw createError(
            "Un bénéficiaire ne peut pas être sélectionné plusieurs fois.",
            400
        );
    }

    if (beneficiaryUserIds.length > quantity) {
        throw createError(
            "Le nombre de bénéficiaires ne peut pas dépasser la quantité.",
            400
        );
    }

    if (articleName.length > MAX_ARTICLE_NAME_LENGTH) {
        throw createError(
            `Le nom de l'article ne doit pas dépasser ${MAX_ARTICLE_NAME_LENGTH} caractères.`,
            400
        );
    }

    return {
        resourceCategoryId,
        articleName,
        quantity,
        priority,
        beneficiaryDepartmentId,
        beneficiaryUserIds,
        beneficiaryUserId: beneficiaryUserIds[0],
        note: normalizeNote(input.note),
    };
};

/* =========================================================
 * VÉRIFICATION D'UNE DEMANDE MODIFIABLE
 * ======================================================= */

/**
 * Vérifie l'identité, le propriétaire et le statut de la demande.
 * findRequestForUpdate doit verrouiller la demande en base de données.
 */

/* =========================================================
 * VÉRIFICATION D'UNE DEMANDE MODIFIABLE
 * ======================================================= */

/**
 * Vérifie :
 * - l'identité de l'employé ;
 * - que le compte employé est actif ;
 * - que la demande appartient à cet employé ;
 * - que son statut permet encore les modifications.
 *
 * Les statuts autorisés sont :
 * - EN_ATTENTE
 * - EN_REVISION
 *
 * findRequestForUpdate doit verrouiller la demande
 * en base de données pendant la transaction.
 */
const getEditableRequest = async (client, userId, requestId) => {
    const employeeId = normalizeId(userId);
    const parsedRequestId = normalizeId(requestId);

    if (!employeeId || !parsedRequestId) {
        throw createError(
            "Identifiant utilisateur ou demande invalide.",
            400
        );
    }

    const employee = await employeeRequestsRepository
        .findActiveEmployee(client, employeeId);

    validateEmployeeAccount(employee);

    const request = await employeeRequestsRepository
        .findRequestForUpdate(
            client,
            employeeId,
            parsedRequestId
        );

    if (!request) {
        throw createError("Demande introuvable.", 404);
    }

    // Autoriser les modifications lorsque le manager
    // demande à l'employé de corriger sa demande.
    const editableStatuses = [
        "EN_ATTENTE",
        "EN_REVISION",
    ];

    const currentStatus = String(request.status || "")
        .trim()
        .toUpperCase();

    if (!editableStatuses.includes(currentStatus)) {
        throw createError(
            "Cette demande n'est plus modifiable dans son statut actuel.",
            409
        );
    }

    return { employee, request };
};

/* =========================================================
 * VALIDATION DES RÉFÉRENCES D'UN ARTICLE
 * ======================================================= */

const validateRequestItemReferences = async (client, input) => {
    const category = await employeeResourcesRepository
        .findCategoryForDepartment(
            input.resourceCategoryId,
            input.beneficiaryDepartmentId,
            client
        );

    if (!category) {
        throw createError(
            "La catégorie est introuvable, inactive ou indisponible pour le département destinataire.",
            400
        );
    }

    const beneficiaries = [];

    for (const beneficiaryUserId of input.beneficiaryUserIds) {
        const beneficiary = await employeeRequestsRepository
            .findActiveBeneficiaryForDepartment(
                client,
                beneficiaryUserId,
                input.beneficiaryDepartmentId
            );

        if (!beneficiary) {
            throw createError(
                `Le bénéficiaire ${beneficiaryUserId} est invalide, inactif ou n'appartient pas au département sélectionné.`,
                400
            );
        }

        beneficiaries.push(beneficiary);
    }

    return {
        category,
        beneficiaries,
        // Le premier bénéficiaire reste le bénéficiaire principal
        // pour les anciennes fonctionnalités.
        beneficiary: beneficiaries[0],
    };
};

/* =========================================================
 * AJOUT D'UN ARTICLE À UNE DEMANDE EXISTANTE
 * ======================================================= */


const addEmployeeRequestItem = async (
    userId,
    requestId,
    rawInput
) => {
    const input = normalizeRequestItemInput(rawInput);
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const { employee, request } = await getEditableRequest(
            client,
            userId,
            requestId
        );

        const items = await employeeRequestsRepository
            .findRequestItemsForUpdate(client, request.id);

        if (items.length >= MAX_REQUEST_ITEMS) {
            throw createError(
                `Une demande ne peut pas contenir plus de ${MAX_REQUEST_ITEMS} articles.`,
                400
            );
        }

        const { category, beneficiaries } =
            await validateRequestItemReferences(client, input);

        const articleName = input.articleName || category.name;

        if (
            !articleName.trim() ||
            articleName.trim().length > MAX_ARTICLE_NAME_LENGTH
        ) {
            throw createError(
                "Le nom de l'article est obligatoire et doit contenir 200 caractères maximum.",
                400
            );
        }

        const beneficiaryUserIds = beneficiaries.map(
            (beneficiary) => Number(beneficiary.id)
        );

        const primaryBeneficiary = beneficiaries[0];

        const createdItem =
            await employeeRequestsRepository.createRequestItem(
                client,
                {
                    requestId: request.id,
                    resourceCategoryId: category.id,
                    articleName: articleName.trim(),
                    quantity: input.quantity,
                    priority: input.priority || "MOYENNE",
                    note: input.note,
                    beneficiaryDepartmentId:
                        primaryBeneficiary.department_id,
                    beneficiaryUserId: primaryBeneficiary.id,
                }
            );

        if (!createdItem) {
            throw createError(
                "Impossible d'ajouter cet article.",
                500
            );
        }

        // Enregistrer tous les bénéficiaires de l'article.
        await employeeRequestsRepository.createRequestItemBeneficiaries(
            client,
            createdItem.id,
            beneficiaryUserIds
        );

        // Actualiser le résumé de la demande.
        await employeeRequestsRepository.refreshRequestSummary(
            client,
            request.id
        );

        // Si la demande était en révision, elle devient corrigée.
        const newStatus = await markRequestAsCorrected(
            client,
            request,
            employee
        );

        if (request.status !== "EN_REVISION") {
            await notifyManagerAboutRequestChange(
                client,
                employee,
                request,
                {
                    title: "Article ajouté à une demande",
                    message: "a ajouté un article à",
                }
            );
        }

        await client.query("COMMIT");

        return {
            ...createdItem,
            article_name: createdItem.article_name || articleName.trim(),
            beneficiary_user_ids: beneficiaryUserIds,
            request_status: newStatus,
        };

    } catch (error) {
        await rollbackQuietly(client);
        throw error;
    } finally {
        client.release();
    }
};

/* =========================================================
 * MODIFICATION D'UN ARTICLE
 * ======================================================= */


const updateEmployeeRequestItem = async (
    userId,
    requestId,
    itemId,
    rawInput
) => {
    const input = normalizeRequestItemInput(rawInput);
    const parsedItemId = normalizeId(itemId);

    if (!parsedItemId) {
        throw createError("Identifiant d'article invalide.", 400);
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const { employee, request } = await getEditableRequest(
            client,
            userId,
            requestId
        );

        const items = await employeeRequestsRepository
            .findRequestItemsForUpdate(client, request.id);

        const currentItem = items.find(
            (item) => Number(item.id) === parsedItemId
        );

        if (!currentItem) {
            throw createError(
                "Article introuvable dans cette demande.",
                404
            );
        }

        const { category, beneficiaries } =
            await validateRequestItemReferences(client, input);

        const articleName =
            input.articleName ||
            currentItem.article_name ||
            category.name;

        if (
            !articleName.trim() ||
            articleName.trim().length > MAX_ARTICLE_NAME_LENGTH
        ) {
            throw createError(
                "Le nom de l'article est obligatoire et doit contenir 200 caractères maximum.",
                400
            );
        }

        const beneficiaryUserIds = beneficiaries.map(
            (beneficiary) => Number(beneficiary.id)
        );

        const primaryBeneficiary = beneficiaries[0];

        const updatedItem =
            await employeeRequestsRepository.updateRequestItem(
                client,
                {
                    itemId: parsedItemId,
                    requestId: request.id,
                    resourceCategoryId: category.id,
                    articleName: articleName.trim(),
                    quantity: input.quantity,
                    priority: input.priority || "MOYENNE",
                    note: input.note,
                    beneficiaryDepartmentId:
                        primaryBeneficiary.department_id,
                    beneficiaryUserId: primaryBeneficiary.id,
                }
            );

        if (!updatedItem) {
            throw createError(
                "L'article n'a pas pu être modifié.",
                409
            );
        }

        // Synchroniser tous les bénéficiaires.
        await employeeRequestsRepository.syncRequestItemBeneficiaries(
            client,
            parsedItemId,
            beneficiaryUserIds
        );

        // Actualiser le résumé de la demande.
        await employeeRequestsRepository.refreshRequestSummary(
            client,
            request.id
        );

        // Transition EN_REVISION -> CORRIGER, si nécessaire.
        const newStatus = await markRequestAsCorrected(
            client,
            request,
            employee
        );

        if (request.status !== "EN_REVISION") {
            await notifyManagerAboutRequestChange(
                client,
                employee,
                request,
                {
                    title: "Article modifié dans une demande",
                    message: "a modifié un article de",
                }
            );
        }

        await client.query("COMMIT");

        await client.query("COMMIT");

        return {
            ...updatedItem,
            article_name: updatedItem.article_name || articleName.trim(),
            beneficiary_user_ids: beneficiaryUserIds,
            request_status: newStatus,
        };

    } catch (error) {
        await rollbackQuietly(client);
        throw error;
    } finally {
        client.release();
    }
};


/* =========================================================
 * SUPPRESSION D'UN ARTICLE
 * ======================================================= */

/**
 * Supprime un article sans supprimer les autres lignes.
 * Le dernier article ne peut être supprimé que par suppression
 * complète de la demande.
 */

const deleteEmployeeRequestItem = async (
    userId,
    requestId,
    itemId
) => {
    const parsedItemId = normalizeId(itemId);

    if (!parsedItemId) {
        throw createError("Identifiant d'article invalide.", 400);
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const { employee, request } = await getEditableRequest(
            client,
            userId,
            requestId
        );

        const items = await employeeRequestsRepository
            .findRequestItemsForUpdate(client, request.id);

        const currentItem = items.find(
            (item) => Number(item.id) === parsedItemId
        );

        if (!currentItem) {
            throw createError(
                "Article introuvable dans cette demande.",
                404
            );
        }

        if (items.length <= 1) {
            throw createError(
                "Impossible de supprimer le dernier article. Utilisez la suppression complète de la demande.",
                409
            );
        }

        const deletedItem =
            await employeeRequestsRepository.deleteRequestItem(
                client,
                request.id,
                parsedItemId
            );

        if (!deletedItem) {
            throw createError(
                "L'article n'a pas pu être supprimé.",
                409
            );
        }

        await employeeRequestsRepository.refreshRequestSummary(
            client,
            request.id
        );

        // La suppression est aussi une correction.
        const newStatus = await markRequestAsCorrected(
            client,
            request,
            employee
        );

        if (request.status !== "EN_REVISION") {
            await notifyManagerAboutRequestChange(
                client,
                employee,
                request,
                {
                    title: "Article supprimé d'une demande",
                    message: "a supprimé un article de",
                }
            );
        }

        await client.query("COMMIT");

        await client.query("COMMIT");

        return {
            id: deletedItem.id,
            request_status: newStatus,
        };

    } catch (error) {
        await rollbackQuietly(client);
        throw error;
    } finally {
        client.release();
    }
};


/* =========================================================
 * SUPPRESSION COMPLÈTE D'UNE DEMANDE
 * ======================================================= */

const deleteEmployeeRequest = async (userId, requestId) => {
    const employeeId = normalizeId(userId);
    const parsedRequestId = normalizeId(requestId);

    if (!employeeId) {
        throw createError("Utilisateur invalide.", 401);
    }

    if (!parsedRequestId) {
        throw createError("Identifiant de demande invalide.", 400);
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const employee = await employeeRequestsRepository
            .findActiveEmployee(client, employeeId);

        if (
            !employee ||
            employee.role !== "EMPLOYEE" ||
            employee.user_status !== true
        ) {
            throw createError(
                "Compte employé invalide ou inactif.",
                403
            );
        }

        const request = await employeeRequestsRepository
            .findRequestForUpdate(
                client,
                employeeId,
                parsedRequestId
            );

        if (!request) {
            throw createError("Demande introuvable.", 404);
        }

        if (request.status !== "EN_ATTENTE") {
            throw createError(
                "Cette demande ne peut plus être supprimée car elle n'est plus en attente.",
                409
            );
        }

        await employeeRequestsRepository
            .deleteRequestHistory(client, parsedRequestId);

        await employeeRequestsRepository
            .deleteRequestItems(client, parsedRequestId);

        const deleted = await employeeRequestsRepository
            .deleteRequest(
                client,
                employeeId,
                parsedRequestId
            );

        if (!deleted) {
            throw createError(
                "La demande n'a pas pu être supprimée. Actualisez la page et réessayez.",
                409
            );
        }

        // Notifier le manager de la suppression de la demande.
        await notifyManagerAboutRequestChange(
            client,
            employee,
            request,
            {
                title: "Demande supprimée",
                message: "a supprimé",
            }
        );

        await client.query("COMMIT");

        return { id: deleted.id };
    } catch (error) {
        await rollbackQuietly(client);
        throw error;
    } finally {
        client.release();
    }
};

/* =========================================================
 * DASHBOARD EMPLOYÉ
 * ======================================================= */

const getEmployeeDashboard = async (userId) => {
    const employeeId = normalizeId(userId);

    if (!employeeId) {
        throw createError(
            "Identifiant employé invalide.",
            400
        );
    }

    const employee =
        await employeeRequestsRepository.findActiveEmployee(
            pool,
            employeeId
        );

    if (
        !employee ||
        employee.role !== "EMPLOYEE" ||
        employee.user_status !== true
    ) {
        throw createError(
            "Employé introuvable ou compte inactif.",
            403
        );
    }

    const result =
        await employeeRequestsRepository.getEmployeeDashboard(
            pool,
            employeeId
        );

    return {
        employee: {
            id: employee.id,
            first_name: employee.first_name,
            last_name: employee.last_name,
            email: employee.email,
            department_id: employee.department_id,
            department_name: employee.department_name,
        },
        statistics: {
            total: Number(result.total) || 0,
            pending: Number(result.pending) || 0,
            approved: Number(result.approved) || 0,
            completed: Number(result.completed) || 0,
        },
        recentRequests: Array.isArray(result.recent_requests)
            ? result.recent_requests
            : [],
    };
};

/* =========================================================
 * VALIDATION EMPLOYÉ POUR LES REQUÊTES DE RÉFÉRENCE
 * ======================================================= */

const validateEmployeeForLookup = async (userId) => {
    const employeeId = normalizeId(userId);

    if (!employeeId) {
        throw createError("Utilisateur invalide.", 401);
    }

    const employee = await employeeRequestsRepository
        .findActiveEmployee(pool, employeeId);

    if (
        !employee ||
        employee.role !== "EMPLOYEE" ||
        employee.user_status !== true
    ) {
        throw createError(
            "Compte employé invalide ou inactif.",
            403
        );
    }

    return employee;
};

/* =========================================================
 * DÉPARTEMENTS
 * ======================================================= */

const getEmployeeDepartments = async (userId) => {
    await validateEmployeeForLookup(userId);

    return employeeResourcesRepository.findActiveDepartments();
};

/* =========================================================
 * CATÉGORIES D'UN DÉPARTEMENT
 * ======================================================= */

const getDepartmentCategories = async (
    userId,
    rawDepartmentId
) => {
    await validateEmployeeForLookup(userId);

    const departmentId = normalizeId(rawDepartmentId);

    if (!departmentId) {
        throw createError(
            "Identifiant de département invalide.",
            400
        );
    }

    const department = await employeeResourcesRepository
        .findActiveDepartmentById(departmentId);

    if (!department) {
        throw createError(
            "Département introuvable ou inactif.",
            404
        );
    }

    return employeeResourcesRepository
        .findAvailableCategoriesByDepartment(departmentId);
};

/* =========================================================
 * BÉNÉFICIAIRES D'UN DÉPARTEMENT
 * ======================================================= */

const getDepartmentBeneficiaries = async (
    userId,
    rawDepartmentId
) => {
    await validateEmployeeForLookup(userId);

    const departmentId = normalizeId(rawDepartmentId);

    if (!departmentId) {
        throw createError(
            "Identifiant de département invalide.",
            400
        );
    }

    const department = await employeeResourcesRepository
        .findActiveDepartmentById(departmentId);

    if (!department) {
        throw createError(
            "Département introuvable ou inactif.",
            404
        );
    }

    return employeeRequestsRepository
        .findActiveBeneficiariesByDepartment(
            pool,
            departmentId
        );
};

const syncRequestItemBeneficiaries = async (
    db,
    itemId,
    beneficiaryUserIds
) => {
    if (!Array.isArray(beneficiaryUserIds) || beneficiaryUserIds.length === 0) {
        throw new Error("La liste des bénéficiaires ne peut pas être vide.");
    }

    // Supprimer les anciennes associations.
    await db.query(
        `
        DELETE FROM request_item_beneficiaries
        WHERE request_item_id = $1
        `,
        [itemId]
    );

    // Insérer les associations actualisées.
    for (const beneficiaryUserId of beneficiaryUserIds) {
        await db.query(
            `
            INSERT INTO request_item_beneficiaries (
                request_item_id,
                beneficiary_user_id
            )
            VALUES ($1, $2)
            `,
            [itemId, beneficiaryUserId]
        );
    }
};

const markRequestAsCorrected = async (client, request, employee) => {
    const currentStatus = String(request.status || "")
        .trim()
        .toUpperCase();

    // Aucun changement si la demande n'était pas en révision.
    if (currentStatus !== "EN_REVISION") {
        return currentStatus;
    }

    const newStatus = "CORRIGER";

    // 1. Mise à jour conditionnelle du statut.
    const updatedRequest =
        await employeeRequestsRepository.updateRequestStatus(
            client,
            request.id,
            currentStatus,
            newStatus
        );

    if (!updatedRequest) {
        throw createError(
            "La demande a été modifiée simultanément. Actualisez la page et réessayez.",
            409
        );
    }

    // 2. Historique de transition.
    await employeeRequestsRepository.createRequestStatusHistory(
        client,
        {
            requestId: request.id,
            oldStatus: currentStatus,
            newStatus,
            userId: employee.id,
            comment: "L'employé a effectué les corrections demandées.",
        }
    );

    // 3. Notification du manager.
    if (employee.manager_id) {
        const employeeName = [
            employee.first_name,
            employee.last_name,
        ]
            .filter(Boolean)
            .join(" ");

        const requestReference =
            request.request_number || `#${request.id}`;

        await notificationsService.createNotification(client, {
            userId: employee.manager_id,
            title: "Demande corrigée",
            message:
                `${employeeName || "L'employé"} a effectué les corrections ` +
                `de la demande ${requestReference}. ` +
                "La demande est maintenant en attente de vérification.",
            type: "DEMANDE",
        });
    }

    return newStatus;
};

/* =========================================================
 * SUIVI DES BONS DE COMMANDE ET DES RÉCEPTIONS
 * ======================================================= */

/**
 * Permet à l'employé connecté de consulter :
 * - ses bons de commande envoyés ;
 * - les articles commandés ;
 * - les quantités reçues ;
 * - les quantités restantes ;
 * - les statuts de réception ;
 * - l'historique détaillé des réceptions.
 *
 * L'identifiant de l'employé provient exclusivement
 * de l'authentification backend.
 *
 * Cette fonction est strictement en lecture seule
 * concernant les opérations de réception.
 */
const getMyPurchaseOrderReceipts = async (userId) => {
    const employeeId = normalizeId(userId);

    if (!employeeId) {
        throw createError(
            "Identifiant employé invalide.",
            401
        );
    }

    // Vérifier que le compte appartient à un employé actif.
    const employee = await validateEmployeeForLookup(employeeId);

    if (!employee) {
        throw createError(
            "Compte employé introuvable ou inactif.",
            403
        );
    }

    // Récupérer exclusivement les bons de commande
    // associés aux demandes de cet employé.
    const receipts = await employeeRequestsRepository
        .findPurchaseOrderReceiptsByEmployee(
            pool,
            employee.id
        );

    return Array.isArray(receipts)
        ? receipts
        : [];
};

/* =========================================================
 * MODIFICATION DES INFORMATIONS GÉNÉRALES D'UNE DEMANDE
 * ======================================================= */

/**
 * Modifie exclusivement :
 * - le titre ;
 * - la justification.
 *
 * Ne modifie jamais les articles ni leurs priorités.
 */
const updateEmployeeRequestGeneralInfo = async (
    userId,
    requestId,
    input
) => {
    const employeeId = normalizeId(userId);
    const parsedRequestId = normalizeId(requestId);

    if (!employeeId) {
        throw createError("Utilisateur invalide.", 401);
    }

    if (!parsedRequestId) {
        throw createError("Identifiant de demande invalide.", 400);
    }

    if (!input || typeof input !== "object" || Array.isArray(input)) {
        throw createError("Données de modification invalides.", 400);
    }

    const title = normalizeText(input.title);
    const description = normalizeText(input.description);

    if (title.length < 3 || title.length > 150) {
        throw createError(
            "Le titre doit contenir entre 3 et 150 caractères.",
            400
        );
    }

    if (description.length < 10 || description.length > 500) {
        throw createError(
            "La justification doit contenir entre 10 et 500 caractères.",
            400
        );
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // Vérifie l'employé, le propriétaire et le statut.
        const { employee, request } = await getEditableRequest(
            client,
            employeeId,
            parsedRequestId
        );

        // Cette méthode repository devra modifier uniquement
        // title et description, sans toucher aux articles.
        const updatedRequest =
            await employeeRequestsRepository.updateRequestGeneralInfo(
                client,
                {
                    requestId: request.id,
                    userId: employee.id,
                    title,
                    description,
                }
            );

        if (!updatedRequest) {
            throw createError(
                "Les informations de la demande n'ont pas pu être modifiées. Actualisez la page et réessayez.",
                409
            );
        }

        // Si le manager avait demandé une correction,
        // la modification des informations générales compte
        // également comme une correction.
        const newStatus = await markRequestAsCorrected(
            client,
            request,
            employee
        );

        if (request.status !== "EN_REVISION") {
            await notifyManagerAboutRequestChange(
                client,
                employee,
                request,
                {
                    title: "Informations de demande modifiées",
                    message: "a modifié les informations de",
                }
            );
        }

        await client.query("COMMIT");

        return {
            ...updatedRequest,
            request_status: newStatus,
        };
    } catch (error) {
        await rollbackQuietly(client);
        throw error;
    } finally {
        client.release();
    }
};

/* =========================================================
 * EXPORTS
 * ======================================================= */

module.exports = {
    getEmployeeCategories,
    createEmployeeRequest,
    getEmployeeRequests,
    getEmployeeRequestDetails,
    updateEmployeeRequest,
    deleteEmployeeRequest,
    getEmployeeDashboard,
    getEmployeeDepartments,
    getDepartmentBeneficiaries,
    getDepartmentCategories,
    deleteEmployeeRequestItem,
    addEmployeeRequestItem,
    updateEmployeeRequestItem,
    syncRequestItemBeneficiaries,
    markRequestAsCorrected,
    getMyPurchaseOrderReceipts,
    updateEmployeeRequestGeneralInfo,
    notifyManagerAboutRequestChange,

};
