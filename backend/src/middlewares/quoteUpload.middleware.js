
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const uploadDirectory = path.resolve(
    __dirname,
    "../../uploads/quotes"
);

// Créer le dossier automatiquement s'il n'existe pas.
fs.mkdirSync(uploadDirectory, { recursive: true });

const allowedMimeTypes = new Set([
    "application/pdf",
    "image/jpeg",
    "image/png",
    "image/webp",
]);

const allowedExtensions = new Set([
    ".pdf",
    ".jpg",
    ".jpeg",
    ".png",
    ".webp",
]);

const storage = multer.diskStorage({
    destination: (req, file, callback) => {
        callback(null, uploadDirectory);
    },

    filename: (req, file, callback) => {
        const extension = path.extname(file.originalname).toLowerCase();

        // Nom aléatoire pour éviter les collisions et les noms dangereux.
        const storedFilename =
            `${crypto.randomUUID()}${extension}`;

        callback(null, storedFilename);
    },
});

const fileFilter = (req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();

    if (
        !allowedMimeTypes.has(file.mimetype) ||
        !allowedExtensions.has(extension)
    ) {
        const error = new Error(
            "Format non autorisé. Utilisez un PDF, JPG, PNG ou WEBP."
        );

        error.statusCode = 400;

        return callback(error);
    }

    callback(null, true);
};

const quoteUpload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 10 * 1024 * 1024, // 10 Mo par fichier
        files: 10,                  // 10 fichiers maximum par requête
    },
});

module.exports = quoteUpload;
