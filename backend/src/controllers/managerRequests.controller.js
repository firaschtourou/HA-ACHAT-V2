const service = require("../services/managerRequests.service");
const path = require("path");
const fs = require("fs/promises");

const handleError = (res, error) => {
    const statusCode = Number.isInteger(error.statusCode)
        ? error.statusCode
        : 500;

    if (statusCode >= 500) {
        console.error("[ManagerRequestsController]", error);
    }

    return res.status(statusCode).json({
        success: false,
        message: statusCode >= 500
            ? "Une erreur interne est survenue."
            : error.message,
    });
};

const getDashboard = async (req, res) => {
    try {
        const data = await service.getManagerDashboard(req.user.id);

        return res.status(200).json({
            success: true,
            message: "Dashboard Manager récupéré.",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

/* =========================================================
   DÉPARTEMENTS, CATÉGORIES ET BÉNÉFICIAIRES
========================================================= */

const getDepartments = async (req, res) => {
    try {
        const data = await service.getManagerDepartments(
            req.user.id
        );

        return res.status(200).json({
            success: true,
            message: "Départements récupérés avec succès.",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

const getDepartmentCategories = async (req, res) => {
    try {
        const data = await service.getManagerDepartmentCategories(
            req.user.id,
            req.params.departmentId
        );

        return res.status(200).json({
            success: true,
            message: "Catégories récupérées avec succès.",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

const getDepartmentBeneficiaries = async (req, res) => {
    try {
        const data = await service.getManagerDepartmentBeneficiaries(
            req.user.id,
            req.params.departmentId
        );

        return res.status(200).json({
            success: true,
            message: "Bénéficiaires récupérés avec succès.",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};


const createRequestItem = async (req, res) => {
    try {
        const data = await service.addManagerRequestItem(
            req.user.id,
            req.params.id,
            req.body
        );

        return res.status(201).json({
            success: true,
            message: "Article ajouté avec succès.",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

const getRequests = async (req, res, next) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({
        success: false,
        message: 'Utilisateur non authentifié.'
      });
    }

    const result = await service.getManagerRequests(
      req.user.id,
      req.query
    );

    return res.status(200).json({
      success: true,
      message: 'Demandes du département récupérées.',
      data: result.items,
      department: result.department,
      pagination: result.pagination
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message
      });
    }

    return next(error);
  }
};

const getRequestById = async (req, res) => {
    try {
        const data = await service.getManagerRequestDetails(
            req.user.id,
            req.params.id
        );

        return res.status(200).json({
            success: true,
            message: "Détails de la demande récupérés.",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

const updateRequest = async (req, res) => {
    try {
        const data = await service.updateManagerRequest(
            req.user.id,
            req.params.id,
            req.body
        );

        return res.status(200).json({
            success: true,
            message: "Demande modifiée avec succès.",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

const approveRequest = async (req, res) => {
    try {
        const data = await service.approveRequest(
            req.user.id,
            req.params.id,
            req.body?.comment
        );

        return res.status(200).json({
            success: true,
            message: "Demande validée avec succès.",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

const requestRevision = async (req, res) => {
    try {
        const data = await service.requestRevision(
            req.user.id,
            req.params.id,
            req.body?.comment
        );

        return res.status(200).json({
            success: true,
            message: "Demande renvoyée en révision.",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

const deleteRequest = async (req, res) => {
    try {
        const data = await service.deleteManagerRequest(
            req.user.id,
            req.params.id
        );

        return res.status(200).json({
            success: true,
            message: "Demande supprimée avec succès.",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};


const updateRequestItem = async (req, res) => {
    try {
        const data = await service.updateManagerRequestItem(
            req.user.id,
            req.params.id,
            req.params.itemId,
            req.body
        );

        return res.status(200).json({
            success: true,
            message: "Article modifié avec succès.",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

const deleteRequestItem = async (req, res) => {
    try {
        const data = await service.deleteManagerRequestItem(
            req.user.id,
            req.params.id,
            req.params.itemId
        );

        return res.status(200).json({
            success: true,
            message: "Article supprimé avec succès.",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};


const getManagerQuotes = async (req, res) => {
    try {
        const quotes = await service.getManagerQuotes(
            req.user.id
        );

        return res.status(200).json({
            success: true,
            count: quotes.length,
            data: quotes,
        });
    } catch (error) {
        return handleError(res, error);
    }
};



const getManagerQuoteAttachment = async (req, res) => {
    try {
        const attachment =
            await service.getManagerQuoteAttachment(
                req.user.id,
                req.params.attachmentId
            );

        if (!attachment) {
            return res.status(404).json({
                success: false,
                message: "Pièce jointe introuvable ou accès non autorisé.",
            });
        }

        const storedFilename = attachment.stored_filename;

        if (
            typeof storedFilename !== "string" ||
            !storedFilename ||
            path.basename(storedFilename) !== storedFilename
        ) {
            return res.status(400).json({
                success: false,
                message: "Nom de fichier invalide.",
            });
        }

        // À adapter si le dossier uploads se trouve ailleurs.
        const uploadsRoot = path.resolve(
            process.cwd(),
            "uploads",
            "quotes"
        );

        const filePath = path.resolve(
            uploadsRoot,
            storedFilename
        );

        if (!filePath.startsWith(uploadsRoot + path.sep)) {
            return res.status(403).json({
                success: false,
                message: "Accès au fichier refusé.",
            });
        }

        try {
            await fs.access(filePath);
        } catch (error) {
            if (error.code === "ENOENT") {
                console.error(
                    "[Manager Quote Attachment] Fichier absent :",
                    filePath
                );

                return res.status(404).json({
                    success: false,
                    message: "Fichier introuvable sur le serveur.",
                });
            }

            throw error;
        }

        return res.download(
            filePath,
            path.basename(
                attachment.original_filename || storedFilename
            ),
            (error) => {
                if (error) {
                    console.error(
                        "[Manager Quote Attachment] Erreur téléchargement :",
                        error
                    );

                    if (!res.headersSent) {
                        res.status(500).json({
                            success: false,
                            message: "Erreur pendant le téléchargement.",
                        });
                    }
                }
            }
        );
    } catch (error) {
        return handleError(res, error);
    }
};

const getManagerQuoteById = async (req, res) => {
    try {
        const data = await service.getManagerQuoteById(
            req.user.id,
            req.params.quoteId
        );

        return res.status(200).json({
            success: true,
            message: "Détails du devis récupérés.",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

const saveManagerQuoteSelection = async (req, res) => {
    try {
        const data = await service.saveManagerQuoteSelection(
            req.user.id,
            req.params.quoteId,
            req.body
        );

        return res.status(200).json({
            success: true,
            message: "Sélection des articles enregistrée.",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};


const getManagerQuotesByRequestId = async (req, res) => {
    try {
        const data = await service.getManagerQuotesByRequestId(
            req.user.id,
            req.params.id
        );

        return res.status(200).json({
            success: true,
            message: "Tous les devis de la demande ont été récupérés.",
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};

const getManagerPurchaseOrderReceipts = async (req, res) => {
    try {
        const data =
            await service.getManagerPurchaseOrderReceipts(
                req.user.id
            );

        return res.status(200).json({
            success: true,
            message: "Suivi des bons de commande et des livraisons récupéré.",
            count: data.length,
            data,
        });
    } catch (error) {
        return handleError(res, error);
    }
};


module.exports = {
    getDashboard,
    getDepartments,
    getDepartmentCategories,
    getDepartmentBeneficiaries,
    getRequests,
    getRequestById,
    updateRequest,
    approveRequest,
    requestRevision,
    deleteRequest,
    updateRequestItem,
    deleteRequestItem,
    getManagerQuotes,
    getManagerQuoteAttachment,
    saveManagerQuoteSelection,
    getManagerQuoteById,
    getManagerQuotesByRequestId,
    getManagerPurchaseOrderReceipts,
    createRequestItem,
};
