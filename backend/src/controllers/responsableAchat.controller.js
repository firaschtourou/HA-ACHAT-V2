
const service = require("../services/responsableAchat.service");

const {
    validateRequestId,
    validateConsultation,
    validateQuote,
} = require("../validators/responsableAchat.validator");

const fs = require("fs/promises");

// =====================================================
// GESTION CENTRALISÉE DES ERREURS
// =====================================================

const handleError = (next, error) => {
    return next(error);
};

// =====================================================
// TABLEAU DE BORD
// =====================================================

const getDashboard = async (req, res, next) => {
    try {
        const data = await service.getDashboard();

        return res.status(200).json({
            success: true,
            data,
        });
    } catch (error) {
        return handleError(next, error);
    }
};

// =====================================================
// DEMANDES
// =====================================================

const getApprovedRequests = async (req, res, next) => {
    try {
        const data = await service.getApprovedRequests();

        return res.status(200).json({
            success: true,
            count: data.length,
            data,
        });
    } catch (error) {
        return handleError(next, error);
    }
};

const getRequestDetails = async (req, res, next) => {
    try {
        const validationError = validateRequestId(
            req.params.requestId
        );

        if (validationError) {
            return res.status(400).json({
                success: false,
                message: validationError,
            });
        }

        const data = await service.getRequestDetails(
            Number(req.params.requestId)
        );

        return res.status(200).json({
            success: true,
            data,
        });
    } catch (error) {
        return handleError(next, error);
    }
};

const getRequestsForQuotes = async (req, res, next) => {
    try {
        const data = await service.getRequestsForQuotes();

        return res.status(200).json({
            success: true,
            count: data.length,
            data,
        });
    } catch (error) {
        return handleError(next, error);
    }
};

// =====================================================
// FOURNISSEURS
// =====================================================

const getActiveSuppliers = async (req, res, next) => {
    try {
        const { requestId } = req.query;

        let data;

        if (requestId !== undefined) {
            const validationError = validateRequestId(requestId);

            if (validationError) {
                return res.status(400).json({
                    success: false,
                    message: validationError,
                });
            }

            data = await service.getActiveSuppliersForRequest(
                Number(requestId)
            );
        } else {
            data = await service.getActiveSuppliers();
        }

        return res.status(200).json({
            success: true,
            count: data.length,
            data,
        });
    } catch (error) {
        return handleError(next, error);
    }
};

// =====================================================
// CONSULTATIONS
// =====================================================

const getConsultations = async (req, res, next) => {
    try {
        const data = await service.getConsultations();

        return res.status(200).json({
            success: true,
            count: data.length,
            data,
        });
    } catch (error) {
        return handleError(next, error);
    }
};

const getConsultationDetails = async (req, res, next) => {
    try {
        const validationError = validateRequestId(
            req.params.consultationId
        );

        if (validationError) {
            return res.status(400).json({
                success: false,
                message: validationError,
            });
        }

        const data = await service.getConsultationDetails(
            Number(req.params.consultationId)
        );

        return res.status(200).json({
            success: true,
            data,
        });
    } catch (error) {
        return handleError(next, error);
    }
};

const createConsultation = async (req, res, next) => {
    try {
        const validationError = validateConsultation(req.body);

        if (validationError) {
            return res.status(400).json({
                success: false,
                message: validationError,
            });
        }

        if (!req.user?.id) {
            return res.status(401).json({
                success: false,
                message: "Utilisateur non authentifié.",
            });
        }

        const data = await service.createConsultation(
            req.body,
            req.user.id
        );

        return res.status(201).json({
            success: true,
            message: "Consultation créée avec succès.",
            data,
        });
    } catch (error) {
        return handleError(next, error);
    }
};

// =====================================================
// DEVIS DES FOURNISSEURS
// =====================================================

const createQuote = async (req, res, next) => {
    try {
        const idError = validateRequestId(
            req.params.consultationId
        );

        if (idError) {
            return res.status(400).json({
                success: false,
                message: idError,
            });
        }

        const validationError = validateQuote(req.body);

        if (validationError) {
            return res.status(400).json({
                success: false,
                message: validationError,
            });
        }

        if (!req.user?.id) {
            return res.status(401).json({
                success: false,
                message: "Utilisateur non authentifié.",
            });
        }

        const data = await service.createQuote(
            Number(req.params.consultationId),
            req.body,
            req.user.id
        );

        return res.status(201).json({
            success: true,
            message: "Devis enregistré avec succès.",
            data,
        });
    } catch (error) {
        return handleError(next, error);
    }
};

const getQuotes = async (req, res, next) => {
    try {
        const validationError = validateRequestId(
            req.params.consultationId
        );

        if (validationError) {
            return res.status(400).json({
                success: false,
                message: validationError,
            });
        }

        const data = await service.getQuotes(
            Number(req.params.consultationId)
        );

        return res.status(200).json({
            success: true,
            count: data.length,
            data,
        });
    } catch (error) {
        return handleError(next, error);
    }
};

const getQuoteComparison = async (req, res, next) => {
    try {
        const validationError = validateRequestId(
            req.params.consultationId
        );

        if (validationError) {
            return res.status(400).json({
                success: false,
                message: validationError,
            });
        }

        const data = await service.getQuoteComparison(
            Number(req.params.consultationId)
        );

        return res.status(200).json({
            success: true,
            count: data.length,
            data,
        });
    } catch (error) {
        return handleError(next, error);
    }
};

// =====================================================
// PIÈCES JOINTES DES DEVIS
// =====================================================

const uploadQuoteAttachment = async (req, res, next) => {
    try {
        const consultationId = req.params.consultationId;
        const quoteId = req.body.quoteId;

        const consultationIdError = validateRequestId(
            consultationId
        );

        if (consultationIdError) {
            return res.status(400).json({
                success: false,
                message: consultationIdError,
            });
        }

        const quoteIdError = validateRequestId(quoteId);

        if (quoteIdError) {
            return res.status(400).json({
                success: false,
                message: "L'identifiant du devis est invalide.",
            });
        }

        if (!req.files || req.files.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Veuillez sélectionner au moins un fichier.",
            });
        }

        if (!req.user?.id) {
            return res.status(401).json({
                success: false,
                message: "Utilisateur non authentifié.",
            });
        }

        const data = await service.uploadQuoteAttachments(
            Number(consultationId),
            Number(quoteId),
            req.files,
            req.user.id
        );

        return res.status(201).json({
            success: true,
            message: "Pièce(s) jointe(s) enregistrée(s) avec succès.",
            count: data.length,
            data,
        });
    } catch (error) {
        // Supprimer les fichiers temporaires si l'enregistrement
        // des métadonnées échoue.
        if (req.files?.length) {
            await Promise.allSettled(
                req.files.map((file) =>
                    fs.unlink(file.path)
                )
            );
        }

        return handleError(next, error);
    }
};

const receiveSupplierQuote = async (req, res, next) => {
    try {
        const {
            consultationId,
            consultationSupplierId,
        } = req.params;

        const consultationIdError = validateRequestId(
            consultationId
        );

        if (consultationIdError) {
            return res.status(400).json({
                success: false,
                message: consultationIdError,
            });
        }

        const supplierIdError = validateRequestId(
            consultationSupplierId
        );

        if (supplierIdError) {
            return res.status(400).json({
                success: false,
                message: supplierIdError,
            });
        }

        if (!req.user?.id) {
            return res.status(401).json({
                success: false,
                message: "Utilisateur non authentifié.",
            });
        }

        const result = await service.receiveSupplierQuote(
            Number(consultationId),
            Number(consultationSupplierId),
            req.files || [],
            req.user.id
        );

        return res.status(201).json({
            success: true,
            message: "Le devis et ses pièces jointes ont été enregistrés.",
            data: result,
        });
    } catch (error) {
        return handleError(next, error);
    }
};

// =====================================================
// EXTRACTION ET VALIDATION IA
// =====================================================

const getQuoteExtractions = async (req, res, next) => {
    try {
        const validationError = validateRequestId(
            req.params.quoteId
        );

        if (validationError) {
            return res.status(400).json({
                success: false,
                message: validationError,
            });
        }

        const data = await service.getQuoteExtractions(
            Number(req.params.quoteId)
        );

        return res.status(200).json({
            success: true,
            count: data.length,
            data,
        });
    } catch (error) {
        return handleError(next, error);
    }
};

const updateQuoteExtractionReview = async (req, res, next) => {
    try {
        const validationError = validateRequestId(
            req.params.extractionId
        );

        if (validationError) {
            return res.status(400).json({
                success: false,
                message: validationError,
            });
        }

        const data = await service.updateQuoteExtractionReview(
            Number(req.params.extractionId),
            req.body
        );

        return res.status(200).json({
            success: true,
            message: "Les corrections ont été enregistrées.",
            data,
        });
    } catch (error) {
        return handleError(next, error);
    }
};

const confirmQuoteExtraction = async (req, res, next) => {
    try {
        const validationError = validateRequestId(
            req.params.extractionId
        );

        if (validationError) {
            return res.status(400).json({
                success: false,
                message: validationError,
            });
        }

        if (!req.user?.id) {
            return res.status(401).json({
                success: false,
                message: "Utilisateur non authentifié.",
            });
        }

        const data = await service.confirmQuoteExtraction(
            Number(req.params.extractionId),
            req.user.id
        );

        return res.status(200).json({
            success: true,
            message: "L'extraction a été confirmée.",
            data,
        });
    } catch (error) {
        return handleError(next, error);
    }
};

// =====================================================
// ARTICLES SÉLECTIONNÉS PAR LE MANAGER
// =====================================================

const getSelectedArticles = async (req, res, next) => {
    try {
        const data = await service.getSelectedArticles();

        return res.status(200).json({
            success: true,
            count: data.length,
            data,
        });
    } catch (error) {
        return handleError(next, error);
    }
};

// =====================================================
// EMAILS DES CONSULTATIONS
// =====================================================

// Les emails de consultation restent actifs.
// Ils servent à envoyer les demandes de devis,
// et non les bons de commande.

const sendConsultationEmails = async (req, res, next) => {
    try {
        const validationError = validateRequestId(
            req.params.consultationId
        );

        if (validationError) {
            return res.status(400).json({
                success: false,
                message: validationError,
            });
        }

        const data = await service.sendConsultationEmails(
            Number(req.params.consultationId)
        );

        return res.status(200).json({
            success: true,
            message: data.message ||
                "Traitement des emails terminé.",
            summary: data.summary,
            data,
        });
    } catch (error) {
        return handleError(next, error);
    }
};

const checkConsultationEmailDelivery = async (req, res, next) => {
    try {
        const validationError = validateRequestId(
            req.params.consultationId
        );

        if (validationError) {
            return res.status(400).json({
                success: false,
                message: validationError,
            });
        }

        const data = await service.checkConsultationEmailDelivery(
            Number(req.params.consultationId)
        );

        return res.status(200).json({
            success: true,
            message: data.message ||
                "Vérification terminée.",
            data,
        });
    } catch (error) {
        return handleError(next, error);
    }
};

// =====================================================
// PRISE EN CHARGE DES ARTICLES SÉLECTIONNÉS
// =====================================================

/**
 * Confirmer la prise en charge des articles sélectionnés
 * par le Manager pour une demande et un fournisseur.
 *
 * Cette action :
 * 1. Vérifie les identifiants.
 * 2. Vérifie l'utilisateur connecté.
 * 3. Enregistre la prise en charge dans PostgreSQL.
 * 4. Permet l'initialisation du suivi de réception.
 *
 * IMPORTANT :
 * Aucun bon de commande n'est envoyé par email.
 * Le bon de commande est créé en dehors de HA.
 */
const confirmSelectedArticlesHandling = async (req, res, next) => {
    try {
        const {
            requestId,
            supplierId,
        } = req.body || {};

        // Validation de la demande.
        const requestIdError = validateRequestId(requestId);

        if (requestIdError) {
            return res.status(400).json({
                success: false,
                message: "L'identifiant de la demande est invalide.",
            });
        }

        // Validation du fournisseur.
        const supplierIdError = validateRequestId(supplierId);

        if (supplierIdError) {
            return res.status(400).json({
                success: false,
                message: "L'identifiant du fournisseur est invalide.",
            });
        }

        // L'utilisateur doit être authentifié.
        if (!req.user?.id) {
            return res.status(401).json({
                success: false,
                message: "Utilisateur non authentifié.",
            });
        }

        const responsableAchatId = req.user.id;

        // IMPORTANT :
        // Le service est importé sous le nom "service".
        // On utilise donc service.confirmSelectedArticlesHandling.
        //
        // Signature attendue :
        // confirmSelectedArticlesHandling(
        //     requestId,
        //     supplierId,
        //     responsableAchatId
        // )
        const data = await service.confirmSelectedArticlesHandling(
            Number(requestId),
            Number(supplierId),
            responsableAchatId
        );

        return res.status(200).json({
            success: true,
            message: "La prise en charge des articles a été confirmée avec succès.",
            data,
        });
    } catch (error) {
        return handleError(next, error);
    }
};

// =====================================================
// RÉCEPTIONS DES ARTICLES
// =====================================================

/**
 * Récupérer les articles pris en charge
 * qui doivent être réceptionnés.
 */
const getPurchaseOrderReceiptItems = async (req, res, next) => {
    try {
        let requestId = null;

        if (
            req.query.requestId !== undefined &&
            req.query.requestId !== ""
        ) {
            const validationError = validateRequestId(
                req.query.requestId
            );

            if (validationError) {
                return res.status(400).json({
                    success: false,
                    message: "L'identifiant de la demande est invalide.",
                });
            }

            requestId = Number(req.query.requestId);
        }

        const data = await service.getPurchaseOrderReceiptItems({
            requestId,
        });

        return res.status(200).json({
            success: true,
            count: data.length,
            data,
        });
    } catch (error) {
        return handleError(next, error);
    }
};

/**
 * Enregistrer une réception partielle ou totale.
 */
const receivePurchaseOrderItem = async (req, res, next) => {
    try {
        const receiptId = Number(req.params.receiptId);

        const {
            quantityReceived,
            note,
        } = req.body || {};

        // Validation de l'identifiant de réception.
        if (
            !Number.isSafeInteger(receiptId) ||
            receiptId <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "L'identifiant de réception est invalide.",
            });
        }

        // Validation de la quantité.
        if (
            quantityReceived === undefined ||
            quantityReceived === null ||
            String(quantityReceived).trim() === "" ||
            !Number.isFinite(Number(quantityReceived)) ||
            Number(quantityReceived) <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "La quantité reçue doit être un nombre supérieur à zéro.",
            });
        }

        // Validation de la note.
        if (
            note !== undefined &&
            note !== null &&
            typeof note !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "La note doit être un texte valide.",
            });
        }

        // Vérifier l'utilisateur connecté.
        if (!req.user?.id) {
            return res.status(401).json({
                success: false,
                message: "Utilisateur non authentifié.",
            });
        }

        const data = await service.receivePurchaseOrderItem({
            receiptId,
            quantityReceived: Number(quantityReceived),
            note: note?.trim() || null,
            receivedBy: req.user.id,
        });

        return res.status(200).json({
            success: true,
            message: "La réception a été enregistrée avec succès.",
            data,
        });
    } catch (error) {
        return handleError(next, error);
    }
};

/**
 * Consulter l'historique des réceptions d'un article.
 */
const getPurchaseOrderReceiptHistory = async (req, res, next) => {
    try {
        const receiptId = Number(req.params.receiptId);

        if (
            !Number.isSafeInteger(receiptId) ||
            receiptId <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "L'identifiant de réception est invalide.",
            });
        }

        const data = await service.getPurchaseOrderReceiptHistory(
            receiptId
        );

        return res.status(200).json({
            success: true,
            count: data.length,
            data,
        });
    } catch (error) {
        return handleError(next, error);
    }
};

// =====================================================
// EXPORTATION DES CONTRÔLEURS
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

    // Consultations
    getConsultations,
    getConsultationDetails,
    createConsultation,

    // Devis
    createQuote,
    getQuotes,
    getQuoteComparison,
    uploadQuoteAttachment,
    receiveSupplierQuote,

    // Extraction IA
    getQuoteExtractions,
    updateQuoteExtractionReview,
    confirmQuoteExtraction,

    // Articles sélectionnés
    getSelectedArticles,
    confirmSelectedArticlesHandling,

    // Emails des consultations
    sendConsultationEmails,
    checkConsultationEmailDelivery,

    // Réceptions
    getPurchaseOrderReceiptItems,
    receivePurchaseOrderItem,
    getPurchaseOrderReceiptHistory,
};
