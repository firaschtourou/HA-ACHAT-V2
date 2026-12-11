
require("dotenv").config();
const { ImapFlow } = require("imapflow");

async function testBounceSearch() {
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
            // Rechercher les emails des 30 derniers jours
            const since = new Date();
            since.setDate(since.getDate() - 30);

            console.log("Recherche des emails de non-livraison...");

            const searches = [
                { since, from: "mailer-daemon" },
                { since, from: "postmaster" },
                { since, subject: "Delivery Status Notification" },
                { since, subject: "Undelivered Mail Returned to Sender" },
                { since, subject: "Delivery incomplete" },
            ];

            const uidSet = new Set();

            for (const criteria of searches) {
                const results = await client.search(criteria, { uid: true });

                if (results) {
                    results.forEach(uid => uidSet.add(uid));
                }
            }

            const uids = [...uidSet];

            console.log("Nombre de messages suspects :", uids.length);

            if (uids.length === 0) {
                console.log("Aucun email de non-livraison trouvé.");
                return;
            }

            console.log("\nListe des messages :\n");

            let count = 0;

            for await (const message of client.fetch(
                uids,
                { uid: true, envelope: true },
                { uid: true }
            )) {
                const envelope = message.envelope || {};

                console.log("--------------------------------");
                console.log("UID :", message.uid);
                console.log("Date :", envelope.date);
                console.log("Expéditeur :", envelope.from?.map(x => x.address).join(", "));
                console.log("Sujet :", envelope.subject);
                console.log("Message-ID :", envelope.messageId);

                count++;

                if (count >= 20) {
                    console.log("\nLimite de 20 messages affichés.");
                    break;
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

testBounceSearch();
