
const { test, expect } = require("@playwright/test");
const dotenv = require("dotenv");
const path = require("path");

dotenv.config({
    path: path.resolve(__dirname, "../.env.test"),
});

/* =========================================================
   CONFIGURATION
========================================================= */

const BASE_URL =
    process.env.BASE_URL || "http://localhost:3000";

const MANAGER_EMAIL = process.env.MANAGER_EMAIL;
const MANAGER_PASSWORD = process.env.MANAGER_PASSWORD;

const DASHBOARD_API = "**/api/manager/dashboard";

/* =========================================================
   DONNÉES DE TEST
========================================================= */

const dashboardMock = {
    success: true,
    data: {
        manager: {
            first_name: "ManagerTest",
            department_name: "Informatique",
        },
        statistics: {
            total: 25,
            pending: 5,
            revision: 3,
            approved: 10,
            purchasing: 4,
            inProgress: 2,
            delivered: 1,
        },
        recentRequests: [
            {
                id: 101,
                title: "Ordinateur portable",
                resource_name: "Ordinateur portable",
                request_number: "DEM-2026-001",
                created_at: "2026-11-10T09:00:00.000Z",
                employee_name: "Ahmed Ben Ali",
                department_name: "Informatique",
                priority: "HAUTE",
                status: "EN_ATTENTE",
            },
            {
                id: 102,
                title: "Clavier sans fil",
                resource_name: "Clavier sans fil",
                request_number: "DEM-2026-002",
                created_at: "2026-11-11T10:00:00.000Z",
                employee_name: "Sami Trabelsi",
                department_name: "Informatique",
                priority: "MOYENNE",
                status: "APPROUVEE",
            },
        ],
        recentConsultations: [],
        dailyActivity: [
            {
                date: "2026-11-10",
                requests: 3,
                consultations: 1,
                quotes: 2,
            },
            {
                date: "2026-11-11",
                requests: 5,
                consultations: 2,
                quotes: 1,
            },
        ],
    },
};

const emptyDashboardMock = {
    success: true,
    data: {
        manager: {
            first_name: "ManagerTest",
            department_name: "Informatique",
        },
        statistics: {
            total: 0,
            pending: 0,
            revision: 0,
            approved: 0,
            purchasing: 0,
            inProgress: 0,
            delivered: 0,
        },
        recentRequests: [],
        recentConsultations: [],
        dailyActivity: [],
    },
};

/* =========================================================
   HELPERS
========================================================= */

/**
 * Connexion Manager.
 *
 * Si une session est déjà ouverte, on la conserve.
 * Sinon, on utilise les identifiants du fichier .env.test.
 */

async function loginAsManager(page) {
    // Supprimer les anciennes sessions et les cookies.
    await page.context().clearCookies();

    // Ouvrir l'application pour accéder au localStorage.
    await page.goto(BASE_URL);

    await page.evaluate(() => {
        localStorage.removeItem("ha_it_auth");
        localStorage.removeItem("ha_it_access_token");
        sessionStorage.clear();
    });

    // Recharger l'application sans ancienne session.
    await page.goto(`${BASE_URL}/login`);

    if (!MANAGER_EMAIL || !MANAGER_PASSWORD) {
        throw new Error(
            "MANAGER_EMAIL et MANAGER_PASSWORD doivent être définis dans tests/.env.test."
        );
    }

    const emailInput = page.locator("#login-email");

    await expect(emailInput).toBeVisible({
        timeout: 15000,
    });

    await emailInput.fill(MANAGER_EMAIL);

    await page.locator("#login-password").fill(
        MANAGER_PASSWORD
    );

    await page
        .getByRole("button", {
            name: "Se connecter",
        })
        .click();

    // Vérifier la redirection vers le véritable espace Manager.
    await expect(page).toHaveURL(
        /\/manager\/dashboard$/,
        {
            timeout: 20000,
        }
    );

    // Vérifier le rôle réellement enregistré.
    const storedUser = await page.evaluate(() => {
        const user = localStorage.getItem("ha_it_auth");

        return user ? JSON.parse(user) : null;
    });

    expect(
        storedUser?.role,
        "Le compte utilisé doit posséder le rôle MANAGER."
    ).toBe("MANAGER");

    // Vérifier que le layout Manager est chargé.
    await expect(
        page.locator(".sidebar__logout")
    ).toBeVisible();

    await expect(
        page.locator(".purchase-dashboard")
    ).toBeVisible();
}

/**
 * Interception de l'API du tableau de bord.
 */
async function mockDashboardApi(page, response = dashboardMock) {
    await page.route(DASHBOARD_API, async (route) => {
        await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify(response),
        });
    });
}

/**
 * Ouverture du tableau de bord Manager.
 */
async function openManagerDashboard(page) {
    await loginAsManager(page);

    await expect(
        page.locator(".purchase-dashboard")
    ).toBeVisible({
        timeout: 15000,
    });
}

/* =========================================================
   TESTS : TABLEAU DE BORD MANAGER
========================================================= */

test.describe("Manager - Tableau de bord", () => {
    test.beforeEach(async ({ page }) => {
        await mockDashboardApi(page);
    });

    /* -----------------------------------------------------
       1. AFFICHAGE DU TABLEAU DE BORD
    ----------------------------------------------------- */

    test("Afficher le tableau de bord Manager", async ({ page }) => {
        await openManagerDashboard(page);

        await expect(
            page.locator(".purchase-dashboard")
        ).toBeVisible();

        await expect(
            page.getByRole("heading", {
                name: /Bonjour,/,
            })
        ).toBeVisible();

        await expect(
            page.getByText("ESPACE MANAGER")
        ).toBeVisible();
    });

    /* -----------------------------------------------------
       2. NOM ET DÉPARTEMENT DU MANAGER
    ----------------------------------------------------- */

    test("Afficher le nom du Manager et son département", async ({
        page,
    }) => {
        await openManagerDashboard(page);

        const heading = page.getByRole("heading", {
            name: /Bonjour,/,
        });

        await expect(heading).toBeVisible();

        const managerName = page.locator(
            ".purchase-dashboard h1 span"
        );

        await expect(managerName).toBeVisible();

        await expect(managerName).not.toBeEmpty();

        await expect(
    page.locator(".purchase-dashboard__department")
).toContainText("Informatique");
    });

    /* -----------------------------------------------------
       3. STATISTIQUES DES DEMANDES
    ----------------------------------------------------- */

    test("Afficher les statistiques des demandes", async ({
        page,
    }) => {
        await openManagerDashboard(page);

        const statistics = page.locator(
            '[aria-label="Indicateurs des demandes"]'
        );

        await expect(statistics).toBeVisible();

        const expectedLabels = [
            "Total des demandes",
            "En attente",
            "En révision",
            "Approuvées",
        ];

        for (const label of expectedLabels) {
            await expect(
                statistics.locator(".purchase-stat__title", {
                    hasText: label,
                })
            ).toBeVisible();
        }

        await expect(
            statistics.getByRole("button", {
                name: /Total des demandes/,
            })
        ).toBeVisible();
    });

    /* -----------------------------------------------------
       4. DEMANDES RÉCENTES
    ----------------------------------------------------- */

    test("Afficher les demandes récentes", async ({ page }) => {
        await openManagerDashboard(page);

        await expect(
            page.getByText("Demandes récentes")
        ).toBeVisible();

        await expect(
            page.getByText("Ordinateur portable")
        ).toBeVisible();

        await expect(
            page.getByText("Clavier sans fil")
        ).toBeVisible();

        await expect(
            page.getByText("Ahmed Ben Ali")
        ).toBeVisible();

        await expect(
            page.getByText("Sami Trabelsi")
        ).toBeVisible();
    });

    /* -----------------------------------------------------
       5. AUCUNE DEMANDE RÉCENTE
    ----------------------------------------------------- */

    test("Afficher un message lorsque aucune demande récente n'existe", async ({
        page,
    }) => {
        await page.unroute(DASHBOARD_API);

        await mockDashboardApi(page, emptyDashboardMock);

        await openManagerDashboard(page);

        await expect(
            page.getByText("Aucune demande récente")
        ).toBeVisible();

        await expect(
            page.getByText("Les demandes apparaîtront ici.")
        ).toBeVisible();
    });

    /* -----------------------------------------------------
       6. NAVIGATION VERS LES DEMANDES
    ----------------------------------------------------- */

    test("Naviguer vers la liste des demandes", async ({ page }) => {
        await openManagerDashboard(page);

        await page
            .getByRole("button", {
                name: "Consulter les demandes",
            })
            .first()
            .click();

        await expect(page).toHaveURL(
            /\/manager\/requests$/
        );
    });

    /* -----------------------------------------------------
       7. NAVIGATION VERS LES DEVIS
    ----------------------------------------------------- */

    test("Naviguer vers les consultations fournisseurs", async ({
        page,
    }) => {
        await openManagerDashboard(page);

        await page
            .getByRole("button", {
                name: "Consultations fournisseurs",
            })
            .click();

        await expect(page).toHaveURL(
            /\/manager\/quotes$/
        );
    });

    /* -----------------------------------------------------
       8. NAVIGATION VERS LES COMMANDES
    ----------------------------------------------------- */

    test("Naviguer vers les commandes", async ({ page }) => {
        await openManagerDashboard(page);

        await page
            .getByRole("button", {
                name: "Commandes",
            })
            .click();

        await expect(page).toHaveURL(
            /\/manager\/purchase-order-tracking$/
        );
    });

    /* -----------------------------------------------------
       9. CHANGEMENT DE PÉRIODE DU GRAPHIQUE
    ----------------------------------------------------- */

    test("Changer la période du graphique", async ({ page }) => {
        await openManagerDashboard(page);

        const chartPeriod = page.getByRole("group", {
            name: "Période du graphique",
        });

        await expect(chartPeriod).toBeVisible();

        await expect(
            chartPeriod.getByRole("button", {
                name: "7 jours",
            })
        ).toBeVisible();

        const thirtyDaysButton = chartPeriod.getByRole(
            "button",
            {
                name: "30 jours",
            }
        );

        await thirtyDaysButton.click();

        await expect(
            thirtyDaysButton
        ).toHaveAttribute("aria-pressed", "true");
    });

    /* -----------------------------------------------------
       10. ACTUALISATION DU TABLEAU DE BORD
    ----------------------------------------------------- */

    test("Actualiser le tableau de bord", async ({ page }) => {
        let requestCount = 0;

        await page.unroute(DASHBOARD_API);

        await page.route(DASHBOARD_API, async (route) => {
            requestCount += 1;

            await route.fulfill({
                status: 200,
                contentType: "application/json",
                body: JSON.stringify(dashboardMock),
            });
        });

        await openManagerDashboard(page);

        // Attendre le premier chargement.
        await expect
            .poll(() => requestCount, {
                timeout: 10000,
            })
            .toBeGreaterThan(0);

        const initialRequestCount = requestCount;

        await page
            .getByRole("button", {
                name: "Actualiser",
            })
            .click();

        // Vérifier qu'une nouvelle requête API est envoyée.
        await expect
            .poll(() => requestCount, {
                timeout: 10000,
            })
            .toBeGreaterThan(initialRequestCount);

        await expect(
            page.getByText(
                "Données synchronisées avec le serveur"
            )
        ).toBeVisible();
    });

    /* -----------------------------------------------------
       11. ERREUR SERVEUR
    ----------------------------------------------------- */

    test("Afficher une erreur lorsque le serveur refuse le chargement", async ({
        page,
    }) => {
        await page.unroute(DASHBOARD_API);

        await page.route(DASHBOARD_API, async (route) => {
            await route.fulfill({
                status: 500,
                contentType: "application/json",
                body: JSON.stringify({
                    success: false,
                    message: "Erreur serveur de test",
                }),
            });
        });

        await openManagerDashboard(page);

        await expect(
            page.getByRole("alert").filter({
                has: page.getByRole("heading", {
                    name: "Impossible de charger le tableau de bord",
                }),
            })
        ).toBeVisible();

        await expect(
            page.getByRole("button", {
                name: "Réessayer",
            })
        ).toBeVisible();
    });
});
