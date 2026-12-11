
require("dotenv").config({ path: ".env.test" });

const { defineConfig, devices } = require("@playwright/test");

module.exports = defineConfig({

    // Les dossiers admin, employee, manager, etc.
    testDir: ".",

    // Fichiers de tests
    testMatch: "**/*.spec.js",

    // Ignorer les dépendances
    testIgnore: [
        "**/node_modules/**",
        "**/playwright-report/**",
        "**/test-results/**",
    ],

    // Temps maximum d'un test
    timeout: 30_000,

    expect: {
        timeout: 10_000,
    },

    // Exécution séquentielle pour éviter les conflits entre comptes
    fullyParallel: false,
    workers: 1,

    // Relancer les tests échoués sur CI
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 2 : 0,

    // Rapports
    reporter: [
        ["list"],
        [
            "html",
            {
                outputFolder: "playwright-report",
                open: "never",
            },
        ],
    ],

    // Configuration navigateur
    use: {
        baseURL: process.env.BASE_URL || "http://localhost:3000",

        browserName: "chromium",

        headless: true,

        viewport: {
            width: 1440,
            height: 900,
        },

        screenshot: "only-on-failure",

        video: "retain-on-failure",

        trace: "retain-on-failure",

        actionTimeout: 15_000,
    },

    projects: [
        {
            name: "Desktop Chrome",
            use: {
                ...devices["Desktop Chrome"],
            },
        },
    ],
});
