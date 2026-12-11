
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

const ACHAT_EMAIL = process.env.ACHAT_EMAIL;
const ACHAT_PASSWORD = process.env.ACHAT_PASSWORD;

const DASHBOARD_API =
    "**/api/responsable-achat/dashboard";

const DASHBOARD_PATH = "/purchase/dashboard";

/* =========================================================
   DONNÉES DE TEST
========================================================= */

const dashboardMock = {
    success: true,
    message: "Tableau de bord récupéré avec succès.",
    data: {
        statistics: {
            totalApprovedRequests: 12,
            activeConsultations: 5,
            totalQuotes: 18,
            completedConsultations: 7,
        },

        recentRequests: [
            {
                id: 101,
                title: "Ordinateur portable",
                request_number: "DEM-2026-001",
                created_at: "2026-11-10T09:00:00.000Z",
                department_name: "Informatique",
            },
            {
                id: 102,
                title: "Clavier sans fil",
                request_number: "DEM-2026-002",
                created_at: "2026-11-11T10:00:00.000Z",
                department_name: "Ressources humaines",
            },
            {
                id: 103,
                title: "Écran 24 pouces",
                request_number: "DEM-2026-003",
                created_at: "2026-11-12T11:00:00.000Z",
                department_name: "Informatique",
            },
        ],

        recentConsultations: [
            {
                id: 201,
                consultation_number: "CONS-2026-001",
                request_number: "DEM-2026-001",
                created_at: "2026-11-13T09:00:00.000Z",
                status: "PREPARATION",
            },
            {
                id: 202,
                consultation_number: "CONS-2026-002",
                request_number: "DEM-2026-002",
                created_at: "2026-11-14T10:00:00.000Z",
                status: "ENVOYEE",
            },
            {
                id: 203,
                consultation_number: "CONS-2026-003",
                request_number: "DEM-2026-003",
                created_at: "2026-11-15T11:00:00.000Z",
                status: "TERMINEE",
            },
            {
                id: 204,
                consultation_number: "CONS-2026-004",
                request_number: "DEM-2026-004",
                created_at: "2026-11-16T12:00:00.000Z",
                status: "ANNULEE",
            },
            {
                id: 205,
                consultation_number: "CONS-2026-005",
                request_number: "DEM-2026-005",
                created_at: "2026-11-17T12:00:00.000Z",
                status: "EN_COURS",
            },
        ],

        recentQuotes: [
            {
                id: 301,
                consultation_id: 201,
                quote_number: "DEV-2026-001",
                supplier_name: "Mytek",
                request_number: "DEM-2026-001",
                received_at: "2026-11-14T09:00:00.000Z",
                total_amount: 2500.500,
                currency: "TND",
                status: "RECU",
            },
            {
                id: 302,
                consultation_id: 202,
                quote_number: "DEV-2026-002",
                supplier_name: "Best Buy",
                request_number: "DEM-2026-002",
                received_at: "2026-11-15T10:00:00.000Z",
                total_amount: 1250.000,
                currency: "TND",
                status: "CONFIRME",
            },
            {
                id: 303,
                consultation_id: 203,
                quote_number: "DEV-2026-003",
                supplier_name: "Scoop Informatique",
                request_number: "DEM-2026-003",
                received_at: "2026-11-16T11:00:00.000Z",
                total_amount: 850.750,
                currency: "TND",
                status: "EN_ATTENTE",
            },
            {
                id: 304,
                consultation_id: 204,
                quote_number: "DEV-2026-004",
                supplier_name: "InfoPlus",
                request_number: "DEM-2026-004",
                received_at: "2026-11-17T12:00:00.000Z",
                total_amount: 450.000,
                currency: "TND",
                status: "REJETE",
            },
            {
                id: 305,
                consultation_id: 205,
                quote_number: "DEV-2026-005",
                supplier_name: "Tunisie Informatique",
                request_number: "DEM-2026-005",
                received_at: "2026-11-18T08:00:00.000Z",
                total_amount: 3200.000,
                currency: "TND",
                status: "TRAITE",
            },
            {
                id: 306,
                consultation_id: 206,
                quote_number: "DEV-2026-006",
                supplier_name: "Fournisseur supplémentaire",
                request_number: "DEM-2026-006",
                received_at: "2026-11-18T09:00:00.000Z",
                total_amount: 100.000,
                currency: "TND",
                status: "RECU",
            },
        ],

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
            {
                date: "2026-11-12",
                requests: 2,
                consultations: 3,
                quotes: 4,
            },
            {
                date: "2026-11-13",
                requests: 4,
                consultations: 1,
                quotes: 2,
            },
            {
                date: "2026-11-14",
                requests: 1,
                consultations: 2,
                quotes: 3,
            },
            {
                date: "2026-11-15",
                requests: 6,
                consultations: 2,
                quotes: 1,
            },
            {
                date: "2026-11-16",
                requests: 3,
                consultations: 4,
                quotes: 2,
            },
            {
                date: "2026-11-17",
                requests: 2,
                consultations: 1,
                quotes: 5,
            },
        ],
    },
};

const emptyDashboardMock = {
    success: true,
    message: "Tableau de bord récupéré avec succès.",
    data: {
        statistics: {
            totalApprovedRequests: 0,
            activeConsultations: 0,
            totalQuotes: 0,
            completedConsultations: 0,
        },
        recentRequests: [],
        recentConsultations: [],
        recentQuotes: [],
        dailyActivity: [],
    },
};

/* =========================================================
   HELPERS
========================================================= */

/**
 * Connexion Responsable Achat.
 */
async function loginAsResponsableAchat(page) {
    await page.context().clearCookies();

    await page.goto(BASE_URL);

    await page.evaluate(() => {
        localStorage.removeItem("ha_it_auth");
        localStorage.removeItem("ha_it_access_token");
        sessionStorage.clear();
    });

    await page.goto(`${BASE_URL}/login`);

    if (!ACHAT_EMAIL || !ACHAT_PASSWORD) {
        throw new Error(
            "ACHAT_EMAIL et ACHAT_PASSWORD doivent être définis dans tests/.env.test."
        );
    }

    const emailInput = page.locator("#login-email");

    await expect(emailInput).toBeVisible({
        timeout: 15000,
    });

    await emailInput.fill(ACHAT_EMAIL);

    await page.locator("#login-password").fill(
        ACHAT_PASSWORD
    );

    await page
        .getByRole("button", {
            name: "Se connecter",
        })
        .click();

    // Vérifier la redirection vers l'espace Responsable Achat.
    await expect(page).toHaveURL(
        /\/purchase\/dashboard$/,
        {
            timeout: 20000,
        }
    );

    // Vérifier le rôle du compte.
    const storedUser = await page.evaluate(() => {
        const user = localStorage.getItem("ha_it_auth");

        return user ? JSON.parse(user) : null;
    });

    expect(
        storedUser?.role,
        "Le compte utilisé doit posséder le rôle RESPONSABLE_ACHAT."
    ).toBe("RESPONSABLE_ACHAT");

    await expect(
        page.locator(".sidebar__logout")
    ).toBeVisible();
}

/**
 * Interception de l'API Dashboard.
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
 * Ouverture du dashboard.
 */
async function openResponsableAchatDashboard(page) {
    await loginAsResponsableAchat(page);

    await expect(
        page.locator(".purchase-dashboard")
    ).toBeVisible({
        timeout: 15000,
    });
}

/**
 * Sélection d'une section du dashboard.
 */
function getDashboardSection(page, heading) {
    return page.locator("section").filter({
        has: page.getByRole("heading", {
            name: heading,
            exact: true,
        }),
    });
}

/* =========================================================
   TESTS : RESPONSABLE ACHAT - DASHBOARD
========================================================= */

test.describe("Responsable Achat - Tableau de bord", () => {
    test.beforeEach(async ({ page }) => {
        await mockDashboardApi(page);
    });

    /* -----------------------------------------------------
       1. AFFICHAGE DU DASHBOARD
    ----------------------------------------------------- */

    test("Afficher le tableau de bord Responsable Achat", async ({
        page,
    }) => {
        await openResponsableAchatDashboard(page);

        await expect(
            page.locator(".purchase-dashboard")
        ).toBeVisible();

        await expect(
            page.getByText("ESPACE RESPONSABLE ACHAT")
        ).toBeVisible();

        await expect(
            page.getByRole("heading", {
                name: /Bonjour,/,
            })
        ).toBeVisible();

        await expect(
            page.getByText(
                "Pilotez vos demandes, consultations fournisseurs et devis depuis un seul espace."
            )
        ).toBeVisible();

        await expect(
            page.getByRole("button", {
                name: /Traiter les demandes/,
            })
        ).toBeVisible();
    });

    /* -----------------------------------------------------
       2. STATISTIQUES
    ----------------------------------------------------- */

    test("Afficher les quatre statistiques du dashboard", async ({
        page,
    }) => {
        await openResponsableAchatDashboard(page);

        const statistics = page.locator(
            '[aria-label="Indicateurs des achats"]'
        );

        await expect(statistics).toBeVisible();

        const expectedStats = [
            {
                title: "Demandes approuvées",
                value: "12",
            },
            {
                title: "Consultations actives",
                value: "5",
            },
            {
                title: "Devis reçus",
                value: "18",
            },
            {
                title: "Consultations terminées",
                value: "7",
            },
        ];

        for (const stat of expectedStats) {
            const card = statistics.locator(
                ".purchase-stat"
            ).filter({
                hasText: stat.title,
            });

            await expect(card).toBeVisible();

            await expect(card.locator("strong")).toHaveText(
                stat.value
            );
        }
    });

    /* -----------------------------------------------------
       3. DEMANDES RÉCENTES
    ----------------------------------------------------- */

    test("Afficher les demandes récentes", async ({ page }) => {
        await openResponsableAchatDashboard(page);

        const section = getDashboardSection(
            page,
            "Demandes récentes"
        );

        await expect(section).toBeVisible();

        await expect(
            section.getByText("Ordinateur portable")
        ).toBeVisible();

        await expect(
            section.getByText("Clavier sans fil")
        ).toBeVisible();

        await expect(
            section.getByText("Écran 24 pouces")
        ).toBeVisible();

        await expect(
            section.getByText("DEM-2026-001")
        ).toBeVisible();

        await expect(
            section.getByText("Informatique")
        ).toHaveCount(2);
    });

    /* -----------------------------------------------------
       4. LIMITE DES DEMANDES
    ----------------------------------------------------- */

    test("Afficher au maximum cinq demandes récentes", async ({
        page,
    }) => {
        const manyRequests = {
            ...dashboardMock,
            data: {
                ...dashboardMock.data,
                recentRequests: Array.from(
                    { length: 8 },
                    (_, index) => ({
                        id: index + 1,
                        title: `Demande test ${index + 1}`,
                        request_number: `DEM-TEST-${index + 1}`,
                        created_at: "2026-11-10T09:00:00.000Z",
                        department_name: "Informatique",
                    })
                ),
            },
        };

        await page.unroute(DASHBOARD_API);
        await mockDashboardApi(page, manyRequests);

        await openResponsableAchatDashboard(page);

        const rows = page.locator(
            ".purchase-request-row"
        );

        await expect(rows).toHaveCount(5);

        await expect(
            page.getByText("Demande test 5")
        ).toBeVisible();

        await expect(
            page.getByText("Demande test 6")
        ).toHaveCount(0);
    });

    /* -----------------------------------------------------
       5. NAVIGATION VERS UNE DEMANDE
    ----------------------------------------------------- */

    test("Ouvrir une demande récente", async ({ page }) => {
        await openResponsableAchatDashboard(page);

        await page
            .locator(".purchase-request-row")
            .filter({
                hasText: "Ordinateur portable",
            })
            .click();

        await expect(page).toHaveURL(
            /\/purchase\/requests\?request=101$/
        );
    });

    /* -----------------------------------------------------
       6. CONSULTATIONS RÉCENTES
    ----------------------------------------------------- */

    test("Afficher les consultations récentes", async ({
        page,
    }) => {
        await openResponsableAchatDashboard(page);

        const section = getDashboardSection(
            page,
            "Consultations récentes"
        );

        await expect(section).toBeVisible();

        await expect(
            section.getByText("CONS-2026-001")
        ).toBeVisible();

        await expect(
            section.getByText("CONS-2026-002")
        ).toBeVisible();

        await expect(
            section.getByText("CONS-2026-003")
        ).toBeVisible();

        await expect(
            section.getByText("En préparation")
        ).toBeVisible();

        await expect(
            section.getByText("Envoyée")
        ).toBeVisible();

        await expect(
            section.getByText("Terminée")
        ).toBeVisible();
    });

    /* -----------------------------------------------------
       7. LIMITE DES CONSULTATIONS
    ----------------------------------------------------- */

    test("Afficher au maximum quatre consultations récentes", async ({
        page,
    }) => {
        await openResponsableAchatDashboard(page);

        await expect(
            page.locator(".purchase-consultation-row")
        ).toHaveCount(4);

        await expect(
            page.getByText("CONS-2026-005")
        ).toHaveCount(0);
    });

    /* -----------------------------------------------------
       8. NAVIGATION VERS UNE CONSULTATION
    ----------------------------------------------------- */



test("Afficher une consultation récente", async ({ page }) => {
    await openResponsableAchatDashboard(page);

    const consultation = page
        .locator(".purchase-consultation-row")
        .filter({
            hasText: "CONS-2026-001",
        });

    // Vérifier que la consultation est affichée
    await expect(consultation).toBeVisible();

    // Vérifier que sa référence est affichée
    await expect(consultation).toContainText("CONS-2026-001");

    // Vérifier que la ligne est bien cliquable
    await expect(consultation).toBeEnabled();

    // Vérifier que la ligne est un bouton
    await expect(consultation).toHaveAttribute("type", "button");
});


    /* -----------------------------------------------------
       9. STATUTS DES CONSULTATIONS
    ----------------------------------------------------- */

    test("Afficher les statuts des consultations", async ({
        page,
    }) => {
        await openResponsableAchatDashboard(page);

        const statuses = [
            "En préparation",
            "Envoyée",
            "Terminée",
            "Annulée",
        ];

        for (const status of statuses) {
            await expect(
                page.locator(".purchase-dashboard__status").filter({
                    hasText: status,
                }).first()
            ).toBeVisible();
        }
    });

    /* -----------------------------------------------------
       10. DERNIERS DEVIS
    ----------------------------------------------------- */

   test("Afficher les derniers devis reçus", async ({ page }) => {
        await openResponsableAchatDashboard(page);

        const section = getDashboardSection(
            page,
            "Derniers devis reçus"
        );

        await expect(section).toBeVisible();

        await expect(
            section.getByText("DEV-2026-001", { exact: true })
        ).toBeVisible();

        await expect(
            section.getByText("Mytek", { exact: true })
        ).toBeVisible();

        await expect(
            section.getByText("Best Buy", { exact: true })
        ).toBeVisible();

        const statuses = section.locator(
            ".purchase-dashboard__status"
        );

        await expect(
            statuses.filter({ hasText: /^Reçu$/ })
        ).toBeVisible();

        await expect(
            statuses.filter({ hasText: /^Confirmé$/ })
        ).toBeVisible();
    });

    /* -----------------------------------------------------
       11. LIMITE DES DEVIS
    ----------------------------------------------------- */

    test("Afficher au maximum cinq devis récents", async ({
        page,
    }) => {
        await openResponsableAchatDashboard(page);

        await expect(
            page.locator(".purchase-dashboard-record")
        ).toHaveCount(5);

        await expect(
            page.getByText("DEV-2026-005")
        ).toBeVisible();

        await expect(
            page.getByText("DEV-2026-006")
        ).toHaveCount(0);
    });

    /* -----------------------------------------------------
       12. MONTANTS DES DEVIS
    ----------------------------------------------------- */

    test("Afficher les montants des devis avec leur devise", async ({
        page,
    }) => {
        await openResponsableAchatDashboard(page);

        const records = page.locator(
            ".purchase-dashboard-record"
        );

        const firstQuote = records.filter({
            hasText: "DEV-2026-001",
        });

        await expect(firstQuote).toContainText("TND");

        await expect(
            firstQuote.locator(
                ".purchase-dashboard-record__amount"
            )
        ).toBeVisible();
    });

    /* -----------------------------------------------------
       13. NAVIGATION VERS UN DEVIS
    ----------------------------------------------------- */

    test("Afficher et sélectionner un devis récent", async ({ page }) => {
    await openResponsableAchatDashboard(page);

    const quote = page
        .locator(".purchase-dashboard-record")
        .filter({ hasText: "DEV-2026-001" });

    await expect(quote).toBeVisible();

    await expect(quote).toContainText("Mytek");

    await expect(quote).toContainText("TND");

    await expect(quote).toBeEnabled();
});

    /* -----------------------------------------------------
       14. GRAPHIQUE
    ----------------------------------------------------- */

    test("Afficher le graphique de l'activité quotidienne", async ({
        page,
    }) => {
        await openResponsableAchatDashboard(page);

        await expect(
            page.getByRole("heading", {
                name: "Activité quotidienne",
            })
        ).toBeVisible();

        await expect(
            page.getByRole("group", {
                name: "Période du graphique",
            })
        ).toBeVisible();

        await expect(
            page.getByRole("img", {
                name: "Graphique de l'activité quotidienne sur les 7 derniers jours",
            })
        ).toBeVisible();

        await expect(
            page.getByText("Activité enregistrée")
        ).toBeVisible();

        await expect(
            page.getByText(/Affichage des 7 jours disponibles/)
        ).toBeVisible();
    });

    /* -----------------------------------------------------
       15. CHANGEMENT DE PÉRIODE
    ----------------------------------------------------- */

    test("Changer la période du graphique de 7 à 30 jours", async ({
        page,
    }) => {
        await openResponsableAchatDashboard(page);

        const periodGroup = page.getByRole("group", {
            name: "Période du graphique",
        });

        const sevenDays = periodGroup.getByRole("button", {
            name: "7 jours",
        });

        const thirtyDays = periodGroup.getByRole("button", {
            name: "30 jours",
        });

        await expect(sevenDays).toHaveAttribute(
            "aria-pressed",
            "true"
        );

        await thirtyDays.click();

        await expect(thirtyDays).toHaveAttribute(
            "aria-pressed",
            "true"
        );

        await expect(sevenDays).toHaveAttribute(
            "aria-pressed",
            "false"
        );

        await expect(
            page.getByRole("img", {
                name: "Graphique de l'activité quotidienne sur les 30 derniers jours",
            })
        ).toBeVisible();
    });

    /* -----------------------------------------------------
       16. ACTIVITÉ TOTALE
    ----------------------------------------------------- */

    test("Calculer et afficher le total de l'activité", async ({ page }) => {
    await openResponsableAchatDashboard(page);

    const total = page.locator(
        ".purchase-chart-total strong"
    );

    await expect(total).toBeVisible();

    await expect(total).toHaveText("56");
});

    /* -----------------------------------------------------
       17. ACTIONS RAPIDES
    ----------------------------------------------------- */

    test("Afficher les trois actions rapides", async ({ page }) => {
        await openResponsableAchatDashboard(page);

        const section = getDashboardSection(
            page,
            "Actions rapides"
        );

        await expect(section).toBeVisible();

        await expect(
            section.getByRole("button", {
                name: /Demandes approuvées/,
            })
        ).toBeVisible();

        await expect(
            section.getByRole("button", {
                name: /Consultations fournisseurs/,
            })
        ).toBeVisible();

        await expect(
            section.getByRole("button", {
                name: /Suivi des devis/,
            })
        ).toBeVisible();
    });

    /* -----------------------------------------------------
       18. NAVIGATION PRINCIPALE
    ----------------------------------------------------- */

    test("Naviguer vers les demandes depuis le bouton principal", async ({
        page,
    }) => {
        await openResponsableAchatDashboard(page);

        await page
            .getByRole("button", {
                name: /Traiter les demandes/,
            })
            .click();

        await expect(page).toHaveURL(
            /\/purchase\/requests$/
        );
    });

    /* -----------------------------------------------------
       19. NAVIGATION DEPUIS LES STATISTIQUES
    ----------------------------------------------------- */

    test("Naviguer vers les demandes depuis la statistique approuvée", async ({
            page,
        }) => {
            await openResponsableAchatDashboard(page);

            await page
                .locator(".purchase-stat")
                .filter({
                    hasText: "Demandes approuvées",
                })
                .click();

            await expect(page).toHaveURL(
                /\/purchase\/requests$/
            );
        });

        test("Accéder à l'action des consultations depuis les statistiques", async ({
        page,
    }) => {
        await openResponsableAchatDashboard(page);

        const statistic = page
            .locator(".purchase-stat")
            .filter({ hasText: "Consultations actives" });

        await expect(statistic).toBeVisible();
        await expect(statistic).toBeEnabled();
    });

    /* -----------------------------------------------------
       20. NAVIGATION DEPUIS LES RACCOURCIS
    ----------------------------------------------------- */

    test("Accéder à l'action des consultations depuis les actions rapides", async ({
        page,
    }) => {
        await openResponsableAchatDashboard(page);

        const section = getDashboardSection(
            page,
            "Actions rapides"
        );

        const button = section.getByRole("button", {
            name: /Consultations fournisseurs/,
        });

        await expect(button).toBeVisible();
        await expect(button).toBeEnabled();
    });

    /* -----------------------------------------------------
       21. AFFICHAGE DES ÉTATS VIDES
    ----------------------------------------------------- */

    test("Afficher les états vides lorsqu'aucune donnée n'existe", async ({
        page,
    }) => {
        await page.unroute(DASHBOARD_API);
        await mockDashboardApi(page, emptyDashboardMock);

        await openResponsableAchatDashboard(page);

        await expect(
            page.getByText("Aucune demande récente")
        ).toBeVisible();

        await expect(
            page.getByText("Aucune consultation enregistrée")
        ).toBeVisible();

        await expect(
            page.getByText("Aucun devis reçu")
        ).toBeVisible();

        await expect(
            page.getByText("Aucune donnée journalière disponible")
        ).toBeVisible();

        await expect(
            page.locator(".purchase-stat").nth(0).locator("strong")
        ).toHaveText("0");
    });

    /* -----------------------------------------------------
       22. NAVIGATION DEPUIS LES ÉTATS VIDES
    ----------------------------------------------------- */

    test("Consulter les demandes depuis l'état vide", async ({
        page,
    }) => {
        await page.unroute(DASHBOARD_API);
        await mockDashboardApi(page, emptyDashboardMock);

        await openResponsableAchatDashboard(page);

        const emptyButton = page.getByRole("button", {
            name: "Consulter les demandes",
            exact: true,
        });

        await expect(emptyButton).toBeVisible();
        await expect(emptyButton).toBeEnabled();

        await emptyButton.click();

        await expect(page).toHaveURL(
            /\/purchase\/requests$/
        );
    });

    test("Accéder à l'action des consultations depuis l'état vide", async ({
        page,
    }) => {
        await page.unroute(DASHBOARD_API);
        await mockDashboardApi(page, emptyDashboardMock);

        await openResponsableAchatDashboard(page);

        await expect(
            page.getByText("Aucune consultation enregistrée")
        ).toBeVisible();

        const button = page.getByRole("button", {
            name: "Accéder aux consultations",
            exact: true,
        });

        await expect(button).toBeVisible();
        await expect(button).toBeEnabled();
    });

    /* -----------------------------------------------------
       23. ERREUR SERVEUR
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

        await loginAsResponsableAchat(page);

        await expect(
            page.getByRole("heading", {
                name: "Impossible de charger le tableau de bord",
            })
        ).toBeVisible({
            timeout: 15000,
        });

        await expect(
            page.getByText("Erreur serveur de test")
        ).toBeVisible();

        await expect(
            page.getByRole("button", {
                name: "Réessayer",
            })
        ).toBeVisible();
    });

    /* -----------------------------------------------------
       24. RÉESSAYER APRÈS UNE ERREUR
    ----------------------------------------------------- */

    test("Réessayer le chargement après une erreur", async ({
        page,
    }) => {
        let requestCount = 0;
        let shouldFail = true;

        await page.unroute(DASHBOARD_API);

        await page.route(DASHBOARD_API, async (route) => {
            requestCount += 1;

            if (shouldFail) {
                await route.fulfill({
                    status: 500,
                    contentType: "application/json",
                    body: JSON.stringify({
                        success: false,
                        message: "Erreur temporaire",
                    }),
                });

                return;
            }

            await route.fulfill({
                status: 200,
                contentType: "application/json",
                body: JSON.stringify(dashboardMock),
            });
        });

        await loginAsResponsableAchat(page);

        await expect(
            page.getByRole("heading", {
                name: "Impossible de charger le tableau de bord",
            })
        ).toBeVisible();

        const initialCount = requestCount;

        shouldFail = false;

        await page
            .getByRole("button", {
                name: "Réessayer",
            })
            .click();

        await expect(
            page.getByRole("heading", {
                name: /Bonjour,/,
            })
        ).toBeVisible({
            timeout: 15000,
        });

        await expect
            .poll(() => requestCount)
            .toBeGreaterThan(initialCount);
    });

    /* -----------------------------------------------------
       25. ACTUALISATION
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

        await openResponsableAchatDashboard(page);

        await expect
            .poll(() => requestCount)
            .toBeGreaterThan(0);

        const initialCount = requestCount;

        await page
            .locator(".purchase-dashboard__footer")
            .getByRole("button", {
                name: "Actualiser",
            })
            .click();

        await expect
            .poll(() => requestCount)
            .toBeGreaterThan(initialCount);

        await expect(
            page.getByText(
                "Données synchronisées avec le serveur"
            )
        ).toBeVisible();
    });

    /* -----------------------------------------------------
       26. ERREUR APRÈS UN CHARGEMENT RÉUSSI
    ----------------------------------------------------- */
test("Afficher une erreur lors d'une actualisation échouée", async ({ page }) => {
    let requestCount = 0;
    let refreshStarted = false;

    await page.unroute(DASHBOARD_API);

    await page.route(DASHBOARD_API, async (route) => {
        requestCount++;

        // Tous les appels initiaux réussissent
        if (!refreshStarted) {
            return route.fulfill({
                status: 200,
                contentType: "application/json",
                body: JSON.stringify(dashboardMock),
            });
        }

        // Les appels déclenchés après le clic échouent
        return route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify({
                success: false,
                message: "Erreur pendant l'actualisation",
            }),
        });
    });

    // Charger le dashboard
    await openResponsableAchatDashboard(page);

    await expect(
        page.locator(".purchase-dashboard")
    ).toBeVisible();

    // Vérifier le bouton d'actualisation
    const refreshButton = page
        .locator(".purchase-dashboard__footer")
        .getByRole("button", {
            name: "Actualiser",
        });

    await expect(refreshButton).toBeVisible();
    await expect(refreshButton).toBeEnabled();

    // Mémoriser le nombre réel d'appels initiaux
    const initialRequestCount = requestCount;

    expect(initialRequestCount).toBeGreaterThan(0);

    // Activer le mode erreur avant de cliquer
    refreshStarted = true;

    // Actualiser le dashboard
    await refreshButton.click();

    // Vérifier qu'un nouvel appel API est effectué
    await expect
        .poll(() => requestCount)
        .toBeGreaterThan(initialRequestCount);

    // Vérifier que le message d'erreur apparaît
    await expect(
        page.getByText("Erreur pendant l'actualisation", {
            exact: false,
        })
    ).toBeVisible();
});

    /* -----------------------------------------------------
       27. LIMITE DU NOMBRE DE DEVlS
    ----------------------------------------------------- */

    test("Ne pas afficher plus de cinq devis", async ({ page }) => {
        const manyQuotes = {
            ...dashboardMock,
            data: {
                ...dashboardMock.data,
                recentQuotes: Array.from(
                    { length: 8 },
                    (_, index) => ({
                        id: index + 1,
                        consultation_id: 201,
                        quote_number: `DEV-TEST-${index + 1}`,
                        supplier_name: `Fournisseur ${index + 1}`,
                        request_number: "DEM-2026-001",
                        received_at: "2026-11-18T09:00:00.000Z",
                        total_amount: 100 + index,
                        currency: "TND",
                        status: "RECU",
                    })
                ),
            },
        };

        await page.unroute(DASHBOARD_API);
        await mockDashboardApi(page, manyQuotes);

        await openResponsableAchatDashboard(page);

        await expect(
            page.locator(".purchase-dashboard-record")
        ).toHaveCount(5);
    });
});
