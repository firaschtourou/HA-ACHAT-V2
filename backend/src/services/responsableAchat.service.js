
"use strict";

const crypto = require("crypto");
const fs = require("fs/promises");

const pool = require("../config/database");

const repository = require("../repositories/responsableAchat.repository");
const quoteAiRepository = require("../repositories/quoteAi.repository");


const quoteAiService = require("./quoteAi.service");
const emailService = require("./email.service");
const emailDeliveryService = require("./emailDelivery.service");
const notificationsService = require("./notifications.service");

// =====================================================
// CONSTANTES
// =====================================================

const MAX_UPLOAD_FILES = 10;
const MAX_NOTIFICATION_MESSAGE_LENGTH = 2000;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const EMAIL_STATUS = Object.freeze({
    SENT: "ENVOYE",
    FAILED: "ECHEC",
    IN_PROGRESS: "EN_COURS",
});

const DELIVERY_STATUS = Object.freeze({
    UNCONFIRMED: "NON_CONFIRME",
    FAILED: "ECHEC",
});

// =====================================================
// GESTION DES ERREURS
// =====================================================

const createError = (message, statusCode = 500) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

const validatePositiveId = (value, label = "Identifiant") => {
    const parsed = Number(value);

    if (!Number.isSafeInteger(parsed) || parsed <= 0) {
        throw createError(`${label} invalide.`, 400);
    }

    return parsed;
};

const normalizeText = (value) => {
    if (typeof value !== "string") {
        return null;
    }

    return value.trim() || null;
};

const normalizeEmail = (value) =>
    String(value || "").trim().toLowerCase();

const normalizeMessageId = (value) =>
    String(value || "")
        .trim()
        .replace(/^<+|>+$/g, "")
        .toLowerCase();

const validateFiles = (files) => {
    if (!Array.isArray(files) || files.length === 0) {
        throw createError(
            "Veuillez sélectionner au moins un fichier.",
            400
        );
    }

    if (files.length > MAX_UPLOAD_FILES) {
        throw createError(
            `Vous pouvez envoyer au maximum ${MAX_UPLOAD_FILES} fichiers à la fois.`,
            400
        );
    }
};

// =====================================================
// NOTIFICATIONS
// =====================================================

/**
 * Envoie une notification sans interrompre l'opération métier.
 *
 * Les notifications sont créées après la validation de
 * l'opération métier lorsque le repository gère lui-même
 * sa transaction.
 */
const notifyUserSafely = async (
    userId,
    {
        title,
        message,
        type = "ACHAT",
    } = {}
) => {
    const recipientId = Number(userId);

    if (
        !Number.isSafeInteger(recipientId) ||
        recipientId <= 0 ||
        !normalizeText(title) ||
        !normalizeText(message)
    ) {
        return false;
    }

    try {
        await notificationsService.createNotification(pool, {
            userId: recipientId,
            title: normalizeText(title).slice(0, 200),
            message: normalizeText(message).slice(
                0,
                MAX_NOTIFICATION_MESSAGE_LENGTH
            ),
            type,
        });

        return true;
    } catch (error) {
        console.error("[Notifications] Échec de création :", {
            recipientId,
            title,
            message: error.message,
        });

        return false;
    }
};

/**
 * Récupère les informations nécessaires à la notification
 * d'une demande : Manager et employé demandeur.
 *
 * Cette méthode doit être exportée par le repository.
 */
const getRequestNotificationContextSafely = async (requestId) => {
    const parsedRequestId = Number(requestId);

    if (
        !Number.isSafeInteger(parsedRequestId) ||
        parsedRequestId <= 0
    ) {
        return null;
    }

    if (
        typeof repository.getRequestNotificationContext !== "function"
    ) {
        console.error(
            "[Notifications] repository.getRequestNotificationContext est absent."
        );

        return null;
    }

    try {
        return await repository.getRequestNotificationContext(
            parsedRequestId
        );
    } catch (error) {
        console.error(
            "[Notifications] Impossible de récupérer le contexte de la demande :",
            {
                requestId: parsedRequestId,
                message: error.message,
            }
        );

        return null;
    }
};

/**
 * Notifie le Manager associé à une demande.
 */
const notifyRequestManagerSafely = async (
    requestId,
    {
        title,
        message,
        type = "ACHAT",
    }
) => {
    try {
        const context =
            await repository.getRequestNotificationContext(requestId);

        if (!context?.manager_id) {
            console.warn(
                "[ResponsableAchatService] Aucun Manager actif trouvé pour la demande :",
                requestId
            );

            return false;
        }

        await notificationsService.createNotification(
            pool,
            {
                userId: context.manager_id,
                title,
                message,
                type,
            }
        );

        return true;
    } catch (error) {
        console.error(
            "[ResponsableAchatService] Échec de notification du Manager :",
            error.message
        );

        return false;
    }
};

/**
 * Notifie le Manager et l'employé demandeur.
 */
const notifyManagerAndEmployeeSafely = async (
    requestId,
    {
        managerNotification,
        employeeNotification,
    } = {}
) => {
    const context =
        await getRequestNotificationContextSafely(requestId);

    if (!context) {
        console.warn(
            "[Notifications] Contexte introuvable pour la demande.",
            { requestId }
        );

        return {
            managerNotified: false,
            employeeNotified: false,
        };
    }

    const [managerNotified, employeeNotified] =
        await Promise.all([
            managerNotification
                ? notifyUserSafely(
                    context.manager_id,
                    managerNotification
                )
                : Promise.resolve(false),

            employeeNotification
                ? notifyUserSafely(
                    context.employee_id,
                    employeeNotification
                )
                : Promise.resolve(false),
        ]);

    return {
        managerNotified,
        employeeNotified,
    };
};

// =====================================================
// TABLEAU DE BORD
// =====================================================

const getDashboard = async () => {
    return repository.getDashboard();
};

// =====================================================
// DEMANDES
// =====================================================

const getApprovedRequests = async () => {
    return repository.getApprovedRequests();
};

const getRequestDetails = async (requestId) => {
    const parsedId = validatePositiveId(
        requestId,
        "Identifiant de demande"
    );

    const request = await repository.getRequestDetails(parsedId);

    if (!request) {
        throw createError("Demande introuvable.", 404);
    }

    if (request.status !== "APPROUVEE") {
        throw createError(
            "Cette demande n'est pas disponible dans la liste des demandes approuvées.",
            409
        );
    }

    return request;
};

const getRequestsForQuotes = async () => {
    return repository.getRequestsForQuotes();
};

// =====================================================
// FOURNISSEURS
// =====================================================

const getActiveSuppliers = async () => {
    return repository.getActiveSuppliers();
};

/**
 * Récupère les fournisseurs actifs compatibles avec
 * les catégories des articles d'une demande.
 */
const getActiveSuppliersForRequest = async (requestId) => {
    const parsedRequestId = validatePositiveId(
        requestId,
        "Identifiant de demande"
    );

    const request = await repository.getRequestDetails(
        parsedRequestId
    );

    if (!request) {
        throw createError("Demande introuvable.", 404);
    }

    return repository.getActiveSuppliersForRequest(
        parsedRequestId
    );
};

// =====================================================
// CONSULTATIONS
// =====================================================

const getConsultations = async () => {
    return repository.getConsultations();
};

const getConsultationDetails = async (consultationId) => {
    const parsedId = validatePositiveId(
        consultationId,
        "Identifiant de consultation"
    );

    const consultation = await repository.getConsultationDetails(
        parsedId
    );

    if (!consultation) {
        throw createError("Consultation introuvable.", 404);
    }

    return consultation;
};

/**
 * Création d'une consultation.
 */
const createConsultation = async (data, userId) => {
    if (
        !data ||
        !Array.isArray(data.supplierIds) ||
        data.supplierIds.length === 0
    ) {
        throw createError(
            "Veuillez sélectionner au moins un fournisseur.",
            400
        );
    }

    const requestId = validatePositiveId(
        data.requestId,
        "Identifiant de demande"
    );

    const supplierIds = [
        ...new Set(
            data.supplierIds.map((id) =>
                validatePositiveId(
                    id,
                    "Identifiant de fournisseur"
                )
            )
        ),
    ];

    const createdBy = userId
        ? validatePositiveId(userId, "Identifiant utilisateur")
        : null;

    const consultationNumber =
        `CONS-${new Date().getFullYear()}-${crypto
            .randomBytes(4)
            .toString("hex")
            .toUpperCase()}`;

    try {
        return await repository.createConsultation({
            requestId,
            supplierIds,
            consultationNumber,
            createdBy,
            notes: normalizeText(data.notes),
        });
    } catch (error) {
        if (error.code === "23503") {
            throw createError(
                "La demande, l'utilisateur ou un fournisseur référencé n'existe plus.",
                400
            );
        }

        throw error;
    }
};

// =====================================================
// DEVIS DES FOURNISSEURS
// =====================================================

const createQuote = async (consultationId, data, userId) => {
    const parsedConsultationId = validatePositiveId(
        consultationId,
        "Identifiant de consultation"
    );

    const consultation = await repository.getConsultationDetails(
        parsedConsultationId
    );

    if (!consultation) {
        throw createError("Consultation introuvable.", 404);
    }

    if (!data || !Array.isArray(data.items) || data.items.length === 0) {
        throw createError(
            "Un devis doit contenir au moins un article.",
            400
        );
    }

    const items = data.items.map((item) => {
        const quantity = Number(item.quantity);
        const unitPrice = Number(item.unitPrice);

        if (
            !Number.isFinite(quantity) ||
            quantity <= 0 ||
            !Number.isFinite(unitPrice) ||
            unitPrice < 0
        ) {
            throw createError(
                "La quantité ou le prix d'un article est invalide.",
                400
            );
        }

        return {
            requestItemId: validatePositiveId(
                item.requestItemId,
                "Identifiant d'article"
            ),
            quantity,
            unitPrice,
            notes: normalizeText(item.notes),
        };
    });

    return repository.createQuote({
        consultationId: parsedConsultationId,
        consultationSupplierId: validatePositiveId(
            data.consultationSupplierId,
            "Identifiant du fournisseur associé"
        ),
        quoteNumber: normalizeText(data.quoteNumber),
        quoteDate: data.quoteDate || null,
        validUntil: data.validUntil || null,
        currency: String(data.currency || "TND")
            .trim()
            .toUpperCase(),
        notes: normalizeText(data.notes),
        createdBy: userId
            ? validatePositiveId(userId, "Identifiant utilisateur")
            : null,
        items,
    });
};

const getQuotes = async (consultationId) => {
    const parsedId = validatePositiveId(
        consultationId,
        "Identifiant de consultation"
    );

    const consultation = await repository.getConsultationDetails(
        parsedId
    );

    if (!consultation) {
        throw createError("Consultation introuvable.", 404);
    }

    return repository.getQuotes(parsedId);
};

const getQuoteComparison = async (consultationId) => {
    const parsedId = validatePositiveId(
        consultationId,
        "Identifiant de consultation"
    );

    const consultation = await repository.getConsultationDetails(
        parsedId
    );

    if (!consultation) {
        throw createError("Consultation introuvable.", 404);
    }

    return repository.getQuoteComparison(parsedId);
};

// =====================================================
// PIÈCES JOINTES DES DEVIS
// =====================================================

const uploadQuoteAttachments = async (
    consultationId,
    quoteId,
    files,
    userId
) => {
    const parsedConsultationId = validatePositiveId(
        consultationId,
        "Identifiant de consultation"
    );

    const parsedQuoteId = validatePositiveId(
        quoteId,
        "Identifiant de devis"
    );

    validateFiles(files);

    let uploadedAttachments;

    try {
        uploadedAttachments =
            await repository.uploadQuoteAttachments({
                consultationId: parsedConsultationId,
                quoteId: parsedQuoteId,
                files,
                uploadedBy: userId
                    ? validatePositiveId(
                        userId,
                        "Identifiant utilisateur"
                    )
                    : null,
            });
    } catch (error) {
        if (error.code === "23503") {
            throw createError(
                "Le devis ou l'utilisateur référencé n'existe plus.",
                400
            );
        }

        throw error;
    }

    // Notification uniquement après confirmation de l'enregistrement.
    const attachmentCount = Array.isArray(uploadedAttachments)
        ? uploadedAttachments.length
        : 0;

    if (attachmentCount > 0) {
        try {
            const consultation =
                await repository.getConsultationEmailContext(
                    parsedConsultationId
                );

            if (consultation?.request_id) {
                await notifyRequestManagerSafely(
                    consultation.request_id,
                    {
                        title: "Nouveau devis fournisseur reçu",
                        message:
                            `${attachmentCount} pièce(s) jointe(s) ont été ajoutées au devis de la consultation ${consultation.consultation_number || parsedConsultationId}.`,
                        type: "ACHAT",
                    }
                );
            }
        } catch (error) {
            console.error(
                "[Notifications] Erreur après ajout des pièces jointes :",
                error.message
            );
        }
    }

    return uploadedAttachments;
};

// =====================================================
// EXTRACTION IA DES DEVIS
// =====================================================

/**
 * Traite les pièces jointes individuellement.
 *
 * Une erreur IA ne doit jamais annuler le dépôt
 * d'un devis déjà enregistré en base.
 */
const processQuoteAttachmentsWithAI = async (attachments) => {
    const results = [];

    for (const attachment of attachments || []) {
        let extractionId = null;

        try {
            if (!attachment?.id) {
                throw new Error(
                    "Identifiant de pièce jointe manquant."
                );
            }

            const extractionRecord =
                await quoteAiRepository.createExtractionRecord(
                    attachment.id
                );

            extractionId =
                extractionRecord?.id ??
                extractionRecord?.extractionId ??
                null;

            if (!extractionId) {
                throw new Error(
                    "Impossible de récupérer l'identifiant de l'extraction IA."
                );
            }

            const extractedData =
                await quoteAiService.extractAttachment(attachment);

            const savedResult =
                await quoteAiRepository.saveExtractionResult(
                    extractionId,
                    extractedData
                );

            results.push({
                attachmentId: attachment.id,
                extractionId,
                status: savedResult?.status || "NEEDS_REVIEW",
                itemsCount: savedResult?.itemsCount ?? 0,
                warnings: Array.isArray(savedResult?.warnings)
                    ? savedResult.warnings
                    : [],
                error: null,
            });
        } catch (error) {
            const errorMessage =
                error?.message ||
                "Erreur inconnue pendant l'extraction IA.";

            if (extractionId) {
                try {
                    await quoteAiRepository.markExtractionFailed(
                        extractionId,
                        errorMessage
                    );
                } catch (databaseError) {
                    console.error(
                        `[Quote AI] Impossible de marquer l'extraction ${extractionId} comme échouée :`,
                        databaseError.message
                    );
                }
            }

            console.error(
                `[Quote AI] Échec pour la pièce jointe ${attachment?.id ?? "inconnue"} :`,
                errorMessage
            );

            results.push({
                attachmentId: attachment?.id ?? null,
                extractionId,
                status: "FAILED",
                itemsCount: 0,
                warnings: [],
                error: errorMessage,
            });
        }
    }

    return results;
};

/**
 * Réception du devis d'un fournisseur et lancement de l'IA.
 */
const receiveSupplierQuote = async (
    consultationId,
    consultationSupplierId,
    files,
    userId
) => {
    const parsedConsultationId = validatePositiveId(
        consultationId,
        "Identifiant de consultation"
    );

    const parsedAssociationId = validatePositiveId(
        consultationSupplierId,
        "Identifiant du fournisseur"
    );

    validateFiles(files);

    const quoteNumber =
        `DOC-${Date.now()}-${crypto
            .randomBytes(3)
            .toString("hex")
            .toUpperCase()}`;

    let result;

    // ÉTAPE 1 : enregistrement du devis.
    try {
        result = await repository.receiveSupplierQuote({
            consultationId: parsedConsultationId,
            consultationSupplierId: parsedAssociationId,
            files,
            quoteNumber,
            uploadedBy: userId
                ? validatePositiveId(userId, "Identifiant utilisateur")
                : null,
        });
    } catch (error) {
        // Supprimer les fichiers si l'enregistrement échoue.
        await Promise.allSettled(
            files.map(async (file) => {
                if (!file?.path) return;

                try {
                    await fs.unlink(file.path);
                } catch (cleanupError) {
                    if (cleanupError.code !== "ENOENT") {
                        console.error(
                            "[Quote Upload] Erreur de suppression :",
                            cleanupError.message
                        );
                    }
                }
            })
        );

        throw error;
    }

    // ÉTAPE 2 : notification après validation du dépôt.
    if (result?.requestId) {
        await notifyRequestManagerSafely(result.requestId, {
            title: "Nouveau devis fournisseur reçu",
            message:
                `Un fournisseur vient de transmettre un devis pour la demande ${result.requestId}. Le devis est disponible pour vérification.`,
            type: "ACHAT",
        });
    }

    // ÉTAPE 3 : extraction IA après l'enregistrement définitif.
    const aiExtractions = await processQuoteAttachmentsWithAI(
        result?.attachments || []
    );

    return {
        ...result,
        aiExtractions,
        aiSummary: {
            total: aiExtractions.length,
            extracted: aiExtractions.filter(
                (item) =>
                    item.status === "EXTRACTED" ||
                    item.status === "NEEDS_REVIEW"
            ).length,
            failed: aiExtractions.filter(
                (item) => item.status === "FAILED"
            ).length,
            requiresReview: aiExtractions.filter(
                (item) => item.status === "NEEDS_REVIEW"
            ).length,
        },
    };
};

// =====================================================
// EXTRACTIONS IA : CONSULTATION ET VALIDATION
// =====================================================

const getQuoteExtractions = async (quoteId) => {
    const parsedQuoteId = validatePositiveId(
        quoteId,
        "Identifiant de devis"
    );

    return quoteAiRepository.getExtractionsByQuote(
        parsedQuoteId
    );
};

const updateQuoteExtractionReview = async (
    extractionId,
    payload
) => {
    const parsedExtractionId = validatePositiveId(
        extractionId,
        "Identifiant d'extraction"
    );

    if (
        !payload ||
        typeof payload !== "object" ||
        Array.isArray(payload)
    ) {
        throw createError(
            "Les données de correction sont invalides.",
            400
        );
    }

    return quoteAiRepository.updateExtractionReview(
        parsedExtractionId,
        payload
    );
};

const confirmQuoteExtraction = async (
    extractionId,
    userId
) => {
    const parsedExtractionId = validatePositiveId(
        extractionId,
        "Identifiant d'extraction"
    );

    const parsedUserId = validatePositiveId(
        userId,
        "Identifiant utilisateur"
    );

    return quoteAiRepository.confirmExtraction(
        parsedExtractionId,
        parsedUserId
    );
};

// =====================================================
// ARTICLES SÉLECTIONNÉS PAR LE MANAGER
// =====================================================

const getSelectedArticles = async () => {
    return repository.getSelectedArticles();
};

// =====================================================
// EMAILS DES CONSULTATIONS
// =====================================================

/**
 * Envoie les demandes de devis aux fournisseurs.
 *
 * - Les emails déjà acceptés par SMTP ne sont pas renvoyés.
 * - Les tentatives en cours sont ignorées.
 * - Les échecs peuvent être réessayés.
 * - Aucun email de bon de commande n'est envoyé ici.
 */
const sendConsultationEmails = async (consultationId) => {
    const parsedId = validatePositiveId(
        consultationId,
        "Identifiant de consultation"
    );

    const consultation =
        await repository.getConsultationEmailContext(parsedId);

    if (!consultation) {
        throw createError("Consultation introuvable.", 404);
    }

    const consultationStatus = String(
        consultation.consultation_status || ""
    ).trim().toUpperCase();

    if (["TERMINEE", "ANNULEE"].includes(consultationStatus)) {
        throw createError(
            "Impossible d'envoyer des emails pour une consultation terminée ou annulée.",
            409
        );
    }

    if (
        !Array.isArray(consultation.items) ||
        consultation.items.length === 0
    ) {
        throw createError(
            "Cette consultation ne contient aucun article à envoyer.",
            409
        );
    }

    const suppliers =
        await repository.getConsultationEmailSuppliers(parsedId);

    if (!Array.isArray(suppliers) || suppliers.length === 0) {
        throw createError(
            "Aucun fournisseur n'est associé à cette consultation.",
            409
        );
    }

    const results = [];

    let sent = 0;
    let failed = 0;
    let skipped = 0;

    for (const supplier of suppliers) {
        const associationId = Number(
            supplier.consultation_supplier_id
        );

        const supplierName =
            supplier.supplier_name || "Fournisseur sans nom";

        const supplierEmail = normalizeEmail(supplier.email_to);

        const emailStatus = String(
            supplier.email_status || ""
        ).trim().toUpperCase();

        if (
            !Number.isSafeInteger(associationId) ||
            associationId <= 0
        ) {
            failed++;

            results.push({
                consultationSupplierId:
                    supplier.consultation_supplier_id,
                supplierName,
                email: supplierEmail,
                status: "ECHEC",
                message: "Identifiant d'association fournisseur invalide.",
            });

            continue;
        }

        if (!EMAIL_REGEX.test(supplierEmail)) {
            failed++;

            results.push({
                consultationSupplierId: associationId,
                supplierName,
                email: supplierEmail,
                status: "ECHEC",
                message: "Adresse email invalide.",
            });

            continue;
        }

        // Ne pas renvoyer un email déjà accepté par SMTP.
        if (emailStatus === EMAIL_STATUS.SENT) {
            skipped++;

            results.push({
                consultationSupplierId: associationId,
                supplierName,
                email: supplierEmail,
                status: EMAIL_STATUS.SENT,
                deliveryStatus:
                    supplier.delivery_status ||
                    DELIVERY_STATUS.UNCONFIRMED,
                messageId: supplier.message_id || null,
                skipped: true,
                message: "Email déjà accepté par le serveur SMTP.",
            });

            continue;
        }

        let attempt;

        try {
            attempt = await repository.startSupplierEmailAttempt(
                parsedId,
                associationId
            );
        } catch (error) {
            console.error(
                "[Supplier Email] Erreur de réservation :",
                error.message
            );

            failed++;

            results.push({
                consultationSupplierId: associationId,
                supplierName,
                email: supplierEmail,
                status: "ECHEC",
                message: "Impossible de réserver la tentative d'envoi.",
            });

            continue;
        }

        if (!attempt) {
            skipped++;

            results.push({
                consultationSupplierId: associationId,
                supplierName,
                email: supplierEmail,
                status: emailStatus || EMAIL_STATUS.IN_PROGRESS,
                skipped: true,
                message:
                    "Une tentative est déjà en cours ou a été traitée.",
            });

            continue;
        }

        let smtpAccepted = false;
        let smtpMessageId = null;

        try {
            const mailInfo =
                await emailService.sendSupplierConsultationEmail({
                    email: attempt.email_to,
                    supplierName,
                    consultationNumber:
                        consultation.consultation_number,
                    requestNumber: consultation.request_number,
                    requestTitle: consultation.request_title,
                    requestDescription:
                        consultation.request_description,
                    items: consultation.items,
                });

            const accepted = (mailInfo?.accepted || []).map(
                (value) => normalizeEmail(value)
            );

            const rejected = (mailInfo?.rejected || []).map(
                (value) => normalizeEmail(value)
            );

            const targetEmail = normalizeEmail(attempt.email_to);

            smtpMessageId = normalizeText(mailInfo?.messageId);

            console.log("[CONSULTATION EMAIL] Résultat Nodemailer", {
                consultationId: parsedId,
                consultationSupplierId: associationId,
                expectedEmail: targetEmail,
                messageId: smtpMessageId,
                accepted,
                rejected,
                response: mailInfo?.response || null,
            });

            if (
                rejected.includes(targetEmail) ||
                !accepted.includes(targetEmail)
            ) {
                throw new Error(
                    rejected.includes(targetEmail)
                        ? `Le serveur SMTP a rejeté ${targetEmail}.`
                        : `Le serveur SMTP n'a pas confirmé l'acceptation de ${targetEmail}.`
                );
            }

            // SMTP a accepté l'email.
            smtpAccepted = true;

            if (!smtpMessageId) {
                console.warn(
                    "[CONSULTATION EMAIL] Message-ID absent malgré l'acceptation SMTP.",
                    {
                        consultationId: parsedId,
                        consultationSupplierId: associationId,
                        email: targetEmail,
                    }
                );
            }

            const updated =
                await repository.finishSupplierEmailAttempt(
                    parsedId,
                    associationId,
                    true,
                    null,
                    smtpMessageId
                );

            if (!updated || !updated.message_id) {
                failed++;

                results.push({
                    consultationSupplierId: associationId,
                    supplierName,
                    email: targetEmail,
                    status: "A_VERIFIER",
                    deliveryStatus: DELIVERY_STATUS.UNCONFIRMED,
                    messageId: smtpMessageId,
                    message:
                        "Email accepté par SMTP, mais enregistrement du Message-ID non confirmé en base. Vérification nécessaire avant tout nouvel envoi.",
                });

                continue;
            }

            sent++;

            results.push({
                consultationSupplierId: associationId,
                supplierName,
                email: targetEmail,
                status: EMAIL_STATUS.SENT,
                deliveryStatus: DELIVERY_STATUS.UNCONFIRMED,
                messageId: updated.message_id,
                message: "Email accepté par le serveur SMTP.",
            });
        } catch (error) {
            const errorMessage =
                error?.message ||
                "Erreur inconnue lors de l'envoi de l'email.";

            console.error(
                `[Supplier Email] Échec pour ${supplierName} (${supplierEmail}) :`,
                errorMessage
            );

            // Si SMTP a accepté le message, ne pas enregistrer
            // une erreur qui autoriserait un nouvel envoi automatique.
            if (!smtpAccepted) {
                try {
                    await repository.finishSupplierEmailAttempt(
                        parsedId,
                        associationId,
                        false,
                        errorMessage
                    );
                } catch (databaseError) {
                    console.error(
                        "[Supplier Email] Impossible d'enregistrer l'échec :",
                        databaseError.message
                    );
                }
            }

            failed++;

            results.push({
                consultationSupplierId: associationId,
                supplierName,
                email: supplierEmail,
                status: smtpAccepted ? "A_VERIFIER" : "ECHEC",
                deliveryStatus: smtpAccepted
                    ? DELIVERY_STATUS.UNCONFIRMED
                    : DELIVERY_STATUS.FAILED,
                messageId: smtpMessageId,
                message: errorMessage,
            });
        }
    }

    // Notification seulement si au moins un email a été
    // accepté par SMTP et correctement enregistré en base.
    if (sent > 0 && consultation.request_id) {
        await notifyRequestManagerSafely(consultation.request_id, {
            title: "Consultations fournisseurs envoyées",
            message:
                `${sent} email(s) de demande de devis ont été acceptés par le serveur SMTP pour la consultation ${consultation.consultation_number}.`,
            type: "ACHAT",
        });
    }

    return {
        consultationId: parsedId,
        consultationNumber: consultation.consultation_number,
        summary: {
            total: suppliers.length,
            sent,
            failed,
            skipped,
        },
        results,
    };
};

// =====================================================
// VÉRIFICATION DE LIVRAISON DES EMAILS
// =====================================================

/**
 * Vérifie les notifications de rejet Gmail.
 *
 * L'acceptation SMTP ne garantit pas la livraison.
 * Un email sans notification de rejet reste NON_CONFIRME.
 */
const checkConsultationEmailDelivery = async (consultationId) => {
    const parsedId = validatePositiveId(
        consultationId,
        "Identifiant de consultation"
    );

    const consultation =
        await repository.getConsultationEmailContext(parsedId);

    if (!consultation) {
        throw createError("Consultation introuvable.", 404);
    }

    const suppliers =
        await repository.getConsultationEmailSuppliers(parsedId);

    if (!Array.isArray(suppliers) || suppliers.length === 0) {
        return {
            consultationId: parsedId,
            summary: {
                suppliers: 0,
                bouncesScanned: 0,
                matched: 0,
                updated: 0,
                checked: 0,
                unchanged: 0,
                errors: 0,
            },
            results: [],
            message: "Aucun fournisseur associé à cette consultation.",
        };
    }

    const scan = await emailDeliveryService.checkBounces({
        sinceDays: 30,
    });

    const bounces = Array.isArray(scan?.bounces)
        ? scan.bounces
        : [];

    const results = [];

    let matched = 0;
    let updated = 0;
    let checked = 0;
    let unchanged = 0;
    let errors = 0;

    const bounceAssociationIds = new Set();

    // Indexation pour éviter un find() répété sur tous les fournisseurs.
    const supplierIndex = new Map();

    for (const supplier of suppliers) {
        const status = String(supplier.email_status || "")
            .trim()
            .toUpperCase();

        if (status !== EMAIL_STATUS.SENT) {
            continue;
        }

        const key = [
            normalizeMessageId(supplier.message_id),
            normalizeEmail(supplier.email_to),
        ].join("|");

        if (key !== "|") {
            supplierIndex.set(key, supplier);
        }
    }

    // Traiter les notifications de rejet.
    for (const bounce of bounces) {
        const bounceMessageId = normalizeMessageId(
            bounce.normalizedOriginalMessageId ||
            bounce.originalMessageId
        );

        const bounceEmail = normalizeEmail(bounce.recipient);

        if (!bounceMessageId || !bounceEmail) {
            continue;
        }

        const supplier = supplierIndex.get(
            `${bounceMessageId}|${bounceEmail}`
        );

        if (!supplier) {
            continue;
        }

        const associationId = Number(
            supplier.consultation_supplier_id
        );

        if (
            !Number.isSafeInteger(associationId) ||
            associationId <= 0
        ) {
            errors++;

            results.push({
                consultationSupplierId:
                    supplier.consultation_supplier_id,
                email: bounceEmail,
                status: "ERREUR",
                message: "Identifiant d'association invalide.",
            });

            continue;
        }

        matched++;
        bounceAssociationIds.add(associationId);

        const diagnosticParts = [
            bounce.statusCode
                ? `Code SMTP : ${bounce.statusCode}`
                : null,
            bounce.diagnostic || null,
            bounce.subject
                ? `Notification : ${bounce.subject}`
                : null,
        ].filter(Boolean);

        const deliveryError = diagnosticParts.length
            ? diagnosticParts.join(" — ").slice(0, 2000)
            : "Une notification de non-livraison a été détectée.";

        try {
            const changed =
                await repository.updateSupplierDeliveryStatus({
                    messageId: bounce.originalMessageId,
                    recipientEmail: bounceEmail,
                    deliveryStatus: DELIVERY_STATUS.FAILED,
                    errorMessage: deliveryError,
                });

            if (changed) {
                updated++;

                results.push({
                    consultationSupplierId: associationId,
                    supplierName:
                        supplier.supplier_name ||
                        "Fournisseur sans nom",
                    email: bounceEmail,
                    status: EMAIL_STATUS.SENT,
                    deliveryStatus: DELIVERY_STATUS.FAILED,
                    deliveryCheckedAt:
                        changed.delivery_checked_at || null,
                    messageId: supplier.message_id,
                    diagnostic: deliveryError,
                    receivedAt: bounce.receivedAt || null,
                    message: "Échec de livraison détecté.",
                });
            } else {
                unchanged++;

                results.push({
                    consultationSupplierId: associationId,
                    supplierName:
                        supplier.supplier_name ||
                        "Fournisseur sans nom",
                    email: bounceEmail,
                    deliveryStatus: DELIVERY_STATUS.FAILED,
                    message:
                        "Aucune nouvelle modification nécessaire.",
                });
            }
        } catch (error) {
            errors++;

            console.error(
                `[Email Delivery] Erreur pour l'association ${associationId}:`,
                error.message
            );

            results.push({
                consultationSupplierId: associationId,
                email: bounceEmail,
                deliveryStatus: DELIVERY_STATUS.UNCONFIRMED,
                message: "Impossible d'enregistrer le rejet en base.",
            });
        }
    }

    // Enregistrer les vérifications sans bounce.
    for (const supplier of suppliers) {
        const emailStatus = String(
            supplier.email_status || ""
        ).trim().toUpperCase();

        const deliveryStatus = String(
            supplier.delivery_status ||
            DELIVERY_STATUS.UNCONFIRMED
        ).trim().toUpperCase();

        const associationId = Number(
            supplier.consultation_supplier_id
        );

        const messageId = normalizeMessageId(
            supplier.message_id
        );

        if (
            emailStatus !== EMAIL_STATUS.SENT ||
            deliveryStatus !== DELIVERY_STATUS.UNCONFIRMED ||
            !messageId ||
            !Number.isSafeInteger(associationId) ||
            associationId <= 0 ||
            bounceAssociationIds.has(associationId)
        ) {
            continue;
        }

        try {
            const verification =
                await repository.markSupplierDeliveryChecked(
                    parsedId,
                    associationId
                );

            if (verification) {
                checked++;

                results.push({
                    consultationSupplierId: associationId,
                    supplierName:
                        supplier.supplier_name ||
                        "Fournisseur sans nom",
                    email: supplier.email_to,
                    status: EMAIL_STATUS.SENT,
                    deliveryStatus: DELIVERY_STATUS.UNCONFIRMED,
                    deliveryCheckedAt:
                        verification.delivery_checked_at || null,
                    messageId: supplier.message_id,
                    message:
                        "Vérification effectuée. Aucun rejet détecté, mais la livraison n'est pas confirmée.",
                });
            } else {
                unchanged++;
            }
        } catch (error) {
            errors++;

            console.error(
                `[Email Delivery] Erreur de vérification pour l'association ${associationId}:`,
                error.message
            );

            results.push({
                consultationSupplierId: associationId,
                email: supplier.email_to,
                deliveryStatus: DELIVERY_STATUS.UNCONFIRMED,
                message:
                    "Impossible d'enregistrer la date de vérification.",
            });
        }
    }

    return {
        consultationId: parsedId,
        consultationNumber: consultation.consultation_number,
        mailbox: scan.mailbox || null,
        summary: {
            suppliers: suppliers.length,
            bouncesScanned: scan.bounceCount ?? bounces.length,
            matched,
            updated,
            checked,
            unchanged,
            errors,
        },
        results,
        message:
            updated > 0
                ? `${updated} échec(s) de livraison détecté(s).`
                : checked > 0
                    ? `${checked} email(s) vérifié(s). Aucun rejet détecté.`
                    : "Vérification terminée. Aucun nouveau changement détecté.",
    };
};

// =====================================================
// PRISE EN CHARGE DES ARTICLES SÉLECTIONNÉS
// =====================================================

/**
 * Confirme la prise en charge des articles sélectionnés
 * par le Manager.
 *
 * Cette opération :
 * - Enregistre la prise en charge dans PostgreSQL.
 * - Enregistre le Responsable Achat qui confirme.
 * - Initialise les lignes de réception.
 * - N'envoie aucun bon de commande par email.
 *
 * Le bon de commande est créé et envoyé en dehors de HA.
 */
const confirmSelectedArticlesHandling = async (
    requestId,
    supplierId,
    userId
) => {
    const parsedRequestId = validatePositiveId(
        requestId,
        "Identifiant de demande"
    );

    const parsedSupplierId = validatePositiveId(
        supplierId,
        "Identifiant de fournisseur"
    );

    const parsedUserId = validatePositiveId(
        userId,
        "Identifiant du Responsable Achat"
    );

    try {
        const result =
            await repository.confirmSelectedArticlesHandling({
                requestId: parsedRequestId,
                supplierId: parsedSupplierId,
                confirmedBy: parsedUserId,
            });

        if (!result) {
            throw createError(
                "La prise en charge n'a pas pu être enregistrée.",
                500
            );
        }

        return result;
    } catch (error) {
        if (error.statusCode) {
            throw error;
        }

        if (error.code === "23503") {
            throw createError(
                "La demande, le fournisseur ou le Responsable Achat référencé n'existe plus.",
                400
            );
        }

        console.error(
            "[Purchase Order Handling] Erreur de confirmation :",
            {
                requestId: parsedRequestId,
                supplierId: parsedSupplierId,
                userId: parsedUserId,
                message: error.message,
                code: error.code,
            }
        );

        throw error;
    }
};

// =====================================================
// RÉCEPTIONS DES ARTICLES
// =====================================================

/**
 * Récupère les articles pris en charge à réceptionner.
 *
 * requestId : filtre facultatif par demande.
 * employeeId : filtre facultatif par employé.
 */
const getPurchaseOrderReceiptItems = async ({
    requestId = null,
    employeeId = null,
} = {}) => {
    const parsedRequestId =
        requestId === null || requestId === undefined
            ? null
            : validatePositiveId(
                requestId,
                "Identifiant de demande"
            );

    const parsedEmployeeId =
        employeeId === null || employeeId === undefined
            ? null
            : validatePositiveId(
                employeeId,
                "Identifiant d'employé"
            );

    return repository.getPurchaseOrderReceiptItems({
        requestId: parsedRequestId,
        employeeId: parsedEmployeeId,
    });
};

/**
 * Enregistre une réception partielle ou totale.
 *
 * quantityReceived représente la quantité reçue pendant
 * cette opération, pas la quantité cumulée.
 */
const receivePurchaseOrderItem = async ({
    receiptId,
    quantityReceived,
    note = null,
    receivedBy,
}) => {
    const parsedReceiptId = validatePositiveId(
        receiptId,
        "Identifiant de réception"
    );

    const parsedQuantity = Number(quantityReceived);

    const parsedUserId = validatePositiveId(
        receivedBy,
        "Identifiant utilisateur"
    );

    if (
        !Number.isSafeInteger(parsedQuantity) ||
        parsedQuantity <= 0
    ) {
        throw createError(
            "La quantité reçue doit être un nombre entier supérieur à zéro.",
            400
        );
    }

    if (note !== null && typeof note !== "string") {
        throw createError(
            "La note doit être un texte valide.",
            400
        );
    }

    let result;

    try {
        result = await repository.receivePurchaseOrderItem({
            receiptId: parsedReceiptId,
            quantityReceived: parsedQuantity,
            note: normalizeText(note),
            receivedBy: parsedUserId,
        });
    } catch (error) {
        if (error.statusCode) {
            throw error;
        }

        if (error.code === "23503") {
            throw createError(
                "La réception ou l'utilisateur référencé est introuvable.",
                400
            );
        }

        throw error;
    }

    // La réception est déjà enregistrée en base.
    // Les notifications sont indépendantes de cette opération.
    const requestId =
        result?.requestId ??
        result?.receipt?.request_id ??
        null;

    if (requestId) {
        const articleName =
            result?.articleName ||
            result?.receipt?.article_name ||
            "un article";

        const quantity = parsedQuantity;

        await notifyManagerAndEmployeeSafely(requestId, {
            managerNotification: {
                title: "Réception d'article enregistrée",
                message:
                    `${quantity} unité(s) de ${articleName} ont été réceptionnées pour la demande ${requestId}.`,
                type: "ACHAT",
            },

            employeeNotification: {
                title: "Mise à jour de votre demande",
                message:
                    `${quantity} unité(s) de ${articleName} ont été réceptionnées pour votre demande ${requestId}.`,
                type: "SUCCESS",
            },
        });
    } else {
        console.warn(
            "[Notifications] La réception est enregistrée, mais le repository n'a pas retourné requestId.",
            { receiptId: parsedReceiptId }
        );
    }

    return result;
};

/**
 * Récupère l'historique des réceptions d'un article.
 */
const getPurchaseOrderReceiptHistory = async (receiptId) => {
    const parsedReceiptId = validatePositiveId(
        receiptId,
        "Identifiant de réception"
    );

    return repository.getPurchaseOrderReceiptHistory(
        parsedReceiptId
    );
};

// =====================================================
// AUTOMATISATION : FOURNISSEURS SANS RÉPONSE APRÈS 2 MOIS
// =====================================================

/**
 * Passe individuellement les fournisseurs à SANS_REPONSE
 * lorsque leur email a été envoyé depuis au moins 2 mois.
 *
 * Les fournisseurs ayant déjà répondu ne sont pas modifiés.
 * Les emails en échec de livraison sont exclus.
 */
const markExpiredSupplierConsultationsAsNoResponse = async () => {
    try {
        const result =
            await repository.markExpiredSupplierConsultationsAsNoResponse();

        if (result.updatedCount > 0) {
            console.log(
                `[Supplier Consultation] ${result.updatedCount} fournisseur(s) passé(s) à SANS_REPONSE.`
            );
        }

        return result;
    } catch (error) {
        console.error(
            "[Supplier Consultation] Erreur lors de la vérification des fournisseurs sans réponse :",
            error.message
        );

        throw error;
    }
};

// =====================================================
// EXPORTATION
// =====================================================

module.exports = {
    // Tableau de bord
    getDashboard,

    // Demandes
    getApprovedRequests,
    getRequestDetails,
    getRequestsForQuotes,

    // Fournisseurs
    getActiveSuppliers,
    getActiveSuppliersForRequest,

    // Consultations
    getConsultations,
    getConsultationDetails,
    createConsultation,

    // Devis
    createQuote,
    getQuotes,
    getQuoteComparison,
    uploadQuoteAttachments,
    receiveSupplierQuote,

    // Extraction IA
    getQuoteExtractions,
    updateQuoteExtractionReview,
    confirmQuoteExtraction,

    // Articles sélectionnés
    getSelectedArticles,
    confirmSelectedArticlesHandling,

    // Emails des consultations uniquement
    sendConsultationEmails,
    checkConsultationEmailDelivery,

    // Réceptions
    getPurchaseOrderReceiptItems,
    receivePurchaseOrderItem,
    getPurchaseOrderReceiptHistory,

    // Automatisation des fournisseurs sans réponse
    markExpiredSupplierConsultationsAsNoResponse,
};
