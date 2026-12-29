const fs = require("fs/promises");
const path = require("path");

const DEFAULT_AI_URL = "http://127.0.0.1:8000";

// 6 minutes pour permettre à Docling de traiter les documents complexes.
const AI_TIMEOUT_MS = 360_000;

const ALLOWED_EXTENSIONS = new Set([
    ".pdf",
    ".jpg",
    ".jpeg",
    ".png",
    ".webp",
]);

const getAiUrl = () => {
    return (
        process.env.QUOTE_AI_URL ||
        DEFAULT_AI_URL
    ).replace(/\/+$/, "");
};

/**
 * Appelle le service Python pour extraire les données
 * d'une pièce jointe déjà enregistrée sur le serveur.
 *
 * Cette fonction ne modifie pas PostgreSQL et ne supprime
 * jamais le fichier original.
 */
const extractAttachment = async (attachment) => {
    if (!attachment || !attachment.storage_path) {
        throw new Error(
            "Chemin de la pièce jointe manquant."
        );
    }

    const extension = path.extname(
        attachment.original_filename ||
        attachment.stored_filename ||
        ""
    ).toLowerCase();

    if (!ALLOWED_EXTENSIONS.has(extension)) {
        throw new Error(
            "Format non pris en charge par le service IA."
        );
    }

    // storage_path est enregistré relativement à backend/.
    const filePath = path.resolve(
        __dirname,
        "../../",
        attachment.storage_path
    );

    const backendRoot = path.resolve(__dirname, "../../");
    const relativePath = path.relative(backendRoot, filePath);

    // Empêche tout accès à un fichier situé hors du backend.
    if (
        relativePath.startsWith("..") ||
        path.isAbsolute(relativePath)
    ) {
        throw new Error(
            "Le chemin de la pièce jointe est invalide."
        );
    }

    const fileBuffer = await fs.readFile(filePath);

    if (fileBuffer.length === 0) {
        throw new Error(
            "La pièce jointe est vide."
        );
    }

    // La limite Multer actuelle est de 10 Mo par fichier.
    if (fileBuffer.length > 10 * 1024 * 1024) {
        throw new Error(
            "La pièce jointe dépasse la limite autorisée de 10 Mo."
        );
    }

    const mimeTypes = {
        ".pdf": "application/pdf",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".png": "image/png",
        ".webp": "image/webp",
    };

    const formData = new FormData();

    formData.append(
        "file",
        new Blob([fileBuffer], {
            type: mimeTypes[extension],
        }),
        path.basename(
            attachment.original_filename ||
            attachment.stored_filename
        )
    );

    let response;

    try {
        response = await fetch(
            `${getAiUrl()}/extract`,
            {
                method: "POST",
                body: formData,
                signal: AbortSignal.timeout(AI_TIMEOUT_MS),
            }
        );
    } catch (error) {
        if (
            error.name === "TimeoutError" ||
            error.name === "AbortError"
        ) {
            throw new Error(
                "Le service IA a dépassé le délai maximal de traitement de 6 minutes."
            );
        }

        throw new Error(
            `Service IA inaccessible : ${error.message}`
        );
    }

    let result;

    try {
        result = await response.json();
    } catch {
        throw new Error(
            `Le service IA a retourné une réponse invalide (HTTP ${response.status}).`
        );
    }

    if (!response.ok) {
        const detail =
            typeof result.detail === "string"
                ? result.detail
                : "Échec de l'extraction.";

        throw new Error(
            `Erreur du service IA (HTTP ${response.status}) : ${detail}`
        );
    }

    if (result.success !== true) {
        throw new Error(
            "Le service IA n'a pas confirmé la réussite de l'extraction."
        );
    }

    if (!Array.isArray(result.items)) {
        throw new Error(
            "La réponse IA ne contient pas une liste d'articles valide."
        );
    }

    return result;
};

/**
 * Traite une liste de pièces jointes séquentiellement.
 * Une erreur sur un fichier ne bloque pas les suivants.
 */
const extractAttachments = async (attachments) => {
    const results = [];

    for (const attachment of attachments || []) {
        try {
            const extraction = await extractAttachment(attachment);

            results.push({
                attachmentId: attachment.id,
                status: "EXTRACTED",
                extraction,
                error: null,
            });
        } catch (error) {
            results.push({
                attachmentId: attachment.id,
                status: "FAILED",
                extraction: null,
                error: error.message,
            });
        }
    }

    return results;
};

module.exports = {
    extractAttachment,
    extractAttachments,
};
