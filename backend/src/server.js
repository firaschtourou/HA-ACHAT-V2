
require("dotenv").config();

const app = require("./app");
const pool = require("./config/database");

const {
    verifyPurchaseOrderEmails,
} = require("./services/emailBounce.service");

const responsableAchatService = require(
    "./services/responsableAchat.service"
);

const PORT = process.env.PORT || 5000;

// ============================================================
// CONFIGURATION DE LA VERIFICATION AUTOMATIQUE DES EMAILS
// ============================================================

const BOUNCE_CHECK_INTERVAL_MINUTES = Number(
    process.env.MAIL_BOUNCE_CHECK_INTERVAL_MINUTES || 5
);

let bounceVerificationRunning = false;

// ============================================================
// CONFIGURATION DES FOURNISSEURS SANS REPONSE
// ============================================================

const SUPPLIER_NO_RESPONSE_CHECK_INTERVAL_HOURS = Number(
    process.env.SUPPLIER_NO_RESPONSE_CHECK_INTERVAL_HOURS || 24
);

let supplierNoResponseCheckRunning = false;

// ============================================================
// VERIFICATION AUTOMATIQUE DES EMAILS
// ============================================================

const runPurchaseOrderEmailVerification = async () => {
    if (bounceVerificationRunning) {
        console.log(
            "[Email Bounce] Une vérification est déjà en cours."
        );
        return;
    }

    bounceVerificationRunning = true;

    try {
        console.log(
            "\n[Email Bounce] Lancement de la vérification automatique..."
        );

        const result = await verifyPurchaseOrderEmails({
            sinceDays: 30,
        });

        console.log("[Email Bounce] Bilan :", {
            success: result.success,
            validationSuspended: result.validationSuspended,
            reason: result.reason || null,
            mailbox: result.mailbox,
            scanned: result.scanned,
            bounceCount: result.bounceCount,
            unreadable: result.unreadable,
            failed: result.failed,
            notAssociated: result.notAssociated,
            errors: result.errors,
            sent: result.sent,
        });

        if (result.validationSuspended) {
            console.warn(
                "[Email Bounce] Validation suspendue. Vérifie les notifications et les erreurs."
            );
        }
    } catch (error) {
        console.error(
            "[Email Bounce] Erreur pendant la vérification :",
            error.message
        );
    } finally {
        bounceVerificationRunning = false;
    }
};

// ============================================================
// AUTOMATISATION : FOURNISSEURS SANS REPONSE APRES 2 MOIS
// ============================================================

const runSupplierNoResponseCheck = async () => {
    if (supplierNoResponseCheckRunning) {
        console.log(
            "[Supplier No Response] Une vérification est déjà en cours."
        );
        return;
    }

    supplierNoResponseCheckRunning = true;

    try {
        console.log(
            "\n[Supplier No Response] Vérification des fournisseurs sans réponse..."
        );

        const result =
            await responsableAchatService
                .markExpiredSupplierConsultationsAsNoResponse();

        console.log("[Supplier No Response] Bilan :", {
            success: result.success,
            updatedCount: result.updatedCount,
        });

        if (result.updatedCount > 0) {
            console.log(
                `[Supplier No Response] ${result.updatedCount} fournisseur(s) passé(s) à SANS_REPONSE.`
            );
        } else {
            console.log(
                "[Supplier No Response] Aucun fournisseur à mettre à jour."
            );
        }
    } catch (error) {
        console.error(
            "[Supplier No Response] Erreur pendant la vérification :",
            error.message
        );
    } finally {
        supplierNoResponseCheckRunning = false;
    }
};

// ============================================================
// DEMARRAGE DU SERVEUR
// ============================================================

const startServer = async () => {
    try {
        await pool.query("SELECT NOW()");

        console.log("✅ Database connection successful");

        const server = app.listen(PORT, () => {
            console.log(
                `🚀 Server running on http://localhost:${PORT}`
            );

            console.log(
                `💚 Health check: http://localhost:${PORT}/api/health`
            );

            console.log(
                `📧 Email bounce verification: every ${BOUNCE_CHECK_INTERVAL_MINUTES} minutes`
            );

            console.log(
                `📋 Supplier no-response verification: every ${SUPPLIER_NO_RESPONSE_CHECK_INTERVAL_HOURS} hours`
            );

            // Première vérification des emails au démarrage
            runPurchaseOrderEmailVerification();

            // Vérifications suivantes des emails
            const verificationTimer = setInterval(
                runPurchaseOrderEmailVerification,
                BOUNCE_CHECK_INTERVAL_MINUTES * 60 * 1000
            );

            verificationTimer.unref?.();

            // Première vérification des fournisseurs au démarrage
            runSupplierNoResponseCheck();

            // Vérification automatique quotidienne
            const supplierNoResponseTimer = setInterval(
                runSupplierNoResponseCheck,
                SUPPLIER_NO_RESPONSE_CHECK_INTERVAL_HOURS * 60 * 60 * 1000
            );

            supplierNoResponseTimer.unref?.();
        });

        server.on("error", (error) => {
            console.error(
                "❌ Server error:",
                error.message
            );
        });
    } catch (error) {
        console.error(
            "❌ Unable to connect to PostgreSQL"
        );

        console.error(error.message);

        process.exit(1);
    }
};

startServer();
