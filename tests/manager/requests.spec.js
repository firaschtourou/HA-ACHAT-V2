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

const REQUESTS_API = "**/api/manager/requests**";

/* =========================================================
   DONNÉES DE TEST
========================================================= */

const createRequest = (
    id,
    status = "EN_ATTENTE",
    priority = "MOYENNE"
) => ({
    id,
    request_number: `DEM-2026-${String(id).padStart(3, "0")}`,
    title: `Demande de matériel ${id}`,
    employee_name: `Employé Test ${id}`,
    employee_email: `employe${id}@ha.com.tn`,
    priority,
    status,
    total_quantity: id + 1,
    created_at: "2026-11-10T09:30:00.000Z",
});

/*
 * 12 demandes à traiter :
 * EN_ATTENTE, EN_REVISION et CORRIGER.
 *
 * 1 demande approuvée.
 * 1 demande en devis.
 *
 * Total : 14 demandes.
 */

const MOCK_REQUESTS = [
    createRequest(1, "EN_ATTENTE", "HAUTE"),
    createRequest(2, "EN_ATTENTE", "MOYENNE"),
    createRequest(3, "EN_ATTENTE", "URGENTE"),
    createRequest(4, "EN_ATTENTE", "FAIBLE"),
    createRequest(5, "EN_ATTENTE", "MOYENNE"),

    createRequest(6, "EN_REVISION", "HAUTE"),
    createRequest(7, "EN_REVISION", "MOYENNE"),
    createRequest(8, "EN_REVISION", "URGENTE"),
    createRequest(9, "EN_REVISION", "FAIBLE"),

    createRequest(10, "CORRIGER", "HAUTE"),
    createRequest(11, "CORRIGER", "MOYENNE"),
    createRequest(12, "CORRIGER", "URGENTE"),

    createRequest(13, "APPROUVEE", "MOYENNE"),
    createRequest(14, "EN_DEVIS", "FAIBLE"),
];

/* =========================================================
   AUTHENTIFICATION
========================================================= */

async function loginAsManager(page) {
    if (!MANAGER_EMAIL || !MANAGER_PASSWORD) {
        throw new Error(
            "MANAGER_EMAIL ou MANAGER_PASSWORD est absent de tests/.env.test"
        );
    }

    await page.context().clearCookies();

    await page.goto(BASE_URL);

    await page.evaluate(() => {
        localStorage.clear();
        sessionStorage.clear();
    });

    await page.goto(`${BASE_URL}/login`);

    await page.locator("#login-email").fill(MANAGER_EMAIL);

    await page.locator("#login-password").fill(MANAGER_PASSWORD);

    await page.getByRole("button", {
        name: "Se connecter",
    }).click();

    await expect(page).toHaveURL(/\/manager\/dashboard$/);

    await expect(
        page.locator(".sidebar__logout")
    ).toBeVisible();

    await page.goto(`${BASE_URL}/manager/requests`);

    await expect(page).toHaveURL(/\/manager\/requests$/);

    await expect(
        page.locator(".manager-requests-page")
    ).toBeVisible();
}

/* =========================================================
   MOCK API MANAGER REQUESTS
========================================================= */

async function mockManagerRequestsApi(page, options = {}) {
    let requests = (
        options.requests || MOCK_REQUESTS
    ).map((request) => ({ ...request }));

    const tracker = {
        getRequests: 0,
        approveRequests: 0,
        revisionRequests: 0,
        deleteRequests: 0,
        lastGetUrl: null,
        lastRevisionBody: null,
    };

    await page.route(REQUESTS_API, async (route) => {
        const request = route.request();
        const url = new URL(request.url());
        const pathname = url.pathname;
        const method = request.method();

        /* ---------------------------------------------
           GET /api/manager/requests
        --------------------------------------------- */

        if (
            method === "GET" &&
            pathname.endsWith("/manager/requests")
        ) {
            tracker.getRequests += 1;
            tracker.lastGetUrl = request.url();

            if (options.failGet) {
                await route.fulfill({
                    status: 500,
                    contentType: "application/json",
                    body: JSON.stringify({
                        message: "Erreur serveur de test.",
                    }),
                });

                return;
            }

            let filteredRequests = [...requests];

            const search = (
                url.searchParams.get("search") || ""
            ).trim().toLowerCase();

            const status = url.searchParams.get("status");
            const priority = url.searchParams.get("priority");

            if (search) {
                filteredRequests = filteredRequests.filter(
                    (item) => {
                        const searchable = [
                            item.request_number,
                            item.title,
                            item.employee_name,
                            item.employee_email,
                        ]
                            .join(" ")
                            .toLowerCase();

                        return searchable.includes(search);
                    }
                );
            }

            if (status && status !== "ALL") {
                filteredRequests = filteredRequests.filter(
                    (item) => item.status === status
                );
            }

            if (priority && priority !== "ALL") {
                filteredRequests = filteredRequests.filter(
                    (item) => item.priority === priority
                );
            }

            await route.fulfill({
                status: 200,
                contentType: "application/json",
                body: JSON.stringify({
                    items: filteredRequests,
                }),
            });

            return;
        }

        /* ---------------------------------------------
           PATCH /requests/:id/approve
        --------------------------------------------- */

        const approveMatch = pathname.match(
            /\/manager\/requests\/(\d+)\/approve$/
        );

        if (method === "PATCH" && approveMatch) {
            tracker.approveRequests += 1;

            const id = Number(approveMatch[1]);

            requests = requests.map((item) =>
                item.id === id
                    ? {
                          ...item,
                          status: "APPROUVEE",
                      }
                    : item
            );

            await route.fulfill({
                status: 200,
                contentType: "application/json",
                body: JSON.stringify({
                    message: "Demande approuvée.",
                }),
            });

            return;
        }

        /* ---------------------------------------------
           PATCH /requests/:id/revision
        --------------------------------------------- */

        const revisionMatch = pathname.match(
            /\/manager\/requests\/(\d+)\/revision$/
        );

        if (method === "PATCH" && revisionMatch) {
            tracker.revisionRequests += 1;

            tracker.lastRevisionBody =
                request.postDataJSON();

            const id = Number(revisionMatch[1]);

            requests = requests.map((item) =>
                item.id === id
                    ? {
                          ...item,
                          status: "EN_REVISION",
                      }
                    : item
            );

            await route.fulfill({
                status: 200,
                contentType: "application/json",
                body: JSON.stringify({
                    message: "Demande envoyée en révision.",
                }),
            });

            return;
        }

        /* ---------------------------------------------
           DELETE /requests/:id
        --------------------------------------------- */

        const deleteMatch = pathname.match(
            /\/manager\/requests\/(\d+)$/
        );

        if (method === "DELETE" && deleteMatch) {
            tracker.deleteRequests += 1;

            const id = Number(deleteMatch[1]);

            requests = requests.filter(
                (item) => item.id !== id
            );

            await route.fulfill({
                status: 200,
                contentType: "application/json",
                body: JSON.stringify({
                    message: "Demande supprimée.",
                }),
            });

            return;
        }

        await route.continue();
    });

    return tracker;
}

/* =========================================================
   HELPERS DE TEST
========================================================= */

async function showAllRequests(page) {
    await page.getByRole("button", {
        name: "Toutes les demandes",
        exact: true,
    }).click();

    await expect(
        page.locator(".mr-quick-filter--active")
    ).toContainText("Toutes les demandes");
}

function getRequestRow(page, requestNumber) {
    return page
        .locator(".mr-table tbody tr")
        .filter({ hasText: requestNumber });
}

async function goToSecondPage(page) {
    await expect(
        page.locator(".mr-pagination")
    ).toBeVisible();

    await page.getByRole("button", {
        name: "Page suivante",
    }).click();

    await expect(
        page.locator(".mr-pagination-info")
    ).toContainText("Affichage de 11 à 14");
}

/* =========================================================
   TESTS
========================================================= */

test.describe("Manager - Gestion des demandes", () => {
    let apiTracker;

    test.beforeEach(async ({ page }) => {
        apiTracker = await mockManagerRequestsApi(page);

        await loginAsManager(page);
    });

    /* =====================================================
       1. AFFICHAGE
    ===================================================== */

    test("Afficher la page de gestion des demandes", async ({
        page,
    }) => {
        await expect(
            page.getByRole("heading", {
                name: "Gestion des demandes",
                exact: true,
            })
        ).toBeVisible();

        await expect(
            page.getByRole("heading", {
                name: "Demandes",
                exact: true,
            })
        ).toBeVisible();

        await expect(
            page.getByRole("button", {
                name: "Actualiser",
            })
        ).toBeVisible();

        await expect(
            page.locator(".mr-table")
        ).toBeVisible();
    });

    test("Afficher les colonnes du tableau", async ({
        page,
    }) => {
        const headers = [
            "Demande",
            "Employé",
            "Priorité",
            "Quantité",
            "Statut",
            "Date de création",
            "Actions",
        ];

        for (const header of headers) {
            await expect(
                page.locator(".mr-table thead")
            ).toContainText(header);
        }
    });

    test("Afficher les demandes correspondant au filtre initial", async ({
        page,
    }) => {
        await expect(
            getRequestRow(page, "DEM-2026-001")
        ).toBeVisible();

        await expect(
            getRequestRow(page, "DEM-2026-010")
        ).toBeVisible();

        await expect(
            getRequestRow(page, "DEM-2026-013")
        ).toHaveCount(0);

        await expect(
            page.locator(".mr-panel-header")
        ).toContainText("12 demande(s)");
    });

    test("Afficher les informations d'une demande", async ({
        page,
    }) => {
        const row = getRequestRow(
            page,
            "DEM-2026-001"
        );

        await expect(row).toBeVisible();

        await expect(row).toContainText(
            "Demande de matériel 1"
        );

        await expect(row).toContainText(
            "Employé Test 1"
        );

        await expect(row).toContainText(
            "employe1@ha.com.tn"
        );

        await expect(row).toContainText("Haute");

        await expect(row).toContainText("En attente");
    });

    /* =====================================================
       2. FILTRES RAPIDES
    ===================================================== */

    test("Afficher uniquement les demandes à traiter par défaut", async ({
        page,
    }) => {
        await expect(
            page.locator(".mr-quick-filter--active")
        ).toContainText("À traiter");

        await expect(
            getRequestRow(page, "DEM-2026-001")
        ).toBeVisible();

        await expect(
            getRequestRow(page, "DEM-2026-006")
        ).toBeVisible();

        await expect(
            getRequestRow(page, "DEM-2026-010")
        ).toBeVisible();

        await expect(
            getRequestRow(page, "DEM-2026-013")
        ).toHaveCount(0);
    });

    test("Afficher toutes les demandes avec le filtre rapide", async ({
        page,
    }) => {
        await showAllRequests(page);

        // Les demandes 001 à 010 sont sur la première page.
        await expect(
            getRequestRow(page, "DEM-2026-001")
        ).toBeVisible();

        // Les demandes 011 à 014 sont sur la deuxième page.
        await goToSecondPage(page);

        await expect(
            getRequestRow(page, "DEM-2026-013")
        ).toBeVisible();

        await expect(
            getRequestRow(page, "DEM-2026-014")
        ).toBeVisible();

        await expect(
            page.locator(".mr-quick-filter--active")
        ).toContainText("Toutes les demandes");
    });

    test("Afficher uniquement les demandes en attente avec la carte statistique", async ({
        page,
    }) => {
        const pendingCard = page
            .locator(".mr-stat-card")
            .filter({
                has: page.getByText("En attente", {
                    exact: true,
                }),
            });

        await expect(pendingCard).toHaveCount(1);

        await pendingCard.click();

        await expect(
            getRequestRow(page, "DEM-2026-001")
        ).toBeVisible();

        await expect(
            getRequestRow(page, "DEM-2026-002")
        ).toBeVisible();

        await expect(
            getRequestRow(page, "DEM-2026-006")
        ).toHaveCount(0);

        await expect(
            getRequestRow(page, "DEM-2026-010")
        ).toHaveCount(0);
    });

    /* =====================================================
       3. RECHERCHE
    ===================================================== */

    test("Rechercher une demande par numéro", async ({
        page,
    }) => {
        const searchInput = page.getByPlaceholder(
            "Rechercher par numéro, titre ou employé..."
        );

        await searchInput.fill("DEM-2026-001");

        await expect(
            getRequestRow(page, "DEM-2026-001")
        ).toBeVisible();

        await expect(
            getRequestRow(page, "DEM-2026-002")
        ).toHaveCount(0);

        await expect
            .poll(() =>
                new URL(apiTracker.lastGetUrl).searchParams.get(
                    "search"
                )
            )
            .toBe("DEM-2026-001");
    });

    test("Rechercher une demande par titre", async ({
        page,
    }) => {
        await page.getByPlaceholder(
            "Rechercher par numéro, titre ou employé..."
        ).fill("matériel 2");

        await expect(
            getRequestRow(page, "DEM-2026-002")
        ).toBeVisible();

        await expect(
            getRequestRow(page, "DEM-2026-001")
        ).toHaveCount(0);
    });

    test("Rechercher une demande par nom d'employé", async ({
        page,
    }) => {
        await page.getByPlaceholder(
            "Rechercher par numéro, titre ou employé..."
        ).fill("Employé Test 3");

        await expect(
            getRequestRow(page, "DEM-2026-003")
        ).toBeVisible();

        await expect(
            getRequestRow(page, "DEM-2026-001")
        ).toHaveCount(0);
    });

    /* =====================================================
       4. FILTRE STATUT ET PRIORITÉ
    ===================================================== */

    test("Filtrer les demandes par statut", async ({
        page,
    }) => {
        const statusSelect = page
            .locator(".mr-filter-field")
            .filter({
                hasText: "Statut",
            })
            .locator("select");

        await statusSelect.selectOption("CORRIGER");

        await expect(
            getRequestRow(page, "DEM-2026-010")
        ).toBeVisible();

        await expect(
            getRequestRow(page, "DEM-2026-001")
        ).toHaveCount(0);

        await expect(
            page.locator(".mr-quick-filters")
        ).toContainText("Toutes les demandes");

        await expect
            .poll(() =>
                new URL(apiTracker.lastGetUrl).searchParams.get(
                    "status"
                )
            )
            .toBe("CORRIGER");
    });

    test("Filtrer les demandes par priorité", async ({
        page,
    }) => {
        const prioritySelect = page
            .locator(".mr-filter-field")
            .filter({
                hasText: "Priorité",
            })
            .locator("select");

        await prioritySelect.selectOption("URGENTE");

        await expect(
            getRequestRow(page, "DEM-2026-003")
        ).toBeVisible();

        await expect(
            getRequestRow(page, "DEM-2026-001")
        ).toHaveCount(0);

        await expect
            .poll(() =>
                new URL(apiTracker.lastGetUrl).searchParams.get(
                    "priority"
                )
            )
            .toBe("URGENTE");
    });

    test("Réinitialiser les filtres", async ({
        page,
    }) => {
        await showAllRequests(page);

        await page.getByPlaceholder(
            "Rechercher par numéro, titre ou employé..."
        ).fill("DEM-2026-001");

        await page
            .locator(".mr-filter-field")
            .filter({
                hasText: "Priorité",
            })
            .locator("select")
            .selectOption("HAUTE");

        await page.getByRole("button", {
            name: "Réinitialiser",
        }).click();

        await expect(
            page.getByPlaceholder(
                "Rechercher par numéro, titre ou employé..."
            )
        ).toHaveValue("");

        await expect(
            page.locator(".mr-quick-filter--active")
        ).toContainText("À traiter");

        await expect(
            page.locator(".mr-filter-field")
                .filter({ hasText: "Statut" })
                .locator("select")
        ).toHaveValue("ALL");

        await expect(
            page.locator(".mr-filter-field")
                .filter({ hasText: "Priorité" })
                .locator("select")
        ).toHaveValue("ALL");

        await expect(
            getRequestRow(page, "DEM-2026-001")
        ).toBeVisible();
    });

    /* =====================================================
       5. PAGINATION
    ===================================================== */

    test("Afficher la pagination lorsque plus de 10 demandes existent", async ({
        page,
    }) => {
        await expect(
            page.locator(".mr-pagination")
        ).toBeVisible();

        await expect(
            page.locator(".mr-pagination-number")
        ).toHaveCount(2);

        await expect(
            page.locator(".mr-pagination-info")
        ).toContainText(
            "Affichage de 1 à 10 sur 12 demandes"
        );
    });

    test("Passer à la page suivante", async ({
        page,
    }) => {
        await page.getByRole("button", {
            name: "Page suivante",
        }).click();

        await expect(
            getRequestRow(page, "DEM-2026-011")
        ).toBeVisible();

        await expect(
            getRequestRow(page, "DEM-2026-001")
        ).toHaveCount(0);

        await expect(
            page.locator(".mr-pagination-info")
        ).toContainText(
            "Affichage de 11 à 12 sur 12 demandes"
        );
    });

    test("Revenir à la page précédente", async ({
        page,
    }) => {
        await page.getByRole("button", {
            name: "Page suivante",
        }).click();

        await page.getByRole("button", {
            name: "Page précédente",
        }).click();

        await expect(
            getRequestRow(page, "DEM-2026-001")
        ).toBeVisible();

        await expect(
            page.locator(".mr-pagination-info")
        ).toContainText(
            "Affichage de 1 à 10 sur 12 demandes"
        );
    });

    /* =====================================================
       6. NAVIGATION
    ===================================================== */

    test("Afficher les liens de consultation et de modification", async ({
        page,
    }) => {
        const row = getRequestRow(
            page,
            "DEM-2026-001"
        );

        await expect(
            row.getByRole("link", {
                name: "Consulter la demande",
            })
        ).toHaveAttribute(
            "href",
            "/manager/requests/1"
        );

        await expect(
            row.getByRole("link", {
                name: "Modifier la demande",
            })
        ).toHaveAttribute(
            "href",
            "/manager/requests/1"
        );
    });

    /* =====================================================
       7. ACTUALISATION
    ===================================================== */

    test("Actualiser la liste des demandes", async ({
        page,
    }) => {
        const initialCount = apiTracker.getRequests;

        await page.getByRole("button", {
            name: "Actualiser",
        }).click();

        await expect
            .poll(() => apiTracker.getRequests)
            .toBeGreaterThan(initialCount);

        await expect(
            getRequestRow(page, "DEM-2026-001")
        ).toBeVisible();
    });

    /* =====================================================
       8. ÉTATS VIDES ET ERREURS
    ===================================================== */

    test("Afficher un message lorsque la liste est vide", async ({
        page,
    }) => {
        await page.route(REQUESTS_API, async (route) => {
            if (
                route.request().method() === "GET" &&
                new URL(route.request().url()).pathname.endsWith(
                    "/manager/requests"
                )
            ) {
                await route.fulfill({
                    status: 200,
                    contentType: "application/json",
                    body: JSON.stringify({
                        items: [],
                    }),
                });

                return;
            }

            await route.continue();
        });

        await page.getByRole("button", {
            name: "Actualiser",
        }).click();

        await expect(
            page.getByText(
                "Aucune demande ne correspond aux filtres sélectionnés."
            )
        ).toBeVisible();

        await expect(
            page.locator(".mr-pagination-info")
        ).toContainText("Aucun résultat");
    });

    test("Afficher un message lorsque le serveur renvoie une erreur", async ({
        page,
    }) => {
        await page.route(REQUESTS_API, async (route) => {
            if (
                route.request().method() === "GET" &&
                new URL(route.request().url()).pathname.endsWith(
                    "/manager/requests"
                )
            ) {
                await route.fulfill({
                    status: 500,
                    contentType: "application/json",
                    body: JSON.stringify({
                        message: "Erreur serveur de test.",
                    }),
                });

                return;
            }

            await route.continue();
        });

        await page.getByRole("button", {
            name: "Actualiser",
        }).click();

        await expect(
            page.getByRole("alert")
        ).toContainText("Erreur serveur de test.");
    });

    /* =====================================================
       9. APPROBATION
    ===================================================== */

    test("Ouvrir et annuler la confirmation d'approbation", async ({
        page,
    }) => {
        const row = getRequestRow(
            page,
            "DEM-2026-001"
        );

        await row.getByRole("button", {
            name: "Approuver",
        }).click();

        await expect(
            page.getByRole("dialog")
        ).toBeVisible();

        await page.getByRole("button", {
            name: "Annuler",
        }).click();

        await expect(
            page.getByRole("dialog")
        ).toHaveCount(0);

        expect(apiTracker.approveRequests).toBe(0);
    });

    test("Approuver une demande", async ({
        page,
    }) => {
        const row = getRequestRow(
            page,
            "DEM-2026-001"
        );

        await row.getByRole("button", {
            name: "Approuver",
        }).click();

        await page.getByRole("dialog").getByRole(
            "button",
            {
                name: "Confirmer",
            }
        ).click();

        await expect(
            page.getByRole("status")
        ).toContainText(
            "La demande DEM-2026-001 a été approuvée."
        );

        expect(apiTracker.approveRequests).toBe(1);
    });

    /* =====================================================
       10. DEMANDE DE CORRECTION
    ===================================================== */

    test("Ouvrir et annuler le formulaire de correction", async ({
        page,
    }) => {
        const row = getRequestRow(
            page,
            "DEM-2026-001"
        );

        await row.getByRole("button", {
            name: "Demander une correction",
        }).click();

        await expect(
            page.getByRole("dialog")
        ).toBeVisible();

        await expect(
            page.getByRole("heading", {
                name: "Demander une correction",
            })
        ).toBeVisible();

        await page.getByRole("button", {
            name: "Annuler",
        }).click();

        await expect(
            page.getByRole("dialog")
        ).toHaveCount(0);

        expect(apiTracker.revisionRequests).toBe(0);
    });

    test("Refuser un commentaire vide ou composé uniquement d'espaces", async ({
        page,
    }) => {
        const row = getRequestRow(
            page,
            "DEM-2026-001"
        );

        await row.getByRole("button", {
            name: "Demander une correction",
        }).click();

        await page.locator(".mr-modal textarea").fill("   ");

        await page.getByRole("button", {
            name: "Envoyer en révision",
        }).click();

        await expect(
            page.getByRole("alert")
        ).toContainText(
            "Le commentaire est obligatoire pour demander une correction."
        );

        expect(apiTracker.revisionRequests).toBe(0);
    });

    test("Envoyer une demande en révision avec un commentaire", async ({
        page,
    }) => {
        const row = getRequestRow(
            page,
            "DEM-2026-001"
        );

        await row.getByRole("button", {
            name: "Demander une correction",
        }).click();

        await page.locator(".mr-modal textarea").fill(
            "Veuillez préciser la justification de la quantité demandée."
        );

        await page.getByRole("button", {
            name: "Envoyer en révision",
        }).click();

        await expect(
            page.getByRole("status")
        ).toContainText(
            "La demande DEM-2026-001 a été renvoyée en révision."
        );

        expect(apiTracker.revisionRequests).toBe(1);

        expect(apiTracker.lastRevisionBody).toEqual({
            comment:
                "Veuillez préciser la justification de la quantité demandée.",
        });
    });

    /* =====================================================
       11. SUPPRESSION
    ===================================================== */

    test("Ouvrir et annuler la confirmation de suppression", async ({
        page,
    }) => {
        /*
         * DEM-2026-001 est EN_ATTENTE.
         * Elle doit donc proposer le bouton Supprimer.
         */

        const row = getRequestRow(
            page,
            "DEM-2026-001"
        );

        await expect(row).toBeVisible();

        await row.getByRole("button", {
            name: "Supprimer",
        }).click();

        await expect(
            page.getByRole("dialog")
        ).toBeVisible();

        await expect(
            page.getByRole("heading", {
                name: "Supprimer la demande ?",
            })
        ).toBeVisible();

        await page.getByRole("button", {
            name: "Annuler",
        }).click();

        await expect(
            page.getByRole("dialog")
        ).toHaveCount(0);

        expect(apiTracker.deleteRequests).toBe(0);
    });

    test("Supprimer une demande après confirmation", async ({
        page,
    }) => {
        /*
         * Utilisation d'une demande EN_ATTENTE
         * pour garantir la présence du bouton Supprimer.
         */

        const row = getRequestRow(
            page,
            "DEM-2026-001"
        );

        await expect(row).toBeVisible();

        await row.getByRole("button", {
            name: "Supprimer",
        }).click();

        await page.getByRole("dialog").getByRole(
            "button",
            {
                name: "Supprimer",
            }
        ).click();

        await expect(
            page.getByRole("status")
        ).toContainText(
            "La demande DEM-2026-001 a été supprimée."
        );

        expect(apiTracker.deleteRequests).toBe(1);

        await expect(
            getRequestRow(page, "DEM-2026-001")
        ).toHaveCount(0);
    });

    test("Ne pas afficher le bouton de suppression pour une demande en révision", async ({
        page,
    }) => {
        const row = getRequestRow(
            page,
            "DEM-2026-006"
        );

        await expect(row).toBeVisible();

        await expect(
            row.getByRole("button", {
                name: "Supprimer",
            })
        ).toHaveCount(0);

        await expect(
            row.getByRole("button", {
                name: "Approuver",
            })
        ).toHaveCount(0);
    });
});
