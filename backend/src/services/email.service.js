

const nodemailer = require("nodemailer");
const crypto = require("crypto");


/* =========================================================
   CONFIGURATION SMTP
========================================================= */

const parseBoolean = (value, defaultValue = false) => {
    if (value === undefined || value === null || value === "") {
        return defaultValue;
    }

    return String(value).toLowerCase() === "true";
};

const transporter = nodemailer.createTransport({
    host: process.env.MAIL_HOST,
    port: Number(process.env.MAIL_PORT || 465),
    secure: parseBoolean(process.env.MAIL_SECURE, true),

    auth: {
        user: process.env.MAIL_USER,
        pass: process.env.MAIL_PASSWORD,
    },
});

/* =========================================================
   CONFIGURATION GÉNÉRALE
========================================================= */

const parseFromAddress = () => {
    const from = process.env.MAIL_FROM;

    if (from && from.trim()) {
        return from.trim();
    }

    return {
        name: "Hamadi Abid Resource Management",
        address: process.env.MAIL_USER,
    };
};

const EMAIL_CONFIG = {
    from: parseFromAddress(),

    fromEmail: process.env.MAIL_USER,

    replyTo: process.env.MAIL_USER,

    colors: {
        primary: "#315C60",
        primaryLight: "#EAF1F0",
        text: "#293638",
        muted: "#718083",
        border: "#E7ECEB",
        background: "#F4F6F5",
        white: "#FFFFFF",
    },
};

const DEFAULT_CC_EMAILS = [
    "firaschtourou01@gmail.com",

];

/* =========================================================
   VALIDATION ET NORMALISATION
========================================================= */

const normalizeEmail = (email) => {
    return String(email || "").trim().toLowerCase();
};

const validateEmail = (email) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};

const normalizeEmailList = (emails) => {
    if (!Array.isArray(emails)) {
        return [];
    }

    return [
        ...new Set(
            emails
                .map(normalizeEmail)
                .filter(validateEmail)
        ),
    ];
};

const cleanText = (value, maxLength = 500) => {
    return String(value ?? "")
        .replace(/[\u0000-\u001F\u007F]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, maxLength);
};

const escapeHtml = (value) => {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
};

const safeSubject = (value) => {
    return cleanText(value, 180).replace(/[\r\n]/g, " ");
};

const generateMessageId = () => {
    const domain = String(
        EMAIL_CONFIG.fromEmail.split("@")[1] || "localhost"
    );

    return `<${crypto.randomUUID()}@${domain}>`;
};

/* =========================================================
   NORMALISATION DES ARTICLES
========================================================= */

const formatItems = (items) => {
    if (!Array.isArray(items) || items.length === 0) {
        throw new Error("La consultation doit contenir au moins un article.");
    }

    return items.map((item, index) => {
        const articleName = cleanText(
            item.article_name ||
            item.articleName ||
            item.designation ||
            item.name,
            250
        );

        const quantity = Number(
            item.quantity ?? item.quantite
        );

        const note = cleanText(
            item.note || item.observation || "",
            1000
        );

        if (!articleName) {
            throw new Error(
                `La désignation de l'article ${index + 1} est obligatoire.`
            );
        }

        if (!Number.isFinite(quantity) || quantity <= 0) {
            throw new Error(
                `La quantité de l'article ${index + 1} est invalide.`
            );
        }

        return {
            index: index + 1,
            articleName,
            quantity,
            note,
        };
    });
};

/* =========================================================
   CONSTRUCTION DU TABLEAU HTML
========================================================= */

const buildItemsHtml = (items) => {
    const rows = items.map((item) => {
        return `
            <tr>
                <td style="
                    padding: 15px 12px;
                    border-bottom: 1px solid ${EMAIL_CONFIG.colors.border};
                    color: ${EMAIL_CONFIG.colors.muted};
                    font-size: 13px;
                    text-align: center;
                    vertical-align: top;
                ">
                    ${item.index}
                </td>

                <td style="
                    padding: 15px 12px;
                    border-bottom: 1px solid ${EMAIL_CONFIG.colors.border};
                    color: ${EMAIL_CONFIG.colors.text};
                    font-size: 14px;
                    font-weight: 600;
                    vertical-align: top;
                ">
                    ${escapeHtml(item.articleName)}

                    ${
                        item.note
                            ? `
                                <div style="
                                    margin-top: 6px;
                                    color: ${EMAIL_CONFIG.colors.muted};
                                    font-size: 12px;
                                    font-weight: 400;
                                    line-height: 1.6;
                                ">
                                    ${escapeHtml(item.note)}
                                </div>
                            `
                            : ""
                    }
                </td>

                <td style="
                    padding: 15px 12px;
                    border-bottom: 1px solid ${EMAIL_CONFIG.colors.border};
                    color: ${EMAIL_CONFIG.colors.text};
                    font-size: 14px;
                    text-align: center;
                    vertical-align: top;
                ">
                    ${item.quantity}
                </td>
            </tr>
        `;
    }).join("");

    return `
        <table
            role="presentation"
            width="100%"
            cellpadding="0"
            cellspacing="0"
            border="0"
            style="
                width: 100%;
                border-collapse: collapse;
                border: 1px solid ${EMAIL_CONFIG.colors.border};
                border-radius: 8px;
                overflow: hidden;
            "
        >
            <thead>
                <tr style="background: ${EMAIL_CONFIG.colors.primaryLight};">
                    <th style="
                        padding: 13px 12px;
                        color: ${EMAIL_CONFIG.colors.primary};
                        font-size: 12px;
                        font-weight: 600;
                        text-align: center;
                    ">
                        N°
                    </th>

                    <th style="
                        padding: 13px 12px;
                        color: ${EMAIL_CONFIG.colors.primary};
                        font-size: 12px;
                        font-weight: 600;
                        text-align: left;
                    ">
                        Désignation
                    </th>

                    <th style="
                        padding: 13px 12px;
                        color: ${EMAIL_CONFIG.colors.primary};
                        font-size: 12px;
                        font-weight: 600;
                        text-align: center;
                    ">
                        Quantité
                    </th>
                </tr>
            </thead>

            <tbody>
                ${rows}
            </tbody>
        </table>
    `;
};

/* =========================================================
   CONSTRUCTION DU MESSAGE HTML
========================================================= */

const buildEmailHtml = ({
    supplierName,
    requestTitle,
    items,
}) => {
    const supplier = escapeHtml(supplierName || "Madame, Monsieur");
    const title = escapeHtml(requestTitle || "Demande de devis");

    return `
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Demande de devis</title>
</head>

<body style="
    margin: 0;
    padding: 25px 12px;
    background-color: ${EMAIL_CONFIG.colors.background};
    font-family: Arial, Helvetica, sans-serif;
    color: ${EMAIL_CONFIG.colors.text};
">

    <table
        role="presentation"
        width="100%"
        cellpadding="0"
        cellspacing="0"
        border="0"
        style="max-width: 680px; margin: 0 auto;"
    >
        <tr>
            <td style="
                background: ${EMAIL_CONFIG.colors.white};
                border: 1px solid ${EMAIL_CONFIG.colors.border};
                border-radius: 10px;
                overflow: hidden;
            ">

                <!-- HEADER -->

                <div style="
                    padding: 25px 30px;
                    background: ${EMAIL_CONFIG.colors.primary};
                ">
                    <div style="
                        color: #FFFFFF;
                        font-size: 19px;
                        font-weight: 600;
                        letter-spacing: 0.2px;
                    ">
                        Service Achats
                    </div>

                    <div style="
                        margin-top: 7px;
                        color: #E5EEEE;
                        font-size: 12px;
                    ">
                        Demande de consultation fournisseur
                    </div>
                </div>

                <!-- CONTENT -->

                <div style="padding: 30px;">

                    <p style="
                        margin: 0 0 18px;
                        color: ${EMAIL_CONFIG.colors.text};
                        font-size: 15px;
                        line-height: 1.7;
                    ">
                        Bonjour ${supplier},
                    </p>

                    <p style="
                        margin: 0 0 20px;
                        color: ${EMAIL_CONFIG.colors.text};
                        font-size: 14px;
                        line-height: 1.8;
                    ">
                        Dans le cadre de notre processus d'achat, nous
                        souhaitons recevoir votre meilleure offre de prix
                        concernant les articles suivants :
                    </p>

                    <div style="
                        margin: 0 0 22px;
                        padding: 13px 15px;
                        background: ${EMAIL_CONFIG.colors.primaryLight};
                        border-radius: 7px;
                    ">
                        <div style="
                            color: ${EMAIL_CONFIG.colors.muted};
                            font-size: 11px;
                            margin-bottom: 5px;
                        ">
                            Objet de la demande
                        </div>

                        <div style="
                            color: ${EMAIL_CONFIG.colors.primary};
                            font-size: 14px;
                            font-weight: 600;
                        ">
                            ${title}
                        </div>
                    </div>

                    ${buildItemsHtml(items)}

                    <p style="
                        margin: 24px 0 0;
                        color: ${EMAIL_CONFIG.colors.text};
                        font-size: 14px;
                        line-height: 1.8;
                    ">
                        Nous vous prions de bien vouloir nous transmettre
                        votre devis en réponse à cet e-mail, en joignant
                        le document correspondant.
                    </p>

                    <div style="
                        margin-top: 18px;
                        padding: 14px 16px;
                        background: ${EMAIL_CONFIG.colors.background};
                        border-left: 3px solid ${EMAIL_CONFIG.colors.primary};
                        border-radius: 4px;
                        color: ${EMAIL_CONFIG.colors.muted};
                        font-size: 12px;
                        line-height: 1.7;
                    ">
                        <strong style="color: ${EMAIL_CONFIG.colors.text};">
                            Important :
                        </strong>
                        Merci de conserver les destinataires en copie
                        lors de votre réponse en utilisant
                        « Répondre à tous », afin que les personnes
                        concernées puissent recevoir votre devis.
                    </div>

                    <p style="
                        margin: 25px 0 0;
                        color: ${EMAIL_CONFIG.colors.text};
                        font-size: 14px;
                        line-height: 1.8;
                    ">
                        Nous vous remercions pour votre collaboration
                        et restons à votre disposition pour toute
                        information complémentaire.
                    </p>

                    <p style="
                        margin: 20px 0 0;
                        color: ${EMAIL_CONFIG.colors.text};
                        font-size: 14px;
                        line-height: 1.7;
                    ">
                        Cordialement,<br>
                        <strong>Service Achats</strong>
                    </p>

                </div>

                <!-- FOOTER -->

                <div style="
                    padding: 17px 30px;
                    background: #F8FAF9;
                    border-top: 1px solid ${EMAIL_CONFIG.colors.border};
                    color: ${EMAIL_CONFIG.colors.muted};
                    font-size: 11px;
                    line-height: 1.6;
                    text-align: center;
                ">
                    Cet e-mail a été envoyé automatiquement dans le cadre
                    d'une demande de consultation fournisseur.
                </div>

            </td>
        </tr>
    </table>

</body>
</html>
    `;
};

/* =========================================================
   CONSTRUCTION DU MESSAGE TEXTE
========================================================= */

const buildEmailText = ({
    supplierName,
    requestTitle,
    items,
}) => {
    const lines = items.map((item) => {
        return [
            `${item.index}. ${item.articleName}`,
            `   Quantité : ${item.quantity}`,
            item.note ? `   Note : ${item.note}` : null,
        ]
            .filter(Boolean)
            .join("\n");
    });

    return `
Bonjour ${supplierName || "Madame, Monsieur"},

Dans le cadre de notre processus d'achat, nous souhaitons recevoir votre meilleure offre de prix concernant les articles suivants.

Objet : ${requestTitle || "Demande de devis"}

${lines.join("\n\n")}

Nous vous prions de bien vouloir nous transmettre votre devis en réponse à cet e-mail, en joignant le document correspondant.

Important : merci de conserver les destinataires en copie lors de votre réponse en utilisant « Répondre à tous », afin que les personnes concernées puissent recevoir votre devis.

Nous vous remercions pour votre collaboration.

Cordialement,
Service Achats
    `.trim();
};

/* =========================================================
   VÉRIFICATION DE LA CONNEXION SMTP
========================================================= */

const verifyConnection = async () => {
    try {
        await transporter.verify();

        return {
            success: true,
            message: "Connexion au serveur e-mail réussie.",
        };
    } catch (error) {
        console.error(
            "[EMAIL SERVICE] Erreur de connexion SMTP :",
            error.message
        );

        throw new Error(
            "Impossible de se connecter au serveur e-mail."
        );
    }
};

/* =========================================================
   ENVOI DE L'E-MAIL AU FOURNISSEUR
========================================================= */

const sendSupplierConsultationEmail = async ({
    email,
    supplierName,
    consultationNumber,
    requestNumber,
    requestTitle,
    requestDescription,
    items,
    cc = DEFAULT_CC_EMAILS,
    bcc = [],
}) => {
    const recipient = normalizeEmail(email);

    if (!recipient || !validateEmail(recipient)) {
        throw new Error("L'adresse e-mail du fournisseur est invalide.");
    }

    if (!EMAIL_CONFIG.fromEmail || !validateEmail(EMAIL_CONFIG.fromEmail)) {
        throw new Error("L'adresse e-mail d'expédition est invalide.");
    }

    if (!EMAIL_CONFIG.replyTo || !validateEmail(EMAIL_CONFIG.replyTo)) {
        throw new Error("L'adresse e-mail de réponse est invalide.");
    }

    const formattedItems = formatItems(items);

    /*
     * CC : destinataires visibles par le fournisseur.
     * BCC : destinataires cachés.
     *
     * On évite les doublons et on ne met pas le fournisseur
     * dans sa propre liste CC/BCC.
     */

    const ccRecipients = normalizeEmailList(cc)
        .filter((address) => address !== recipient);

    const bccRecipients = normalizeEmailList(bcc)
        .filter(
            (address) =>
                address !== recipient &&
                !ccRecipients.includes(address)
        );

        console.log("\n========== VÉRIFICATION EMAIL ==========");
        console.log("Fournisseur (TO) :", recipient);
        console.log("Destinataires CC :", ccRecipients);
        console.log("Destinataires BCC :", bccRecipients);
        console.log("Nombre de CC :", ccRecipients.length);
        console.log("========================================\n");

    const subjectTitle = safeSubject(
        requestTitle || "Demande de devis"
    );

    const subjectReference = consultationNumber
        ? ` - ${safeSubject(consultationNumber)}`
        : "";

    const subject = `Demande de devis : ${subjectTitle}${subjectReference}`;

    const messageId = generateMessageId();

    const mailOptions = {
        from: EMAIL_CONFIG.from,

        to: recipient,

        cc: ccRecipients,

        bcc: bccRecipients,

        replyTo: EMAIL_CONFIG.replyTo,

        subject,

        messageId,

        text: buildEmailText({
            supplierName,
            requestTitle,
            items: formattedItems,
        }),

        html: buildEmailHtml({
            supplierName,
            requestTitle,
            items: formattedItems,
        }),

        disableFileAccess: true,
        disableUrlAccess: true,
    };

    try {
        const info = await transporter.sendMail(mailOptions);
        console.log("\n========== RÉSULTAT ENVOI EMAIL ==========");
        console.log("Message ID :", info.messageId);
        console.log("Destinataires acceptés :", info.accepted);
        console.log("Destinataires refusés :", info.rejected);
        console.log("CC envoyés :", ccRecipients);
        console.log("==========================================\n");

        return {
            success: true,
            message: "E-mail envoyé avec succès.",

            messageId: info.messageId,

            accepted: info.accepted || [],
            rejected: info.rejected || [],

            recipients: {
                to: recipient,
                cc: ccRecipients,
                bcc: bccRecipients,
            },

            response: info.response || null,
        };
    } catch (error) {
        console.error(
            "[EMAIL SERVICE] Erreur lors de l'envoi :",
            error.message
        );

        throw new Error(
            "Échec de l'envoi de l'e-mail au fournisseur."
        );
    }
};
/* =========================================================
   ENVOI DE LA DEMANDE DE BON DE COMMANDE
========================================================= */

const sendPurchaseOrderEmail = async ({
    email,
    supplierName,
    requestNumber,
    requestTitle,
    items,
    cc = DEFAULT_CC_EMAILS,
    bcc = [],
}) => {
    const recipient = normalizeEmail(email);

    if (!recipient || !validateEmail(recipient)) {
        throw new Error("L'adresse e-mail du fournisseur est invalide.");
    }

    if (!EMAIL_CONFIG.fromEmail || !validateEmail(EMAIL_CONFIG.fromEmail)) {
        throw new Error("L'adresse e-mail d'expédition est invalide.");
    }

    const formattedItems = formatItems(items);

    const ccRecipients = normalizeEmailList(cc)
        .filter((address) => address !== recipient);

    const bccRecipients = normalizeEmailList(bcc)
        .filter(
            (address) =>
                address !== recipient &&
                !ccRecipients.includes(address)
        );

    const supplier = cleanText(
        supplierName || "Madame, Monsieur",
        150
    );

    const title = cleanText(
        requestTitle || "Demande de bon de commande",
        250
    );

    const reference = cleanText(requestNumber || "", 100);

    const messageId = generateMessageId();

    const subject = safeSubject(
        `Demande de bon de commande - ${title}${reference ? ` - ${reference}` : ""}`
    );

    const itemsHtml = buildItemsHtml(formattedItems);

    const itemsText = formattedItems.map((item) => {
        return [
            `${item.index}. ${item.articleName}`,
            `Quantité : ${item.quantity}`,
            item.note ? `Note : ${item.note}` : null,
        ]
            .filter(Boolean)
            .join("\n");
    }).join("\n\n");

    const html = `
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Demande de bon de commande</title>
</head>

<body style="
    margin: 0;
    padding: 25px 12px;
    background-color: ${EMAIL_CONFIG.colors.background};
    font-family: Arial, Helvetica, sans-serif;
    color: ${EMAIL_CONFIG.colors.text};
">

    <table
        role="presentation"
        width="100%"
        cellpadding="0"
        cellspacing="0"
        border="0"
        style="max-width: 680px; margin: 0 auto;"
    >
        <tr>
            <td style="
                background: ${EMAIL_CONFIG.colors.white};
                border: 1px solid ${EMAIL_CONFIG.colors.border};
                border-radius: 10px;
                overflow: hidden;
            ">

                <div style="
                    padding: 25px 30px;
                    background: ${EMAIL_CONFIG.colors.primary};
                ">
                    <div style="
                        color: #FFFFFF;
                        font-size: 19px;
                        font-weight: 600;
                    ">
                        Service Achats
                    </div>

                    <div style="
                        margin-top: 7px;
                        color: #E5EEEE;
                        font-size: 12px;
                    ">
                        Demande de bon de commande
                    </div>
                </div>

                <div style="padding: 30px;">

                    <p style="font-size: 15px; line-height: 1.7;">
                        Bonjour ${escapeHtml(supplier)},
                    </p>

                    <p style="font-size: 14px; line-height: 1.8;">
                        Suite à l'analyse des propositions reçues,
                        nous vous informons que votre offre a été retenue
                        pour les articles suivants.
                    </p>

                    <div style="
                        margin: 20px 0;
                        padding: 13px 15px;
                        background: ${EMAIL_CONFIG.colors.primaryLight};
                        border-radius: 7px;
                    ">
                        <div style="
                            color: ${EMAIL_CONFIG.colors.muted};
                            font-size: 11px;
                            margin-bottom: 5px;
                        ">
                            Demande concernée
                        </div>

                        <div style="
                            color: ${EMAIL_CONFIG.colors.primary};
                            font-size: 14px;
                            font-weight: 600;
                        ">
                            ${escapeHtml(title)}
                        </div>

                        ${
                            reference
                                ? `
                                    <div style="
                                        margin-top: 5px;
                                        color: ${EMAIL_CONFIG.colors.muted};
                                        font-size: 12px;
                                    ">
                                        Référence : ${escapeHtml(reference)}
                                    </div>
                                `
                                : ""
                        }
                    </div>

                    ${itemsHtml}

                    <p style="
                        margin-top: 24px;
                        font-size: 14px;
                        line-height: 1.8;
                    ">
                        Nous vous prions de bien vouloir préparer
                        et nous transmettre le bon de commande
                        correspondant aux articles sélectionnés.
                    </p>

                    <p style="
                        margin-top: 22px;
                        font-size: 14px;
                        line-height: 1.8;
                    ">
                        Nous vous remercions pour votre collaboration.
                    </p>

                    <p style="
                        margin-top: 20px;
                        font-size: 14px;
                        line-height: 1.7;
                    ">
                        Cordialement,<br>
                        <strong>Service Achats</strong>
                    </p>

                </div>

                <div style="
                    padding: 17px 30px;
                    background: #F8FAF9;
                    border-top: 1px solid ${EMAIL_CONFIG.colors.border};
                    color: ${EMAIL_CONFIG.colors.muted};
                    font-size: 11px;
                    text-align: center;
                ">
                    Cet e-mail a été envoyé automatiquement par le
                    système de gestion des ressources.
                </div>

            </td>
        </tr>
    </table>

</body>
</html>
    `;

    const text = `
Bonjour ${supplier},

Suite à l'analyse des propositions reçues, nous vous informons que votre offre a été retenue pour les articles suivants.

Demande : ${title}
${reference ? `Référence : ${reference}` : ""}

${itemsText}

Nous vous prions de bien vouloir préparer et nous transmettre le bon de commande correspondant aux articles sélectionnés.

Nous vous remercions pour votre collaboration.

Cordialement,
Service Achats
    `.trim();


try {
    const info = await transporter.sendMail({
            from: EMAIL_CONFIG.from,
            to: recipient,
            cc: ccRecipients,
            bcc: bccRecipients,
            replyTo: EMAIL_CONFIG.replyTo,
            subject,
            messageId,
            html,
            text,
            disableFileAccess: true,
            disableUrlAccess: true,
        });

        // Normaliser les destinataires acceptés et refusés.
        const accepted = (info.accepted || []).map((value) =>
            normalizeEmail(
                typeof value === "string" ? value : value.address
            )
        );

        const rejected = (info.rejected || []).map((value) =>
            normalizeEmail(
                typeof value === "string" ? value : value.address
            )
        );

        const acceptedBySmtp = accepted.includes(recipient);

        // Le Message-ID réellement retourné par Nodemailer.
        const finalMessageId = String(
            info.messageId || messageId
        ).trim();

        console.log("\n========== RÉSULTAT ENVOI BON DE COMMANDE ==========");
        console.log("Destinataire :", recipient);
        console.log("Message-ID :", finalMessageId);
        console.log("Acceptés :", accepted);
        console.log("Refusés :", rejected);
        console.log("Réponse SMTP :", info.response || null);
        console.log("====================================================\n");

        return {
            success: acceptedBySmtp,
            message: acceptedBySmtp
                ? "E-mail accepté par le serveur SMTP."
                : "Le serveur SMTP n'a pas confirmé l'acceptation du destinataire.",

            messageId: finalMessageId,

            accepted,
            rejected,

            recipients: {
                to: recipient,
                cc: ccRecipients,
                bcc: bccRecipients,
            },

            response: info.response || null,

            smtpAccepted: acceptedBySmtp,
        };

    } catch (error) {
        console.error(
            "[EMAIL SERVICE] Erreur d'envoi de la demande de bon de commande :",
            {
                message: error.message,
                code: error.code,
                response: error.response,
                responseCode: error.responseCode,
            }
        );

        throw error;
    }

};


/* =========================================================
   ENVOI DU CODE DE RÉINITIALISATION DU MOT DE PASSE
========================================================= */

const sendPasswordResetCode = async ({
    email,
    firstName,
    code,
    expiresMinutes,
}) => {
    const recipient = normalizeEmail(email);

    if (!recipient || !validateEmail(recipient)) {
        throw new Error("L'adresse e-mail du destinataire est invalide.");
    }

    if (!EMAIL_CONFIG.fromEmail || !validateEmail(EMAIL_CONFIG.fromEmail)) {
        throw new Error("L'adresse e-mail d'expédition est invalide.");
    }

    if (typeof code !== "string" || !/^\d{6}$/.test(code)) {
        throw new Error("Le code de vérification est invalide.");
    }

    const expiration = Number(expiresMinutes);

    if (!Number.isFinite(expiration) || expiration <= 0) {
        throw new Error("La durée de validité du code est invalide.");
    }

    const safeName = escapeHtml(
        cleanText(firstName || "Utilisateur", 100)
    );

    const messageId = generateMessageId();

    const subject = "Réinitialisation de votre mot de passe - HA ACHAT";

    const html = `
<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Réinitialisation du mot de passe</title>
</head>

<body style="
    margin: 0;
    padding: 25px 12px;
    background: #F4F6F5;
    font-family: Arial, Helvetica, sans-serif;
    color: #293638;
">

    <table
        role="presentation"
        width="100%"
        cellpadding="0"
        cellspacing="0"
        border="0"
        style="max-width: 600px; margin: auto;"
    >
        <tr>
            <td style="
                background: #FFFFFF;
                border: 1px solid #E7ECEB;
                border-radius: 10px;
                overflow: hidden;
            ">

                <div style="
                    padding: 25px 30px;
                    background: #315C60;
                    color: #FFFFFF;
                ">
                    <div style="font-size: 20px; font-weight: bold;">
                        HA ACHAT
                    </div>

                    <div style="
                        margin-top: 6px;
                        font-size: 12px;
                        color: #E5EEEE;
                    ">
                        Hamadi Abid Resource Management
                    </div>
                </div>

                <div style="padding: 30px;">

                    <p style="font-size: 15px; line-height: 1.7;">
                        Bonjour ${safeName},
                    </p>

                    <p style="font-size: 14px; line-height: 1.8;">
                        Nous avons reçu une demande de réinitialisation
                        du mot de passe de votre compte.
                    </p>

                    <p style="
                        margin-top: 25px;
                        text-align: center;
                        font-size: 13px;
                        color: #718083;
                    ">
                        Votre code de vérification :
                    </p>

                    <div style="
                        margin: 15px auto 25px;
                        padding: 20px;
                        background: #EAF1F0;
                        border-radius: 8px;
                        text-align: center;
                    ">
                        <span style="
                            color: #315C60;
                            font-size: 32px;
                            font-weight: bold;
                            letter-spacing: 9px;
                        ">
                            ${code}
                        </span>
                    </div>

                    <p style="
                        font-size: 14px;
                        line-height: 1.8;
                        text-align: center;
                    ">
                        Ce code est valable pendant
                        <strong>${expiration} minute(s)</strong>.
                    </p>

                    <div style="
                        margin-top: 25px;
                        padding: 15px;
                        background: #FFF7ED;
                        border-left: 3px solid #F58220;
                        color: #72502E;
                        font-size: 12px;
                        line-height: 1.7;
                    ">
                        <strong>Important :</strong>
                        Ne communiquez jamais ce code à une autre personne.
                        Si vous n'êtes pas à l'origine de cette demande,
                        ignorez simplement cet e-mail.
                    </div>

                    <p style="
                        margin-top: 25px;
                        font-size: 14px;
                        line-height: 1.7;
                    ">
                        Cordialement,<br>
                        <strong>Équipe HA ACHAT</strong>
                    </p>

                </div>

                <div style="
                    padding: 17px;
                    background: #F8FAF9;
                    border-top: 1px solid #E7ECEB;
                    color: #718083;
                    font-size: 11px;
                    text-align: center;
                ">
                    E-mail automatique - Merci de ne pas répondre.
                </div>

            </td>
        </tr>
    </table>

</body>
</html>
    `;

    const text = `
Bonjour ${cleanText(firstName || "Utilisateur", 100)},

Nous avons reçu une demande de réinitialisation du mot de passe de votre compte HA ACHAT.

Votre code de vérification : ${code}

Ce code est valable pendant ${expiration} minute(s).

Ne communiquez jamais ce code à une autre personne.

Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.

Cordialement,
Équipe HA ACHAT
    `.trim();

    try {
        const info = await transporter.sendMail({
            from: EMAIL_CONFIG.from,
            to: recipient,
            replyTo: EMAIL_CONFIG.replyTo,
            subject,
            messageId,
            html,
            text,
            disableFileAccess: true,
            disableUrlAccess: true,
        });

        console.log("\n========== EMAIL RÉINITIALISATION ==========");
        console.log("Destinataire :", recipient);
        console.log("Message ID :", info.messageId);
        console.log("Acceptés :", info.accepted);
        console.log("Refusés :", info.rejected);
        console.log("============================================\n");

        if (
            info.accepted &&
            !info.accepted.some((value) =>
                normalizeEmail(
                    typeof value === "string" ? value : value.address
                ) === recipient
            )
        ) {
            throw new Error("Le serveur SMTP n'a pas accepté le destinataire.");
        }

        return {
            success: true,
            message: "Code de vérification envoyé avec succès.",
            messageId: info.messageId,
        };

    } catch (error) {
        console.error(
            "[EMAIL SERVICE] Erreur envoi code de réinitialisation :",
            error.message
        );

        throw error;
    }
};


/* =========================================================
   EXPORTS
========================================================= */

module.exports = {
    verifyConnection,
    sendSupplierConsultationEmail,
    sendPurchaseOrderEmail,
    sendPasswordResetCode,
};
