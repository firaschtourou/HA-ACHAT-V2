const pool = require("../config/database");
const repository = require("../repositories/managerRequests.repository");
const employeeRequestsRepository = require(
    "../repositories/employeeRequests.repository"
);

const employeeResourcesRepository = require(
    "../repositories/employeeResources.repository"
);

const createError = (message, statusCode) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

const toPositiveId = (value, label = "Identifiant") => {
    const id = Number(value);

    if (!Number.isSafeInteger(id) || id <= 0) {
        throw createError(`${label} invalide.`, 400);
    }

    return id;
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

const validateComment = (comment, required = false) => {
    const value = typeof comment === "string" ? comment.trim() : "";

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


const getManagerRequests = async (userId, query = {}) => {
  const manager = await getManager(userId);

  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const requestedLimit =
    Number.parseInt(query.limit, 10) || 20;
  const limit = Math.min(100, Math.max(1, requestedLimit));
  const offset = (page - 1) * limit;

const allowedStatuses = [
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
];

  const allowedPriorities = [
    'FAIBLE',
    'MOYENNE',
    'HAUTE',
    'URGENTE'
  ];

  const status = query.status || null;
  const priority = query.priority || null;
  const search =
    typeof query.search === 'string'
      ? query.search.trim()
      : null;

  if (status && status !== 'ALL' &&
      !allowedStatuses.includes(status)) {
    const error = new Error('Statut de demande invalide.');
    error.statusCode = 400;
    throw error;
  }

  if (priority && priority !== 'ALL' &&
      !allowedPriorities.includes(priority)) {
    const error = new Error('Priorité invalide.');
    error.statusCode = 400;
    throw error;
  }

  const result = await repository.findRequestsByDepartment(
    pool,
    manager.department_id,
    {
      limit,
      offset,
      status: status === 'ALL' ? null : status,
      priority: priority === 'ALL' ? null : priority,
      search
    }
  );

  return {
    department: {
      id: manager.department_id,
      name: manager.department_name
    },
    items: result.items,
    pagination: {
      page,
      limit,
      total: result.total,
      totalPages: Math.ceil(result.total / limit)
    }
  };
};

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

const updateManagerRequest = async (
    userId,
    requestId,
    input = {}
) => {
    const managerId = toPositiveId(userId, "Utilisateur");
    const id = toPositiveId(requestId, "Demande");

    const title = typeof input.title === "string"
        ? input.title.trim()
        : "";

    const description = typeof input.description === "string"
        ? input.description.trim()
        : "";

    const priority = typeof input.priority === "string"
        ? input.priority.trim().toUpperCase()
        : "";

    const comment = validateComment(input.comment, false);
    const allowedPriorities = [
        "FAIBLE",
        "MOYENNE",
        "HAUTE",
        "URGENTE",
    ];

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

    if (!allowedPriorities.includes(priority)) {
        throw createError("Priorité invalide.", 400);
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
            const items = await repository.findRequestItems(client, id);

            if (items.length !== 1) {
                throw createError(
                    "La quantité ne peut être modifiée automatiquement que pour une demande contenant une seule ligne de ressource.",
                    409
                );
            }

            await repository.updateRequestQuantity(
                client,
                id,
                quantity
            );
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

        await repository.createNotification(client, {
            userId: request.user_id,
            title: "Demande modifiée par le Manager",
            message:
                `Votre demande ${request.request_number} a été modifiée par ` +
                `${manager.first_name} ${manager.last_name}.`,
            type: "DEMANDE",
        });

        await client.query("COMMIT");

        const items = await repository.findRequestItems(pool, id);

        return { ...updated, items };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

const changeRequestStatus = async (
    userId,
    requestId,
    newStatus,
    rawComment
) => {
    const managerId = toPositiveId(userId, "Utilisateur");
    const id = toPositiveId(requestId, "Demande");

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

        if (newStatus === "APPROUVEE") {
        if (!["EN_ATTENTE", "CORRIGER"].includes(request.status)) {
                throw createError(
                    "Seules les demandes en attente ou corrigées peuvent être approuvées.",
                    409
                );
            }
        } else if (newStatus === "EN_REVISION") {
            if (!["EN_ATTENTE", "CORRIGER"].includes(request.status)) {
                throw createError(
                    "Seules les demandes en attente ou corrigées peuvent être renvoyées en révision.",
                    409
                );
            }
        } else {
            throw createError("Transition de statut non autorisée.", 400);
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

        await repository.createNotification(client, {
            userId: request.user_id,
            title: newStatus === "APPROUVEE"
                ? "Demande validée"
                : "Demande renvoyée en révision",
            message: newStatus === "APPROUVEE"
                ? `Votre demande ${request.request_number} a été validée par le Manager.`
                : `Votre demande ${request.request_number} nécessite des corrections. Commentaire : ${comment}`,
            type: "DEMANDE",
        });

        await client.query("COMMIT");

        return updated;
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

const approveRequest = (userId, requestId, comment) =>
    changeRequestStatus(userId, requestId, "APPROUVEE", comment);

const requestRevision = (userId, requestId, comment) =>
    changeRequestStatus(userId, requestId, "EN_REVISION", comment);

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

        await repository.createNotification(client, {
            userId: deleted.user_id,
            title: "Demande supprimée",
            message:
                `Votre demande ${deleted.request_number} a été supprimée par le Manager.`,
            type: "DEMANDE",
        });

        await client.query("COMMIT");

        return { id: deleted.id };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};


const getManagerDashboard = async (userId) => {
    const manager = await getManager(userId);

    const departmentId = manager.department_id;

    const [
        statistics,
        dailyActivity,
        result,
    ] = await Promise.all([
        repository.getDashboardStatistics(
            pool,
            departmentId
        ),

        repository.getDashboardDailyActivity(
            pool,
            departmentId
        ),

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
        throw createError(
            "Aucune modification n'a été fournie.",
            400
        );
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

        note = typeof input.note === "string"
            ? input.note.trim()
            : "";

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
        const itemExists = items.some(
            (item) => Number(item.id) === lineId
        );

        if (!itemExists) {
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

        await repository.createNotification(client, {
            userId: request.user_id,
            title: "Article de demande modifié",
            message:
                `Un article de votre demande ${request.request_number} ` +
                "a été modifié par le Manager.",
            type: "DEMANDE",
        });

        await client.query("COMMIT");

        return updatedItem;
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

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
                "Impossible de supprimer le dernier article. " +
                "Pour supprimer toute la demande, utilisez l'action de suppression de la demande.",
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

        await repository.createNotification(client, {
            userId: request.user_id,
            title: "Article de demande supprimé",
            message:
                `Un article de votre demande ${request.request_number} ` +
                "a été supprimé par le Manager.",
            type: "DEMANDE",
        });

        await client.query("COMMIT");

        return {
            requestId: id,
            itemId: lineId,
        };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};


const addManagerRequestItem = async (
    userId,
    requestId,
    input = {}
) => {
    const managerId = toPositiveId(userId, "Utilisateur");
    const id = toPositiveId(requestId, "Demande");

    const MAX_ITEMS = 50;
    const MAX_QUANTITY = 100;
    const MAX_ARTICLE_NAME_LENGTH = 200;
    const MAX_NOTE_LENGTH = 500;

    // Validation de la catégorie.
    const resourceCategoryId = toPositiveId(
        input.resourceCategoryId ?? input.resource_category_id,
        "Catégorie"
    );

    // Validation du département bénéficiaire.
    const beneficiaryDepartmentId = toPositiveId(
        input.beneficiaryDepartmentId ??
        input.beneficiary_department_id,
        "Département bénéficiaire"
    );

    // Validation de la quantité.
    const quantity = Number(input.quantity);

    if (
        !Number.isSafeInteger(quantity) ||
        quantity < 1 ||
        quantity > MAX_QUANTITY
    ) {
        throw createError(
            `La quantité doit être comprise entre 1 et ${MAX_QUANTITY}.`,
            400
        );
    }

    // Validation des bénéficiaires.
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

    if (
        new Set(beneficiaryUserIds).size !==
        beneficiaryUserIds.length
    ) {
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

    // Validation de la priorité individuelle.
    const priority = String(input.priority || "MOYENNE")
        .trim()
        .toUpperCase();

    const allowedPriorities = [
        "FAIBLE",
        "MOYENNE",
        "HAUTE",
        "URGENTE",
    ];

    if (!allowedPriorities.includes(priority)) {
        throw createError("Priorité invalide.", 400);
    }

    // Validation du nom de l'article.
    const articleName = typeof (
        input.articleName ?? input.article_name
    ) === "string"
        ? (input.articleName ?? input.article_name).trim()
        : "";

    if (articleName.length > MAX_ARTICLE_NAME_LENGTH) {
        throw createError(
            `Le nom de l'article ne peut pas dépasser ${MAX_ARTICLE_NAME_LENGTH} caractères.`,
            400
        );
    }

    // Validation de la note.
    const rawNote = input.note;

    if (
        rawNote !== undefined &&
        rawNote !== null &&
        typeof rawNote !== "string"
    ) {
        throw createError(
            "La note doit être une chaîne de caractères.",
            400
        );
    }

    const note = typeof rawNote === "string"
        ? rawNote.trim()
        : "";

    if (note.length > MAX_NOTE_LENGTH) {
        throw createError(
            `La note ne peut pas dépasser ${MAX_NOTE_LENGTH} caractères.`,
            400
        );
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const manager = await getManager(managerId, client);

        // Verrouiller la demande et vérifier son département.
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

        // Vérifier le nombre actuel d'articles.
        const existingItems = await repository.findRequestItems(
            client,
            id
        );

        if (existingItems.length >= MAX_ITEMS) {
            throw createError(
                `Une demande ne peut pas contenir plus de ${MAX_ITEMS} articles.`,
                409
            );
        }

        // Vérifier que la catégorie est disponible
        // dans le département bénéficiaire.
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

        // Vérifier chaque bénéficiaire.
        for (const beneficiaryUserId of beneficiaryUserIds) {
            const beneficiary =
                await employeeRequestsRepository.findActiveBeneficiaryForDepartment(
                    client,
                    beneficiaryUserId,
                    beneficiaryDepartmentId
                );

            if (!beneficiary) {
                throw createError(
                    "Un bénéficiaire sélectionné est inactif ou n'appartient pas au département choisi.",
                    400
                );
            }
        }

        // Déterminer le nom final de l'article.
        const finalArticleName =
            articleName || category.name;

        if (!finalArticleName) {
            throw createError(
                "Impossible de déterminer le nom de l'article.",
                400
            );
        }

        // Créer l'article.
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

        // Enregistrer tous les bénéficiaires.
        await employeeRequestsRepository.createRequestItemBeneficiaries(
            client,
            createdItem.id,
            beneficiaryUserIds
        );

        // Actualiser la date de modification de la demande.
        await employeeRequestsRepository.refreshRequestSummary(
            client,
            id
        );

        // Informer l'employé propriétaire.
        await repository.createNotification(client, {
            userId: request.user_id,
            title: "Nouvel article ajouté à votre demande",
            message:
                `Un nouvel article a été ajouté à votre demande ${request.request_number} ` +
                "par le Manager.",
            type: "DEMANDE",
        });

        await client.query("COMMIT");

        return {
            ...createdItem,
            beneficiary_user_ids: beneficiaryUserIds,
        };

    } catch (error) {
        try {
            await client.query("ROLLBACK");
        } catch (rollbackError) {
            console.error(
                "[Manager Add Request Item] Erreur ROLLBACK :",
                rollbackError.message
            );
        }

        throw error;
    } finally {
        client.release();
    }
};


/* =========================================================
   CONSULTATION DES DÉPARTEMENTS, CATÉGORIES ET BÉNÉFICIAIRES
   ESPACE MANAGER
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


const getManagerQuotes = async (userId) => {
    const manager = await repository.findActiveManager(
        pool,
        userId
    );

    if (!manager) {
        const error = new Error(
            "Manager introuvable ou compte inactif."
        );
        error.statusCode = 403;
        throw error;
    }

    return repository.findManagerQuotes(
        pool,
        manager.department_id
    );
};



const getManagerQuoteAttachment = async (userId, attachmentId) => {
    const id = Number(attachmentId);

    console.log("\n========== MANAGER QUOTE ATTACHMENT ==========");
    console.log("User ID reçu :", userId);
    console.log("Attachment ID reçu :", attachmentId);

    if (!Number.isSafeInteger(id) || id <= 0) {
        throw createError(
            "Identifiant de pièce jointe invalide.",
            400
        );
    }

    const manager = await repository.findActiveManager(pool, userId);

    console.log("Manager trouvé :", manager);

    if (!manager) {
        throw createError(
            "Manager introuvable ou compte inactif.",
            403
        );
    }

    console.log("Département du manager :", manager.department_id);

    const attachment =
        await repository.findManagerQuoteAttachment(
            pool,
            id,
            manager.department_id
        );

    console.log("Pièce jointe trouvée :", Boolean(attachment));
    console.log("Données de la pièce jointe :", attachment);
    console.log("==============================================\n");

    if (!attachment) {
        throw createError(
            "Pièce jointe introuvable ou accès non autorisé.",
            404
        );
    }

    return attachment;
};


/* =========================================================
   DÉTAILS D'UN DEVIS
   ========================================================= */

const getManagerQuoteById = async (userId, rawQuoteId) => {
    const quoteId = toPositiveId(rawQuoteId, "Identifiant du devis");

    const manager = await repository.findActiveManager(pool, userId);

    if (!manager) {
        throw createError(
            "Manager introuvable ou compte inactif.",
            403
        );
    }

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
   ENREGISTREMENT DE LA SÉLECTION DU MANAGER

   - Conservation des IDs des sélections existantes.
   - Protection des articles envoyés.
   - Modification individuelle des articles.
   - Suppression uniquement des articles non verrouillés.
   - Transaction SQL.
   ========================================================= */
/* =========================================================
   ENREGISTREMENT DE LA SÉLECTION DU MANAGER

   Protection transactionnelle :
   - EN_COURS : article temporairement verrouillé.
   - ENVOYE   : article définitivement verrouillé.
   - ECHEC    : article modifiable à nouveau.

   Conservation des IDs :
   - UPDATE sur les sélections existantes.
   - INSERT uniquement pour les nouvelles sélections.
   - DELETE uniquement pour les sélections modifiables.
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

    const MAX_SELECTED_QUANTITY = 10000;
    const MAX_ITEMS = 50;

    /* =====================================================
       1. VALIDATION DU BODY
    ===================================================== */

    if (!body || !Array.isArray(body.items)) {
        throw createError(
            "Le champ items doit être un tableau.",
            400
        );
    }

    if (body.items.length > MAX_ITEMS) {
        throw createError(
            `La sélection ne peut pas contenir plus de ${MAX_ITEMS} articles.`,
            400
        );
    }

    /* =====================================================
       2. VALIDATION DES ARTICLES
    ===================================================== */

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

    if (
        new Set(requestedIds).size !== requestedIds.length
    ) {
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

    /* =====================================================
       3. OUVERTURE DE LA TRANSACTION
    ===================================================== */

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        /* =================================================
           4. VÉRIFIER LE MANAGER
        ================================================= */

        const manager = await getManager(
            managerId,
            client
        );

        /* =================================================
           5. RÉCUPÉRER LE DEVIS
        ================================================= */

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

        if (
            !quote.request_id ||
            !quote.supplier_id
        ) {
            throw createError(
                "Impossible de récupérer la demande ou le fournisseur associé au devis.",
                409
            );
        }

        /* =================================================
           6. VERROU TRANSACTIONNEL COMMUN

           Même clé que le Responsable Achat :

           purchase-order:requestId:supplierId

           Cela empêche une sauvegarde simultanée
           avec une prise en charge.
        ================================================= */

        await repository.acquirePurchaseOrderScopeLock(
            client,
            quote.request_id,
            quote.supplier_id
        );

        /* =================================================
           7. NOUVEAU BLOCAGE : PRISE EN CHARGE

           Vérification directement en base de données.

           Elle est effectuée APRÈS le verrou partagé
           et AVANT toute modification des sélections.

           Le blocage concerne :
           - Ajout d'un article
           - Modification d'une quantité
           - Suppression d'un article
           - Désélection de tous les articles
        ================================================= */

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
            const error = createError(
                "Impossible de modifier cette sélection : le fournisseur a déjà été pris en charge par le Responsable Achat. Les articles sélectionnés et leurs quantités sont désormais non modifiables.",
                409
            );

            error.code = "SELECTION_LOCKED";

            throw error;
        }

        /* =================================================
           8. RÉCUPÉRER LES SÉLECTIONS EXISTANTES

           Cette lecture intervient APRÈS le verrou.
        ================================================= */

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

        /* =================================================
           9. PROTECTION DES ARTICLES ENVOYÉS OU EN COURS
        ================================================= */

        for (const existing of existingSelections) {
            const extractedItemId = Number(
                existing.extracted_item_id
            );

            const isLocked =
                existing.is_locked === true;

            const isTemporarilyLocked =
                existing.is_temporarily_locked === true;

            if (!isLocked && !isTemporarilyLocked) {
                continue;
            }

            const requested = requestedItemsMap.get(
                extractedItemId
            );

            if (!requested) {
                throw createError(
                    isLocked
                        ? `L'article ${extractedItemId} a déjà été envoyé et ne peut plus être retiré de la sélection.`
                        : `L'article ${extractedItemId} est actuellement en cours d'envoi. Vous ne pouvez pas le retirer.`,
                    409
                );
            }

            const currentQuantity = Number(
                existing.selected_quantity
            );

            if (requested.quantity !== currentQuantity) {
                throw createError(
                    isLocked
                        ? `La quantité de l'article ${extractedItemId} ne peut plus être modifiée car son bon de commande a été envoyé.`
                        : `La quantité de l'article ${extractedItemId} ne peut pas être modifiée pendant son envoi.`,
                    409
                );
            }
        }

        /* =================================================
           10. IDENTIFIER LES ARTICLES À VALIDER
        ================================================= */

        const idsToValidate = items
            .filter((item) => {
                const existing = existingById.get(
                    item.extracted_item_id
                );

                if (!existing) {
                    return true;
                }

                const isLocked =
                    existing.is_locked === true;

                const isTemporarilyLocked =
                    existing.is_temporarily_locked === true;

                return !isLocked && !isTemporarilyLocked;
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

        /* =================================================
           11. MODIFIER OU AJOUTER LES SÉLECTIONS
        ================================================= */

        let insertedCount = 0;
        let updatedCount = 0;
        let unchangedCount = 0;
        let lockedCount = 0;

        for (const item of items) {
            const existing = existingById.get(
                item.extracted_item_id
            );

            /* ---------------------------------------------
               CAS 1 : SÉLECTION EXISTANTE
            --------------------------------------------- */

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

                const currentQuantity = Number(
                    existing.selected_quantity
                );

                if (currentQuantity === item.quantity) {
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

            /* ---------------------------------------------
               CAS 2 : NOUVELLE SÉLECTION
            --------------------------------------------- */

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

        /* =================================================
           12. SUPPRIMER LES SÉLECTIONS RETIRÉES
        ================================================= */

        const requestedSet = new Set(requestedIds);

        let deletedCount = 0;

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

        /* =================================================
           13. COMMIT
        ================================================= */

        await client.query("COMMIT");

        /* =================================================
           14. RÉPONSE
        ================================================= */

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
        try {
            await client.query("ROLLBACK");
        } catch (rollbackError) {
            console.error(
                "[Manager Quote Selection] Erreur ROLLBACK :",
                rollbackError.message
            );
        }

        throw error;

    } finally {
        client.release();
    }
};



/* =========================================================
   CONSULTATION GLOBALE DE TOUS LES DEVIS D'UNE DEMANDE

   - Une demande appartient au département du Manager.
   - Plusieurs fournisseurs peuvent être associés.
   - Tous les devis sont récupérés.
   - Chaque devis conserve ses articles extraits,
     ses pièces jointes et ses sélections.
   ========================================================= */

const getManagerQuotesByRequestId = async (
    userId,
    rawRequestId
) => {
    const managerId = toPositiveId(
        userId,
        "Utilisateur"
    );

    const requestId = toPositiveId(
        rawRequestId,
        "Identifiant de la demande"
    );

    // 1. Vérifier le Manager et son département.
    const manager = await getManager(
        managerId,
        pool
    );

    // 2. Vérifier que la demande appartient à son département.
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

    // 3. Récupérer tous les devis associés à cette demande.
    const quoteRows =
        await repository.findManagerQuoteIdsByRequestId(
            pool,
            requestId,
            manager.department_id
        );

    // 4. Charger les détails complets de chaque devis.
    const quotes = await Promise.all(
        quoteRows.map(async (row) => {
            return repository.findManagerQuoteById(
                pool,
                row.quote_id,
                manager.department_id
            );
        })
    );

    // 5. Retourner une structure globale.
    return {
        request: {
            ...request,
        },

        quotes: quotes.filter(Boolean),

        statistics: {
            total_quotes: quotes.length,

            total_suppliers: new Set(
                quotes.map((quote) => Number(quote.supplier_id))
            ).size,

            total_extracted_items: quotes.reduce(
                (total, quote) =>
                    total + (quote.extractedItems?.length || 0),
                0
            ),

            total_attachments: quotes.reduce(
                (total, quote) =>
                    total + (quote.attachments?.length || 0),
                0
            ),
        },
    };
};


/* =========================================================
   SUIVI DES BONS DE COMMANDE ET DES LIVRAISONS DU MANAGER

   - Vérifier que le Manager est actif.
   - Récupérer son département depuis la base de données.
   - Récupérer uniquement les réceptions de son département.
   ========================================================= */

const getManagerPurchaseOrderReceipts = async (userId) => {
    // 1. Vérifier le Manager et récupérer son département.
    const manager = await getManager(userId);

    // 2. Récupérer les fiches de réception du département.
    const receipts =
        await repository.findPurchaseOrderReceiptsByDepartment(
            pool,
            manager.department_id
        );

    // 3. Retourner les résultats.
    return receipts;
};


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
    getManagerQuotes,
    getManagerQuoteAttachment,
    saveManagerQuoteSelection,
    getManagerQuoteById,
    getManagerQuotesByRequestId,
    getManagerPurchaseOrderReceipts,
    addManagerRequestItem,
    getManagerDepartments,
    getManagerDepartmentCategories,
    getManagerDepartmentBeneficiaries,

};
