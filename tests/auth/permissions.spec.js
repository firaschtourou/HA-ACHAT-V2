
const { test, expect } = require("@playwright/test");
const path = require("path");
require("dotenv").config({
    path: path.resolve(__dirname, "../.env.test"),
});

// Comptes de test
const roles = [
    {
        name: "Employee",
        email: process.env.EMPLOYEE_EMAIL,
        password: process.env.EMPLOYEE_PASSWORD,
        dashboard: "/dashboard",
        forbiddenDashboard: "/admin/dashboard",
    },
    {
        name: "Manager",
        email: process.env.MANAGER_EMAIL,
        password: process.env.MANAGER_PASSWORD,
        dashboard: "/manager/dashboard",
        forbiddenDashboard: "/purchase/dashboard",
    },
    {
        name: "Responsable Achat",
        email: process.env.ACHAT_EMAIL,
        password: process.env.ACHAT_PASSWORD,
        dashboard: "/purchase/dashboard",
        forbiddenDashboard: "/manager/dashboard",
    },
    {
        name: "Admin",
        email: process.env.ADMIN_EMAIL,
        password: process.env.ADMIN_PASSWORD,
        dashboard: "/admin/dashboard",
        forbiddenDashboard: "/dashboard",
    },
];

// Fonction de connexion
async function login(page, email, password) {
    await page.goto("/login");

    await page.locator("#login-email").fill(email);
    await page.locator("#login-password").fill(password);

    await page.getByRole("button", {
        name: "Se connecter",
    }).click();

    await expect(page).not.toHaveURL(/\/login$/);
}

// Vérifier que les identifiants existent
for (const role of roles) {
    test(`${role.name} - identifiants de test configurés`, async () => {
        expect(role.email, `Email ${role.name} manquant`).toBeTruthy();
        expect(role.password, `Mot de passe ${role.name} manquant`).toBeTruthy();
    });
}

// Tests de redirection après connexion
for (const role of roles) {
    test(`${role.name} - redirection vers son dashboard`, async ({ page }) => {
        test.skip(
            !role.email || !role.password,
            `Identifiants ${role.name} non configurés`
        );

        await login(page, role.email, role.password);

        await page.goto("/");

        await expect(page).toHaveURL(
            new RegExp(`${role.dashboard.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/?$`)
        );
    });
}

// Tests d'accès autorisé
for (const role of roles) {
    test(`${role.name} - accès autorisé à son dashboard`, async ({ page }) => {
        test.skip(
            !role.email || !role.password,
            `Identifiants ${role.name} non configurés`
        );

        await login(page, role.email, role.password);

        await page.goto(role.dashboard);

        await expect(page).toHaveURL(
            new RegExp(`${role.dashboard.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/?$`)
        );
    });
}

// Tests d'accès interdit
for (const role of roles) {
    test(`${role.name} - accès interdit au dashboard d'un autre rôle`, async ({ page }) => {
        test.skip(
            !role.email || !role.password,
            `Identifiants ${role.name} non configurés`
        );

        await login(page, role.email, role.password);

        await page.goto(role.forbiddenDashboard);

        await expect(page).toHaveURL(/\/unauthorized$/);
    });
}

// Utilisateur non connecté
test("Utilisateur non connecté - redirection vers login", async ({ page }) => {
    await page.goto("/admin/users");

    await expect(page).toHaveURL(/\/login$/);
});

// Vérifier la protection d'une autre route
test("Utilisateur non connecté - accès interdit au dashboard manager", async ({ page }) => {
    await page.goto("/manager/dashboard");

    await expect(page).toHaveURL(/\/login$/);
});
