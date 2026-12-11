
const { test, expect } = require("@playwright/test");
const path = require("path");
require("dotenv").config({
    path: path.resolve(__dirname, "../.env.test"),
});

const employeeEmail = process.env.EMPLOYEE_EMAIL;
const employeePassword = process.env.EMPLOYEE_PASSWORD;

async function loginAsEmployee(page) {
    if (!employeeEmail || !employeePassword) {
        throw new Error(
            "EMPLOYEE_EMAIL ou EMPLOYEE_PASSWORD manquant dans .env.test"
        );
    }

    await page.goto("/login");

    await page.locator("#login-email").fill(employeeEmail);
    await page.locator("#login-password").fill(employeePassword);

    await page.getByRole("button", {
        name: "Se connecter",
    }).click();

    await expect(
        page.locator(".sidebar__logout")
    ).toBeVisible();
}

test.describe("Employé - Création d'une demande", () => {

    test.beforeEach(async ({ page }) => {
        await loginAsEmployee(page);
        await page.goto("/requests/create");
    });

    test("Afficher la page de création d'une demande", async ({ page }) => {
        await expect(page).toHaveURL(/\/requests\/create$/);

        await expect(
            page.getByRole("heading", {
                name: "Créer une nouvelle demande",
            })
        ).toBeVisible();

        await expect(
            page.locator(".create-request")
        ).toBeVisible();
    });

    test("Afficher le fil d'Ariane", async ({ page }) => {
        await expect(
            page.getByRole("navigation", {
                name: "Fil d’Ariane",
            })
        ).toBeVisible();

        await expect(
            page.locator(".create-request__back")
        ).toContainText("Mes demandes");

        await expect(
            page.locator(".create-request__breadcrumb-current")
        ).toHaveText("Nouvelle demande");
    });

    test("Afficher le panneau des informations de la demande", async ({ page }) => {
        await expect(
            page.getByRole("heading", {
                name: "Informations de la demande",
            })
        ).toBeVisible();

        await expect(
            page.getByRole("region", {
                name: "Formulaire de création de demande",
            })
        ).toBeVisible();

        await expect(
            page.locator(".create-request__content")
        ).toBeVisible();
    });

    test("Afficher la description de la page", async ({ page }) => {
        await expect(
            page.locator(".create-request__description")
        ).toContainText(
            "Faites votre demande de matériel ou de ressources professionnelles"
        );
    });

    test("Ne pas afficher de message d'erreur au chargement", async ({ page }) => {
        await expect(
            page.locator(".create-request__error")
        ).toHaveCount(0);
    });

    test("Afficher le bouton de retour vers Mes demandes", async ({ page }) => {
        const backButton = page.locator(".create-request__back");

        await expect(backButton).toBeVisible();
        await expect(backButton).toBeEnabled();
    });

    test("Retourner vers Mes demandes depuis le fil d'Ariane", async ({ page }) => {
        await page.locator(".create-request__back").click();

        await expect(page).toHaveURL(/\/requests$/);
    });

    test("Retourner vers Mes demandes depuis le pied de page", async ({ page }) => {
        const footerButton = page.locator(
            ".create-request__footer button"
        );

        await expect(footerButton).toBeVisible();
        await footerButton.click();

        await expect(page).toHaveURL(/\/requests$/);
    });

});
