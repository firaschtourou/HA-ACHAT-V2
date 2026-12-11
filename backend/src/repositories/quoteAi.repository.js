
const pool = require("../config/database");

const createError = (message, statusCode = 500) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

const parsePositiveId = (value, label) => {
    const id = Number(value);

    if (!Number.isSafeInteger(id) || id <= 0) {
        throw createError(`${label} invalide.`, 400);
    }

    return id;
};

const toNullableNumber = (value) => {
    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        return null;
    }

    const number = Number(value);

    return Number.isFinite(number) ? number : null;
};

const uniqueWarnings = (warnings) => {
    return [...new Set(
        (Array.isArray(warnings) ? warnings : [])
            .filter((warning) => typeof warning === "string")
            .map((warning) => warning.trim())
            .filter(Boolean)
    )];
};

/**
 * Crée un enregistrement d'extraction pour une pièce jointe.
 * L'enregistrement est distinct du devis officiel.
 */
const createExtractionRecord = async (attachmentId) => {
    const parsedAttachmentId = parsePositiveId(
        attachmentId,
        "Identifiant de pièce jointe"
    );

    const result = await pool.query(
        `
        INSERT INTO supplier_quote_extractions (
            attachment_id,
            status,
            created_at,
            updated_at
        )
        SELECT
            id,
            'PROCESSING',
            CURRENT_TIMESTAMP,
            CURRENT_TIMESTAMP
        FROM supplier_quote_attachments
        WHERE id = $1
        RETURNING
            id,
            attachment_id,
            status,
            created_at
        `,
        [parsedAttachmentId]
    );

    if (result.rows.length === 0) {
        throw createError(
            "La pièce jointe est introuvable.",
            404
        );
    }

    return result.rows[0];
};

/**
 * Enregistre les données extraites et leurs articles.
 * Toutes les modifications sont réalisées dans une transaction.
 *
 * Les articles restent provisoires :
 * request_item_id = NULL et matching_status = A_VERIFIER.
 */
const saveExtractionResult = async (
    extractionId,
    extraction
) => {
    const parsedExtractionId = parsePositiveId(
        extractionId,
        "Identifiant d'extraction"
    );

    if (
        !extraction ||
        extraction.success !== true ||
        !Array.isArray(extraction.items)
    ) {
        throw createError(
            "Les données retournées par l'IA sont invalides.",
            400
        );
    }

    const client = await pool.connect();
    let transactionStarted = false;

    try {
        await client.query("BEGIN");
        transactionStarted = true;

        const extractionResult = await client.query(
            `
            SELECT id, status
            FROM supplier_quote_extractions
            WHERE id = $1
            FOR UPDATE
            `,
            [parsedExtractionId]
        );

        if (extractionResult.rows.length === 0) {
            throw createError(
                "L'enregistrement d'extraction est introuvable.",
                404
            );
        }

        const currentStatus = extractionResult.rows[0].status;

        if (currentStatus === "CONFIRMED") {
            throw createError(
                "Cette extraction est déjà confirmée et ne peut pas être écrasée.",
                409
            );
        }

        const warnings = uniqueWarnings(extraction.warnings);
        const itemsToInsert = [];

        let missingRequiredData = false;

        for (let index = 0; index < extraction.items.length; index += 1) {
            const item = extraction.items[index] || {};

            const designation =
                typeof item.designation === "string"
                    ? item.designation.trim()
                    : "";

            if (!designation) {
                warnings.push(
                    `La ligne ${index + 1} a été ignorée : désignation manquante.`
                );

                missingRequiredData = true;
                continue;
            }

           const quantity = toNullableNumber(item.quantity);

if (quantity === null || quantity <= 0) {
    warnings.push(
        `La quantité de la ligne ${index + 1} est absente, nulle ou invalide.`
    );

    missingRequiredData = true;
    continue;
}

const lineNumber = Number(item.line_number);

itemsToInsert.push({
    line_number:
        Number.isSafeInteger(lineNumber) && lineNumber > 0
            ? lineNumber
            : index + 1,

    supplier_reference:
        typeof item.supplier_reference === "string"
            ? item.supplier_reference.trim() || null
            : null,

    designation,
    quantity,

    unit_price_ht: toNullableNumber(item.unit_price_ht),
    unit_price_ttc: toNullableNumber(item.unit_price_ttc),
    tax_rate: toNullableNumber(item.tax_rate),
    line_total_ht: toNullableNumber(item.line_total_ht),
    line_total_ttc: toNullableNumber(item.line_total_ttc),

    raw_data: {
        ...(item.raw_data &&
        typeof item.raw_data === "object" &&
        !Array.isArray(item.raw_data)
            ? item.raw_data
            : {}),
    },
});
        }

        const finalWarnings = uniqueWarnings(warnings);

        if (itemsToInsert.length === 0) {
            finalWarnings.push(
                "Aucun article exploitable n'a été extrait. Vérification manuelle nécessaire."
            );
        }

        const finalUniqueWarnings = uniqueWarnings(finalWarnings);

        const status =
            finalUniqueWarnings.length > 0 || missingRequiredData
                ? "NEEDS_REVIEW"
                : "EXTRACTED";

        const normalizedExtraction = {
            ...extraction,
            warnings: finalUniqueWarnings,
        };

        // Rendre l'opération répétable pour le même enregistrement.
        await client.query(
            `
            DELETE FROM supplier_quote_extracted_items
            WHERE extraction_id = $1
            `,
            [parsedExtractionId]
        );

        await client.query(
            `
            UPDATE supplier_quote_extractions
            SET
                status = $2,
                extracted_data = $3::jsonb,
                raw_ocr_text = $4,
                model_name = $5,
                error_message = NULL,
                processed_at = CURRENT_TIMESTAMP,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $1
            `,
            [
                parsedExtractionId,
                status,
                JSON.stringify(normalizedExtraction),
                typeof extraction.raw_text === "string"
                    ? extraction.raw_text
                    : null,
                typeof extraction.model_name === "string"
                    ? extraction.model_name
                    : null,
            ]
        );

        for (const item of itemsToInsert) {
            await client.query(
                `
                INSERT INTO supplier_quote_extracted_items (
                    extraction_id,
                    line_number,
                    supplier_reference,
                    designation,
                    quantity,
                    unit_price_ht,
                    unit_price_ttc,
                    tax_rate,
                    line_total_ht,
                    line_total_ttc,
                    request_item_id,
                    matching_status,
                    raw_data,
                    created_at,
                    updated_at
                )
                VALUES (
                    $1, $2, $3, $4, $5,
                    $6, $7, $8, $9, $10,
                    NULL, 'A_VERIFIER', $11::jsonb,
                    CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
                )
                `,
                [
                    parsedExtractionId,
                    item.line_number,
                    item.supplier_reference,
                    item.designation,
                    item.quantity,
                    item.unit_price_ht,
                    item.unit_price_ttc,
                    item.tax_rate,
                    item.line_total_ht,
                    item.line_total_ttc,
                    JSON.stringify(item.raw_data),
                ]
            );
        }

        await client.query("COMMIT");
        transactionStarted = false;

        return {
            extractionId: parsedExtractionId,
            status,
            itemsCount: itemsToInsert.length,
            warnings: finalUniqueWarnings,
        };
    } catch (error) {
        if (transactionStarted) {
            try {
                await client.query("ROLLBACK");
            } catch (rollbackError) {
                console.error(
                    "Erreur lors du rollback de l'extraction IA :",
                    rollbackError.message
                );
            }
        }

        throw error;
    } finally {
        client.release();
    }
};

/**
 * Enregistre un échec sans supprimer le devis ni sa pièce jointe.
 */
const markExtractionFailed = async (
    extractionId,
    errorMessage
) => {
    const parsedExtractionId = parsePositiveId(
        extractionId,
        "Identifiant d'extraction"
    );

    const safeMessage =
        typeof errorMessage === "string" && errorMessage.trim()
            ? errorMessage.trim().slice(0, 5000)
            : "Échec de l'extraction IA.";

    const result = await pool.query(
        `
        UPDATE supplier_quote_extractions
        SET
            status = 'FAILED',
            error_message = $2,
            processed_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
          AND status <> 'CONFIRMED'
        RETURNING id, attachment_id, status, error_message
        `,
        [parsedExtractionId, safeMessage]
    );

    if (result.rows.length === 0) {
        throw createError(
            "Extraction introuvable ou déjà confirmée.",
            409
        );
    }

    return result.rows[0];
};

/**
 * Récupère les extractions IA d'un devis avec leurs lignes.
 */
const getExtractionsByQuote = async (quoteId) => {
    const parsedQuoteId = parsePositiveId(
        quoteId,
        "Identifiant du devis"
    );

    const result = await pool.query(
        `
        SELECT
            e.id AS extraction_id,
            e.attachment_id,
            e.status,
            e.extracted_data,
            e.raw_ocr_text,
            e.model_name,
            e.error_message,
            e.created_at,
            e.updated_at,
            e.processed_at,
            e.validated_at,
            e.validated_by,
            a.original_filename,
            a.mime_type,
            a.created_at AS attachment_created_at
        FROM supplier_quote_extractions e
        INNER JOIN supplier_quote_attachments a
            ON a.id = e.attachment_id
        WHERE a.quote_id = $1
        ORDER BY e.created_at DESC, e.id DESC
        `,
        [parsedQuoteId]
    );

    const extractions = result.rows;

    if (extractions.length === 0) {
        return [];
    }

    const extractionIds = extractions.map(
        (extraction) => extraction.extraction_id
    );

    const itemsResult = await pool.query(
        `
        SELECT
            id,
            extraction_id,
            line_number,
            supplier_reference,
            designation,
            quantity,
            unit_price_ht,
            unit_price_ttc,
            tax_rate,
            line_total_ht,
            line_total_ttc,
            request_item_id,
            matching_status,
            raw_data,
            created_at,
            updated_at
        FROM supplier_quote_extracted_items
        WHERE extraction_id = ANY($1::int[])
        ORDER BY extraction_id, line_number, id
        `,
        [extractionIds]
    );

    const itemsByExtraction = new Map();

    for (const item of itemsResult.rows) {
        const extractionId = item.extraction_id;

        if (!itemsByExtraction.has(extractionId)) {
            itemsByExtraction.set(extractionId, []);
        }

        itemsByExtraction.get(extractionId).push(item);
    }

    return extractions.map((extraction) => ({
        ...extraction,
        items:
            itemsByExtraction.get(extraction.extraction_id) || [],
    }));
};

/**
 * Modifie les lignes extraites avant confirmation.
 *
 * Les lignes officielles de supplier_quote_items ne sont pas modifiées.
 */

/**
 * Enregistre les corrections du Responsable Achat avant confirmation.
 *
 * Les informations générales et les lignes corrigées restent provisoires
 * dans supplier_quote_extractions et supplier_quote_extracted_items.
 *
 * Aucune ligne officielle du devis n'est modifiée ici.
 */
/**
 * Enregistre les corrections du Responsable Achat avant confirmation.
 *
 * Les données et les articles restent provisoires.
 * Le montant officiel de supplier_quotes n'est pas modifié ici.
 *
 * Le champ total_ttc_verified doit être explicitement égal à true.
 * Le total TTC doit provenir de la vérification du devis original.
 */
const updateExtractionReview = async (extractionId, payload) => {
    const parsedExtractionId = parsePositiveId(
        extractionId,
        "Identifiant d'extraction"
    );

    if (
        !payload ||
        typeof payload !== "object" ||
        !Array.isArray(payload.items) ||
        payload.items.length === 0 ||
        payload.items.length > 200
    ) {
        throw createError(
            "La liste des articles est invalide ou vide.",
            400
        );
    }

    // Exiger une validation explicite du montant TTC.
    if (payload.total_ttc_verified !== true) {
        throw createError(
            "Vous devez vérifier le montant TTC sur le devis original avant de l'enregistrer.",
            400
        );
    }

    if (
        payload.total_ttc === undefined ||
        payload.total_ttc === null ||
        payload.total_ttc === ""
    ) {
        throw createError(
            "Le montant total TTC est obligatoire.",
            400
        );
    }

    const totalTtc = Number(payload.total_ttc);

    if (!Number.isFinite(totalTtc) || totalTtc < 0) {
        throw createError(
            "Le montant total TTC doit être un nombre positif ou nul.",
            400
        );
    }

    // Validation du fournisseur si le champ est fourni.
    let supplierName;

    if (
        Object.prototype.hasOwnProperty.call(
            payload,
            "supplier_name"
        )
    ) {
        if (typeof payload.supplier_name !== "string") {
            throw createError(
                "Le nom du fournisseur est invalide.",
                400
            );
        }

        supplierName = payload.supplier_name.trim();

        if (!supplierName || supplierName.length > 300) {
            throw createError(
                "Le nom du fournisseur est obligatoire et limité à 300 caractères.",
                400
            );
        }
    }

    // Validation de la date si le champ est fourni.
    let quoteDate;

    if (
        Object.prototype.hasOwnProperty.call(
            payload,
            "quote_date"
        )
    ) {
        quoteDate = payload.quote_date;

        if (quoteDate === "" || quoteDate === null) {
            quoteDate = null;
        } else {
            if (
                typeof quoteDate !== "string" ||
                !/^\d{4}-\d{2}-\d{2}$/.test(quoteDate)
            ) {
                throw createError(
                    "La date du devis doit respecter le format AAAA-MM-JJ.",
                    400
                );
            }

            const parsedDate = new Date(
                `${quoteDate}T00:00:00.000Z`
            );

            if (
                Number.isNaN(parsedDate.getTime()) ||
                parsedDate.toISOString().slice(0, 10) !== quoteDate
            ) {
                throw createError(
                    "La date du devis est invalide.",
                    400
                );
            }
        }
    }

    // Normaliser et valider les articles.
    const normalizedItems = payload.items.map((item, index) => {
        const designation =
            typeof item?.designation === "string"
                ? item.designation.trim()
                : "";

        const quantity = toNullableNumber(item?.quantity);
        const unitPriceHT = toNullableNumber(
            item?.unit_price_ht
        );
        const unitPriceTTC = toNullableNumber(
            item?.unit_price_ttc
        );
        const taxRate = toNullableNumber(item?.tax_rate);
        const lineTotalHT = toNullableNumber(
            item?.line_total_ht
        );
        const lineTotalTTC = toNullableNumber(
            item?.line_total_ttc
        );

        if (!designation) {
            throw createError(
                `La désignation de la ligne ${index + 1} est obligatoire.`,
                400
            );
        }

        if (quantity === null || quantity <= 0) {
            throw createError(
                `La quantité de la ligne ${index + 1} doit être supérieure à zéro.`,
                400
            );
        }

        const prices = [
            ["Prix HT", unitPriceHT],
            ["Prix TTC", unitPriceTTC],
            ["Total HT", lineTotalHT],
            ["Total TTC", lineTotalTTC],
        ];

        for (const [label, value] of prices) {
            if (value !== null && value < 0) {
                throw createError(
                    `${label} invalide à la ligne ${index + 1}.`,
                    400
                );
            }
        }

        if (
            taxRate !== null &&
            (taxRate < 0 || taxRate > 100)
        ) {
            throw createError(
                `Le taux de taxe de la ligne ${index + 1} doit être compris entre 0 et 100.`,
                400
            );
        }

        return {
            line_number: index + 1,

            supplier_reference:
                typeof item.supplier_reference === "string"
                    ? item.supplier_reference.trim() || null
                    : null,

            designation,
            quantity,
            unit_price_ht: unitPriceHT,
            unit_price_ttc: unitPriceTTC,
            tax_rate: taxRate,
            line_total_ht: lineTotalHT,
            line_total_ttc: lineTotalTTC,

            raw_data:
                item.raw_data &&
                typeof item.raw_data === "object" &&
                !Array.isArray(item.raw_data)
                    ? item.raw_data
                    : {},
        };
    });

    const client = await pool.connect();
    let transactionStarted = false;

    try {
        await client.query("BEGIN");
        transactionStarted = true;

        const extractionResult = await client.query(
            `
            SELECT
                id,
                status,
                extracted_data
            FROM supplier_quote_extractions
            WHERE id = $1
            FOR UPDATE
            `,
            [parsedExtractionId]
        );

        if (extractionResult.rows.length === 0) {
            throw createError("Extraction introuvable.", 404);
        }

        const currentExtraction = extractionResult.rows[0];

        if (currentExtraction.status === "CONFIRMED") {
            throw createError(
                "Cette extraction est déjà confirmée et ne peut plus être modifiée.",
                409
            );
        }

        const previousData =
            currentExtraction.extracted_data &&
            typeof currentExtraction.extracted_data === "object" &&
            !Array.isArray(currentExtraction.extracted_data)
                ? currentExtraction.extracted_data
                : {};

        const previousTotals =
            previousData.totals &&
            typeof previousData.totals === "object" &&
            !Array.isArray(previousData.totals)
                ? previousData.totals
                : {};

        // Conserver les données existantes et enregistrer les corrections.
        const updatedData = {
            ...previousData,
            items: normalizedItems,
            manually_reviewed: true,
            total_ttc: totalTtc,
            total_ttc_verified: true,
            totals: {
                ...previousTotals,
                total_ttc: totalTtc,
            },
        };

        if (supplierName !== undefined) {
            updatedData.supplier_name = supplierName;
        }

        if (quoteDate !== undefined) {
            updatedData.quote_date = quoteDate;
        }

        // Remplacer les articles provisoires dans la même transaction.
        await client.query(
            `
            DELETE FROM supplier_quote_extracted_items
            WHERE extraction_id = $1
            `,
            [parsedExtractionId]
        );

        for (const item of normalizedItems) {
            await client.query(
                `
                INSERT INTO supplier_quote_extracted_items (
                    extraction_id,
                    line_number,
                    supplier_reference,
                    designation,
                    quantity,
                    unit_price_ht,
                    unit_price_ttc,
                    tax_rate,
                    line_total_ht,
                    line_total_ttc,
                    request_item_id,
                    matching_status,
                    raw_data,
                    created_at,
                    updated_at
                )
                VALUES (
                    $1, $2, $3, $4, $5,
                    $6, $7, $8, $9, $10,
                    NULL, 'A_VERIFIER', $11::jsonb,
                    CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
                )
                `,
                [
                    parsedExtractionId,
                    item.line_number,
                    item.supplier_reference,
                    item.designation,
                    item.quantity,
                    item.unit_price_ht,
                    item.unit_price_ttc,
                    item.tax_rate,
                    item.line_total_ht,
                    item.line_total_ttc,
                    JSON.stringify(item.raw_data),
                ]
            );
        }

        await client.query(
            `
            UPDATE supplier_quote_extractions
            SET
                extracted_data = $2::jsonb,
                status = 'NEEDS_REVIEW',
                error_message = NULL,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $1
            `,
            [
                parsedExtractionId,
                JSON.stringify(updatedData),
            ]
        );

        await client.query("COMMIT");
        transactionStarted = false;

        return {
            extractionId: parsedExtractionId,
            status: "NEEDS_REVIEW",
            itemsCount: normalizedItems.length,
            supplier_name: updatedData.supplier_name ?? null,
            quote_date: updatedData.quote_date ?? null,
            total_ttc: totalTtc,
            total_ttc_verified: true,
        };
    } catch (error) {
        if (transactionStarted) {
            try {
                await client.query("ROLLBACK");
            } catch (rollbackError) {
                console.error(
                    "Erreur rollback de la révision IA :",
                    rollbackError.message
                );
            }
        }

        throw error;
    } finally {
        client.release();
    }
};

/**
 * Confirme les données après leur vérification par le Responsable Achat.
 */
/**
 * Confirme une extraction vérifiée par le Responsable Achat.
 *
 * Met à jour supplier_quotes.total_amount avec le montant TTC
 * explicitement vérifié dans extracted_data.
 *
 * La mise à jour du devis et la confirmation de l'extraction
 * sont réalisées dans une seule transaction SQL.
 *
 * Aucun total n'est recalculé à partir des articles.
 */
const confirmExtraction = async (extractionId, userId) => {
    const parsedExtractionId = parsePositiveId(
        extractionId,
        "Identifiant d'extraction"
    );

    const parsedUserId = parsePositiveId(
        userId,
        "Identifiant utilisateur"
    );

    const client = await pool.connect();
    let transactionStarted = false;

    try {
        await client.query("BEGIN");
        transactionStarted = true;

        // Verrouiller l'extraction et le devis correspondant.
        const extractionResult = await client.query(
            `
            SELECT
                e.id,
                e.status,
                e.attachment_id,
                e.extracted_data,
                a.quote_id
            FROM supplier_quote_extractions e
            INNER JOIN supplier_quote_attachments a
                ON a.id = e.attachment_id
            INNER JOIN supplier_quotes q
                ON q.id = a.quote_id
            WHERE e.id = $1
            FOR UPDATE OF e, q
            `,
            [parsedExtractionId]
        );

        if (extractionResult.rows.length === 0) {
            throw createError(
                "Extraction ou devis associé introuvable.",
                404
            );
        }

        const extraction = extractionResult.rows[0];

        if (extraction.status === "CONFIRMED") {
            throw createError(
                "Cette extraction a déjà été confirmée.",
                409
            );
        }

        // Le total doit avoir été explicitement vérifié lors de la révision.
        const extractedData =
            extraction.extracted_data &&
            typeof extraction.extracted_data === "object" &&
            !Array.isArray(extraction.extracted_data)
                ? extraction.extracted_data
                : {};

        const totalValue =
            extractedData.total_ttc ??
            extractedData.totals?.total_ttc;

        if (extractedData.total_ttc_verified !== true) {
            throw createError(
                "Impossible de confirmer le devis : vérifiez d'abord le montant TTC sur le PDF original.",
                400
            );
        }

        if (
            totalValue === null ||
            totalValue === undefined ||
            totalValue === ""
        ) {
            throw createError(
                "Impossible de confirmer le devis : le montant TTC est manquant.",
                400
            );
        }

        const totalTtc = Number(totalValue);

        if (!Number.isFinite(totalTtc) || totalTtc < 0) {
            throw createError(
                "Impossible de confirmer le devis : le montant TTC est invalide.",
                400
            );
        }

        // Vérifier les articles sans recalculer le total du devis.
        const itemsResult = await client.query(
            `
            SELECT
                designation,
                quantity,
                unit_price_ht,
                unit_price_ttc,
                tax_rate,
                line_total_ht,
                line_total_ttc
            FROM supplier_quote_extracted_items
            WHERE extraction_id = $1
            ORDER BY line_number, id
            `,
            [parsedExtractionId]
        );

        if (itemsResult.rows.length === 0) {
            throw createError(
                "Impossible de confirmer un devis sans article. Vérifiez manuellement les données.",
                400
            );
        }

        for (
            let index = 0;
            index < itemsResult.rows.length;
            index += 1
        ) {
            const item = itemsResult.rows[index];

            if (
                typeof item.designation !== "string" ||
                !item.designation.trim() ||
                !Number.isFinite(Number(item.quantity)) ||
                Number(item.quantity) <= 0
            ) {
                throw createError(
                    `La ligne ${index + 1} contient une désignation ou une quantité invalide.`,
                    400
                );
            }

            for (const field of [
                "unit_price_ht",
                "unit_price_ttc",
                "line_total_ht",
                "line_total_ttc",
            ]) {
                if (
                    item[field] !== null &&
                    (
                        !Number.isFinite(Number(item[field])) ||
                        Number(item[field]) < 0
                    )
                ) {
                    throw createError(
                        `La ligne ${index + 1} contient un prix invalide.`,
                        400
                    );
                }
            }

            if (
                item.tax_rate !== null &&
                (
                    !Number.isFinite(Number(item.tax_rate)) ||
                    Number(item.tax_rate) < 0 ||
                    Number(item.tax_rate) > 100
                )
            ) {
                throw createError(
                    `La ligne ${index + 1} contient un taux de taxe invalide.`,
                    400
                );
            }
        }

        // Mettre à jour le montant officiel du devis.
        // Le montant vient du total TTC vérifié, pas de la somme des articles.
        const quoteUpdateResult = await client.query(
            `
            UPDATE supplier_quotes
            SET
                total_amount = $1,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $2
            RETURNING
                id AS quote_id,
                quote_number,
                currency,
                total_amount
            `,
            [totalTtc, extraction.quote_id]
        );

        if (quoteUpdateResult.rows.length === 0) {
            throw createError(
                "Le devis officiel n'a pas pu être mis à jour.",
                404
            );
        }

        // Confirmer l'extraction dans la même transaction.
        const confirmationResult = await client.query(
            `
            UPDATE supplier_quote_extractions
            SET
                status = 'CONFIRMED',
                validated_by = $2,
                validated_at = CURRENT_TIMESTAMP,
                updated_at = CURRENT_TIMESTAMP,
                error_message = NULL
            WHERE id = $1
            RETURNING
                id,
                attachment_id,
                status,
                validated_by,
                validated_at
            `,
            [parsedExtractionId, parsedUserId]
        );

        await client.query("COMMIT");
        transactionStarted = false;

        return {
            ...confirmationResult.rows[0],
            itemsCount: itemsResult.rows.length,
            quote: quoteUpdateResult.rows[0],
            total_ttc_verified: true,
        };
    } catch (error) {
        if (transactionStarted) {
            try {
                await client.query("ROLLBACK");
            } catch (rollbackError) {
                console.error(
                    "Erreur rollback de la confirmation IA :",
                    rollbackError.message
                );
            }
        }

        throw error;
    } finally {
        client.release();
    }
};

module.exports = {
    createExtractionRecord,
    saveExtractionResult,
    markExtractionFailed,
    confirmExtraction,
    updateExtractionReview,
    getExtractionsByQuote,
};
