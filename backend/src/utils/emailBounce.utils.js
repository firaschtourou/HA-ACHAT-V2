
const { ImapFlow } = require("imapflow");
const { simpleParser } = require("mailparser");

// ============================================================
// NORMALISATION
// ============================================================

const normalizeEmail = (value) =>
    String(value || "")
        .trim()
        .toLowerCase()
        .replace(/^<|>$/g, "");

const normalizeMessageId = (value) =>
    String(value || "")
        .trim()
        .replace(/^<|>$/g, "")
        .toLowerCase();

// ============================================================
// CONFIGURATION IMAP
// ============================================================

const getImapConfig = () => {
    const {
        MAIL_IMAP_HOST,
        MAIL_IMAP_PORT,
        MAIL_IMAP_SECURE,
        MAIL_IMAP_USER,
        MAIL_IMAP_PASSWORD,
        MAIL_IMAP_MAILBOX,
    } = process.env;

    if (
        !MAIL_IMAP_HOST ||
        !MAIL_IMAP_USER ||
        !MAIL_IMAP_PASSWORD
    ) {
        throw new Error(
            "Configuration IMAP incomplète. Vérifiez MAIL_IMAP_HOST, MAIL_IMAP_USER et MAIL_IMAP_PASSWORD."
        );
    }

    return {
        host: MAIL_IMAP_HOST,
        port: Number(MAIL_IMAP_PORT || 993),
        secure:
            String(MAIL_IMAP_SECURE || "true").toLowerCase() === "true",
        auth: {
            user: MAIL_IMAP_USER,
            pass: MAIL_IMAP_PASSWORD,
        },
        logger: false,
        tls: {
            rejectUnauthorized: true,
        },
    };
};

// ============================================================
// DÉTECTION DES NOTIFICATIONS DE REJET
// ============================================================

const isBounceMessage = (parsed) => {
    const from = (parsed.from?.text || "").toLowerCase();
    const subject = (parsed.subject || "").toLowerCase();

    const bounceSenders = [
        "mailer-daemon",
        "postmaster",
        "mail delivery subsystem",
        "delivery status notification",
    ];

    const bounceSubjects = [
        "delivery status notification",
        "undelivered mail",
        "delivery failure",
        "delivery failed",
        "mail delivery failed",
        "returned mail",
        "failure notice",
        "address not found",
        "message not delivered",
        "delivery incomplete",
        "recipient address rejected",
    ];

    return (
        bounceSenders.some((value) => from.includes(value)) ||
        bounceSubjects.some((value) => subject.includes(value))
    );
};

// ============================================================
// EXTRACTION DU MESSAGE-ID ORIGINAL
// ============================================================

const extractOriginalMessageId = (parsed) => {
    const headers = parsed.headers;

    const possibleHeaders = [
        "original-message-id",
        "x-original-message-id",
        "x-failed-message-id",
    ];

    for (const header of possibleHeaders) {
        const value = headers.get(header);

        if (value) {
            const normalized = normalizeMessageId(value);

            if (normalized) {
                return normalized;
            }
        }
    }

    // Recherche dans les parties MIME DSN.
    const attachments = parsed.attachments || [];

    for (const attachment of attachments) {
        const contentType = (
            attachment.contentType || ""
        ).toLowerCase();

        const content = attachment.content?.toString("utf8") || "";

        if (
            contentType.includes("delivery-status") ||
            contentType.includes("message")
        ) {
            const match = content.match(
                /(?:Original-Message-ID|X-Original-Message-ID|X-Failed-Message-ID)\s*:\s*(<[^>\s]+>|[^\s\r\n]+)/i
            );

            if (match?.[1]) {
                return normalizeMessageId(match[1]);
            }
        }
    }

    // Certains serveurs placent directement le Message-ID
    // original dans le texte de la notification.
    const text = parsed.text || "";

    const match = text.match(
        /(?:Original-Message-ID|X-Original-Message-ID|X-Failed-Message-ID)\s*:\s*(<[^>\s]+>|[^\s\r\n]+)/i
    );

    if (match?.[1]) {
        return normalizeMessageId(match[1]);
    }

    return null;
};

// ============================================================
// EXTRACTION DU DESTINATAIRE EN ÉCHEC
// ============================================================

const extractBounceRecipient = (parsed) => {
    const headers = parsed.headers;

    const possibleHeaders = [
        "x-failed-recipients",
        "x-failed-recipient",
        "final-recipient",
        "original-recipient",
    ];

    for (const header of possibleHeaders) {
        const value = headers.get(header);

        if (value) {
            const match = String(value).match(
                /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i
            );

            if (match) {
                return normalizeEmail(match[0]);
            }
        }
    }

    const attachments = parsed.attachments || [];

    for (const attachment of attachments) {
        const contentType = (
            attachment.contentType || ""
        ).toLowerCase();

        const content = attachment.content?.toString("utf8") || "";

        if (
            contentType.includes("delivery-status") ||
            contentType.includes("message")
        ) {
            const match = content.match(
                /(?:Final-Recipient|Original-Recipient)\s*:\s*(?:rfc822;)?\s*([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})/i
            );

            if (match?.[1]) {
                return normalizeEmail(match[1]);
            }
        }
    }

    const text = parsed.text || "";

    const patterns = [
        /Final-Recipient\s*:\s*(?:rfc822;)?\s*([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})/i,
        /Original-Recipient\s*:\s*(?:rfc822;)?\s*([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})/i,
        /(?:recipient|to|address)\s*[:<]\s*([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})/i,
    ];

    for (const pattern of patterns) {
        const match = text.match(pattern);

        if (match?.[1]) {
            return normalizeEmail(match[1]);
        }
    }

    return null;
};

// ============================================================
// EXTRACTION DU DIAGNOSTIC
// ============================================================

const extractDiagnostic = (parsed) => {
    const attachments = parsed.attachments || [];

    for (const attachment of attachments) {
        const contentType = (
            attachment.contentType || ""
        ).toLowerCase();

        const content = attachment.content?.toString("utf8") || "";

        if (contentType.includes("delivery-status")) {
            const match = content.match(
                /Diagnostic-Code\s*:\s*([^\r\n]+(?:\r?\n[ \t]+[^\r\n]+)*)/i
            );

            if (match?.[1]) {
                return match[1].replace(/\r?\n[ \t]+/g, " ").trim();
            }
        }
    }

    const text = parsed.text || "";

    const match = text.match(
        /Diagnostic-Code\s*:\s*([^\r\n]+)/i
    );

    if (match?.[1]) {
        return match[1].trim();
    }

    return parsed.subject || "Échec de livraison détecté.";
};

// ============================================================
// ANALYSE D'UN EMAIL
// ============================================================

const parseBounceEmail = async (source) => {
    const parsed = await simpleParser(source);

    if (!isBounceMessage(parsed)) {
        return null;
    }

    const originalMessageId =
        extractOriginalMessageId(parsed);

    const recipient =
        extractBounceRecipient(parsed);

    if (!originalMessageId || !recipient) {
        return {
            originalMessageId: originalMessageId || null,
            normalizedOriginalMessageId:
                originalMessageId || null,
            recipient: recipient || null,
            diagnostic: extractDiagnostic(parsed),
            subject: parsed.subject || "",
            readable: false,
        };
    }

    return {
        originalMessageId,
        normalizedOriginalMessageId:
            normalizeMessageId(originalMessageId),
        recipient,
        diagnostic: extractDiagnostic(parsed),
        subject: parsed.subject || "",
        readable: true,
    };
};

// ============================================================
// SCAN DE LA BOÎTE MAIL
// ============================================================

const checkBounces = async ({
    sinceDays = 30,
} = {}) => {
    const client = new ImapFlow(getImapConfig());

    const bounces = [];

    let scanned = 0;
    let unreadable = 0;
    let mailbox = null;

    try {
        await client.connect();

        mailbox =
            process.env.MAIL_IMAP_MAILBOX || "INBOX";

        const lock = await client.getMailboxLock(mailbox);

        try {
            const since = new Date();

            since.setDate(
                since.getDate() - Number(sinceDays)
            );

            const messages = client.fetch(
                {
                    since,
                },
                {
                    uid: true,
                    source: true,
                    envelope: true,
                }
            );

            for await (const message of messages) {
                scanned++;

                try {
                    if (!message.source) {
                        unreadable++;
                        continue;
                    }

                    const bounce = await parseBounceEmail(
                        message.source
                    );

                    if (bounce) {
                        bounces.push({
                            ...bounce,
                            uid: message.uid,
                        });

                        if (!bounce.readable) {
                            unreadable++;
                        }
                    }
                } catch (error) {
                    unreadable++;

                    console.error(
                        `[Email Bounce] Erreur de lecture UID ${message.uid}:`,
                        error.message
                    );
                }
            }
        } finally {
            lock.release();
        }

        return {
            success: true,
            mailbox,
            scanned,
            bounceCount: bounces.length,
            unreadable,
            bounces,
        };
    } finally {
        if (client.usable) {
            await client.logout();
        }
    }
};

// ============================================================
// EXPORTS
// ============================================================

module.exports = {
    checkBounces,
    parseBounceEmail,
    normalizeEmail,
    normalizeMessageId,
};
