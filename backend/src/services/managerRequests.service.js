"use strict";

const pool = require("../config/database");

const repository = require("../repositories/managerRequests.repository");

const employeeRequestsRepository = require(
    "../repositories/employeeRequests.repository"
);

const employeeResourcesRepository = require(
    "../repositories/employeeResources.repository"
);

const notificationsService = require("./notifications.service");

/* =========================================================
   CONSTANTES
========================================================= */

const ALLOWED_PRIORITIES = new Set([
    "FAIBLE",
    "MOYENNE",
    "HAUTE",
    "URGENTE",
]);

const ALLOWED_STATUSES = new Set([
    "EN_ATTENTE",
    "EN_REVISION",
    "CORRIGER",
    "APPROUVEE",
    "REJETEE",
    "EN_DEVIS",
    "DEVIS_RECU",
    "ACHAT",
    "EN_COURS",
    "LIVREE",
    "ANNULEE",
]);

const MAX_PAGE = 1000000;
const MAX_PAGE_SIZE = 100;
const MAX_REQUEST_ITEMS = 50;
const MAX_ITEM_QUANTITY = 100;
const MAX_SELECTED_QUANTITY = 10000;

/* =========================================================
   UTILITAIRES
========================================================= */

const createError = (message, statusCode = 500, code = null) => {
    const error = new Error(message);
    error.statusCode = statusCode;

    if (code) {
        error.code = code;
    }

    return error;
};

const toPositiveId = (value, label = "Identifiant") => {
    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        throw createError(`${label} invalide.`, 400);
    }

    const id = Number(value);

    if (!Number.isSafeInteger(id) || id <= 0) {
        throw createError(`${label} invalide.`, 400);
    }

    return id;
};

const normalizeText = (value) => {
    return typeof value === "string" ? value.trim() : "";
};

const normalizePriority = (value) => {
    const priority = normalizeText(value).toUpperCase();

    if (!ALLOWED_PRIORITIES.has(priority)) {
        throw createError("Priorité invalide.", 400);
    }

    return priority;
};

const normalizePagination = (query = {}) => {
    const rawPage = Number(query.page ?? 1);
    const rawLimit = Number(query.limit ?? 20);

    if (
        !Number.isSafeInteger(rawPage) ||
        rawPage < 1 ||
        rawPage > MAX_PAGE
    ) {
        throw createError("Numéro de page invalide.", 400);
    }

    if (
        !Number.isSafeInteger(rawLimit) ||
        rawLimit < 1
    ) {
        throw createError("Nombre d'éléments par page invalide.", 400);
    }

    const page = rawPage;
    const limit = Math.min(rawLimit, MAX_PAGE_SIZE);
    const offset = (page - 1) * limit;

    if (!Number.isSafeInteger(offset)) {
        throw createError("Paramètres de pagination invalides.", 400);
    }

    return { page, limit, offset };
};

const validateComment = (comment, required = false) => {
    const value = normalizeText(comment);

    if (required && !value) {
        throw createError(
            "Un commentaire est obligatoire pour renvoyer la demande en révision.",
            400
        );
    }

    if (value.length > 1000) {
        throw createError(
            "Le commentaire ne peut pas dépasser 1000 caractères.",
            400
        );
    }

    return value;
};

const safeRollback = async (client, context = "Transaction") => {
    try {
        await client.query("ROLLBACK");
    } catch (error) {
        console.error(
            `[${context}] Échec du ROLLBACK :`,
            error.message
        );
    }
};

const getManager = async (userId, db = pool) => {
    const id = toPositiveId(userId, "Utilisateur");

    const manager = await repository.findActiveManager(db, id);

    if (!manager) {
        throw createError(
            "Compte Manager inactif ou aucun département actif ne vous est associé.",
            403
        );
    }

    return manager;
};

const getManagerFullName = (manager) => {
    return [
        manager?.first_name,
        manager?.last_name,
    ]
        .filter(Boolean)
        .join(" ")
        .trim() || "Le Manager";
};

/* =========================================================
   NOTIFICATIONS CENTRALISÉES
========================================================= */

/**
 * Notifie un utilisateur.
 * La notification utilise la même connexion SQL que la transaction.
 */
const notifyUser = async (
    client,
    userId,
    {
        title,
        message,
        type = "DEMANDE",
    }
) => {
    const recipientId = Number(userId);

    if (
        !Number.isSafeInteger(recipientId) ||
        recipientId <= 0
    ) {
        return null;
    }

    return notificationsService.createNotification(client, {
        userId: recipientId,
        title,
        message,
        type,
    });
};

/**
 * Récupère tous les comptes Responsable Achat actifs.
 *
 * Le statut est converti en texte pour supporter les valeurs
 * booléennes TRUE et textuelles ACTIVE sans comparaison
 * incompatible avec le type SQL de la colonne.
 */
const getActiveResponsableAchatIds = async (db = pool) => {
    const query = `
        SELECT u.id

        FROM users u

        WHERE UPPER(TRIM(CAST(u.role AS TEXT))) = 'RESPONSABLE_ACHAT'

          AND UPPER(TRIM(CAST(u.status AS TEXT)))
              IN ('TRUE', 'ACTIVE')

        ORDER BY u.id ASC
    `;

    const { rows } = await db.query(query);

    return [
        ...new Set(
            rows
                .map((row) => Number(row.id))
                .filter((id) =>
                    Number.isSafeInteger(id) && id > 0
                )
        ),
    ];
};

/**
 * Notifie les Responsables Achat.
 * Les notifications sont créées séquentiellement sur le même client
 * PostgreSQL pour conserver un comportement transactionnel prévisible.
 */
const notifyResponsablesAchat = async (
    client,
    {
        title,
        message,
        type = "ACHAT",
    }
) => {
    const recipientIds = await getActiveResponsableAchatIds(client);

    for (const userId of recipientIds) {
        await notifyUser(client, userId, {
            title,
            message,
            type,
        });
    }

    return recipientIds.length;
};

const notifyRequestOwner = async (
    client,
    request,
    title,
    message
) => {
    if (!request) {
        return null;
    }

    return notifyUser(client, request.user_id, {
        title,
        message,
        type: "DEMANDE",
    });
};

/* =========================================================
   LISTE DES DEMANDES
========================================================= */

const getManagerRequests = async (userId, query = {}) => {
    const manager = await getManager(userId);
    const { page, limit, offset } = normalizePagination(query);

    let status = normalizeText(query.status).toUpperCase();
    let priority = normalizeText(query.priority).toUpperCase();

    if (status === "ALL") status = "";
    if (priority === "ALL") priority = "";

    if (status && !ALLOWED_STATUSES.has(status)) {
        throw createError("Statut de demande invalide.", 400);
    }

    if (priority && !ALLOWED_PRIORITIES.has(priority)) {
        throw createError("Priorité invalide.", 400);
    }

    const search = normalizeText(query.search);

    if (search.length > 100) {
        throw createError(
            "La recherche ne peut pas dépasser 100 caractères.",
            400
        );
    }

    const result = await repository.findRequestsByDepartment(
        pool,
        manager.department_id,
        {
            limit,
            offset,
            status: status || null,
            priority: priority || null,
            search,
        }
    );

    return {
        department: {
            id: manager.department_id,
            name: manager.department_name,
        },
        items: result.items,
        pagination: {
            page,
            limit,
            total: result.total,
            totalPages: Math.ceil(result.total / limit),
        },
    };
};

/* =========================================================
   DÉTAILS D'UNE DEMANDE
========================================================= */

const getManagerRequestDetails = async (userId, requestId) => {
    const id = toPositiveId(requestId, "Demande");
    const manager = await getManager(userId);

    const request = await repository.findRequestByIdAndDepartment(
        pool,
        id,
        manager.department_id
    );

    if (!request) {
        throw createError("Demande introuvable.", 404);
    }

    const [items, history] = await Promise.all([
        repository.findRequestItems(pool, id),
        repository.findRequestHistory(pool, id),
    ]);

    return {
        ...request,
        items,
        history,
    };
};

/* =========================================================
   MODIFICATION D'UNE DEMANDE
========================================================= */

const updateManagerRequest = async (
    userId,
    requestId,
    input = {}
) => {
    const managerId = toPositiveId(userId, "Utilisateur");
    const id = toPositiveId(requestId, "Demande");

    const title = normalizeText(input.title);
    const description = normalizeText(input.description);
    const priority = normalizePriority(input.priority);
    const comment = validateComment(input.comment);

    if (title.length < 3 || title.length > 200) {
        throw createError(
            "Le titre doit contenir entre 3 et 200 caractères.",
            400
        );
    }

    if (description.length > 2000) {
        throw createError(
            "La description ne peut pas dépasser 2000 caractères.",
            400
        );
    }

    let quantity;

    if (input.quantity !== undefined) {
        quantity = Number(input.quantity);

        if (
            !Number.isSafeInteger(quantity) ||
            quantity < 1 ||
            quantity > 10000
        ) {
            throw createError(
                "La quantité doit être comprise entre 1 et 10000.",
                400
            );
        }
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const manager = await getManager(managerId, client);

        const request = await repository.findRequestByIdAndDepartment(
            client,
            id,
            manager.department_id,
            { forUpdate: true }
        );

        if (!request) {
            throw createError("Demande introuvable.", 404);
        }

        if (
            !["EN_ATTENTE", "EN_REVISION", "CORRIGER"].includes(
                request.status
            )
        ) {
            throw createError(
                "Cette demande ne peut plus être modifiée à ce stade.",
                409
            );
        }

        if (quantity !== undefined) {
            const items = await repository.findRequestItems(client, id);

            if (items.length !== 1) {
                throw createError(
                    "La quantité ne peut être modifiée automatiquement que pour une demande contenant une seule ligne de ressource.",
                    409
                );
            }
        }

        const updated = await repository.updateRequest(client, {
            requestId: id,
            departmentId: manager.department_id,
            title,
            description: description || null,
            priority,
        });

        if (!updated) {
            throw createError(
                "La demande n'a pas pu être modifiée.",
                409
            );
        }

        if (quantity !== undefined) {
            const updatedQuantity = await repository.updateRequestQuantity(
                client,
                id,
                quantity
            );

            if (!updatedQuantity) {
                throw createError(
                    "La quantité de la demande n'a pas pu être modifiée.",
                    409
                );
            }
        }

        if (comment) {
            await repository.createStatusHistory(client, {
                requestId: id,
                oldStatus: request.status,
                newStatus: request.status,
                userId: manager.id,
                comment: `Modification par le Manager : ${comment}`,
            });
        }

        await notifyRequestOwner(
            client,
            request,
            "Demande modifiée par le Manager",
            `Votre demande ${request.request_number} a été modifiée par ${getManagerFullName(manager)}.`
        );

        await client.query("COMMIT");

        const items = await repository.findRequestItems(pool, id);

        return {
            ...updated,
            items,
        };
    } catch (error) {
        await safeRollback(client, "Modification demande");
        throw error;
    } finally {
        client.release();
    }
};

/* =========================================================
   CHANGEMENT DU STATUT D'UNE DEMANDE
========================================================= */

const changeRequestStatus = async (
    userId,
    requestId,
    newStatus,
    rawComment
) => {
    const managerId = toPositiveId(userId, "Utilisateur");
    const id = toPositiveId(requestId, "Demande");

    if (!["APPROUVEE", "EN_REVISION"].includes(newStatus)) {
        throw createError("Transition de statut non autorisée.", 400);
    }

    const comment = validateComment(
        rawComment,
        newStatus === "EN_REVISION"
    );

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const manager = await getManager(managerId, client);

        const request = await repository.findRequestByIdAndDepartment(
            client,
            id,
            manager.department_id,
            { forUpdate: true }
        );

        if (!request) {
            throw createError("Demande introuvable.", 404);
        }

        if (!["EN_ATTENTE", "CORRIGER"].includes(request.status)) {
            throw createError(
                newStatus === "APPROUVEE"
                    ? "Seules les demandes en attente ou corrigées peuvent être approuvées."
                    : "Seules les demandes en attente ou corrigées peuvent être renvoyées en révision.",
                409
            );
        }

        const updated = await repository.updateRequestStatus(client, {
            requestId: id,
            departmentId: manager.department_id,
            oldStatus: request.status,
            newStatus,
        });

        if (!updated) {
            throw createError(
                "La demande a changé entre-temps. Actualisez la page puis réessayez.",
                409
            );
        }

        await repository.createStatusHistory(client, {
            requestId: id,
            oldStatus: request.status,
            newStatus,
            userId: manager.id,
            comment: comment || (
                newStatus === "APPROUVEE"
                    ? "Demande validée par le Manager."
                    : null
            ),
        });

        if (newStatus === "APPROUVEE") {
            await notifyRequestOwner(
                client,
                request,
                "Demande validée",
                `Votre demande ${request.request_number} a été validée par le Manager.`
            );

            await notifyResponsablesAchat(client, {
                title: "Nouvelle demande approuvée",
                message:
                    `La demande ${request.request_number} — ${request.title} ` +
                    `a été approuvée par ${getManagerFullName(manager)} ` +
                    `pour le département ${manager.department_name}.`,
                type: "ACHAT",
            });
        } else {
            await notifyRequestOwner(
                client,
                request,
                "Demande renvoyée en révision",
                `Votre demande ${request.request_number} nécessite des corrections. Commentaire : ${comment}`
            );
        }

        await client.query("COMMIT");

        return updated;
    } catch (error) {
        await safeRollback(client, "Changement statut demande");
        throw error;
    } finally {
        client.release();
    }
};

const approveRequest = (userId, requestId, comment) =>
    changeRequestStatus(userId, requestId, "APPROUVEE", comment);

const requestRevision = (userId, requestId, comment) =>
    changeRequestStatus(userId, requestId, "EN_REVISION", comment);

/* =========================================================
   SUPPRESSION D'UNE DEMANDE
========================================================= */

const deleteManagerRequest = async (userId, requestId) => {
    const managerId = toPositiveId(userId, "Utilisateur");
    const id = toPositiveId(requestId, "Demande");

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const manager = await getManager(managerId, client);

        const request = await repository.findRequestByIdAndDepartment(
            client,
            id,
            manager.department_id,
            { forUpdate: true }
        );

        if (!request) {
            throw createError("Demande introuvable.", 404);
        }

        if (request.status === "EN_REVISION") {
            throw createError(
                "Une demande en cours de révision ne peut pas être supprimée.",
                409
            );
        }

        await repository.deleteRequestHistory(client, id);
        await repository.deleteRequestItems(client, id);

        const deleted = await repository.deleteRequest(
            client,
            id,
            manager.department_id
        );

        if (!deleted) {
            throw createError(
                "La demande n'a pas pu être supprimée.",
                409
            );
        }

        await notifyUser(client, deleted.user_id, {
            title: "Demande supprimée",
            message:
                `Votre demande ${deleted.request_number} ` +
                "a été supprimée par le Manager.",
            type: "DEMANDE",
        });

        await client.query("COMMIT");

        return { id: deleted.id };
    } catch (error) {
        await safeRollback(client, "Suppression demande");
        throw error;
    } finally {
        client.release();
    }
};

/* =========================================================
   TABLEAU DE BORD MANAGER
========================================================= */

const getManagerDashboard = async (userId) => {
    const manager = await getManager(userId);
    const departmentId = manager.department_id;

    const [
        statistics,
        dailyActivity,
        result,
    ] = await Promise.all([
        repository.getDashboardStatistics(pool, departmentId),
        repository.getDashboardDailyActivity(pool, departmentId),
        repository.findRequestsByDepartment(
            pool,
            departmentId,
            {
                limit: 5,
                offset: 0,
                status: null,
                priority: null,
                search: "",
            }
        ),
    ]);

    return {
        manager: {
            id: manager.id,
            first_name: manager.first_name,
            last_name: manager.last_name,
            email: manager.email,
            department_id: manager.department_id,
            department_name: manager.department_name,
        },

        statistics: {
            total: Number(statistics.total) || 0,
            pending: Number(statistics.pending) || 0,
            revision: Number(statistics.revision) || 0,
            approved: Number(statistics.approved) || 0,
            purchasing: Number(statistics.purchasing) || 0,
            inProgress: Number(statistics.in_progress) || 0,
            delivered: Number(statistics.delivered) || 0,

            totalApprovedRequests:
                Number(statistics.totalApprovedRequests) || 0,

            activeConsultations:
                Number(statistics.activeConsultations) || 0,

            totalQuotes:
                Number(statistics.totalQuotes) || 0,

            completedConsultations:
                Number(statistics.completedConsultations) || 0,
        },

        dailyActivity: dailyActivity.map((item) => ({
            date: item.date,
            requests: Number(item.requests) || 0,
            consultations: Number(item.consultations) || 0,
            quotes: Number(item.quotes) || 0,
        })),

        recentRequests: result.items,
    };
};

/* =========================================================
   MODIFICATION D'UN ARTICLE
========================================================= */

const updateManagerRequestItem = async (
    userId,
    requestId,
    itemId,
    input = {}
) => {
    const managerId = toPositiveId(userId, "Utilisateur");
    const id = toPositiveId(requestId, "Demande");
    const lineId = toPositiveId(itemId, "Article");

    const hasQuantity = input.quantity !== undefined;
    const hasNote = input.note !== undefined;

    if (!hasQuantity && !hasNote) {
        throw createError("Aucune modification n'a été fournie.", 400);
    }

    let quantity;

    if (hasQuantity) {
        quantity = Number(input.quantity);

        if (
            !Number.isSafeInteger(quantity) ||
            quantity < 1 ||
            quantity > 10000
        ) {
            throw createError(
                "La quantité doit être comprise entre 1 et 10000.",
                400
            );
        }
    }

    let note;

    if (hasNote) {
        if (input.note !== null && typeof input.note !== "string") {
            throw createError(
                "La note doit être une chaîne de caractères.",
                400
            );
        }

        note = normalizeText(input.note);

        if (note.length > 1000) {
            throw createError(
                "La note ne peut pas dépasser 1000 caractères.",
                400
            );
        }

        note = note || null;
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const manager = await getManager(managerId, client);

        const request = await repository.findRequestByIdAndDepartment(
            client,
            id,
            manager.department_id,
            { forUpdate: true }
        );

        if (!request) {
            throw createError("Demande introuvable.", 404);
        }

        if (!["EN_ATTENTE", "EN_REVISION"].includes(request.status)) {
            throw createError(
                "Les articles ne peuvent plus être modifiés à ce stade.",
                409
            );
        }

        const items = await repository.findRequestItems(client, id);

        if (!items.some((item) => Number(item.id) === lineId)) {
            throw createError(
                "Cet article n'appartient pas à cette demande ou n'existe plus.",
                404
            );
        }

        const updatedItem = await repository.updateRequestItem(client, {
            requestId: id,
            itemId: lineId,
            quantity: hasQuantity ? quantity : undefined,
            note: hasNote ? note : undefined,
            updateQuantity: hasQuantity,
            updateNote: hasNote,
        });

        if (!updatedItem) {
            throw createError(
                "L'article n'a pas pu être modifié.",
                409
            );
        }

        await notifyRequestOwner(
            client,
            request,
            "Article de demande modifié",
            `Un article de votre demande ${request.request_number} a été modifié par le Manager.`
        );

        await client.query("COMMIT");

        return updatedItem;
    } catch (error) {
        await safeRollback(client, "Modification article demande");
        throw error;
    } finally {
        client.release();
    }
};

/* =========================================================
   SUPPRESSION D'UN ARTICLE
========================================================= */

const deleteManagerRequestItem = async (
    userId,
    requestId,
    itemId
) => {
    const managerId = toPositiveId(userId, "Utilisateur");
    const id = toPositiveId(requestId, "Demande");
    const lineId = toPositiveId(itemId, "Article");

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const manager = await getManager(managerId, client);

        const request = await repository.findRequestByIdAndDepartment(
            client,
            id,
            manager.department_id,
            { forUpdate: true }
        );

        if (!request) {
            throw createError("Demande introuvable.", 404);
        }

        if (!["EN_ATTENTE", "EN_REVISION"].includes(request.status)) {
            throw createError(
                "Les articles ne peuvent plus être supprimés à ce stade.",
                409
            );
        }

        const items = await repository.findRequestItems(client, id);

        if (!items.some((item) => Number(item.id) === lineId)) {
            throw createError(
                "Cet article n'appartient pas à cette demande ou n'existe plus.",
                404
            );
        }

        if (items.length <= 1) {
            throw createError(
                "Impossible de supprimer le dernier article. Pour supprimer toute la demande, utilisez l'action de suppression de la demande.",
                409
            );
        }

        const deletedItem = await repository.deleteRequestItem(
            client,
            id,
            lineId
        );

        if (!deletedItem) {
            throw createError(
                "L'article n'a pas pu être supprimé.",
                409
            );
        }

        await notifyRequestOwner(
            client,
            request,
            "Article de demande supprimé",
            `Un article de votre demande ${request.request_number} a été supprimé par le Manager.`
        );

        await client.query("COMMIT");

        return {
            requestId: id,
            itemId: lineId,
        };
    } catch (error) {
        await safeRollback(client, "Suppression article demande");
        throw error;
    } finally {
        client.release();
    }
};

/* =========================================================
   AJOUT D'UN ARTICLE
========================================================= */

const addManagerRequestItem = async (
    userId,
    requestId,
    input = {}
) => {
    const managerId = toPositiveId(userId, "Utilisateur");
    const id = toPositiveId(requestId, "Demande");

    const resourceCategoryId = toPositiveId(
        input.resourceCategoryId ?? input.resource_category_id,
        "Catégorie"
    );

    const beneficiaryDepartmentId = toPositiveId(
        input.beneficiaryDepartmentId ??
        input.beneficiary_department_id,
        "Département bénéficiaire"
    );

    const quantity = Number(input.quantity);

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

    let beneficiaryUserIds =
        input.beneficiaryUserIds ??
        input.beneficiary_user_ids;

    if (!Array.isArray(beneficiaryUserIds)) {
        const singleBeneficiary =
            input.beneficiaryUserId ??
            input.beneficiary_user_id;

        beneficiaryUserIds =
            singleBeneficiary !== undefined &&
            singleBeneficiary !== null
                ? [singleBeneficiary]
                : [];
    }

    if (beneficiaryUserIds.length === 0) {
        throw createError(
            "Veuillez sélectionner au moins un bénéficiaire.",
            400
        );
    }

    beneficiaryUserIds = beneficiaryUserIds.map((value) =>
        toPositiveId(value, "Bénéficiaire")
    );

    if (new Set(beneficiaryUserIds).size !== beneficiaryUserIds.length) {
        throw createError(
            "Un même bénéficiaire ne peut pas être ajouté plusieurs fois.",
            400
        );
    }

    if (beneficiaryUserIds.length > quantity) {
        throw createError(
            "Le nombre de bénéficiaires ne peut pas dépasser la quantité.",
            400
        );
    }

    const priority = normalizePriority(input.priority || "MOYENNE");

    const rawArticleName =
        input.articleName ?? input.article_name;

    const articleName = normalizeText(rawArticleName);

    if (articleName.length > 200) {
        throw createError(
            "Le nom de l'article ne peut pas dépasser 200 caractères.",
            400
        );
    }

    if (
        input.note !== undefined &&
        input.note !== null &&
        typeof input.note !== "string"
    ) {
        throw createError(
            "La note doit être une chaîne de caractères.",
            400
        );
    }

    const note = normalizeText(input.note);

    if (note.length > 500) {
        throw createError(
            "La note ne peut pas dépasser 500 caractères.",
            400
        );
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const manager = await getManager(managerId, client);

        const request = await repository.findRequestByIdAndDepartment(
            client,
            id,
            manager.department_id,
            { forUpdate: true }
        );

        if (!request) {
            throw createError("Demande introuvable.", 404);
        }

        if (!["EN_ATTENTE", "EN_REVISION"].includes(request.status)) {
            throw createError(
                "Impossible d'ajouter un article à cette demande à ce stade.",
                409
            );
        }

        const existingItems = await repository.findRequestItems(client, id);

        if (existingItems.length >= MAX_REQUEST_ITEMS) {
            throw createError(
                `Une demande ne peut pas contenir plus de ${MAX_REQUEST_ITEMS} articles.`,
                409
            );
        }

        const category =
            await employeeResourcesRepository.findCategoryForDepartment(
                resourceCategoryId,
                beneficiaryDepartmentId,
                client
            );

        if (!category) {
            throw createError(
                "La catégorie sélectionnée n'est pas disponible dans le département bénéficiaire.",
                400
            );
        }

        /*
         * Vérification en parallèle des bénéficiaires.
         * Chaque requête utilise le même client transactionnel.
         */
        const beneficiaries = await Promise.all(
            beneficiaryUserIds.map((beneficiaryUserId) =>
                employeeRequestsRepository.findActiveBeneficiaryForDepartment(
                    client,
                    beneficiaryUserId,
                    beneficiaryDepartmentId
                )
            )
        );

        if (beneficiaries.some((beneficiary) => !beneficiary)) {
            throw createError(
                "Un bénéficiaire sélectionné est inactif ou n'appartient pas au département choisi.",
                400
            );
        }

        const finalArticleName = articleName || category.name;

        if (!finalArticleName) {
            throw createError(
                "Impossible de déterminer le nom de l'article.",
                400
            );
        }

        const createdItem =
            await employeeRequestsRepository.createRequestItem(
                client,
                {
                    requestId: id,
                    resourceCategoryId,
                    articleName: finalArticleName,
                    quantity,
                    priority,
                    note: note || null,
                    beneficiaryDepartmentId,
                    beneficiaryUserId: beneficiaryUserIds[0],
                }
            );

        if (!createdItem) {
            throw createError(
                "L'article n'a pas pu être ajouté.",
                409
            );
        }

        await employeeRequestsRepository.createRequestItemBeneficiaries(
            client,
            createdItem.id,
            beneficiaryUserIds
        );

        await employeeRequestsRepository.refreshRequestSummary(
            client,
            id
        );

        await notifyRequestOwner(
            client,
            request,
            "Nouvel article ajouté à votre demande",
            `Un nouvel article a été ajouté à votre demande ${request.request_number} par le Manager.`
        );

        await client.query("COMMIT");

        return {
            ...createdItem,
            beneficiary_user_ids: beneficiaryUserIds,
        };
    } catch (error) {
        await safeRollback(client, "Ajout article demande");
        throw error;
    } finally {
        client.release();
    }
};

/* =========================================================
   DÉPARTEMENTS, CATÉGORIES ET BÉNÉFICIAIRES
========================================================= */

const getManagerDepartments = async (userId) => {
    await getManager(userId);

    return employeeResourcesRepository.findActiveDepartments();
};

const getManagerDepartmentCategories = async (
    userId,
    rawDepartmentId
) => {
    await getManager(userId);

    const departmentId = toPositiveId(
        rawDepartmentId,
        "Département"
    );

    const department =
        await employeeResourcesRepository.findActiveDepartmentById(
            departmentId
        );

    if (!department) {
        throw createError(
            "Département introuvable ou inactif.",
            404
        );
    }

    return employeeResourcesRepository.findAvailableCategoriesByDepartment(
        departmentId
    );
};

const getManagerDepartmentBeneficiaries = async (
    userId,
    rawDepartmentId
) => {
    await getManager(userId);

    const departmentId = toPositiveId(
        rawDepartmentId,
        "Département"
    );

    const department =
        await employeeResourcesRepository.findActiveDepartmentById(
            departmentId
        );

    if (!department) {
        throw createError(
            "Département introuvable ou inactif.",
            404
        );
    }

    return employeeRequestsRepository.findActiveBeneficiariesByDepartment(
        pool,
        departmentId
    );
};

/* =========================================================
   DEVIS DU MANAGER
========================================================= */

const getManagerQuotes = async (userId) => {
    const manager = await getManager(userId);

    return repository.findManagerQuotes(
        pool,
        manager.department_id
    );
};

const getManagerQuoteAttachment = async (
    userId,
    attachmentId
) => {
    const id = toPositiveId(
        attachmentId,
        "Pièce jointe"
    );

    const manager = await getManager(userId);

    const attachment =
        await repository.findManagerQuoteAttachment(
            pool,
            id,
            manager.department_id
        );

    if (!attachment) {
        throw createError(
            "Pièce jointe introuvable ou accès non autorisé.",
            404
        );
    }

    return attachment;
};

const getManagerQuoteById = async (userId, rawQuoteId) => {
    const quoteId = toPositiveId(
        rawQuoteId,
        "Identifiant du devis"
    );

    const manager = await getManager(userId);

    const quote = await repository.findManagerQuoteById(
        pool,
        quoteId,
        manager.department_id
    );

    if (!quote) {
        throw createError(
            "Devis introuvable ou inaccessible.",
            404
        );
    }

    return quote;
};

/* =========================================================
   SÉLECTION DES ARTICLES D'UN DEVIS
========================================================= */

const saveManagerQuoteSelection = async (
    userId,
    rawQuoteId,
    body
) => {
    const managerId = toPositiveId(userId, "Utilisateur");

    const quoteId = toPositiveId(
        rawQuoteId,
        "Identifiant du devis"
    );

    if (!body || !Array.isArray(body.items)) {
        throw createError(
            "Le champ items doit être un tableau.",
            400
        );
    }

    if (body.items.length > MAX_REQUEST_ITEMS) {
        throw createError(
            `La sélection ne peut pas contenir plus de ${MAX_REQUEST_ITEMS} articles.`,
            400
        );
    }

    const items = body.items.map((item, index) => {
        if (
            !item ||
            typeof item !== "object" ||
            Array.isArray(item)
        ) {
            throw createError(
                `Article invalide à la position ${index + 1}.`,
                400
            );
        }

        const extractedItemId = toPositiveId(
            item.extracted_item_id,
            "Identifiant de l'article extrait"
        );

        const quantity = Number(item.quantity);

        if (
            !Number.isSafeInteger(quantity) ||
            quantity < 1 ||
            quantity > MAX_SELECTED_QUANTITY
        ) {
            throw createError(
                `La quantité de l'article ${extractedItemId} doit être comprise entre 1 et ${MAX_SELECTED_QUANTITY}.`,
                400
            );
        }

        return {
            extracted_item_id: extractedItemId,
            quantity,
        };
    });

    const requestedIds = items.map(
        (item) => item.extracted_item_id
    );

    if (new Set(requestedIds).size !== requestedIds.length) {
        throw createError(
            "La sélection contient des articles en double.",
            400
        );
    }

    const requestedItemsMap = new Map(
        items.map((item) => [
            item.extracted_item_id,
            item,
        ])
    );

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const manager = await getManager(managerId, client);

        const quote = await repository.findManagerQuoteById(
            client,
            quoteId,
            manager.department_id
        );

        if (!quote) {
            throw createError(
                "Devis introuvable ou inaccessible.",
                404
            );
        }

        if (!quote.request_id || !quote.supplier_id) {
            throw createError(
                "Impossible de récupérer la demande ou le fournisseur associé au devis.",
                409
            );
        }

        /*
         * Verrou commun avec le Responsable Achat.
         */
        await repository.acquirePurchaseOrderScopeLock(
            client,
            quote.request_id,
            quote.supplier_id
        );

        /*
         * Vérification de la prise en charge après acquisition
         * du verrou transactionnel.
         */
        const handlingResult = await client.query(
            `
            SELECT
                id,
                request_id,
                supplier_id,
                status,
                confirmed_at,
                confirmed_by

            FROM purchase_order_handlings

            WHERE request_id = $1
              AND supplier_id = $2

            LIMIT 1

            FOR UPDATE
            `,
            [
                quote.request_id,
                quote.supplier_id,
            ]
        );

        const handling = handlingResult.rows[0] || null;

        const handlingStatus = String(
            handling?.status || "EN_ATTENTE"
        )
            .trim()
            .toUpperCase();

        if (handlingStatus === "PRISE_EN_CHARGE") {
            throw createError(
                "Impossible de modifier cette sélection : le fournisseur a déjà été pris en charge par le Responsable Achat. Les articles sélectionnés et leurs quantités sont désormais non modifiables.",
                409,
                "SELECTION_LOCKED"
            );
        }

        const existingSelections =
            await repository.findManagerQuoteSelectionsForUpdate(
                client,
                quoteId
            );

        const existingById = new Map(
            existingSelections.map((selection) => [
                Number(selection.extracted_item_id),
                selection,
            ])
        );

        /*
         * Les articles verrouillés ne peuvent pas être retirés
         * ni avoir leur quantité modifiée.
         */
        for (const existing of existingSelections) {
            const extractedItemId = Number(
                existing.extracted_item_id
            );

            const isLocked =
                existing.is_locked === true;

            const isTemporarilyLocked =
                existing.is_temporarily_locked === true;

            const requested = requestedItemsMap.get(
                extractedItemId
            );

            if (!isLocked && !isTemporarilyLocked) {
                continue;
            }

            if (!requested) {
                throw createError(
                    isLocked
                        ? `L'article ${extractedItemId} a déjà été envoyé et ne peut plus être retiré de la sélection.`
                        : `L'article ${extractedItemId} est actuellement en cours d'envoi. Vous ne pouvez pas le retirer.`,
                    409
                );
            }

            if (
                requested.quantity !==
                Number(existing.selected_quantity)
            ) {
                throw createError(
                    isLocked
                        ? `La quantité de l'article ${extractedItemId} ne peut plus être modifiée car son bon de commande a été envoyé.`
                        : `La quantité de l'article ${extractedItemId} ne peut pas être modifiée pendant son envoi.`,
                    409
                );
            }
        }

        const idsToValidate = items
            .filter((item) => {
                const existing = existingById.get(
                    item.extracted_item_id
                );

                return !existing ||
                    (
                        existing.is_locked !== true &&
                        existing.is_temporarily_locked !== true
                    );
            })
            .map((item) => item.extracted_item_id);

        if (idsToValidate.length > 0) {
            const selectableItems =
                await repository.findSelectableQuoteItems(
                    client,
                    quoteId,
                    manager.department_id,
                    idsToValidate
                );

            const selectableIds = new Set(
                selectableItems.map((item) =>
                    Number(item.extracted_item_id)
                )
            );

            const invalidIds = idsToValidate.filter(
                (id) => !selectableIds.has(id)
            );

            if (invalidIds.length > 0) {
                throw createError(
                    "Un ou plusieurs articles ne sont pas confirmés ou ne correspondent pas à ce devis.",
                    400
                );
            }
        }

        let insertedCount = 0;
        let updatedCount = 0;
        let unchangedCount = 0;
        let lockedCount = 0;
        let deletedCount = 0;

        for (const item of items) {
            const existing = existingById.get(
                item.extracted_item_id
            );

            if (existing) {
                const isLocked =
                    existing.is_locked === true;

                const isTemporarilyLocked =
                    existing.is_temporarily_locked === true;

                if (isLocked || isTemporarilyLocked) {
                    if (isLocked) {
                        lockedCount++;
                    }

                    continue;
                }

                if (
                    Number(existing.selected_quantity) ===
                    item.quantity
                ) {
                    unchangedCount++;
                    continue;
                }

                const updated =
                    await repository.updateManagerQuoteSelection(
                        client,
                        {
                            selectionId: existing.id,
                            quantity: item.quantity,
                            managerId,
                        }
                    );

                if (!updated) {
                    throw createError(
                        `Impossible de modifier la sélection de l'article ${item.extracted_item_id}.`,
                        409
                    );
                }

                updatedCount++;
                continue;
            }

            const inserted =
                await repository.insertManagerQuoteSelection(
                    client,
                    {
                        quoteId,
                        extractedItemId: item.extracted_item_id,
                        quantity: item.quantity,
                        managerId,
                    }
                );

            if (!inserted) {
                throw createError(
                    `Impossible d'ajouter l'article ${item.extracted_item_id} à la sélection.`,
                    409
                );
            }

            insertedCount++;
        }

        const requestedSet = new Set(requestedIds);

        for (const existing of existingSelections) {
            const extractedItemId = Number(
                existing.extracted_item_id
            );

            if (requestedSet.has(extractedItemId)) {
                continue;
            }

            if (
                existing.is_locked === true ||
                existing.is_temporarily_locked === true
            ) {
                throw createError(
                    `L'article ${extractedItemId} est verrouillé et ne peut pas être supprimé.`,
                    409
                );
            }

            const deleted =
                await repository.deleteManagerQuoteSelection(
                    client,
                    existing.id
                );

            if (!deleted) {
                throw createError(
                    `Impossible de supprimer la sélection de l'article ${extractedItemId}.`,
                    409
                );
            }

            deletedCount++;
        }

        /*
         * Notification uniquement si la sélection a réellement changé.
         * Elle est enregistrée avant COMMIT sur la même transaction.
         */
        const hasChanges =
            insertedCount > 0 ||
            updatedCount > 0 ||
            deletedCount > 0;

        if (hasChanges) {
            await notifyResponsablesAchat(client, {
                title: "Sélection des articles mise à jour",
                message:
                    `Le Manager ${getManagerFullName(manager)} a mis à jour ` +
                    `la sélection du devis ${quote.quote_number || `#${quoteId}`} ` +
                    `pour la demande ${quote.request_number || `#${quote.request_id}`} ` +
                    `et le fournisseur ${quote.supplier_name || `#${quote.supplier_id}`}. ` +
                    `Ajoutés : ${insertedCount}, modifiés : ${updatedCount}, ` +
                    `supprimés : ${deletedCount}.`,
                type: "ACHAT",
            });
        }

        await client.query("COMMIT");

        return {
            success: true,
            message: "Sélection enregistrée avec succès.",
            quote_id: quoteId,

            handling_status: handlingStatus,
            is_handling_locked: false,

            selected_count: items.length,
            inserted_count: insertedCount,
            updated_count: updatedCount,
            unchanged_count: unchangedCount,
            deleted_count: deletedCount,
            locked_count: lockedCount,

            items: items.map((item) => ({
                extracted_item_id: item.extracted_item_id,
                quantity: item.quantity,
                selected: true,
            })),
        };
    } catch (error) {
        await safeRollback(client, "Sélection devis Manager");
        throw error;
    } finally {
        client.release();
    }
};

/* =========================================================
   DEVIS D'UNE DEMANDE
========================================================= */

const getManagerQuotesByRequestId = async (
    userId,
    rawRequestId
) => {
    const managerId = toPositiveId(userId, "Utilisateur");

    const requestId = toPositiveId(
        rawRequestId,
        "Identifiant de la demande"
    );

    const manager = await getManager(managerId);

    const request = await repository.findRequestByIdAndDepartment(
        pool,
        requestId,
        manager.department_id
    );

    if (!request) {
        throw createError(
            "Demande introuvable ou inaccessible.",
            404
        );
    }

    const quoteRows =
        await repository.findManagerQuoteIdsByRequestId(
            pool,
            requestId,
            manager.department_id
        );

    const quotes = await Promise.all(
        quoteRows.map((row) =>
            repository.findManagerQuoteById(
                pool,
                row.quote_id,
                manager.department_id
            )
        )
    );

    const validQuotes = quotes.filter(Boolean);

    return {
        request,

        quotes: validQuotes,

        statistics: {
            total_quotes: validQuotes.length,

            total_suppliers: new Set(
                validQuotes.map((quote) =>
                    Number(quote.supplier_id)
                )
            ).size,

            total_extracted_items: validQuotes.reduce(
                (total, quote) =>
                    total + (quote.extractedItems?.length || 0),
                0
            ),

            total_attachments: validQuotes.reduce(
                (total, quote) =>
                    total + (quote.attachments?.length || 0),
                0
            ),
        },
    };
};

/* =========================================================
   SUIVI DES RÉCEPTIONS
========================================================= */

const getManagerPurchaseOrderReceipts = async (userId) => {
    const manager = await getManager(userId);

    return repository.findPurchaseOrderReceiptsByDepartment(
        pool,
        manager.department_id
    );
};

/* =========================================================
   EXPORTS
========================================================= */

module.exports = {
    getManagerRequests,
    getManagerRequestDetails,
    updateManagerRequest,
    approveRequest,
    requestRevision,
    deleteManagerRequest,
    getManagerDashboard,

    updateManagerRequestItem,
    deleteManagerRequestItem,
    addManagerRequestItem,

    getManagerQuotes,
    getManagerQuoteAttachment,
    getManagerQuoteById,
    getManagerQuotesByRequestId,
    saveManagerQuoteSelection,

    getManagerPurchaseOrderReceipts,

    getManagerDepartments,
    getManagerDepartmentCategories,
    getManagerDepartmentBeneficiaries,

    notifyRequestOwner,
};