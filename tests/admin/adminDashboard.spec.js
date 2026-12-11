
const { test, expect } = require("@playwright/test");
const path = require("path");
require("dotenv").config({
    path: path.resolve(__dirname, "../.env.test"),
});

/* =========================================================
   CONFIGURATION
========================================================= */

const BASE_URL =
    process.env.BASE_URL || "http://localhost:3000";

const ADMIN_EMAIL =
    process.env.ADMIN_EMAIL || "Admin.ha@ha.com"

const ADMIN_PASSWORD =
    process.env.ADMIN_PASSWORD || "1234567";


const DASHBOARD_ROUTE = "/admin/dashboard";

/*
 * Le motif permet d'intercepter la route API du dashboard,
 * même si l'URL contient des paramètres.
 */
const DASHBOARD_API_PATTERN = "**/api/admin/dashboard**";

/* =========================================================
   DONNÉES DE TEST
========================================================= */

const mockDashboard = {
    stats: {
        users: {
            total: 45,
            active: 38,
            created_this_month: 7,
        },
        requests: {
            active: 12,
            waiting_validation: 5,
            total: 64,
            requiring_attention: 8,
        },
        resources: {
            total: 120,
            available_quantity: 75,
            allocation_rate: 38,
        },
        achats: {
            total: 20,
            in_progress: 6,
        },
    },

    activities: [
        {
            id: 1,
            action: "CREATE_USER",
            entity_type: "user",
            entity_id: 15,
            user_name: "Admin Test",
            description: "Création d'un nouvel utilisateur",
            created_at: "2026-11-19T09:30:00.000Z",
        },
        {
            id: 2,
            action: "UPDATE_REQUEST",
            entity_type: "request",
            entity_id: 25,
            user_name: "Manager Test",
            description: "Modification d'une demande d'achat",
            created_at: "2026-11-19T10:15:00.000Z",
        },
        {
            id: 3,
            action: "CREATE_RESOURCE",
            entity_type: "resource",
            entity_id: 32,
            user_name: "Admin Test",
            description: "Ajout d'une nouvelle ressource",
            created_at: "2026-11-19T11:00:00.000Z",
        },
    ],

    system: {
        database: {
            connected: true,
            name: "ha_it_resource_management",
            checked_at: "2026-11-19T11:30:00.000Z",
        },
    },

    generated_at: "2026-11-19T11:30:00.000Z",
};

/* =========================================================
   HELPERS
========================================================= */

/**
 * Connexion avec le compte administrateur.
 */
async function loginAsAdmin(page) {
    if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
        test.skip(
            true,
            "Identifiants ADMIN absents dans tests/.env.test"
        );
    }

    await page.goto(`${BASE_URL}/login`);

    await page.evaluate(() => {
        localStorage.clear();
        sessionStorage.clear();
    });

    await page.reload();

    await page.locator("#login-email").fill(ADMIN_EMAIL);
    await page.locator("#login-password").fill(ADMIN_PASSWORD);

    await page.getByRole("button", {
        name: /se connecter/i,
    }).click();

    await expect(
        page.locator(".sidebar__logout")
    ).toBeVisible({ timeout: 15000 });

    await expect.poll(async () => {
        return page.evaluate(() =>
            localStorage.getItem("ha_it_access_token")
        );
    }).toBeTruthy();
}

/**
 * Interception de l'API avec une réponse personnalisée.
 */
async function mockDashboardApi(page, data = mockDashboard) {
    await page.route(DASHBOARD_API_PATTERN, async (route) => {
        if (route.request().method() !== "GET") {
            return route.continue();
        }

        await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify(data),
        });
    });
}

/**
 * Ouvre le dashboard après connexion.
 */
async function openAdminDashboard(page) {
    await page.goto(`${BASE_URL}${DASHBOARD_ROUTE}`);

    await page.waitForLoadState("domcontentloaded");

    console.log("\n========== DEBUG ADMIN DASHBOARD ==========");
    console.log("URL actuelle :", page.url());
    console.log("Titre :", await page.title());
    console.log("Contenu de la page :");
    console.log(await page.locator("body").innerText());
    console.log(
        "Nombre de .admin-dashboard :",
        await page.locator(".admin-dashboard").count()
    );
    console.log("===========================================\n");

    await page.screenshot({
        path: "test-results/admin-dashboard-debug.png",
        fullPage: true,
    });

    await expect(
        page.locator(".admin-dashboard")
    ).toBeVisible({ timeout: 15000 });
}
/**
 * Vérifie qu'une carte statistique contient son titre
 * et sa valeur.
 */
async function expectStatCard(page, title, value) {
    const card = page.locator(".dashboard-stat-card").filter({
        has: page.locator(".dashboard-stat-title", {
            hasText: title,
        }),
    });

    await expect(card).toBeVisible();

    await expect(
        card.locator(".dashboard-stat-value")
    ).toContainText(value);
}

/* =========================================================
   TESTS
========================================================= */

test.describe("Admin - Dashboard", () => {

    test.beforeEach(async ({ page }) => {
        await loginAsAdmin(page);
        await mockDashboardApi(page);
    });

    /* -----------------------------------------------------
       01 - Affichage général du dashboard
    ----------------------------------------------------- */

    test("01 - Afficher correctement le dashboard administrateur", async ({
        page,
    }) => {
        await openAdminDashboard(page);

        await expect(
            page.getByRole("heading", {
                name: "Dashboard",
                exact: true,
            })
        ).toBeVisible();

        await expect(
            page.getByText("ESPACE ADMINISTRATEUR")
        ).toBeVisible();

        await expect(
            page.getByText(
                "Vue d'ensemble des utilisateurs, demandes, ressources et achats de votre système."
            )
        ).toBeVisible();

        await expect(
            page.getByRole("button", {
                name: /actualiser/i,
            }).first()
        ).toBeVisible();
    });

    /* -----------------------------------------------------
       02 - Vérifier les quatre cartes statistiques
    ----------------------------------------------------- */

    test("02 - Afficher les quatre cartes statistiques", async ({
        page,
    }) => {
        await openAdminDashboard(page);

        await expect(
            page.locator(".dashboard-stat-card")
        ).toHaveCount(4);

        await expectStatCard(page, "Utilisateurs", "45");
        await expectStatCard(page, "Demandes actives", "12");
        await expectStatCard(page, "Ressources", "120");
        await expectStatCard(page, "Achats", "20");
    });

    /* -----------------------------------------------------
       03 - Vérifier les informations complémentaires
    ----------------------------------------------------- */

    test("03 - Afficher les détails des cartes statistiques", async ({
        page,
    }) => {
        await openAdminDashboard(page);

        const usersCard = page.locator(".stat-blue");

        await expect(usersCard).toContainText(
            "38 utilisateur(s) actif(s)"
        );

        await expect(usersCard).toContainText(
            "+7 ce mois-ci"
        );

        const requestsCard = page.locator(".stat-orange");

        await expect(requestsCard).toContainText(
            "5 en attente de validation"
        );

        await expect(requestsCard).toContainText(
            "64 demande(s) au total"
        );

        const resourcesCard = page.locator(".stat-green");

        await expect(resourcesCard).toContainText(
            "75 unité(s) disponible(s)"
        );

        await expect(resourcesCard).toContainText(
            "38%"
        );

        const achatsCard = page.locator(".stat-purple");

        await expect(achatsCard).toContainText(
            "6 achat(s) en cours"
        );
    });

    /* -----------------------------------------------------
       04 - Vérifier les liens des cartes statistiques
    ----------------------------------------------------- */

    test("04 - Vérifier les liens de navigation des statistiques", async ({
        page,
    }) => {
        await openAdminDashboard(page);

        const expectedLinks = [
            {
                title: "Utilisateurs",
                href: "/admin/users",
            },
            {
                title: "Demandes actives",
                href: "/manager/requests",
            },
            {
                title: "Ressources",
                href: "/admin/resources",
            },
            {
                title: "Achats",
                href: "/admin/purchases",
            },
        ];

        for (const item of expectedLinks) {
            const card = page.locator(".dashboard-stat-card").filter({
                has: page.locator(".dashboard-stat-title", {
                    hasText: item.title,
                }),
            });

            await expect(
                card.locator(".dashboard-stat-link")
            ).toHaveAttribute("href", item.href);
        }
    });

    /* -----------------------------------------------------
       05 - Afficher les activités récentes
    ----------------------------------------------------- */

    test("05 - Afficher correctement les activités récentes", async ({
        page,
    }) => {
        await openAdminDashboard(page);

        await expect(
            page.getByRole("heading", {
                name: "Activité récente",
            })
        ).toBeVisible();

        await expect(
            page.locator(".dashboard-activity-item")
        ).toHaveCount(3);

        await expect(
            page.locator(".dashboard-activity-list")
        ).toContainText(
            "Création d'un nouvel utilisateur"
        );

        await expect(
            page.locator(".dashboard-activity-list")
        ).toContainText(
            "Modification d'une demande d'achat"
        );

        await expect(
            page.locator(".dashboard-activity-list")
        ).toContainText(
            "Ajout d'une nouvelle ressource"
        );
    });

    /* -----------------------------------------------------
       06 - Vérifier les informations d'une activité
    ----------------------------------------------------- */

    test("06 - Afficher les utilisateurs et références des activités", async ({
        page,
    }) => {
        await openAdminDashboard(page);

        const firstActivity = page
            .locator(".dashboard-activity-item")
            .first();

        await expect(firstActivity).toContainText("Admin Test");
        await expect(firstActivity).toContainText("Référence #15");

        const secondActivity = page
            .locator(".dashboard-activity-item")
            .nth(1);

        await expect(secondActivity).toContainText("Manager Test");
        await expect(secondActivity).toContainText("Référence #25");
    });

    /* -----------------------------------------------------
       07 - Vérifier les demandes à traiter
    ----------------------------------------------------- */

    test("07 - Afficher le nombre de demandes nécessitant une attention", async ({
        page,
    }) => {
        await openAdminDashboard(page);

        await expect(
            page.getByRole("heading", {
                name: "À traiter",
            })
        ).toBeVisible();

        await expect(
            page.locator(".dashboard-attention-count")
        ).toHaveText("8");

        await expect(
            page.locator(".dashboard-attention-description")
        ).toContainText(
            "demande(s) en attente ou en révision"
        );

        await expect(
            page.locator(".dashboard-action-link")
        ).toHaveAttribute("href", "/manager/requests");
    });

    /* -----------------------------------------------------
       08 - Vérifier l'état de l'API et de la base de données
    ----------------------------------------------------- */

    test("08 - Afficher l'état du système et de la base de données", async ({
        page,
    }) => {
        await openAdminDashboard(page);

        const systemPanel = page.locator(".dashboard-panel").filter({
            has: page.getByRole("heading", {
                name: "État du système",
            }),
        });

        await expect(systemPanel).toBeVisible();

        await expect(systemPanel).toContainText(
            "API du dashboard"
        );

        await expect(systemPanel).toContainText(
            "Accessible"
        );

        await expect(systemPanel).toContainText(
            "Base de données"
        );

        await expect(systemPanel).toContainText(
            "Connectée"
        );

        await expect(systemPanel).toContainText(
            "ha_it_resource_management"
        );
    });

    /* -----------------------------------------------------
       09 - Vérifier l'état lorsque la base est indisponible
    ----------------------------------------------------- */

    test("09 - Afficher correctement une base de données indisponible", async ({
        page,
    }) => {
        const disconnectedDashboard = {
            ...mockDashboard,
            system: {
                database: {
                    connected: false,
                    name: "ha_it_resource_management",
                    checked_at: "2026-11-19T11:30:00.000Z",
                },
            },
        };

        await page.unroute(DASHBOARD_API_PATTERN);

        await mockDashboardApi(page, disconnectedDashboard);

        await openAdminDashboard(page);

        const systemPanel = page.locator(".dashboard-panel").filter({
            has: page.getByRole("heading", {
                name: "État du système",
            }),
        });

        await expect(systemPanel).toContainText(
            "Indisponible"
        );

        await expect(
            systemPanel.locator(".status-offline")
        ).toBeVisible();
    });

    /* -----------------------------------------------------
       10 - Vérifier les actions rapides
    ----------------------------------------------------- */

    test("10 - Afficher les actions rapides et leurs liens", async ({
        page,
    }) => {
        await openAdminDashboard(page);

        const actionsPanel = page.locator(
            ".dashboard-quick-actions"
        );

        await expect(
            actionsPanel.getByRole("heading", {
                name: "Actions rapides",
            })
        ).toBeVisible();

        await expect(
            actionsPanel.locator(".dashboard-quick-link")
        ).toHaveCount(3);

        await expect(
            actionsPanel.getByRole("link", {
                name: /gérer les utilisateurs/i,
            })
        ).toHaveAttribute("href", "/admin/users");

        await expect(
            actionsPanel.getByRole("link", {
                name: /gérer les ressources/i,
            })
        ).toHaveAttribute("href", "/admin/resources");

        await expect(
            actionsPanel.getByRole("link", {
                name: /paramètres/i,
            })
        ).toHaveAttribute("href", "/admin/settings");
    });

    /* -----------------------------------------------------
       11 - Vérifier le pied de page
    ----------------------------------------------------- */

    test("11 - Afficher les informations de mise à jour", async ({
        page,
    }) => {
        await openAdminDashboard(page);

        const footer = page.locator(".dashboard-footer");

        await expect(footer).toBeVisible();

        await expect(footer).toContainText(
            "Données récupérées depuis le backend"
        );

        await expect(footer).toContainText(
            "Mise à jour le"
        );

        await expect(
            footer.locator(".dashboard-footer-refresh")
        ).toBeVisible();
    });

    /* -----------------------------------------------------
       12 - Actualiser le dashboard
    ----------------------------------------------------- */

    test("12 - Actualiser les données du dashboard", async ({
        page,
    }) => {
        let requestCount = 0;

        await page.unroute(DASHBOARD_API_PATTERN);

        await page.route(
            DASHBOARD_API_PATTERN,
            async (route) => {
                if (route.request().method() !== "GET") {
                    return route.continue();
                }

                requestCount++;

                await route.fulfill({
                    status: 200,
                    contentType: "application/json",
                    body: JSON.stringify(mockDashboard),
                });
            }
        );

        await openAdminDashboard(page);

        // Attendre les appels API du chargement initial.
        await expect.poll(() => requestCount).toBeGreaterThanOrEqual(1);

        // Mémoriser le nombre d'appels avant actualisation.
        const initialRequestCount = requestCount;

        await page.locator(
            ".dashboard-header .dashboard-refresh"
        ).click();

        // L'actualisation doit déclencher exactement un nouvel appel.
        await expect.poll(() => requestCount).toBe(initialRequestCount + 1);

        await expectStatCard(page, "Utilisateurs", "45");
    });

    /* -----------------------------------------------------
       13 - Actualisation depuis le pied de page
    ----------------------------------------------------- */

    test("13 - Actualiser les données depuis le pied de page", async ({
        page,
    }) => {
        let requestCount = 0;

        await page.unroute(DASHBOARD_API_PATTERN);

        await page.route(
            DASHBOARD_API_PATTERN,
            async (route) => {
                if (route.request().method() !== "GET") {
                    return route.continue();
                }

                requestCount++;

                await route.fulfill({
                    status: 200,
                    contentType: "application/json",
                    body: JSON.stringify(mockDashboard),
                });
            }
        );

        await openAdminDashboard(page);

       // Attendre les appels API du chargement initial.
        await expect.poll(() => requestCount).toBeGreaterThanOrEqual(1);

        // Mémoriser le nombre d'appels avant actualisation.
        const initialRequestCount = requestCount;

        await page.locator(
            ".dashboard-footer-refresh"
        ).click();

        // Vérifier le nouvel appel API.
        await expect.poll(() => requestCount).toBe(initialRequestCount + 1);
    });

    /* -----------------------------------------------------
       14 - Gérer une liste d'activités vide
    ----------------------------------------------------- */

    test("14 - Afficher le message lorsqu'aucune activité n'existe", async ({
        page,
    }) => {
        const emptyDashboard = {
            ...mockDashboard,
            activities: [],
        };

        await page.unroute(DASHBOARD_API_PATTERN);

        await mockDashboardApi(page, emptyDashboard);

        await openAdminDashboard(page);

        await expect(
            page.locator(".dashboard-empty")
        ).toBeVisible();

        await expect(
            page.locator(".dashboard-empty")
        ).toContainText(
            "Aucune activité enregistrée pour le moment."
        );

        await expect(
            page.locator(".dashboard-activity-item")
        ).toHaveCount(0);
    });

    /* -----------------------------------------------------
       15 - Gérer une erreur API
    ----------------------------------------------------- */

    test("15 - Afficher un message en cas d'erreur API", async ({
        page,
    }) => {
        await page.unroute(DASHBOARD_API_PATTERN);

        await page.route(
            DASHBOARD_API_PATTERN,
            async (route) => {
                await route.fulfill({
                    status: 500,
                    contentType: "application/json",
                    body: JSON.stringify({
                        message: "Erreur serveur de test",
                    }),
                });
            }
        );

        await page.goto(`${BASE_URL}${DASHBOARD_ROUTE}`);

        await expect(
            page.locator(".dashboard-state-error")
        ).toBeVisible();

        await expect(
            page.locator(".dashboard-state-error")
        ).toContainText(
            "Impossible de charger le dashboard"
        );

        await expect(
            page.locator(".dashboard-state-error")
        ).toContainText("Réessayer");

        await expect(
            page.locator(".dashboard-state-error button")
        ).toBeEnabled();
    });

    /* -----------------------------------------------------
       16 - Réessayer après une erreur API
    ----------------------------------------------------- */


test("16 - Recharger le dashboard après une erreur", async ({ page }) => {
    let requestCount = 0;
    let shouldSucceed = false;

    await page.unroute(DASHBOARD_API_PATTERN);

    await page.route(
        DASHBOARD_API_PATTERN,
        async (route) => {
            if (route.request().method() !== "GET") {
                return route.continue();
            }

            requestCount++;

            if (!shouldSucceed) {
                await route.fulfill({
                    status: 500,
                    contentType: "application/json",
                    body: JSON.stringify({
                        message: "Erreur serveur de test",
                    }),
                });

                return;
            }

            await route.fulfill({
                status: 200,
                contentType: "application/json",
                body: JSON.stringify(mockDashboard),
            });
        }
    );

    await page.goto(`${BASE_URL}${DASHBOARD_ROUTE}`);

    // Attendre que l'erreur soit affichée.
    await expect(
        page.locator(".dashboard-state-error")
    ).toBeVisible({ timeout: 15000 });

    // Mémoriser le nombre de requêtes initiales.
    const initialRequestCount = requestCount;

    // Autoriser la prochaine requête à réussir.
    shouldSucceed = true;

    // Cliquer sur Réessayer.
    await page.locator(
        ".dashboard-state-error button"
    ).click();

    // Vérifier le retour du dashboard.
    await expect(
        page.locator(".dashboard-stat-card")
    ).toHaveCount(4);

    await expectStatCard(page, "Utilisateurs", "45");

    // Vérifier qu'une nouvelle requête a été effectuée.
    await expect.poll(() => requestCount).toBe(initialRequestCount + 1);
});


    /* -----------------------------------------------------
       17 - Vérifier l'absence de token
    ----------------------------------------------------- */

    test("17 - Gérer l'absence du token d'authentification", async ({
        page,
    }) => {
        await page.evaluate(() => {
            localStorage.removeItem("ha_it_access_token");
        });

        await page.goto(`${BASE_URL}${DASHBOARD_ROUTE}`);

        await expect.poll(async () => {
            return page.evaluate(() =>
                localStorage.getItem("ha_it_access_token")
            );
        }).toBeNull();

        await expect(page).toHaveURL(/login|unauthorized/);
    });

    /* -----------------------------------------------------
       18 - Vérifier la navigation responsive
    ----------------------------------------------------- */

    test("18 - Afficher le dashboard sur un écran tablette", async ({
        page,
    }) => {
        await page.setViewportSize({
            width: 768,
            height: 1024,
        });

        await openAdminDashboard(page);

        await expect(
            page.locator(".dashboard-stats-grid")
        ).toBeVisible();

        await expect(
            page.locator(".dashboard-main-grid")
        ).toBeVisible();

        await expect(
            page.locator(".dashboard-stat-card")
        ).toHaveCount(4);
    });

    /* -----------------------------------------------------
       19 - Vérifier la navigation sur mobile
    ----------------------------------------------------- */

    test("19 - Afficher le dashboard sur un écran mobile", async ({
        page,
    }) => {
        await page.setViewportSize({
            width: 390,
            height: 844,
        });

        await openAdminDashboard(page);

        await expect(
            page.locator(".dashboard-header")
        ).toBeVisible();

        await expect(
            page.locator(".dashboard-stats-grid")
        ).toBeVisible();

        await expect(
            page.locator(".dashboard-stat-card")
        ).toHaveCount(4);

        await expect(
            page.locator(".dashboard-main-grid")
        ).toBeVisible();
    });

    /* -----------------------------------------------------
       20 - Vérifier les liens sans navigation cassée
    ----------------------------------------------------- */

    test("20 - Vérifier que les liens principaux possèdent une destination", async ({
        page,
    }) => {
        await openAdminDashboard(page);

        const links = page.locator(
            ".dashboard-stat-link, .dashboard-action-link, .dashboard-quick-link"
        );

        const count = await links.count();

        expect(count).toBeGreaterThan(0);

        for (let index = 0; index < count; index++) {
            const href = await links.nth(index).getAttribute("href");

            expect(href).toBeTruthy();
            expect(href).toMatch(/^\//);
        }
    });
});
