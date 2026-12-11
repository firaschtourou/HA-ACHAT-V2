
require("dotenv").config();

const { ImapFlow } = require("imapflow");
const { simpleParser } = require("mailparser");

async function testBounceDetails() {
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
            const uid = 14384;

            console.log(`Lecture du bounce UID ${uid}...`);

            for await (const message of client.fetch(
                [uid],
                { uid: true, source: true },
                { uid: true }
            )) {
                if (!message.source) {
                    console.log("Contenu du message introuvable.");
                    continue;
                }

                const parsed = await simpleParser(message.source);

                console.log("\n========== INFORMATIONS DU BOUNCE ==========");

                console.log("Sujet :", parsed.subject);
                console.log("Expéditeur :", parsed.from?.text);
                console.log("Date :", parsed.date);
                console.log("Message-ID du bounce :", parsed.messageId);

                console.log("\n========== EN-TÊTES ==========");

                for (const [key, value] of parsed.headers) {
                    if (
                        key.includes("message-id") ||
                        key.includes("recipient") ||
                        key.includes("return-path") ||
                        key.includes("delivery")
                    ) {
                        console.log(`${key} :`, value);
                    }
                }

                console.log("\n========== CONTENU TEXTE ==========");
                console.log(parsed.text || "Aucun contenu texte.");

                console.log("\n========== PIÈCES JOINTES ==========");

                for (const attachment of parsed.attachments || []) {
                    console.log("--------------------------------");
                    console.log("Nom :", attachment.filename);
                    console.log("Type :", attachment.contentType);

                    if (
                        attachment.contentType === "message/delivery-status" ||
                        attachment.contentType === "text/plain"
                    ) {
                        console.log(
                            attachment.content.toString("utf8")
                        );
                    }
                }

                console.log("\n========== FIN DU BOUNCE ==========");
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

testBounceDetails();
