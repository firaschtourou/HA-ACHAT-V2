const crypto = require("crypto");

const passwordResetRepository = require("../repositories/passwordReset.repository");
const emailService = require("./email.service");
const { hashPassword } = require("../utils/password");
const env = require("../config/env");

/* =========================================================
   CONSTANTES
========================================================= */

const GENERIC_MESSAGE =
    "Si un compte correspond à cette adresse e-mail, un code de vérification a été envoyé.";

/* =========================================================
   HELPERS
========================================================= */

/**
 * Normalise une adresse email.
 */
const normalizeEmail = (email) => {
    if (typeof email !== "string" || !email.trim()) {
        throw new Error("INVALID_EMAIL");
    }

    return email.trim().toLowerCase();
};

/**
 * Génère un code numérique sécurisé de 6 chiffres.
 */
const generateVerificationCode = () => {
    return crypto.randomInt(100000, 1000000).toString();
};

/**
 * Génère un token temporaire sécurisé.
 */
const generateResetToken = () => {
    return crypto.randomBytes(32).toString("hex");
};

/**
 * Hash HMAC SHA-256 du code ou du token.
 * Le code/token réel n'est jamais enregistré en clair en BD.
 */
const hashToken = (token) => {
    return crypto
        .createHmac("sha256", env.jwt.secret)
        .update(token)
        .digest("hex");
};

/**
 * Vérifie que le compte existe et qu'il est actif.
 *
 * Le filtrage deleted_at IS NULL doit également être
 * appliqué dans le repository.
 */
const isActiveUser = (user) => {
    return Boolean(user && user.status === true);
};

/**
 * Durée d'expiration en secondes.
 */
const getExpirationInSeconds = () => {
    return env.passwordReset.expiresMinutes * 60;
};

/* =========================================================
   1. FORGOT PASSWORD
========================================================= */

const forgotPassword = async (email) => {
    const normalizedEmail = normalizeEmail(email);

    /*
     * Recherche utilisateur.
     *
     * Le repository doit exclure les utilisateurs archivés :
     * deleted_at IS NULL.
     */

    let user;

    try {
        user = await passwordResetRepository.findUserByEmail(
            normalizedEmail
        );
    } catch (error) {
        console.error(
            "[PASSWORD RESET] Erreur recherche utilisateur :",
            error.message
        );

        throw new Error("PASSWORD_RESET_DATABASE_ERROR");
    }

    /*
     * Ne pas révéler si l'adresse existe.
     */

    if (!isActiveUser(user)) {
        return {
            message: GENERIC_MESSAGE,
            expiresInSeconds: getExpirationInSeconds(),
        };
    }

    /*
     * Invalider les anciennes demandes.
     */

    try {
        await passwordResetRepository.invalidateActiveTokensForUser(
            user.id
        );
    } catch (error) {
        console.error(
            "[PASSWORD RESET] Erreur invalidation anciens tokens :",
            error.message
        );

        throw new Error("PASSWORD_RESET_DATABASE_ERROR");
    }

    /*
     * Générer le code de vérification.
     */

    const code = generateVerificationCode();
    const codeHash = hashToken(code);

    const expiresAt = new Date(
        Date.now() + getExpirationInSeconds() * 1000
    );

    /*
     * Enregistrer le code hashé.
     *
     * IMPORTANT :
     * createResetToken doit vérifier en SQL que :
     * - l'utilisateur existe ;
     * - deleted_at IS NULL ;
     * - status = TRUE.
     *
     * Il doit retourner la ligne créée ou null.
     */

    try {
        const createdToken =
            await passwordResetRepository.createResetToken({
                userId: user.id,
                tokenHash: codeHash,
                expiresAt,
            });

        /*
         * Le compte a éventuellement été archivé
         * entre la recherche et la création du token.
         */

        if (!createdToken) {
            return {
                message: GENERIC_MESSAGE,
                expiresInSeconds: getExpirationInSeconds(),
            };
        }
    } catch (error) {
        console.error(
            "[PASSWORD RESET] Erreur création token :",
            error.message
        );

        throw new Error("PASSWORD_RESET_DATABASE_ERROR");
    }

    /*
     * Envoyer le code par email.
     */

    try {
        await emailService.sendPasswordResetCode({
            email: user.email,
            firstName: user.first_name,
            code,
            expiresMinutes: env.passwordReset.expiresMinutes,
        });
    } catch (error) {
        console.error(
            "[PASSWORD RESET] Erreur envoi email :",
            error.message
        );

        /*
         * Si l'envoi échoue, invalider le code créé.
         */

        try {
            await passwordResetRepository.invalidateActiveTokensForUser(
                user.id
            );
        } catch (cleanupError) {
            console.error(
                "[PASSWORD RESET] Erreur nettoyage token :",
                cleanupError.message
            );
        }

        throw error;
    }

    return {
        message: GENERIC_MESSAGE,
        expiresInSeconds: getExpirationInSeconds(),
    };
};

/* =========================================================
   2. VERIFY RESET CODE
========================================================= */

const verifyResetCode = async (email, code) => {
    const normalizedEmail = normalizeEmail(email);

    /*
     * Validation du code.
     */

    if (
        typeof code !== "string" ||
        !/^\d{6}$/.test(code)
    ) {
        throw new Error("INVALID_RESET_CODE");
    }

    /*
     * Recherche utilisateur.
     *
     * Cette recherche doit exclure les comptes archivés.
     */

    const user = await passwordResetRepository.findUserByEmail(
        normalizedEmail
    );

    if (!isActiveUser(user)) {
        throw new Error("INVALID_RESET_CODE");
    }

    /*
     * Hash du code reçu.
     *
     * Ne jamais afficher le code ou son hash dans les logs.
     */

    const codeHash = hashToken(code);

    /*
     * Recherche du token valide.
     *
     * Le repository doit également vérifier que le compte
     * associé est actif et non archivé.
     */

    const resetToken =
        await passwordResetRepository.findValidToken(codeHash);

    if (!resetToken) {
        throw new Error("INVALID_RESET_CODE");
    }

    /*
     * Vérifier que le token appartient au bon utilisateur.
     */

    if (
        Number(resetToken.user_id) !== Number(user.id)
    ) {
        throw new Error("INVALID_RESET_CODE");
    }

    /*
     * Générer un token temporaire pour la réinitialisation.
     */

    const resetAccessToken = generateResetToken();
    const resetAccessTokenHash = hashToken(resetAccessToken);

    /*
     * Remplacer le hash du code par le hash du token temporaire.
     *
     * Après cette opération :
     * - l'ancien code devient inutilisable ;
     * - le resetToken autorise la réinitialisation.
     *
     * Le repository doit refuser la mise à jour si le compte
     * a été archivé ou désactivé entre-temps.
     */

    const updatedToken =
        await passwordResetRepository.replaceTokenHash({
            id: resetToken.id,
            tokenHash: resetAccessTokenHash,
        });

    if (!updatedToken) {
        throw new Error("INVALID_RESET_CODE");
    }

    return {
        resetToken: resetAccessToken,
        expiresAt: updatedToken.expires_at,
    };
};

/* =========================================================
   3. RESET PASSWORD
========================================================= */

const resetPassword = async (
    resetToken,
    newPassword,
    confirmPassword
) => {
    /*
     * Validation du token.
     */

    if (
        typeof resetToken !== "string" ||
        !resetToken.trim()
    ) {
        throw new Error("INVALID_RESET_TOKEN");
    }

    const normalizedResetToken = resetToken.trim();

    /*
     * Validation des mots de passe.
     */

    if (
        typeof newPassword !== "string" ||
        typeof confirmPassword !== "string"
    ) {
        throw new Error("INVALID_PASSWORD");
    }

    if (newPassword !== confirmPassword) {
        throw new Error("PASSWORDS_DO_NOT_MATCH");
    }

    /*
     * Validation de sécurité du mot de passe.
     */

    if (newPassword.length < 8) {
        throw new Error("WEAK_PASSWORD");
    }

    if (!/[A-Z]/.test(newPassword)) {
        throw new Error("WEAK_PASSWORD");
    }

    if (!/[a-z]/.test(newPassword)) {
        throw new Error("WEAK_PASSWORD");
    }

    if (!/[0-9]/.test(newPassword)) {
        throw new Error("WEAK_PASSWORD");
    }

    /*
     * Hash du token temporaire.
     */

    const tokenHash = hashToken(normalizedResetToken);

    /*
     * Recherche du token valide.
     */

    const token =
        await passwordResetRepository.findValidToken(tokenHash);

    if (!token) {
        throw new Error("INVALID_RESET_TOKEN");
    }

    /*
     * Hash du nouveau mot de passe.
     */

    const passwordHash = await hashPassword(newPassword);

    /*
     * Mise à jour du mot de passe.
     *
     * Le repository doit vérifier :
     * - deleted_at IS NULL ;
     * - status = TRUE.
     *
     * Il doit retourner null si le compte n'est plus disponible.
     */

    const updatedUser =
        await passwordResetRepository.updateUserPassword(
            token.user_id,
            passwordHash
        );

    if (!updatedUser) {
        throw new Error("USER_NOT_FOUND");
    }

    /*
     * Marquer le token utilisé.
     */

    await passwordResetRepository.markTokenAsUsed(token.id);

    /*
     * Invalider les autres tokens actifs de cet utilisateur.
     */

    await passwordResetRepository.invalidateActiveTokensForUser(
        token.user_id
    );

    return {
        success: true,
    };
};

/* =========================================================
   EXPORTS
========================================================= */

module.exports = {
    forgotPassword,
    verifyResetCode,
    resetPassword,
};
