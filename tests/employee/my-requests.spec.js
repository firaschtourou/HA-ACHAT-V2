
const { test, expect } = require("@playwright/test");
const path = require("path");
const dotenv = require("dotenv");

dotenv.config({
    path: path.resolve(__dirname, "../.env.test"),
});

const EMPLOYEE_EMAIL = process.env.EMPLOYEE_EMAIL;
const EMPLOYEE_PASSWORD = process.env.EMPLOYEE_PASSWORD;

const REQUESTS_API = "**/api/employee/requests**";

const sampleRequests = [
    {
        id: 101,
        request_number: "DEM-2026-001",
        title: "Demande PC portable",
        description: "Besoin d'un ordinateur portable pour le travail.",
        status: "EN_ATTENTE",
        priority: "HAUTE",
        created_at: "2026-11-10T09:00:00.000Z",
        items: [
            {
                id: 1,
                article_name: "PC Portable Dell",
                quantity: 2,
                category_name: "Matériel informatique",
                department_name: "Informatique",
                beneficiaries: [
                    {
                        user_id: 101,
                        user: {
                            first_name: "Ahmed",
                            last_name: "Ben Ali",
                        },
                    },
                ],
            },
        ],
    },
    {
        id: 102,
        request_number: "DEM-2026-002",
        title: "Demande clavier",
        description: "Besoin d'un clavier pour mon poste.",
        status: "APPROUVEE",
        priority: "MOYENNE",
        created_at: "2026-11-11T10:00:00.000Z",
        items: [
            {
                id: 2,
                article_name: "Clavier",
                quantity: 1,
                category_name: "Accessoires informatiques",
                department_name: "Informatique",
            },
        ],
    },
    {
        id: 103,
        request_number: "DEM-2026-003",
        title: "Demande écran",
        description: "Besoin d'un écran supplémentaire.",
        status: "CORRIGER",
        priority: "FAIBLE",
        created_at: "2026-11-12T11:00:00.000Z",
        items: [
            {
                id: 3,
                article_name: "Écran HP",
                quantity: 1,
                category_name: "Matériel informatique",
                department_name: "Informatique",
            },
        ],
    },
    {
        id: 104,
        request_number: "DEM-2026-004",
        title: "Demande casque",
        description: "Besoin d'un casque audio.",
        status: "EN_REVISION",
        priority: "MOYENNE",
        created_at: "2026-11-13T12:00:00.000Z",
        items: [
            {
                id: 4,
                article_name: "Casque audio",
                quantity: 3,
                category_name: "Accessoires informatiques",
                department_name: "Informatique",
            },
        ],
    },
];

function createRequests(count) {
    return Array.from({ length: count }, (_, index) => ({
        id: 200 + index,
        request_number: `DEM-2026-${String(index + 10).padStart(3, "0")}`,
        title: `Demande de test ${index + 1}`,
        description: `Description de la demande ${index + 1}`,
        status: "EN_ATTENTE",
        priority: "MOYENNE",
        created_at: "2026-11-10T09:00:00.000Z",
        items: [
            {
                id: 500 + index,
                article_name: `Article de test ${index + 1}`,
                quantity: 1,
                category_name: "Matériel informatique",
                department_name: "Informatique",
            },
        ],
    }));
}


async function loginAsEmployee(page) {
    if (!EMPLOYEE_EMAIL || !EMPLOYEE_PASSWORD) {
        throw new Error(
            "Les variables EMPLOYEE_EMAIL et EMPLOYEE_PASSWORD sont absentes de .env.test."
        );
    }

    await page.goto("/login");

    const emailInput = page.locator("#login-email");

    // Vérifier si l'utilisateur est déjà connecté
    const loginFormVisible = await emailInput
        .waitFor({
            state: "visible",
            timeout: 3000,
        })
        .then(() => true)
        .catch(() => false);

    if (loginFormVisible) {
        await emailInput.fill(EMPLOYEE_EMAIL);

        await page.locator("#login-password").fill(
            EMPLOYEE_PASSWORD
        );

        await page.getByRole("button", {
            name: "Se connecter",
        }).click();
    }

    // Dans les deux cas, attendre que la session employé soit active
    await expect(
        page.locator(".sidebar__logout")
    ).toBeVisible({
        timeout: 15000,
    });
}


async function mockRequestsApi(page, options = {}) {
    const {
        data = sampleRequests,
        fail = false,
    } = options;

    let requestCount = 0;

    await page.route(REQUESTS_API, async (route) => {
        const request = route.request();

        if (request.method() !== "GET") {
            return route.continue();
        }

        const url = new URL(request.url());

        // Vérifier qu'il s'agit bien de la liste des demandes.
        if (!url.pathname.endsWith("/employee/requests")) {
            return route.continue();
        }

        requestCount += 1;

        if (fail) {
            return route.fulfill({
                status: 500,
                contentType: "application/json",
                body: JSON.stringify({
                    success: false,
                    message: "Erreur serveur",
                }),
            });
        }

        const pageNumber = Number(
            url.searchParams.get("page") || 1
        );

        const limit = Number(
            url.searchParams.get("limit") || 10
        );

        const status = url.searchParams.get("status") || "ALL";

        let filteredData = [...data];

        if (status !== "ALL") {
            filteredData = filteredData.filter(
                (request) => request.status === status
            );
        }

        const total = filteredData.length;
        const totalPages = Math.ceil(total / limit);

        const startIndex = (pageNumber - 1) * limit;

        const paginatedData = filteredData.slice(
            startIndex,
            startIndex + limit
        );

        return route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({
                success: true,
                message: "Demandes récupérées avec succès.",
                data: paginatedData,
                pagination: {
                    page: pageNumber,
                    limit,
                    total,
                    totalPages,
                },
            }),
        });
    });

    return {
        getRequestCount: () => requestCount,
    };
}

async function openMyRequests(page, options = {}) {
    await loginAsEmployee(page);

    const mock = await mockRequestsApi(page, options);

    await page.goto("/requests");

    await expect(
        page.getByRole("heading", {
            name: "Mes demandes",
            exact: true,
        })
    ).toBeVisible();

    await expect(
        page.locator(".my-requests__desktop-table")
    ).toBeVisible();

    return mock;
}

function requestRow(page, requestNumber) {
    return page
        .locator(".my-requests__desktop-table tbody tr")
        .filter({
            hasText: requestNumber,
        });
}

test.describe("Employé - Mes demandes", () => {
    test.beforeEach(async ({ page }) => {
        await loginAsEmployee(page);
    });

    test("Afficher la page Mes demandes", async ({ page }) => {
        await mockRequestsApi(page);

        await page.goto("/requests");

        await expect(
            page.getByRole("heading", {
                name: "Mes demandes",
                exact: true,
            })
        ).toBeVisible();

        await expect(
            page.getByLabel("Rechercher une demande")
        ).toBeVisible();

        await expect(
            page.getByLabel("Filtrer par statut")
        ).toBeVisible();

        await expect(
            page.getByLabel("Actualiser les demandes")
        ).toBeVisible();
    });

    test("Afficher les demandes récupérées depuis l'API", async ({ page }) => {
        await mockRequestsApi(page);

        await page.goto("/requests");

        await expect(
            requestRow(page, "DEM-2026-001")
        ).toBeVisible();

        await expect(
            requestRow(page, "DEM-2026-002")
        ).toBeVisible();

        await expect(
            requestRow(page, "DEM-2026-003")
        ).toBeVisible();
    });

    test("Afficher les statuts des demandes", async ({ page }) => {
        await mockRequestsApi(page);

        await page.goto("/requests");

        await expect(
            requestRow(page, "DEM-2026-001")
                .getByText("En attente")
        ).toBeVisible();

        await expect(
            requestRow(page, "DEM-2026-002")
                .getByText("Approuvée")
        ).toBeVisible();

        await expect(
            requestRow(page, "DEM-2026-003")
                .getByText("Corrigé")
        ).toBeVisible();

        await expect(
            requestRow(page, "DEM-2026-004")
                .getByText("En révision")
        ).toBeVisible();
    });

    test("Rechercher une demande par son numéro", async ({ page }) => {
        await mockRequestsApi(page);

        await page.goto("/requests");

        await page.getByLabel("Rechercher une demande")
            .fill("DEM-2026-001");

        await expect(
            requestRow(page, "DEM-2026-001")
        ).toHaveCount(1);

        await expect(
            requestRow(page, "DEM-2026-002")
        ).toHaveCount(0);
    });

    test("Rechercher une demande par le nom de l'article", async ({ page }) => {
        await mockRequestsApi(page);

        await page.goto("/requests");

        await page.getByLabel("Rechercher une demande")
            .fill("Clavier");

        await expect(
            requestRow(page, "DEM-2026-002")
        ).toHaveCount(1);

        await expect(
            requestRow(page, "DEM-2026-001")
        ).toHaveCount(0);
    });

    test("Rechercher une demande par sa description", async ({ page }) => {
        await mockRequestsApi(page);

        await page.goto("/requests");

        await page.getByLabel("Rechercher une demande")
            .fill("ordinateur portable");

        await expect(
            requestRow(page, "DEM-2026-001")
        ).toHaveCount(1);

        await expect(
            requestRow(page, "DEM-2026-002")
        ).toHaveCount(0);
    });

    test("Afficher un message lorsqu'aucun résultat ne correspond à la recherche", async ({ page }) => {
        await mockRequestsApi(page);

        await page.goto("/requests");

        await page.getByLabel("Rechercher une demande")
            .fill("DEMANDE_INEXISTANTE_999");

        await expect(
            page.getByText("Aucun résultat trouvé")
        ).toBeVisible();
    });

    test("Filtrer les demandes par statut EN_ATTENTE", async ({ page }) => {
        await mockRequestsApi(page);

        await page.goto("/requests");

        const responsePromise = page.waitForResponse((response) => {
            const url = new URL(response.url());

            return (
                url.pathname.endsWith("/employee/requests") &&
                url.searchParams.get("status") === "EN_ATTENTE"
            );
        });

        await page.getByLabel("Filtrer par statut")
            .selectOption("EN_ATTENTE");

        await responsePromise;

        await expect(
            requestRow(page, "DEM-2026-001")
        ).toHaveCount(1);

        await expect(
            requestRow(page, "DEM-2026-002")
        ).toHaveCount(0);
    });

    test("Filtrer les demandes par statut APPROUVEE", async ({ page }) => {
        await mockRequestsApi(page);

        await page.goto("/requests");

        const responsePromise = page.waitForResponse((response) => {
            const url = new URL(response.url());

            return (
                url.pathname.endsWith("/employee/requests") &&
                url.searchParams.get("status") === "APPROUVEE"
            );
        });

        await page.getByLabel("Filtrer par statut")
            .selectOption("APPROUVEE");

        await responsePromise;

        await expect(
            requestRow(page, "DEM-2026-002")
        ).toHaveCount(1);

        await expect(
            requestRow(page, "DEM-2026-001")
        ).toHaveCount(0);
    });

    test("Filtrer les demandes par statut CORRIGER", async ({ page }) => {
        await mockRequestsApi(page);

        await page.goto("/requests");

        const responsePromise = page.waitForResponse((response) => {
            const url = new URL(response.url());

            return (
                url.pathname.endsWith("/employee/requests") &&
                url.searchParams.get("status") === "CORRIGER"
            );
        });

        await page.getByLabel("Filtrer par statut")
            .selectOption("CORRIGER");

        await responsePromise;

        await expect(
            requestRow(page, "DEM-2026-003")
        ).toHaveCount(1);

        await expect(
            requestRow(page, "DEM-2026-001")
        ).toHaveCount(0);
    });

    test("Réinitialiser le filtre et afficher toutes les demandes", async ({ page }) => {
        await mockRequestsApi(page);

        await page.goto("/requests");

        await page.getByLabel("Filtrer par statut")
            .selectOption("APPROUVEE");

        await expect(
            requestRow(page, "DEM-2026-002")
        ).toHaveCount(1);

        const responsePromise = page.waitForResponse((response) => {
            const url = new URL(response.url());

            return (
                url.pathname.endsWith("/employee/requests") &&
                !url.searchParams.has("status")
            );
        });

        await page.getByLabel("Filtrer par statut")
            .selectOption("ALL");

        await responsePromise;

        await expect(
            requestRow(page, "DEM-2026-001")
        ).toHaveCount(1);

        await expect(
            requestRow(page, "DEM-2026-003")
        ).toHaveCount(1);
    });

    test("Combiner la recherche et le filtre par statut", async ({ page }) => {
        await mockRequestsApi(page);

        await page.goto("/requests");

        const responsePromise = page.waitForResponse((response) => {
            const url = new URL(response.url());

            return (
                url.pathname.endsWith("/employee/requests") &&
                url.searchParams.get("status") === "APPROUVEE"
            );
        });

        await page.getByLabel("Filtrer par statut")
            .selectOption("APPROUVEE");

        await responsePromise;

        await page.getByLabel("Rechercher une demande")
            .fill("Clavier");

        await expect(
            requestRow(page, "DEM-2026-002")
        ).toHaveCount(1);
    });

    test("Actualiser la liste des demandes", async ({ page }) => {
    const mock = await mockRequestsApi(page);

    await loginAsEmployee(page);
    await page.goto("/requests");

    const refreshButton = page.getByLabel(
        "Actualiser les demandes"
    );

    // Attendre la fin du chargement initial.
    await expect(refreshButton).toBeEnabled();

    // Enregistrer le nombre de requêtes déjà effectuées.
    const initialCount = mock.getRequestCount();

    // Actualiser la liste.
    await refreshButton.click();

    // Vérifier qu'une nouvelle requête a été effectuée.
    await expect.poll(
        () => mock.getRequestCount()
    ).toBe(initialCount + 1);

    // Attendre la fin du chargement.
    await expect(refreshButton).toBeEnabled();

    // Vérifier que la liste reste affichée.
    await expect(
        page.locator(".my-requests__desktop-table tbody tr")
    ).toHaveCount(4);
});


test("Afficher un message lorsque la liste est vide", async ({ page }) => {
    // Simuler une réponse API sans aucune demande
    await mockRequestsApi(page, {
        data: [],
    });

    await loginAsEmployee(page);
    await page.goto("/requests");

    const requestsPage = page.locator(".my-requests");

    // Vérifier le message de liste vide
    await expect(
        requestsPage.getByText("Aucune demande pour le moment")
    ).toBeVisible();

    // Vérifier le bouton de création dans la page
    await expect(
        requestsPage.getByRole("button", {
            name: "Nouvelle demande",
        })
    ).toBeVisible();
});


    test("Afficher un message en cas d'erreur API", async ({ page }) => {
        await mockRequestsApi(page, {
            fail: true,
        });

        await page.goto("/requests");

        await expect(
            page.getByRole("alert")
        ).toContainText("Impossible de charger les demandes");

        await expect(
            page.getByRole("button", {
                name: /réessayer/i,
            })
        ).toBeVisible();
    });

    test("Naviguer vers le détail d'une demande", async ({ page }) => {
        await mockRequestsApi(page);

        await page.goto("/requests");

        await expect(
            requestRow(page, "DEM-2026-001")
        ).toBeVisible();

        await requestRow(page, "DEM-2026-001")
            .getByRole("button", {
                name: "Voir la demande DEM-2026-001",
            })
            .click();

        await expect(page).toHaveURL(/\/requests\/101$/);
    });

    test("Afficher le bouton de création d'une demande", async ({ page }) => {
        await mockRequestsApi(page);

        await page.goto("/requests");

        await expect(
            page.getByRole("button", {
                name: "Nouvelle demande",
            })
        ).toBeVisible();
    });

    test("Naviguer vers le formulaire de création", async ({ page }) => {
        await mockRequestsApi(page);

        await page.goto("/requests");

        await page.getByRole("button", {
            name: "Nouvelle demande",
        }).click();

        await expect(page).toHaveURL(/\/requests\/create$/);
    });

    test("Désactiver le bouton Précédent sur la première page", async ({ page }) => {
        await mockRequestsApi(page, {
            data: createRequests(12),
        });

        await page.goto("/requests");

        const pagination = page.getByRole("navigation", {
            name: "Pagination des demandes",
        });

        await expect(
            pagination.getByRole("button", {
                name: /précédent/i,
            })
        ).toBeDisabled();
    });

    test("Passer à la page suivante", async ({ page }) => {
        await mockRequestsApi(page, {
            data: createRequests(12),
        });

        await page.goto("/requests");

        const pagination = page.getByRole("navigation", {
            name: "Pagination des demandes",
        });

        const nextButton = pagination.getByRole("button", {
            name: /suivant/i,
        });

        await nextButton.click();

        await expect(
            page.getByText("Page 2 sur 2")
        ).toBeVisible();

        await expect(
            requestRow(page, "DEM-2026-020")
        ).toBeVisible();

        await expect(
            pagination.getByRole("button", {
                name: /précédent/i,
            })
        ).toBeEnabled();
    });

    test("Désactiver le bouton Suivant sur la dernière page", async ({ page }) => {
        await mockRequestsApi(page, {
            data: createRequests(12),
        });

        await page.goto("/requests");

        const pagination = page.getByRole("navigation", {
            name: "Pagination des demandes",
        });

        await pagination.getByRole("button", {
            name: /suivant/i,
        }).click();

        await expect(
            page.getByText("Page 2 sur 2")
        ).toBeVisible();

        await expect(
            pagination.getByRole("button", {
                name: /suivant/i,
            })
        ).toBeDisabled();
    });
});
