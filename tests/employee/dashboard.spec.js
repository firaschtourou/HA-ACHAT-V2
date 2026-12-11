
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
// FONCTION DE CONNEXION
// =====================================================

async function login(page) {
    await page.goto("/login");

    await page.locator("#login-email").fill(email);
    await page.locator("#login-password").fill(password);

    await page.getByRole("button", {
        name: "Se connecter",
    }).click();

    await expect(page).toHaveURL(/\/dashboard$/, {
        timeout: 15000,
    });
}

// =====================================================
// TESTS DASHBOARD EMPLOYEE
// =====================================================

test.describe("Employé - Tableau de bord", () => {

    test.beforeEach(async ({ page }) => {
        test.skip(
            !email || !password,
            "Identifiants EMPLOYEE manquants dans .env.test"
        );

        await login(page);
    });

    // -------------------------------------------------
    // TEST 1 : Accéder au dashboard
    // -------------------------------------------------

    test("Accéder au tableau de bord employé", async ({ page }) => {
        await expect(page).toHaveURL(/\/dashboard$/);
    });

    // -------------------------------------------------
    // TEST 2 : Afficher la sidebar
    // -------------------------------------------------

    test("Afficher la barre latérale", async ({ page }) => {
        await expect(
            page.locator(".sidebar")
        ).toBeVisible();

        await expect(
            page.locator(".sidebar__nav")
        ).toBeVisible();
    });

    // -------------------------------------------------
    // TEST 3 : Afficher le rôle utilisateur
    // -------------------------------------------------

    test("Afficher le rôle de l'employé", async ({ page }) => {
        await expect(
            page.locator(".sidebar__role")
        ).toBeVisible();
    });

    // -------------------------------------------------
    // TEST 4 : Afficher le nom de l'utilisateur
    // -------------------------------------------------

    test("Afficher les informations de l'utilisateur", async ({ page }) => {
        await expect(
            page.locator(".sidebar__user")
        ).toBeVisible();

        await expect(
            page.locator(".sidebar__user-info strong")
        ).not.toBeEmpty();
    });

    // -------------------------------------------------
    // TEST 5 : Afficher les liens de navigation
    // -------------------------------------------------

    test("Afficher les liens de navigation employé", async ({ page }) => {
        const expectedLinks = [
            "Vue d'ensemble",
            "Mes demandes d'achat",
            "Créer une demande",
            "Suivi des commandes",
            "Mon compte",
            "Centre d'assistance",
        ];

        for (const label of expectedLinks) {
            await expect(
                page.locator(".sidebar__nav")
                    .getByText(label, { exact: true })
            ).toBeVisible();
        }
    });

    // -------------------------------------------------
    // TEST 6 : Vérifier le lien Mes demandes
    // -------------------------------------------------

    test("Accéder à la page Mes demandes d'achat", async ({ page }) => {
        await page.locator(".sidebar__nav")
            .getByRole("link", {
                name: "Mes demandes d'achat",
            })
            .click();

        await expect(page).toHaveURL(/\/requests$/);
    });

    // -------------------------------------------------
    // TEST 7 : Vérifier le lien Créer une demande
    // -------------------------------------------------

    test("Accéder à la page de création d'une demande", async ({ page }) => {
        await page.locator(".sidebar__nav")
            .getByRole("link", {
                name: "Créer une demande",
            })
            .click();

        await expect(page).toHaveURL(/\/requests\/create$/);
    });

    // -------------------------------------------------
    // TEST 8 : Vérifier le lien Suivi des commandes
    // -------------------------------------------------

    test("Accéder au suivi des commandes", async ({ page }) => {
        await page.locator(".sidebar__nav")
            .getByRole("link", {
                name: "Suivi des commandes",
            })
            .click();

        await expect(page).toHaveURL(
            /\/my-purchase-order-tracking$/
        );
    });

    // -------------------------------------------------
    // TEST 9 : Vérifier le lien Mon compte
    // -------------------------------------------------

    test("Accéder à la page Mon compte", async ({ page }) => {
        await page.locator(".sidebar__nav")
            .getByRole("link", {
                name: "Mon compte",
            })
            .click();

        await expect(page).toHaveURL(/\/profile$/);
    });

    // -------------------------------------------------
    // TEST 10 : Vérifier le lien Centre d'assistance
    // -------------------------------------------------

    test("Accéder au centre d'assistance", async ({ page }) => {
        await page.locator(".sidebar__nav")
            .getByRole("link", {
                name: "Centre d'assistance",
            })
            .click();

        await expect(page).toHaveURL(/\/help$/);
    });

    // -------------------------------------------------
    // TEST 11 : Vérifier le lien actif
    // -------------------------------------------------

    test("Mettre en évidence la page active dans la sidebar", async ({ page }) => {
        await expect(
            page.locator(".sidebar__link--active")
        ).toBeVisible();

        await expect(
            page.locator(".sidebar__nav .sidebar__link--active")
        ).toHaveAttribute("href", "/dashboard");
    });

    // -------------------------------------------------
    // TEST 12 : Empêcher l'accès au dashboard après déconnexion
    // -------------------------------------------------

    test("Rediriger vers login après déconnexion", async ({ page }) => {
        await page.locator(".sidebar__logout").click();

        await expect(page).toHaveURL(/\/login$/);

        await page.goto("/dashboard");

        await expect(page).toHaveURL(/\/login$/);
    });
});
