
const isPositiveInteger = (value) =>
    Number.isSafeInteger(Number(value)) && Number(value) > 0;

const validateRequestId = (requestId) => {
    if (!isPositiveInteger(requestId)) {
        return "L'identifiant de la demande est invalide.";
    }

    return null;
};

const validateConsultation = (body) => {
    if (!body || !isPositiveInteger(body.requestId)) {
        return "Une demande valide est obligatoire.";
    }

    if (
        !Array.isArray(body.supplierIds) ||
        body.supplierIds.length === 0
    ) {
        return "Sélectionnez au moins un fournisseur.";
    }

    if (
        body.supplierIds.some((id) => !isPositiveInteger(id))
    ) {
        return "Un ou plusieurs identifiants de fournisseurs sont invalides.";
    }

    const uniqueIds = new Set(body.supplierIds.map(Number));

    if (uniqueIds.size !== body.supplierIds.length) {
        return "Un fournisseur ne peut être sélectionné qu'une seule fois.";
    }

    if (
        body.notes !== undefined &&
        body.notes !== null &&
        typeof body.notes !== "string"
    ) {
        return "Les notes doivent être du texte.";
    }

    if (typeof body.notes === "string" && body.notes.length > 5000) {
        return "Les notes ne doivent pas dépasser 5000 caractères.";
    }

    return null;
};

const validateQuote = (body) => {
    if (!body || !isPositiveInteger(body.consultationSupplierId)) {
        return "Le fournisseur de la consultation est invalide.";
    }

    if (
        body.quoteNumber !== undefined &&
        body.quoteNumber !== null &&
        (
            typeof body.quoteNumber !== "string" ||
            body.quoteNumber.length > 100
        )
    ) {
        return "Le numéro du devis est invalide.";
    }

    if (
        body.currency !== undefined &&
        !/^[A-Za-z]{3}$/.test(body.currency)
    ) {
        return "La devise doit être un code de trois lettres, par exemple TND.";
    }

    if (!Array.isArray(body.items) || body.items.length === 0) {
        return "Le devis doit contenir au moins un article.";
    }

    const itemIds = new Set();

    for (const item of body.items) {
        if (!isPositiveInteger(item.requestItemId)) {
            return "Un identifiant d'article est invalide.";
        }

        if (!isPositiveInteger(item.quantity)) {
            return "La quantité doit être un entier positif.";
        }

        if (
            item.unitPrice === undefined ||
            item.unitPrice === null ||
            item.unitPrice === "" ||
            !Number.isFinite(Number(item.unitPrice)) ||
            Number(item.unitPrice) < 0
        ) {
            return "Le prix unitaire doit être un nombre positif ou nul.";
        }

        if (Number(item.unitPrice) > 99999999999) {
            return "Le prix unitaire est trop élevé.";
        }

        if (itemIds.has(Number(item.requestItemId))) {
            return "Un même article ne peut apparaître qu'une seule fois dans un devis.";
        }

        itemIds.add(Number(item.requestItemId));

        if (
            item.notes !== undefined &&
            item.notes !== null &&
            typeof item.notes !== "string"
        ) {
            return "Les notes d'article doivent être du texte.";
        }
    }

    if (
        body.quoteDate &&
        Number.isNaN(Date.parse(body.quoteDate))
    ) {
        return "La date du devis est invalide.";
    }

    if (
        body.validUntil &&
        Number.isNaN(Date.parse(body.validUntil))
    ) {
        return "La date de validité du devis est invalide.";
    }

    if (
        body.quoteDate &&
        body.validUntil &&
        new Date(body.validUntil) < new Date(body.quoteDate)
    ) {
        return "La validité du devis ne peut pas précéder sa date.";
    }

    return null;
};

module.exports = {
    validateRequestId,
    validateConsultation,
    validateQuote,
};
