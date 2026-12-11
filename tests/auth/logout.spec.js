
const { test, expect } = require("@playwright/test");
const path = require("path");

require("dotenv").config({
    path: path.resolve(__dirname, "../.env.test"),
});

// =====================================================
// CONFIGURATION
// =====================================================

const email = process.env.EMPLOYEE_EMAIL;
const password = process.env.EMPLOYEE_PASSWORD;

// =====================================================
// CONNEXION
// =====================================================

async function login(page) {
    await page.goto("/login");

    await page.locator("#login-email").fill(email);
    await page.locator("#login-password").fill(password);

    await page.getByRole("button", {
        name: "Se connecter",
    }).click();

    await expect(page).not.toHaveURL(/\/login$/);

    // Attendre le chargement de la sidebar
    await page.locator(".sidebar__logout").waitFor({
        state: "visible",
        timeout: 15000,
    });
}

// =====================================================
// DÉCONNEXION
// =====================================================

async function logout(page) {
    const logoutButton = page.locator(".sidebar__logout");

    // Attendre que le bouton soit disponible
    await logoutButton.waitFor({
        state: "visible",
        timeout: 15000,
    });

    await expect(logoutButton).toBeEnabled();

    // Cliquer sur Déconnexion
    await logoutButton.click();

    // Vérifier la redirection
    await expect(page).toHaveURL(/\/login$/, {
        timeout: 15000,
    });
}

// =====================================================
// TESTS LOGOUT
// =====================================================

test.describe("Authentification - Déconnexion", () => {

    test.beforeEach(async ({ page }) => {
        test.skip(
            !email || !password,
            "Identifiants EMPLOYEE manquants dans .env.test"
        );

        await login(page);
    });

    // -------------------------------------------------
    // TEST 1 : Affichage du bouton
    // -------------------------------------------------

    test("Afficher le bouton de déconnexion", async ({ page }) => {
        const logoutButton = page.locator(".sidebar__logout");

        await expect(logoutButton).toBeVisible();

        await expect(
            logoutButton.getByText("Déconnexion")
        ).toBeVisible();
    });

    // -------------------------------------------------
    // TEST 2 : Déconnexion
    // -------------------------------------------------

    test("Déconnecter correctement l'utilisateur", async ({ page }) => {
        await logout(page);

        await expect(page).toHaveURL(/\/login$/);
    });

    // -------------------------------------------------
    // TEST 3 : Suppression du token
    // -------------------------------------------------

    test("Supprimer le token après la déconnexion", async ({ page }) => {
        const tokenBefore = await page.evaluate(() => {
            return localStorage.getItem("ha_it_access_token");
        });

        expect(tokenBefore).toBeTruthy();

        await logout(page);

        await expect.poll(async () => {
            return page.evaluate(() => {
                return localStorage.getItem("ha_it_access_token");
            });
        }).toBeNull();
    });

    // -------------------------------------------------
    // TEST 4 : Suppression des informations utilisateur
    // -------------------------------------------------

    test("Supprimer les informations utilisateur après la déconnexion", async ({ page }) => {
        const userBefore = await page.evaluate(() => {
            return localStorage.getItem("ha_it_auth");
        });

        expect(userBefore).toBeTruthy();

        await logout(page);

        await expect.poll(async () => {
            return page.evaluate(() => {
                return localStorage.getItem("ha_it_auth");
            });
        }).toBeNull();
    });

    // -------------------------------------------------
    // TEST 5 : Protection du dashboard
    // -------------------------------------------------

    test("Empêcher l'accès au dashboard après la déconnexion", async ({ page }) => {
        await logout(page);

        await page.goto("/dashboard");

        await expect(page).toHaveURL(/\/login$/);
    });

    // -------------------------------------------------
    // TEST 6 : Protection des autres routes
    // -------------------------------------------------

    test("Empêcher l'accès aux autres pages protégées après la déconnexion", async ({ page }) => {
        await logout(page);

        const protectedRoutes = [
            "/manager/dashboard",
            "/purchase/dashboard",
            "/admin/dashboard",
            "/admin/users",
        ];

        for (const route of protectedRoutes) {
            await page.goto(route);

            await expect(page).toHaveURL(/\/login$/, {
                timeout: 10000,
            });
        }
    });

    // -------------------------------------------------
    // TEST 7 : Persistance de la déconnexion
    // -------------------------------------------------

    test("Ne pas conserver une session après actualisation", async ({ page }) => {
        await logout(page);

        await page.reload();

        await expect(page).toHaveURL(/\/login$/);

        const token = await page.evaluate(() => {
            return localStorage.getItem("ha_it_access_token");
        });

        expect(token).toBeNull();
    });
});
