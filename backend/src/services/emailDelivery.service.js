
const { ImapFlow } = require("imapflow");
const { simpleParser } = require("mailparser");

// ============================================================
// CONFIGURATION IMAP
// ============================================================

const getImapConfig = () => {
    const required = [
        "MAIL_IMAP_HOST",
        "MAIL_IMAP_PORT",
        "MAIL_IMAP_USER",
        "MAIL_IMAP_PASSWORD",
    ];

    const missing = required.filter(
        (key) => !String(process.env[key] || "").trim()
    );

    if (missing.length) {
        throw new Error(
            `Configuration IMAP incomplète : ${missing.join(", ")}`
        );
    }

    const port = Number(process.env.MAIL_IMAP_PORT);

    if (!Number.isInteger(port) || port <= 0) {
        throw new Error("MAIL_IMAP_PORT est invalide.");
    }

    return {
        host: process.env.MAIL_IMAP_HOST,
        port,
        secure:
            String(process.env.MAIL_IMAP_SECURE || "true")
                .trim()
                .toLowerCase() === "true",
        auth: {
            user: process.env.MAIL_IMAP_USER,
            pass: process.env.MAIL_IMAP_PASSWORD,
        },
        logger: false,
        socketTimeout: 30000,
    };
};

// ============================================================
// NORMALISATION
// ============================================================

const normalizeEmail = (value) =>
    String(value || "")
        .trim()
        .replace(/^<|>$/g, "")
        .toLowerCase();

const normalizeMessageId = (value) =>
    String(value || "")
        .trim()
        .replace(/^<+|>+$/g, "")
        .toLowerCase();

const getHeader = (parsed, name) => {
    const value = parsed.headers?.get(name.toLowerCase());

    if (Array.isArray(value)) {
        return String(value[0]?.text || value[0] || "").trim();
    }

    if (value && typeof value === "object") {
        return String(value.text || value.value || "").trim();
    }

    return String(value || "").trim();
};

// ============================================================
// EXTRACTION DES CONTENUS MIME
// ============================================================

/**
 * Récupère les informations textuelles du message principal
 * et des éventuelles parties MIME de type delivery-status.
 */
const getBounceContent = (parsed) => {
    const contents = [];

    if (parsed.text) {
        contents.push(String(parsed.text));
    }

    for (const attachment of parsed.attachments || []) {
        const contentType = String(
            attachment.contentType || ""
        ).toLowerCase();

        if (
            contentType.includes("delivery-status") ||
            contentType.includes("rfc822")
        ) {
            if (attachment.content) {
                contents.push(
                    attachment.content.toString("utf8")
                );
            }
        }
    }

    return contents.join("\n");
};

// ============================================================
// EXTRACTION DES CHAMPS DSN
// ============================================================

/**
 * Extrait un champ DSN en acceptant les espaces et
 * les retours à la ligne présents dans les notifications.
 */
const extractDsnField = (content, fieldName) => {
    const escapedName = fieldName.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
    );

    const regex = new RegExp(
        `(?:^|\\r?\\n)${escapedName}:\\s*([^\\r\\n]*(?:\\r?\\n[ \\t]+[^\\r\\n]*)*)`,
        "im"
    );

    const match = String(content || "").match(regex);

    return match
        ? match[1].replace(/\r?\n[ \t]+/g, " ").trim()
        : "";
};

// ============================================================
// IDENTIFICATION DES NOTIFICATIONS DE REJET
// ============================================================

const isBounceNotification = (parsed) => {
    const from = normalizeEmail(
        parsed.from?.value?.[0]?.address
    );

    const subject = String(parsed.subject || "");

    const isSystemSender =
        /(?:mailer-daemon|postmaster)/i.test(from);

    const isFailureSubject =
        /delivery status notification|undelivered mail|delivery failure|mail delivery failed|returned mail|delivery has failed|delivery incomplete/i.test(
            subject
        );

    return isSystemSender && isFailureSubject;
};

// ============================================================
// EXTRACTION D'UN BOUNCE
// ============================================================

const extractBounce = async (source, uid) => {
    const parsed = await simpleParser(source);

    if (!isBounceNotification(parsed)) {
        return null;
    }

    const content = getBounceContent(parsed);

    // Message-ID original.
    // Gmail utilise fréquemment X-Original-Message-ID.
    const originalMessageId =
        getHeader(parsed, "x-original-message-id") ||
        extractDsnField(content, "Original-Message-ID") ||
        extractDsnField(content, "X-Original-Message-ID");

    // Destinataire concerné.
    const finalRecipient = extractDsnField(
        content,
        "Final-Recipient"
    );

    const originalRecipient = extractDsnField(
        content,
        "Original-Recipient"
    );

    const recipientValue =
        finalRecipient || originalRecipient;

    const recipientMatch = recipientValue.match(
        /(?:rfc822|utf-8)\s*;\s*(.+)$/i
    );

    const recipient = normalizeEmail(
        recipientMatch?.[1] || ""
    );

    // Informations DSN.
    const action = extractDsnField(content, "Action")
        .toLowerCase();

    const statusCode = extractDsnField(
        content,
        "Status"
    );

    const diagnostic = extractDsnField(
        content,
        "Diagnostic-Code"
    );

    // Certaines notifications Gmail contiennent le diagnostic
    // dans le texte sans respecter exactement le format DSN.
    const fallbackDiagnostic =
        diagnostic ||
        content.match(
            /(?:The email account that you tried to reach|Address not found|550 5\.[0-9.]+)[^\r\n]*/i
        )?.[0] ||
        "";

    const normalizedMessageId =
        normalizeMessageId(originalMessageId);

    // Sécurité : il faut obligatoirement les deux informations
    // pour associer un rejet à un fournisseur.
    if (
        !recipient ||
        !normalizedMessageId ||
        (action && action !== "failed")
    ) {
        return null;
    }

    return {
        uid,
        bounceMessageId: parsed.messageId || null,
        originalMessageId: originalMessageId.trim(),
        normalizedOriginalMessageId: normalizedMessageId,
        recipient,
        action: action || "failed",
        statusCode,
        diagnostic: fallbackDiagnostic.trim(),
        subject: String(parsed.subject || ""),
        receivedAt: parsed.date || null,
    };
};

// ============================================================
// RECHERCHE DES NOTIFICATIONS GMAIL
// ============================================================

const checkBounces = async ({ sinceDays = 30 } = {}) => {
    const days = Number(sinceDays);

    if (!Number.isInteger(days) || days < 1 || days > 365) {
        throw new Error(
            "sinceDays doit être un entier entre 1 et 365."
        );
    }

    const client = new ImapFlow(getImapConfig());

    let lock = null;

    try {
        await client.connect();

        const mailbox =
            process.env.MAIL_IMAP_MAILBOX || "INBOX";

        lock = await client.getMailboxLock(mailbox);

        const since = new Date();
        since.setDate(since.getDate() - days);

        // Recherche des notifications provenant des systèmes
        // de notification de rejet.
        const [mailerDaemonUids, postmasterUids] =
            await Promise.all([
                client.search(
                    {
                        since,
                        from: "mailer-daemon",
                    },
                    { uid: true }
                ),
                client.search(
                    {
                        since,
                        from: "postmaster",
                    },
                    { uid: true }
                ),
            ]);

        const uids = [
            ...new Set([
                ...(mailerDaemonUids || []),
                ...(postmasterUids || []),
            ]),
        ];

        const bounces = [];

        let unreadable = 0;

        for (const uid of uids) {
            try {
                const message = await client.fetchOne(
                    uid,
                    {
                        source: true,
                        internalDate: true,
                    },
                    { uid: true }
                );

                if (!message?.source) {
                    continue;
                }

                const bounce = await extractBounce(
                    message.source,
                    uid
                );

                if (bounce) {
                    bounces.push({
                        ...bounce,
                        receivedAt:
                            bounce.receivedAt ||
                            message.internalDate ||
                            null,
                    });
                }
            } catch (error) {
                unreadable++;

                console.error(
                    `[Email IMAP] Impossible de lire le message UID ${uid}:`,
                    error.message
                );
            }
        }

        return {
            mailbox,
            scanned: uids.length,
            bounceCount: bounces.length,
            unreadable,
            bounces,
        };
    } finally {
        if (lock) {
            lock.release();
        }

        if (client.usable) {
            await client.logout().catch(() => {});
        }
    }
};

// ============================================================
// EXPORTS
// ============================================================

module.exports = {
    checkBounces,
    normalizeEmail,
    normalizeMessageId,
};
