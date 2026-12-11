
const { test, expect } = require("@playwright/test");
const dotenv = require("dotenv");
const path = require("path");

dotenv.config({
    path: path.resolve(__dirname, "../.env.test"),
});

/* =========================================================
   CONFIGURATION
========================================================= */

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";

const ACHAT_EMAIL = process.env.ACHAT_EMAIL;
const ACHAT_PASSWORD = process.env.ACHAT_PASSWORD;

const APPROVED_REQUESTS_API =
    "**/api/responsable-achat/requests/approved";

const REQUESTS_PATH = "/purchase/requests";

/* =========================================================
   DONNÉES DE TEST
========================================================= */

const approvedRequestsMock = {
    success: true,
    data: [
        {
            id: 501,
            request_number: "DEM-2026-001",
            title: "Ordinateurs portables",
            description: "Besoin de nouveaux ordinateurs",
            requester_first_name: "Ahmed",
            requester_last_name: "Ben Ali",
            department_name: "Informatique",
            item_count: 3,
            total_quantity: 12,
            priority: "HIGH",
            status: "APPROUVEE",
            created_at: "2026-11-10T09:00:00.000Z",
        },
        {
            id: 502,
            request_number: "DEM-2026-002",
            title: "Mobilier de bureau",
            description: "Chaises et bureaux",
            requester_first_name: "Amel",
            requester_last_name: "Masmoudi",
            department_name: "Administration",
            item_count: 2,
            total_quantity: 5,
            priority: "HAUTE",
            status: "APPROUVEE",
            created_at: "2026-11-11T10:30:00.000Z",
        },
        {
            id: 503,
            request_number: "DEM-2026-003",
            title: "Fournitures scolaires",
            description: "Stylos et cahiers",
            requester_first_name: "Sami",
            requester_last_name: "Trabelsi",
            department_name: "Logistique",
            item_count: 4,
            total_quantity: 8,
            priority: "MEDIUM",
            status: "APPROUVEE",
            created_at: "2026-11-12T11:00:00.000Z",
        },
        {
            id: 504,
            request_number: "DEM-2026-004",
            title: "Équipements de sécurité",
            description: "Casques et gants",
            requester_first_name: "Nour",
            requester_last_name: "Haddad",
            department_name: "Production",
            item_count: 1,
            total_quantity: 2,
            priority: "LOW",
            status: "APPROUVEE",
            created_at: "2026-11-13T14:00:00.000Z",
        },
    ],
};

const emptyRequestsMock = {
    success: true,
    data: [],
};

/* =========================================================
   AUTHENTIFICATION
========================================================= */

async function loginAsResponsableAchat(page) {
    if (!ACHAT_EMAIL || !ACHAT_PASSWORD) {
        throw new Error(
            "ACHAT_EMAIL ou ACHAT_PASSWORD manquant dans .env.test"
        );
    }

    await page.context().clearCookies();

    await page.goto(BASE_URL);

    await page.evaluate(() => {
        localStorage.removeItem("ha_it_auth");
        localStorage.removeItem("ha_it_access_token");
        sessionStorage.clear();
    });

    await page.goto(`${BASE_URL}/login`);

    await page.locator("#login-email").fill(ACHAT_EMAIL);
    await page.locator("#login-password").fill(ACHAT_PASSWORD);

    await page.getByRole("button", {
        name: "Se connecter",
    }).click();

    await expect(page).toHaveURL(/\/purchase\/dashboard$/);

    await expect(page.locator(".sidebar__logout")).toBeVisible();

    const authData = await page.evaluate(() => {
        const raw = localStorage.getItem("ha_it_auth");

        if (!raw) return null;

        try {
            return JSON.parse(raw);
        } catch {
            return null;
        }
    });

    expect(authData).not.toBeNull();
    expect(authData.role).toBe("RESPONSABLE_ACHAT");
}

/* =========================================================
   MOCK API
========================================================= */

async function mockApprovedRequestsApi(
    page,
    response = approvedRequestsMock
) {
    await page.route(APPROVED_REQUESTS_API, async (route) => {
        await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify(response),
        });
    });
}

/* =========================================================
   OUVERTURE DE LA PAGE
========================================================= */

async function openRequestsPage(page) {
    await loginAsResponsableAchat(page);

    await page.goto(`${BASE_URL}${REQUESTS_PATH}`);

    await expect(
        page.locator(".purchase-requests")
    ).toBeVisible();

    await expect(
        page.getByRole("heading", {
            name: "Demandes approuvées",
            exact: true,
        })
    ).toBeVisible();
}

/* =========================================================
   HELPERS
========================================================= */

function getRequestRow(page, requestNumber) {
    return page
        .locator(".purchase-table tbody tr")
        .filter({
            hasText: requestNumber,
        });
}

async function openFilters(page) {
    const filterButton = page.getByRole("button", {
        name: /Filtres/,
    });

    await filterButton.click();

    await expect(
        page.locator("#purchase-filter-panel")
    ).toBeVisible();
}

async function selectPriority(page, value) {
    await openFilters(page);

    await page.locator("#purchase-priority").selectOption(value);
}

async function expectRequestCount(page, count) {
    await expect(
        page.locator(".purchase-table tbody tr")
    ).toHaveCount(count);
}

/* =========================================================
   TESTS
========================================================= */

test.describe("Responsable Achat - Demandes approuvées", () => {

    test.beforeEach(async ({ page }) => {
        await mockApprovedRequestsApi(page);
    });

    /* =====================================================
       1. AFFICHAGE GÉNÉRAL
    ===================================================== */

    test("Afficher la page des demandes approuvées", async ({ page }) => {
        await openRequestsPage(page);

        await expect(
            page.getByRole("heading", {
                name: "Demandes approuvées",
                exact: true,
            })
        ).toBeVisible();

        await expect(
            page.getByRole("heading", {
                name: "Liste des demandes",
                exact: true,
            })
        ).toBeVisible();

        await expect(
            page.locator(".purchase-refresh-button")
        ).toBeVisible();

        await expect(
            page.locator(".purchase-toolbar")
        ).toBeVisible();

        await expect(
            page.locator(".purchase-table")
        ).toBeVisible();
    });

    test("Afficher les quatre statistiques", async ({ page }) => {
        await openRequestsPage(page);

        const cards = page.locator(".purchase-stat-card");

        await expect(cards).toHaveCount(4);

        await expect(
            cards.nth(0)
        ).toContainText("Demandes approuvées");

        await expect(
            cards.nth(0)
        ).toContainText("4");

        await expect(
            cards.nth(1)
        ).toContainText("Priorité haute");

        await expect(
            cards.nth(1)
        ).toContainText("2");

        await expect(
            cards.nth(2)
        ).toContainText("Articles demandés");

        await expect(
            cards.nth(2)
        ).toContainText("10");

        await expect(
            cards.nth(3)
        ).toContainText("Quantité totale");

        await expect(
            cards.nth(3)
        ).toContainText("27");
    });

    test("Afficher les informations des demandes dans le tableau", async ({ page }) => {
        await openRequestsPage(page);

        await expectRequestCount(page, 4);

        const row = getRequestRow(page, "DEM-2026-001");

        await expect(row).toBeVisible();

        await expect(row).toContainText("Ordinateurs portables");
        await expect(row).toContainText("Ahmed Ben Ali");
        await expect(row).toContainText("Informatique");
        await expect(row).toContainText("3 article(s)");
        await expect(row).toContainText("12");
        await expect(row).toContainText("Haute");
        await expect(row).toContainText("Approuvée");
    });

    test("Afficher les informations du demandeur", async ({ page }) => {
        await openRequestsPage(page);

        const row = getRequestRow(page, "DEM-2026-002");

        await expect(row).toBeVisible();
        await expect(row).toContainText("Amel Masmoudi");
        await expect(row).toContainText("Administration");

        await expect(
            row.locator(".purchase-avatar")
        ).toHaveText("AM");
    });

    test("Afficher les différentes priorités", async ({ page }) => {
        await openRequestsPage(page);

        await expect(
            getRequestRow(page, "DEM-2026-001")
        ).toContainText("Haute");

        await expect(
            getRequestRow(page, "DEM-2026-002")
        ).toContainText("Haute");

        await expect(
            getRequestRow(page, "DEM-2026-003")
        ).toContainText("Moyenne");

        await expect(
            getRequestRow(page, "DEM-2026-004")
        ).toContainText("Faible");
    });

    test("Afficher le nombre total de résultats", async ({ page }) => {
        await openRequestsPage(page);

        await expect(
            page.locator(".purchase-results__title")
        ).toContainText("4 résultats");

        await expect(
            page.locator(".purchase-table-footer")
        ).toContainText("4");
    });

    /* =====================================================
       2. NAVIGATION VERS LES DÉTAILS
    ===================================================== */

    test("Ouvrir les détails d'une demande", async ({ page }) => {
        await openRequestsPage(page);

        const row = getRequestRow(page, "DEM-2026-001");

        const button = row.getByRole("button", {
            name: "Consulter la demande DEM-2026-001",
        });

        await expect(button).toBeVisible();
        await expect(button).toBeEnabled();

        await button.click();

        await expect(page).toHaveURL(
            /\/purchase\/requests\/501$/
        );
    });

    test("Afficher un bouton de consultation pour chaque demande", async ({ page }) => {
        await openRequestsPage(page);

        const buttons = page.locator(
            ".purchase-table tbody .purchase-view-button"
        );

        await expect(buttons).toHaveCount(4);

        for (let index = 0; index < 4; index++) {
            await expect(buttons.nth(index)).toBeEnabled();
        }
    });

    /* =====================================================
       3. RECHERCHE
    ===================================================== */

    test("Rechercher une demande par son numéro", async ({ page }) => {
        await openRequestsPage(page);

        const searchInput = page.getByRole("searchbox", {
            name: "Rechercher dans les demandes",
        });

        await searchInput.fill("DEM-2026-001");

        await expectRequestCount(page, 1);

        await expect(
            getRequestRow(page, "DEM-2026-001")
        ).toBeVisible();

        await expect(
            page.locator(".purchase-results__title")
        ).toContainText("1 résultat");
    });

    test("Rechercher une demande par son titre", async ({ page }) => {
        await openRequestsPage(page);

        await page.getByRole("searchbox").fill("Ordinateurs");

        await expectRequestCount(page, 1);

        await expect(
            getRequestRow(page, "DEM-2026-001")
        ).toBeVisible();
    });

    test("Rechercher une demande par le nom du demandeur", async ({ page }) => {
        await openRequestsPage(page);

        await page.getByRole("searchbox").fill("Ahmed Ben Ali");

        await expectRequestCount(page, 1);

        await expect(
            getRequestRow(page, "DEM-2026-001")
        ).toBeVisible();
    });

    test("Rechercher une demande par département", async ({ page }) => {
        await openRequestsPage(page);

        await page.getByRole("searchbox").fill("Administration");

        await expectRequestCount(page, 1);

        await expect(
            getRequestRow(page, "DEM-2026-002")
        ).toBeVisible();
    });

    test("Effectuer une recherche sans distinction de casse", async ({ page }) => {
        await openRequestsPage(page);

        await page.getByRole("searchbox").fill("ORDINATEURS");

        await expectRequestCount(page, 1);

        await expect(
            getRequestRow(page, "DEM-2026-001")
        ).toBeVisible();
    });

    test("Effacer la recherche avec le bouton de suppression", async ({ page }) => {
        await openRequestsPage(page);

        const searchInput = page.getByRole("searchbox");

        await searchInput.fill("Ahmed");

        await expectRequestCount(page, 1);

        const clearButton = page.getByRole("button", {
            name: "Effacer la recherche",
        });

        await expect(clearButton).toBeVisible();

        await clearButton.click();

        await expect(searchInput).toHaveValue("");

        await expectRequestCount(page, 4);
    });

    test("Afficher un état vide lorsqu'aucune recherche ne correspond", async ({ page }) => {
        await openRequestsPage(page);

        await page.getByRole("searchbox").fill("Demande inexistante");

        await expect(
            page.getByRole("heading", {
                name: "Aucun résultat trouvé",
            })
        ).toBeVisible();

        await expect(
            page.locator(".purchase-table")
        ).toHaveCount(0);
    });

    /* =====================================================
       4. FILTRES PAR PRIORITÉ
    ===================================================== */

    test("Afficher et ouvrir le panneau des filtres", async ({ page }) => {
        await openRequestsPage(page);

        const button = page.getByRole("button", {
            name: /Filtres/,
        });

        await expect(button).toHaveAttribute(
            "aria-expanded",
            "false"
        );

        await button.click();

        await expect(
            page.locator("#purchase-filter-panel")
        ).toBeVisible();

        await expect(button).toHaveAttribute(
            "aria-expanded",
            "true"
        );

        await expect(
            page.locator("#purchase-priority")
        ).toBeVisible();
    });

    test("Afficher toutes les options de priorité", async ({ page }) => {
        await openRequestsPage(page);

        await openFilters(page);

        const options = page.locator(
            "#purchase-priority option"
        );

        await expect(options).toHaveCount(5);

        await expect(options.nth(0)).toHaveText(
            "Toutes les priorités"
        );

        await expect(options.nth(1)).toHaveText("Urgente");
        await expect(options.nth(2)).toHaveText("Haute");
        await expect(options.nth(3)).toHaveText("Moyenne");
        await expect(options.nth(4)).toHaveText("Faible");
    });

    test("Filtrer les demandes par priorité haute", async ({ page }) => {
        await openRequestsPage(page);

        await selectPriority(page, "HIGH");

        await expectRequestCount(page, 2);

        await expect(
            getRequestRow(page, "DEM-2026-001")
        ).toBeVisible();

        await expect(
            getRequestRow(page, "DEM-2026-002")
        ).toBeVisible();
    });

    test("Filtrer les demandes par priorité moyenne", async ({ page }) => {
        await openRequestsPage(page);

        await selectPriority(page, "MEDIUM");

        await expectRequestCount(page, 1);

        await expect(
            getRequestRow(page, "DEM-2026-003")
        ).toBeVisible();
    });

    test("Filtrer les demandes par priorité faible", async ({ page }) => {
        await openRequestsPage(page);

        await selectPriority(page, "LOW");

        await expectRequestCount(page, 1);

        await expect(
            getRequestRow(page, "DEM-2026-004")
        ).toBeVisible();
    });

    test("Afficher uniquement les demandes urgentes", async ({ page }) => {
        await page.unroute(APPROVED_REQUESTS_API);

        const urgentMock = {
            success: true,
            data: [
                {
                    ...approvedRequestsMock.data[0],
                    id: 510,
                    request_number: "DEM-URG-001",
                    priority: "URGENT",
                },
                {
                    ...approvedRequestsMock.data[1],
                    id: 511,
                    request_number: "DEM-URG-002",
                    priority: "URGENTE",
                },
            ],
        };

        await mockApprovedRequestsApi(page, urgentMock);

        await openRequestsPage(page);

        await selectPriority(page, "URGENT");

        await expectRequestCount(page, 2);

        await expect(
            getRequestRow(page, "DEM-URG-001")
        ).toBeVisible();

        await expect(
            getRequestRow(page, "DEM-URG-002")
        ).toBeVisible();
    });

    test("Réinitialiser le filtre de priorité", async ({ page }) => {
        await openRequestsPage(page);

        await selectPriority(page, "LOW");

        await expectRequestCount(page, 1);

        const resetButton = page
            .locator("#purchase-filter-panel")
            .getByRole("button", {
                name: /Réinitialiser les filtres/,
            });

        await expect(resetButton).toBeVisible();

        await resetButton.click();

        await expect(
            page.locator("#purchase-priority")
        ).toHaveValue("ALL");

        await expectRequestCount(page, 4);
    });

    /* =====================================================
       5. COMBINAISON DES FILTRES
    ===================================================== */

    test("Combiner la recherche et le filtre de priorité", async ({ page }) => {
        await openRequestsPage(page);

        await page.getByRole("searchbox").fill("DEM-2026");

        await selectPriority(page, "HIGH");

        await expectRequestCount(page, 2);

        await expect(
            getRequestRow(page, "DEM-2026-001")
        ).toBeVisible();

        await expect(
            getRequestRow(page, "DEM-2026-002")
        ).toBeVisible();

        await expect(
            page.locator(".purchase-table-footer")
        ).toContainText("Résultats filtrés");
    });

    test("Effacer tous les filtres actifs", async ({ page }) => {
        await openRequestsPage(page);

        await page.getByRole("searchbox").fill("Ahmed");

        await selectPriority(page, "HIGH");

        await expectRequestCount(page, 1);

        await page.getByRole("button", {
            name: "Effacer les filtres",
            exact: true,
        }).click();

        await expect(
            page.getByRole("searchbox")
        ).toHaveValue("");

        await expect(
            page.locator("#purchase-priority")
        ).toHaveValue("ALL");

        await expectRequestCount(page, 4);
    });

    test("Afficher l'indicateur de filtre actif", async ({ page }) => {
        await openRequestsPage(page);

        await selectPriority(page, "HIGH");

        await expect(
            page.locator(".purchase-filter-button__dot")
        ).toBeVisible();
    });

    /* =====================================================
       6. ÉTAT VIDE
    ===================================================== */

    test("Afficher un état vide lorsque aucune demande n'est approuvée", async ({ page }) => {
        await page.unroute(APPROVED_REQUESTS_API);

        await mockApprovedRequestsApi(page, emptyRequestsMock);

        await openRequestsPage(page);

        await expect(
            page.getByRole("heading", {
                name: "Aucune demande approuvée",
            })
        ).toBeVisible();

        await expect(
            page.getByText(
                "Les demandes apparaîtront ici lorsqu'elles seront approuvées."
            )
        ).toBeVisible();

        await expect(
            page.locator(".purchase-table")
        ).toHaveCount(0);

        await expectRequestCount(page, 0);
    });

    test("Afficher les statistiques à zéro lorsque la liste est vide", async ({ page }) => {
        await page.unroute(APPROVED_REQUESTS_API);

        await mockApprovedRequestsApi(page, emptyRequestsMock);

        await openRequestsPage(page);

        const cards = page.locator(".purchase-stat-card");

        await expect(cards.nth(0)).toContainText("0");
        await expect(cards.nth(1)).toContainText("0");
        await expect(cards.nth(2)).toContainText("0");
        await expect(cards.nth(3)).toContainText("0");
    });

    test("Afficher le bouton de réinitialisation dans un état vide filtré", async ({ page }) => {
        await openRequestsPage(page);

        await page.getByRole("searchbox").fill("Aucune demande");

        await expect(
            page.getByRole("heading", {
                name: "Aucun résultat trouvé",
            })
        ).toBeVisible();

        const resetButton = page.getByRole("button", {
            name: "Réinitialiser la recherche",
        });

        await expect(resetButton).toBeVisible();

        await resetButton.click();

        await expectRequestCount(page, 4);
    });

    /* =====================================================
       7. CHARGEMENT
    ===================================================== */

    test("Afficher l'état de chargement pendant la récupération des données", async ({ page }) => {
        await page.unroute(APPROVED_REQUESTS_API);

        await page.route(APPROVED_REQUESTS_API, async (route) => {
            await new Promise((resolve) => setTimeout(resolve, 700));

            await route.fulfill({
                status: 200,
                contentType: "application/json",
                body: JSON.stringify(approvedRequestsMock),
            });
        });

        await loginAsResponsableAchat(page);

        const navigation = page.goto(
            `${BASE_URL}${REQUESTS_PATH}`
        );

        await expect(
            page.getByRole("heading", {
                name: "Chargement des demandes",
            })
        ).toBeVisible();

        await navigation;

        await expectRequestCount(page, 4);
    });

    /* =====================================================
       8. ERREURS API
    ===================================================== */

    test("Afficher une erreur lorsque le serveur refuse le chargement", async ({ page }) => {
        await page.unroute(APPROVED_REQUESTS_API);

        await page.route(APPROVED_REQUESTS_API, async (route) => {
            await route.fulfill({
                status: 500,
                contentType: "application/json",
                body: JSON.stringify({
                    success: false,
                    message: "Erreur serveur pendant le chargement",
                }),
            });
        });

        await loginAsResponsableAchat(page);

        await page.goto(`${BASE_URL}${REQUESTS_PATH}`);

        await expect(
            page.getByRole("alert")
        ).toBeVisible();

        await expect(
            page.getByRole("heading", {
                name: "Impossible de charger les demandes",
            })
        ).toBeVisible();

        await expect(
            page.getByRole("alert")
        ).toContainText("Erreur serveur pendant le chargement");

        await expect(
            page.getByRole("button", {
                name: "Réessayer",
            })
        ).toBeVisible();
    });

    test("Réessayer le chargement après une erreur", async ({ page }) => {
        let shouldFail = true;

        await page.unroute(APPROVED_REQUESTS_API);

        await page.route(APPROVED_REQUESTS_API, async (route) => {
            if (shouldFail) {
                return route.fulfill({
                    status: 500,
                    contentType: "application/json",
                    body: JSON.stringify({
                        success: false,
                        message: "Erreur temporaire du serveur",
                    }),
                });
            }

            return route.fulfill({
                status: 200,
                contentType: "application/json",
                body: JSON.stringify(approvedRequestsMock),
            });
        });

        await loginAsResponsableAchat(page);

        await page.goto(`${BASE_URL}${REQUESTS_PATH}`);

        await expect(
            page.getByRole("alert")
        ).toBeVisible();

        shouldFail = false;

        await page.getByRole("button", {
            name: "Réessayer",
        }).click();

        await expect(
            page.locator(".purchase-table")
        ).toBeVisible();

        await expectRequestCount(page, 4);

        await expect(
            page.getByRole("alert")
        ).toHaveCount(0);
    });

    test("Afficher une erreur lorsque le serveur renvoie un format invalide", async ({ page }) => {
        await page.unroute(APPROVED_REQUESTS_API);

        await mockApprovedRequestsApi(page, {
            success: true,
            data: {
                unexpected: "invalid",
            },
        });

        await loginAsResponsableAchat(page);

        await page.goto(`${BASE_URL}${REQUESTS_PATH}`);

        await expect(
            page.getByRole("alert")
        ).toBeVisible();

        await expect(
            page.getByRole("alert")
        ).toContainText(
            "Le serveur a renvoyé un format de données inattendu."
        );
    });

    test("Afficher le message du serveur lorsque success vaut false", async ({ page }) => {
        await page.unroute(APPROVED_REQUESTS_API);

        await mockApprovedRequestsApi(page, {
            success: false,
            message: "Accès refusé aux demandes",
            data: [],
        });

        await loginAsResponsableAchat(page);

        await page.goto(`${BASE_URL}${REQUESTS_PATH}`);

        await expect(
            page.getByRole("alert")
        ).toContainText("Accès refusé aux demandes");
    });

    /* =====================================================
       9. ACTUALISATION
    ===================================================== */

    test("Actualiser la liste des demandes", async ({ page }) => {
        let updated = false;

        await page.unroute(APPROVED_REQUESTS_API);

        await page.route(APPROVED_REQUESTS_API, async (route) => {
            const response = updated
                ? {
                    success: true,
                    data: [
                        ...approvedRequestsMock.data,
                        {
                            id: 505,
                            request_number: "DEM-2026-005",
                            title: "Nouveau matériel informatique",
                            requester_first_name: "Karim",
                            requester_last_name: "Saidi",
                            department_name: "Informatique",
                            item_count: 2,
                            total_quantity: 6,
                            priority: "HIGH",
                            status: "APPROUVEE",
                            created_at: "2026-11-14T10:00:00.000Z",
                        },
                    ],
                }
                : approvedRequestsMock;

            await route.fulfill({
                status: 200,
                contentType: "application/json",
                body: JSON.stringify(response),
            });
        });

        await openRequestsPage(page);

        await expectRequestCount(page, 4);

        updated = true;

        await page.locator(".purchase-refresh-button").click();

        await expect(
            getRequestRow(page, "DEM-2026-005")
        ).toBeVisible();

        await expectRequestCount(page, 5);

        await expect(
            page.locator(".purchase-stat-card").nth(0)
        ).toContainText("5");
    });

    test("Désactiver le bouton pendant une actualisation", async ({ page }) => {
        let refreshStarted = false;

        await page.unroute(APPROVED_REQUESTS_API);

        await page.route(APPROVED_REQUESTS_API, async (route) => {
            if (refreshStarted) {
                await new Promise((resolve) => setTimeout(resolve, 700));
            }

            await route.fulfill({
                status: 200,
                contentType: "application/json",
                body: JSON.stringify(approvedRequestsMock),
            });
        });

        await openRequestsPage(page);

        const refreshButton = page.locator(
            ".purchase-refresh-button"
        );

        await expect(refreshButton).toBeEnabled();

        refreshStarted = true;

        await refreshButton.click();

        await expect(refreshButton).toBeDisabled();

        await expect(
            page.getByText("Actualisation...", {
                exact: true,
            })
        ).toBeVisible();

        await expect(refreshButton).toBeEnabled();
    });


test("Conserver les données des demandes lorsqu'une actualisation échoue", async ({ page }) => {
    let refreshStarted = false;

    await page.unroute(APPROVED_REQUESTS_API);

    await page.route(APPROVED_REQUESTS_API, async (route) => {
        if (refreshStarted) {
            return route.fulfill({
                status: 500,
                contentType: "application/json",
                body: JSON.stringify({
                    success: false,
                    message: "Échec de l'actualisation",
                }),
            });
        }

        return route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify(approvedRequestsMock),
        });
    });

    // Charger initialement les demandes
    await openRequestsPage(page);

    // Vérifier les données initiales
    await expect(
        page.locator(".purchase-stat-card").nth(0)
    ).toContainText("4");

    await expect(
        page.locator(".purchase-stat-card").nth(1)
    ).toContainText("2");

    await expect(
        page.locator(".purchase-stat-card").nth(2)
    ).toContainText("10");

    await expect(
        page.locator(".purchase-stat-card").nth(3)
    ).toContainText("27");

    // Déclencher une actualisation qui échouera
    refreshStarted = true;

    await page.locator(".purchase-refresh-button").click();

    // Vérifier l'affichage de l'erreur
    await expect(
        page.getByRole("alert")
    ).toContainText("Échec de l'actualisation");

    // Vérifier que les anciennes données sont conservées
    const cards = page.locator(".purchase-stat-card");

    await expect(cards.nth(0)).toContainText("4");
    await expect(cards.nth(1)).toContainText("2");
    await expect(cards.nth(2)).toContainText("10");
    await expect(cards.nth(3)).toContainText("27");

    // Vérifier que l'erreur n'a pas remis les statistiques à zéro
    await expect(cards.nth(0)).not.toContainText("0");
});


    /* =====================================================
       10. CAS PARTICULIERS
    ===================================================== */

    test("Désactiver le bouton de consultation si une demande ne possède pas d'identifiant", async ({ page }) => {
        await page.unroute(APPROVED_REQUESTS_API);

        const invalidIdMock = {
            success: true,
            data: [
                {
                    ...approvedRequestsMock.data[0],
                    id: null,
                    request_number: "DEM-SANS-ID",
                },
            ],
        };

        await mockApprovedRequestsApi(page, invalidIdMock);

        await openRequestsPage(page);

        const row = getRequestRow(page, "DEM-SANS-ID");

        await expect(row).toBeVisible();

        const button = row.locator(
            ".purchase-view-button"
        );

        await expect(button).toBeDisabled();
    });

    test("Afficher les données de remplacement lorsque certaines informations sont absentes", async ({ page }) => {
        await page.unroute(APPROVED_REQUESTS_API);

        const incompleteMock = {
            success: true,
            data: [
                {
                    id: 520,
                    request_number: null,
                    title: null,
                    requester_first_name: "",
                    requester_last_name: "",
                    department_name: null,
                    item_count: null,
                    total_quantity: null,
                    priority: null,
                    status: null,
                    created_at: null,
                },
            ],
        };

        await mockApprovedRequestsApi(page, incompleteMock);

        await openRequestsPage(page);

        const row = page.locator(
            ".purchase-table tbody tr"
        );

        await expect(row).toBeVisible();

        await expect(row).toContainText("DEMANDE-520");
        await expect(row).toContainText("Demande sans titre");
        await expect(row).toContainText("Demandeur non renseigné");
        await expect(row).toContainText("Département non renseigné");
        await expect(row).toContainText("Moyenne");
        await expect(row).toContainText("Non renseigné");
        await expect(row).toContainText("Date non disponible");
    });

});
