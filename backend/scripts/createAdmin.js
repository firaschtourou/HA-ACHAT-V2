
const path = require("path");

require("dotenv").config({
    path: path.resolve(__dirname, "../.env")
});

const pool = require("../src/config/database");
const { hashPassword } = require("../src/utils/password");

async function main() {
    try {
        // Récupérer les informations depuis les arguments
        const [
            firstName,
            lastName,
            email,
            password
        ] = process.argv.slice(2);

        if (!firstName || !lastName || !email || !password) {
            throw new Error(
                'Usage: node scripts/createAdmin.js "Firas" "Chtourou" "email@example.com" "MotDePasse"'
            );
        }

        if (password.length < 8) {
            throw new Error("Le mot de passe doit contenir au moins 8 caractères.");
        }

        console.log("\nConnexion à PostgreSQL...");

        // Vérifier la connexion
        await pool.query("SELECT 1");

        // Vérifier l'existence de l'utilisateur
        const existing = await pool.query(
            "SELECT id FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1",
            [email]
        );

        if (existing.rows.length > 0) {
            throw new Error("Cette adresse e-mail existe déjà.");
        }

        // Générer le hash bcrypt
        const passwordHash = await hashPassword(password);

        console.log("\nMot de passe :", password);
        console.log("Hash bcrypt :", passwordHash);

        // Créer le compte administrateur
        const result = await pool.query(
            `INSERT INTO users (
                first_name,
                last_name,
                email,
                password_hash,
                role,
                department_id,
                position,
                status
            )
            VALUES ($1, $2, $3, $4, 'ADMIN', NULL, 'Administrateur', TRUE)
            RETURNING id, first_name, last_name, email, role, status`,
            [
                firstName,
                lastName,
                email,
                passwordHash
            ]
        );

        console.log("\nAdministrateur créé avec succès !");
        console.table(result.rows);

    } catch (error) {
        console.error("\nErreur :", error.message);
        process.exitCode = 1;

    } finally {
        await pool.end();
    }
}

main();
