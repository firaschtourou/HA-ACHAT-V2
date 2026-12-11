
const repository = require("../repositories/responsableAchat.repository");

const {
    checkBounces,
    normalizeEmail,
    normalizeMessageId,
} = require("../utils/emailBounce.utils");

// ============================================================
// CONFIGURATION
// ============================================================

const getBounceDelay = () => {
    const value = Number(
        process.env.MAIL_BOUNCE_CHECK_DELAY_MINUTES || 10
    );

    if (!Number.isInteger(value) || value < 1) {
        throw new Error(
            "MAIL_BOUNCE_CHECK_DELAY_MINUTES invalide."
        );
    }

    return value;
};

// ============================================================
// TRAITEMENT DES REJETS
// ============================================================

const processDetectedBounces = async (bounces = []) => {
    const results = [];

    for (const bounce of bounces) {
        const messageId = normalizeMessageId(
            bounce.normalizedOriginalMessageId ||
            bounce.originalMessageId
        );

        const email = normalizeEmail(bounce.recipient);

        if (!messageId || !email) {
            results.push({
                status: "IGNORE",
                reason: "Message-ID ou destinataire absent.",
                bounce,
            });

            continue;
        }

        const diagnostic =
            bounce.diagnostic ||
            bounce.statusCode ||
            "Échec de livraison confirmé par notification.";

        try {
            const updated =
                await repository.markPurchaseOrderEmailAsFailed({
                    messageId,
                    email,
                    errorMessage: diagnostic,
                });

            results.push({
                status: updated ? "ECHEC" : "NON_ASSOCIE",
                email,
                messageId,
                diagnostic,
                logId: updated?.id || null,
            });

        } catch (error) {
            console.error(
                "[Email Bounce] Erreur de mise à jour :",
                error.message
            );

            results.push({
                status: "ERREUR",
                email,
                messageId,
                error: error.message,
            });
        }
    }

    return results;
};

// ============================================================
// VERIFICATION COMPLETE DES BONS DE COMMANDE
// ============================================================

const verifyPurchaseOrderEmails = async ({
    sinceDays = 30,
} = {}) => {
    const delayMinutes = getBounceDelay();

    console.log(
        "\n========== EMAIL BOUNCE CHECK =========="
    );

    console.log(
        "[Email Bounce] Début de la vérification."
    );

    // --------------------------------------------------------
    // 1. SCAN IMAP
    // --------------------------------------------------------

    const scan = await checkBounces({
        sinceDays,
    });

    console.log("[Email Bounce] Résultat du scan :", {
        mailbox: scan.mailbox,
        scanned: scan.scanned,
        bounceCount: scan.bounceCount,
        unreadable: scan.unreadable,
    });

    // --------------------------------------------------------
    // 2. TRAITEMENT DES REJETS
    // --------------------------------------------------------

    const bounceResults = await processDetectedBounces(
        scan.bounces || []
    );

    const failed = bounceResults.filter(
        (item) => item.status === "ECHEC"
    ).length;

    const notAssociated = bounceResults.filter(
        (item) => item.status === "NON_ASSOCIE"
    ).length;

    const errors = bounceResults.filter(
        (item) => item.status === "ERREUR"
    ).length;

    // --------------------------------------------------------
    // 3. SECURITE AVANT VALIDATION
    // --------------------------------------------------------

    // Une notification illisible peut être un rejet.
    // On ne valide donc aucun e-mail tant que le problème
    // n'a pas été examiné.

    if (Number(scan.unreadable || 0) > 0) {
        console.error(
            "[Email Bounce] Validation suspendue : notification(s) illisible(s)."
        );

        return {
            success: false,
            validationSuspended: true,
            reason: "NOTIFICATIONS_ILLISIBLES",
            mailbox: scan.mailbox,
            scanned: scan.scanned,
            bounceCount: scan.bounceCount,
            unreadable: scan.unreadable,
            delayMinutes,
            failed,
            notAssociated,
            errors,
            sent: 0,
            bounceResults,
            sentEmails: [],
        };
    }

    // Si une mise à jour d'un rejet a échoué,
    // on bloque également la validation.

    if (errors > 0) {
        console.error(
            "[Email Bounce] Validation suspendue : erreur(s) de traitement des rejets."
        );

        return {
            success: false,
            validationSuspended: true,
            reason: "ERREUR_TRAITEMENT_REJET",
            mailbox: scan.mailbox,
            scanned: scan.scanned,
            bounceCount: scan.bounceCount,
            unreadable: scan.unreadable,
            delayMinutes,
            failed,
            notAssociated,
            errors,
            sent: 0,
            bounceResults,
            sentEmails: [],
        };
    }

    // --------------------------------------------------------
    // 4. VALIDATION DES EMAILS SANS REJET DETECTE
    // --------------------------------------------------------

    const sentEmails =
        await repository.finalizePurchaseOrderEmailsWithoutBounce({
            delayMinutes,
        });

    console.log(
        `[Email Bounce] ${sentEmails.length} e-mail(s) validé(s) sans rejet détecté.`
    );

    console.log(
        "========== FIN EMAIL BOUNCE CHECK ==========\n"
    );

    // --------------------------------------------------------
    // 5. RESULTAT
    // --------------------------------------------------------

    return {
        success: true,
        validationSuspended: false,
        mailbox: scan.mailbox,
        scanned: scan.scanned,
        bounceCount: scan.bounceCount,
        unreadable: scan.unreadable,
        delayMinutes,
        failed,
        notAssociated,
        errors,
        sent: sentEmails.length,
        bounceResults,
        sentEmails: sentEmails.map((item) => ({
            id: item.id,
            email: item.email,
            messageId: item.message_id,
        })),
    };
};

// ============================================================
// EXPORTS
// ============================================================

module.exports = {
    verifyPurchaseOrderEmails,
    processDetectedBounces,
};
