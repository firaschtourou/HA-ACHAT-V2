
require("dotenv").config();
const { ImapFlow } = require("imapflow");

async function testImapConnection() {
    const client = new ImapFlow({
        host: process.env.MAIL_IMAP_HOST,
        port: Number(process.env.MAIL_IMAP_PORT),
        secure: process.env.MAIL_IMAP_SECURE === "true",
        auth: {
            user: process.env.MAIL_IMAP_USER,
            pass: process.env.MAIL_IMAP_PASSWORD,
        },
        logger: false,
        connectionTimeout: 15000,
        greetingTimeout: 15000,
        socketTimeout: 20000,
    });

    try {
        console.log("Connexion à Gmail IMAP...");

        await client.connect();

        console.log("Connexion IMAP réussie !");
        console.log("Compte :", process.env.MAIL_IMAP_USER);

        const lock = await client.getMailboxLock(
            process.env.MAIL_IMAP_MAILBOX || "INBOX"
        );

        try {
            const mailbox = client.mailbox;
            console.log("Boîte :", mailbox.path);
            console.log("Nombre de messages :", mailbox.exists);
        } finally {
            lock.release();
        }

    } catch (error) {
    console.error("Échec de connexion IMAP :");
    console.error("Message :", error.message);
    console.error("Code :", error.code);
    console.error("Response :", error.response);
    console.error("Response Code :", error.responseCode);
    console.error("Stack :", error.stack);
} finally {
        if (client.usable) {
            await client.logout();
        }
    }
}

testImapConnection();
