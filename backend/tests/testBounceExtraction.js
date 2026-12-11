
require("dotenv").config();

const { ImapFlow } = require("imapflow");
const { simpleParser } = require("mailparser");

function getHeader(headers, name) {
    const value = headers.get(name.toLowerCase());

    if (typeof value === "string") return value;

    if (value && typeof value.text === "string") return value.text;

    return "";
}

function extractBounceInfo(parsed) {
    const attachmentsText = (parsed.attachments || [])
        .map(attachment => attachment.content.toString("utf8"))
        .join("\n");

    const content = [
        parsed.text || "",
        attachmentsText,
    ].join("\n");

    const failedRecipientsHeader = getHeader(
        parsed.headers,
        "x-failed-recipients"
    );

    const originalMessageHeader = getHeader(
        parsed.headers,
        "x-original-message-id"
    );

    // Destinataire : priorité à X-Failed-Recipients
    let recipient = failedRecipientsHeader.match(
        /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i
    )?.[0];

    if (!recipient) {
        recipient = content.match(
            /Final-Recipient:\s*rfc822;\s*([^\s;]+)/i
        )?.[1];
    }

    // Message-ID original : ne pas utiliser le Message-ID du bounce
    let originalMessageId = originalMessageHeader.trim();

    if (!originalMessageId) {
        originalMessageId = content.match(
            /X-Original-Message-ID:\s*(<[^>\r\n]+>)/i
        )?.[1] || "";
    }

    const status = content.match(
        /^\s*Status:\s*([0-9.]+)/im
    )?.[1] || "";

    const diagnostic = content.match(
        /^\s*Diagnostic-Code:\s*([^\r\n]+(?:\r?\n[ \t]+[^\r\n]+)*)/im
    )?.[1]?.replace(/\r?\n[ \t]+/g, " ").trim() || "";

    return {
        recipient: recipient?.trim().toLowerCase() || null,
        originalMessageId: originalMessageId || null,
        status,
        diagnostic,
    };
}

async function testBounceExtraction() {
    const client = new ImapFlow({
        host: process.env.MAIL_IMAP_HOST,
        port: Number(process.env.MAIL_IMAP_PORT),
        secure: process.env.MAIL_IMAP_SECURE === "true",
        auth: {
            user: process.env.MAIL_IMAP_USER,
            pass: process.env.MAIL_IMAP_PASSWORD,
        },
        logger: false,
    });

    try {
        console.log("Connexion à Gmail...");
        await client.connect();

        const lock = await client.getMailboxLock(
            process.env.MAIL_IMAP_MAILBOX || "INBOX"
        );

        try {
            const since = new Date();
            since.setDate(since.getDate() - 30);

            const searches = [
                { since, from: "mailer-daemon" },
                { since, from: "postmaster" },
                { since, subject: "Delivery Status Notification" },
            ];

            const uidSet = new Set();

            for (const criteria of searches) {
                const results = await client.search(criteria, { uid: true });

                if (results) {
                    results.forEach(uid => uidSet.add(uid));
                }
            }

            const uids = [...uidSet];

            console.log("Bounces trouvés :", uids.length);

            for await (const message of client.fetch(
                uids,
                { uid: true, source: true },
                { uid: true }
            )) {
                if (!message.source) continue;

                const parsed = await simpleParser(message.source);
                const info = extractBounceInfo(parsed);

                console.log("\n================================");
                console.log("UID du bounce :", message.uid);
                console.log("Sujet :", parsed.subject);
                console.log("Destinataire :", info.recipient);
                console.log("Message-ID original :", info.originalMessageId);
                console.log("Code de statut :", info.status);
                console.log("Diagnostic :", info.diagnostic);

                if (!info.recipient || !info.originalMessageId) {
                    console.log("ATTENTION : informations incomplètes.");
                }
            }

        } finally {
            lock.release();
        }

    } catch (error) {
        console.error("Erreur :", error.message);
        console.error(error.stack);
    } finally {
        if (client.usable) {
            await client.logout();
        }
    }
}

testBounceExtraction();
