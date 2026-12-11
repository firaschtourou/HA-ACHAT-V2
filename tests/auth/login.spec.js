
const { test, expect } = require("@playwright/test");

const LOGIN_URL = "http://localhost:3000/login";

test.describe("Authentification - Application HA", () => {

    test.beforeEach(async ({ page }) => {
        await page.goto(LOGIN_URL);
    });

    // ==========================================
    // 1. AFFICHAGE DE LA PAGE
    // ==========================================

    test("Afficher correctement la page de connexion", async ({ page }) => {
        await expect(page).toHaveURL(/\/login$/);

        await expect(
            page.getByRole("heading", { name: "Bienvenue" })
        ).toBeVisible();

        await expect(page.locator("#login-email")).toBeVisible();
        await expect(page.locator("#login-password")).toBeVisible();

        await expect(
            page.getByRole("button", { name: /se connecter/i })
        ).toBeVisible();
    });

    // ==========================================
    // 2. VALIDATION DES CHAMPS
    // ==========================================

    test("Refuser une connexion avec les champs vides", async ({ page }) => {
        await page.getByRole("button", {
            name: /se connecter/i
        }).click();

        await expect(page.getByRole("alert")).toContainText(
            "Veuillez saisir votre adresse e-mail."
        );
    });

    test("Refuser une connexion sans adresse e-mail", async ({ page }) => {
        await page.locator("#login-password").fill("Password123");

        await page.getByRole("button", {
            name: /se connecter/i
        }).click();

        await expect(page.getByRole("alert")).toContainText(
            "Veuillez saisir votre adresse e-mail."
        );
    });

    test("Refuser une connexion sans mot de passe", async ({ page }) => {
        await page.locator("#login-email").fill("test@ha.com.tn");

        await page.getByRole("button", {
            name: /se connecter/i
        }).click();

        await expect(page.getByRole("alert")).toContainText(
            "Veuillez saisir votre mot de passe."
        );
    });

    // ==========================================
    // 3. AFFICHER / MASQUER LE MOT DE PASSE
    // ==========================================

    test("Afficher et masquer le mot de passe", async ({ page }) => {
        const password = page.locator("#login-password");

        await password.fill("Password123");

        await expect(password).toHaveAttribute("type", "password");

        await page.getByRole("button", {
            name: "Afficher le mot de passe"
        }).click();

        await expect(password).toHaveAttribute("type", "text");

        await page.getByRole("button", {
            name: "Masquer le mot de passe"
        }).click();

        await expect(password).toHaveAttribute("type", "password");
    });

    // ==========================================
    // 4. IDENTIFIANTS INCORRECTS
    // ==========================================

    test("Refuser une connexion avec des identifiants incorrects", async ({ page }) => {
        await page.locator("#login-email").fill("incorrect@ha.com.tn");
        await page.locator("#login-password").fill("WrongPassword123");

        await page.getByRole("button", {
            name: /se connecter/i
        }).click();

        await expect(page.getByRole("alert")).toBeVisible();

        await expect(page).toHaveURL(/\/login$/);
    });

    // ==========================================
    // 5. CONNEXION REELLE SELON LE ROLE
    // ==========================================

    const accounts = [
        {
            role: "ADMIN",
            email: process.env.ADMIN_EMAIL,
            password: process.env.ADMIN_PASSWORD,
        },
        {
            role: "MANAGER",
            email: process.env.MANAGER_EMAIL,
            password: process.env.MANAGER_PASSWORD,
        },
        {
            role: "EMPLOYEE",
            email: process.env.EMPLOYEE_EMAIL,
            password: process.env.EMPLOYEE_PASSWORD,
        },
        {
            role: "RESPONSABLE_ACHAT",
            email: process.env.ACHAT_EMAIL,
            password: process.env.ACHAT_PASSWORD,
        },
    ];

    for (const account of accounts) {
        test(`Connexion réussie avec le rôle ${account.role}`, async ({ page }) => {

            test.skip(
                !account.email || !account.password,
                `Identifiants ${account.role} absents de .env.test`
            );

            await page.locator("#login-email").fill(account.email);
            await page.locator("#login-password").fill(account.password);

            await page.getByRole("button", {
                name: /se connecter/i
            }).click();

            // Vérifier la redirection après connexion
            await expect(page).toHaveURL(/\/dashboard/);

            // Vérifier la présence du token
            const token = await page.evaluate(() => {
                return localStorage.getItem("ha_it_access_token");
            });

            expect(token).toBeTruthy();

            // Vérifier les informations utilisateur
            const storedUser = await page.evaluate(() => {
                const user = localStorage.getItem("ha_it_auth");
                return user ? JSON.parse(user) : null;
            });

            expect(storedUser).not.toBeNull();
            expect(storedUser.role).toBe(account.role);
            expect(storedUser.email.toLowerCase()).toBe(
                account.email.trim().toLowerCase()
            );
        });
    }

    // ==========================================
    // 6. RESTAURATION DE LA SESSION
    // ==========================================

    test("Conserver la session après actualisation", async ({ page }) => {

        const email = process.env.ADMIN_EMAIL;
        const password = process.env.ADMIN_PASSWORD;

        test.skip(
            !email || !password,
            "Compte ADMIN absent de .env.test"
        );

        await page.locator("#login-email").fill(email);
        await page.locator("#login-password").fill(password);

        await page.getByRole("button", {
            name: /se connecter/i
        }).click();

        await expect(page).toHaveURL(/\/dashboard/);

        const tokenBeforeReload = await page.evaluate(() =>
            localStorage.getItem("ha_it_access_token")
        );

        expect(tokenBeforeReload).toBeTruthy();

        // Actualiser la page
        await page.reload();

        // Vérifier que la session est restaurée
        await expect(page).toHaveURL(/\/dashboard/);

        await expect.poll(async () => {
            return page.evaluate(() => {
                const user = localStorage.getItem("ha_it_auth");
                return user ? JSON.parse(user).role : null;
            });
        }).toBe("ADMIN");

        const tokenAfterReload = await page.evaluate(() =>
            localStorage.getItem("ha_it_access_token")
        );

        expect(tokenAfterReload).toBe(tokenBeforeReload);
    });

});
