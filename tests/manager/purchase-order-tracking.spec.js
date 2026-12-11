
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

const API_URL = "**/api/manager/purchase-order-receipts";

// À adapter si le chemin déclaré dans React Router est différent.
const TRACKING_PATH = "/manager/purchase-order-tracking";

/* =========================================================
   DONNÉES DE TEST
========================================================= */

const MOCK_RECEIPTS = [
    {
        receipt_id: 101,
        selection_id: 201,
        purchase_order_email_log_id: 1,

        ordered_quantity: 10,
        received_quantity: 0,
        remaining_quantity: 10,

        receipt_status: "EN_ATTENTE",
        last_received_at: null,
        receipt_created_at: "2026-11-16T10:00:00.000Z",
        receipt_updated_at: "2026-11-16T10:00:00.000Z",

        selected_quantity: 10,

        request_id: 1,
        request_number: "DEM-2026-001",
        request_title: "Équipement informatique",
        request_status: "ACHAT",
        request_created_at: "2026-11-15T09:00:00.000Z",

        employee_id: 10,
        employee_first_name: "Ahmed",
        employee_last_name: "Ben Ali",

        supplier_id: 5,
        supplier_name: "Best Buy",

        email_log_id: 1,
        purchase_order_email: "contact@bestbuy.tn",
        purchase_order_status: "ENVOYE",
        purchase_order_sent_at: "2026-11-16T10:00:00.000Z",

        quote_id: 301,
        quote_number: "DEV-001",
        currency: "TND",

        extracted_item_id: 401,
        line_number: 1,
        supplier_reference: "PC-001",
        article_name: "Ordinateur portable",

        unit_price_ht: 1500,
        unit_price_ttc: 1785,
        line_total_ht: 15000,
        line_total_ttc: 17850,

        receipt_history: [],
    },

    {
        receipt_id: 102,
        selection_id: 202,
        purchase_order_email_log_id: 1,

        ordered_quantity: 10,
        received_quantity: 4,
        remaining_quantity: 6,

        receipt_status: "PARTIELLEMENT_LIVRE",
        last_received_at: "2026-11-17T10:00:00.000Z",
        receipt_created_at: "2026-11-16T10:00:00.000Z",
        receipt_updated_at: "2026-11-17T10:00:00.000Z",

        selected_quantity: 10,

        request_id: 1,
        request_number: "DEM-2026-001",
        request_title: "Équipement informatique",
        request_status: "ACHAT",
        request_created_at: "2026-11-15T09:00:00.000Z",

        employee_id: 10,
        employee_first_name: "Ahmed",
        employee_last_name: "Ben Ali",

        supplier_id: 5,
        supplier_name: "Best Buy",

        email_log_id: 1,
        purchase_order_email: "contact@bestbuy.tn",
        purchase_order_status: "ENVOYE",
        purchase_order_sent_at: "2026-11-16T10:00:00.000Z",

        quote_id: 301,
        quote_number: "DEV-001",
        currency: "TND",

        extracted_item_id: 402,
        line_number: 2,
        supplier_reference: "CL-002",
        article_name: "Clavier sans fil",

        unit_price_ht: 80,
        unit_price_ttc: 95.2,
        line_total_ht: 800,
        line_total_ttc: 952,

        receipt_history: [
            {
                id: 501,
                receipt_id: 102,
                quantity_received: 4,
                note: "Première livraison",
                received_at: "2026-11-17T10:00:00.000Z",
                received_by: 20,
                received_by_first_name: "Sami",
                received_by_last_name: "Trabelsi",
            },
        ],
    },

    {
        receipt_id: 103,
        selection_id: 203,
        purchase_order_email_log_id: 2,

        ordered_quantity: 5,
        received_quantity: 5,
        remaining_quantity: 0,

        receipt_status: "LIVRE",
        last_received_at: "2026-11-17T11:00:00.000Z",
        receipt_created_at: "2026-11-15T10:00:00.000Z",
        receipt_updated_at: "2026-11-17T11:00:00.000Z",

        selected_quantity: 5,

        request_id: 2,
        request_number: "DEM-2026-002",
        request_title: "Matériel de bureau",
        request_status: "ACHAT",
        request_created_at: "2026-11-14T09:00:00.000Z",

        employee_id: 11,
        employee_first_name: "Mariem",
        employee_last_name: "Gharbi",

        supplier_id: 6,
        supplier_name: "Mytek",

        email_log_id: 2,
        purchase_order_email: "contact@mytek.tn",
        purchase_order_status: "ENVOYE",
        purchase_order_sent_at: "2026-11-15T10:00:00.000Z",

        quote_id: 302,
        quote_number: "DEV-002",
        currency: "TND",

        extracted_item_id: 403,
        line_number: 1,
        supplier_reference: "ECR-003",
        article_name: "Écran 24 pouces",

        unit_price_ht: 400,
        unit_price_ttc: 476,
        line_total_ht: 2000,
        line_total_ttc: 2380,

        receipt_history: [
            {
                id: 502,
                receipt_id: 103,
                quantity_received: 5,
                note: "Livraison complète",
                received_at: "2026-11-17T11:00:00.000Z",
                received_by: 20,
                received_by_first_name: "Sami",
                received_by_last_name: "Trabelsi",
            },
        ],
    },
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

    await page.goto(`${BASE_URL}${TRACKING_PATH}`);

    await expect(
        page.getByRole("heading", {
            name: "Suivi des livraisons",
        })
    ).toBeVisible();
}

/* =========================================================
   MOCK API
========================================================= */

async function mockPurchaseOrderReceiptsApi(page) {
    const tracker = {
        calls: 0,
        lastUrl: null,
        lastMethod: null,
        options: {
            emptyData: false,
            fail: false,
        },
    };

    await page.route(API_URL, async (route) => {
        const request = route.request();

        tracker.calls += 1;
        tracker.lastUrl = request.url();
        tracker.lastMethod = request.method();

        if (request.method() !== "GET") {
            await route.continue();
            return;
        }

        if (tracker.options.fail) {
            await route.fulfill({
                status: 500,
                contentType: "application/json",
                body: JSON.stringify({
                    success: false,
                    message: "Une erreur interne est survenue.",
                }),
            });

            return;
        }

        const data = tracker.options.emptyData
            ? []
            : MOCK_RECEIPTS;

        await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({
                success: true,
                message:
                    "Suivi des bons de commande et des livraisons récupéré.",
                count: data.length,
                data,
            }),
        });
    });

    return tracker;
}

/* =========================================================
   HELPERS
========================================================= */

function getRequestHeaders(page) {
    return page.locator(".mot-request__header");
}

function getRequestArticles(page) {
    return page.locator(".mot-article");
}

function getSearchInput(page) {
    return page.getByRole("searchbox", {
        name: "Rechercher",
    });
}

function getStatusFilter(page) {
    return page.getByRole("combobox", {
        name: "Filtrer par état de livraison",
    });
}

function getArticleByName(page, name) {
    return page.locator(".mot-article").filter({
        hasText: name,
    });
}

async function expandFirstRequest(page) {
    const header = getRequestHeaders(page).first();

    await expect(header).toBeVisible();

    await header.click();

    await expect(header).toHaveAttribute(
        "aria-expanded",
        "true"
    );
}

async function openArticleHistory(page, articleName) {
    const article = getArticleByName(page, articleName);

    await expect(article).toBeVisible();

    await article.getByRole("button", {
        name: "Consulter l'historique",
    }).click();

    await expect(
        page.getByRole("dialog", {
            name: "Historique des réceptions",
        })
    ).toBeVisible();
}

/* =========================================================
   TESTS
========================================================= */

test.describe("Manager - Suivi des livraisons", () => {
    let apiTracker;

    test.beforeEach(async ({ page }) => {
        apiTracker = await mockPurchaseOrderReceiptsApi(page);

        await loginAsManager(page);
    });

    /* =====================================================
       1. AFFICHAGE GÉNÉRAL
    ===================================================== */

    test("Afficher la page du suivi des livraisons", async ({
        page,
    }) => {
        await expect(
            page.getByRole("heading", {
                name: "Suivi des livraisons",
            })
        ).toBeVisible();

        await expect(
            page.getByRole("button", {
                name: "Actualiser",
            })
        ).toBeVisible();

        await expect(
            page.getByText("Progression globale", {
                exact: true,
            })
        ).toBeVisible();
    });

    test("Appeler correctement l'API du suivi des livraisons", async ({
        page,
    }) => {
        expect(apiTracker.calls).toBeGreaterThanOrEqual(1);

        expect(apiTracker.lastMethod).toBe("GET");

        expect(apiTracker.lastUrl).toContain(
            "/api/manager/purchase-order-receipts"
        );
    });

    test("Afficher les quatre cartes statistiques", async ({
        page,
    }) => {
        await expect(
            page.getByText("Demandes concernées", {
                exact: true,
            })
        ).toBeVisible();

        await expect(
            page.getByText("Articles commandés", {
                exact: true,
            })
        ).toBeVisible();

        await expect(
            page.getByText("Articles livrés", {
                exact: true,
            })
        ).toBeVisible();

        await expect(
            page.getByText("Articles en attente", {
                exact: true,
            })
        ).toBeVisible();
    });

    test("Afficher les demandes récupérées depuis l'API", async ({
        page,
    }) => {
        await expect(
            getRequestHeaders(page)
        ).toHaveCount(2);

        await expect(
            page.getByText("DEM-2026-001")
        ).toBeVisible();

        await expect(
            page.getByText("DEM-2026-002")
        ).toBeVisible();
    });

    test("Regrouper les articles appartenant à la même demande", async ({
        page,
    }) => {
        const headers = getRequestHeaders(page);

        await expect(headers).toHaveCount(2);

        const firstRequest = headers.filter({
            hasText: "DEM-2026-001",
        });

        await expect(firstRequest).toHaveCount(1);

        await firstRequest.click();

        await expect(
            getArticleByName(page, "Ordinateur portable")
        ).toBeVisible();

        await expect(
            getArticleByName(page, "Clavier sans fil")
        ).toBeVisible();
    });

    test("Afficher les informations de l'employé et de la demande", async ({
        page,
    }) => {
        const firstRequest = getRequestHeaders(page).filter({
            hasText: "DEM-2026-001",
        });

        await expect(firstRequest).toContainText(
            "Équipement informatique"
        );

        await expect(firstRequest).toContainText("Ahmed");

        await expect(firstRequest).toContainText("Ben Ali");
    });

    /* =====================================================
       2. DÉPLIAGE ET REPLIAGE
    ===================================================== */

    test("Garder les demandes repliées initialement", async ({
        page,
    }) => {
        const headers = getRequestHeaders(page);

        await expect(headers).toHaveCount(2);

        await expect(headers.first()).toHaveAttribute(
            "aria-expanded",
            "false"
        );

        await expect(
            getRequestArticles(page)
        ).toHaveCount(0);
    });

    test("Déplier une demande pour afficher ses articles", async ({
        page,
    }) => {
        const header = getRequestHeaders(page).filter({
            hasText: "DEM-2026-001",
        });

        await header.click();

        await expect(header).toHaveAttribute(
            "aria-expanded",
            "true"
        );

        await expect(
            getArticleByName(page, "Ordinateur portable")
        ).toBeVisible();

        await expect(
            getArticleByName(page, "Clavier sans fil")
        ).toBeVisible();
    });

    test("Replier une demande déjà dépliée", async ({
        page,
    }) => {
        const header = getRequestHeaders(page).filter({
            hasText: "DEM-2026-001",
        });

        await header.click();

        await expect(header).toHaveAttribute(
            "aria-expanded",
            "true"
        );

        await header.click();

        await expect(header).toHaveAttribute(
            "aria-expanded",
            "false"
        );

        await expect(
            getArticleByName(page, "Ordinateur portable")
        ).toHaveCount(0);
    });

    /* =====================================================
       3. INFORMATIONS DES ARTICLES
    ===================================================== */

    test("Afficher les informations d'un article", async ({
        page,
    }) => {
        await expandFirstRequest(page);

        const article = getArticleByName(
            page,
            "Ordinateur portable"
        );

        await expect(article).toBeVisible();

        await expect(article).toContainText("Best Buy");

        await expect(article).toContainText("DEV-001");

        await expect(article).toContainText("10");

        await expect(article).toContainText("0");
    });

    test("Afficher les informations d'un article partiellement livré", async ({
        page,
    }) => {
        await expandFirstRequest(page);

        const article = getArticleByName(
            page,
            "Clavier sans fil"
        );

        await expect(article).toBeVisible();

        await expect(article).toContainText("Best Buy");

        await expect(article).toContainText("4");

        await expect(article).toContainText("6");
    });

    test("Afficher les informations d'un article complètement livré", async ({
        page,
    }) => {
        const header = getRequestHeaders(page).filter({
            hasText: "DEM-2026-002",
        });

        await header.click();

        const article = getArticleByName(
            page,
            "Écran 24 pouces"
        );

        await expect(article).toBeVisible();

        await expect(article).toContainText("Mytek");

        await expect(article).toContainText("5");

        await expect(article).toContainText("0");
    });

    test("Afficher la barre de progression de chaque article", async ({
        page,
    }) => {
        await expandFirstRequest(page);

        const progressBars = page.getByRole("progressbar", {
            name: "Progression de la livraison",
        });

        await expect(progressBars).toHaveCount(2);
    });

    /* =====================================================
       4. RECHERCHE
    ===================================================== */

    test("Afficher le champ de recherche", async ({
        page,
    }) => {
        await expect(
            getSearchInput(page)
        ).toBeVisible();

        await expect(
            getSearchInput(page)
        ).toHaveAttribute(
            "placeholder",
            "Rechercher une demande, un article, un fournisseur..."
        );
    });

    test("Rechercher une demande par son numéro", async ({
        page,
    }) => {
        await getSearchInput(page).fill("DEM-2026-001");

        await expect(
            getRequestHeaders(page)
        ).toHaveCount(1);

        await expect(
            page.getByText("DEM-2026-001")
        ).toBeVisible();

        await expect(
            page.getByText("DEM-2026-002")
        ).toHaveCount(0);
    });

    test("Rechercher un article par sa désignation", async ({
        page,
    }) => {
        await getSearchInput(page).fill("Ordinateur portable");

        await expect(
            getRequestHeaders(page)
        ).toHaveCount(1);

        await expect(
            page.getByText("DEM-2026-001")
        ).toBeVisible();

        await expect(
            page.getByText("DEM-2026-002")
        ).toHaveCount(0);
    });

    test("Rechercher un fournisseur", async ({
        page,
    }) => {
        await getSearchInput(page).fill("Mytek");

        await expect(
            getRequestHeaders(page)
        ).toHaveCount(1);

        await expect(
            page.getByText("DEM-2026-002")
        ).toBeVisible();

        await expect(
            page.getByText("DEM-2026-001")
        ).toHaveCount(0);
    });

    test("Afficher un message lorsqu'aucun résultat ne correspond à la recherche", async ({
        page,
    }) => {
        await getSearchInput(page).fill("ARTICLE_INEXISTANT_999");

        await expect(
            page.getByText("Aucun résultat trouvé", {
                exact: true,
            })
        ).toBeVisible();

        await expect(
            page.getByText(
                "Essayez de modifier votre recherche ou vos filtres."
            )
        ).toBeVisible();

        await expect(
            page.getByRole("button", {
                name: "Réinitialiser les filtres",
            })
        ).toBeVisible();
    });

    /* =====================================================
       5. FILTRES PAR ÉTAT DE LIVRAISON
    ===================================================== */

    test("Afficher le filtre par état de livraison", async ({
        page,
    }) => {
        const filter = getStatusFilter(page);

        await expect(filter).toBeVisible();

        await expect(
            filter.locator("option")
        ).toHaveCount(4);
    });

    test("Filtrer les articles en attente", async ({
        page,
    }) => {
        await getStatusFilter(page).selectOption("EN_ATTENTE");

        await expect(
            getRequestHeaders(page)
        ).toHaveCount(1);

        await expect(
            page.getByText("DEM-2026-001")
        ).toBeVisible();
    });

    test("Filtrer les articles partiellement livrés", async ({
        page,
    }) => {
        await getStatusFilter(page).selectOption(
            "PARTIELLEMENT_LIVRE"
        );

        await expect(
            getRequestHeaders(page)
        ).toHaveCount(1);

        await expect(
            page.getByText("DEM-2026-001")
        ).toBeVisible();
    });

    test("Filtrer les articles complètement livrés", async ({
        page,
    }) => {
        await getStatusFilter(page).selectOption("LIVRE");

        await expect(
            getRequestHeaders(page)
        ).toHaveCount(1);

        await expect(
            page.getByText("DEM-2026-002")
        ).toBeVisible();
    });

    test("Afficher toutes les demandes après réinitialisation du filtre", async ({
        page,
    }) => {
        const filter = getStatusFilter(page);

        await filter.selectOption("LIVRE");

        await expect(
            getRequestHeaders(page)
        ).toHaveCount(1);

        await filter.selectOption("TOUS");

        await expect(
            getRequestHeaders(page)
        ).toHaveCount(2);
    });

    /* =====================================================
       6. HISTORIQUE DES RÉCEPTIONS
    ===================================================== */

    test("Afficher le bouton de consultation de l'historique", async ({
        page,
    }) => {
        await expandFirstRequest(page);

        const article = getArticleByName(
            page,
            "Clavier sans fil"
        );

        await expect(
            article.getByRole("button", {
                name: "Consulter l'historique",
            })
        ).toBeVisible();
    });

    test("Ouvrir l'historique des réceptions d'un article", async ({
        page,
    }) => {
        await expandFirstRequest(page);

        await openArticleHistory(
            page,
            "Clavier sans fil"
        );
    });

    test("Afficher les informations de l'historique des réceptions", async ({
        page,
    }) => {
        await expandFirstRequest(page);

        await openArticleHistory(
            page,
            "Clavier sans fil"
        );

        const dialog = page.getByRole("dialog", {
            name: "Historique des réceptions",
        });

        await expect(dialog).toContainText(
            "Clavier sans fil"
        );

        await expect(dialog).toContainText(
            "Première livraison"
        );

        await expect(dialog).toContainText(
            "Quantité reçue : 4"
        );

        await expect(dialog).toContainText(
            "17 novembre 2026"
        );
    });

    test("Fermer la fenêtre de l'historique avec le bouton de fermeture", async ({
        page,
    }) => {
        await expandFirstRequest(page);

        await openArticleHistory(
            page,
            "Clavier sans fil"
        );

        const dialog = page.getByRole("dialog", {
            name: "Historique des réceptions",
        });

        await dialog.getByRole("button", {
            name: "Fermer",
        }).first().click();

        await expect(dialog).toHaveCount(0);
    });

    test("Afficher un message lorsque l'historique est vide", async ({
        page,
    }) => {
        await expandFirstRequest(page);

        await openArticleHistory(
            page,
            "Ordinateur portable"
        );

        const dialog = page.getByRole("dialog", {
            name: "Historique des réceptions",
        });

        await expect(
            dialog.getByText("Aucun historique disponible", {
                exact: true,
            })
        ).toBeVisible();

        await expect(
            dialog.getByText(
                "Aucune réception enregistrée pour cet article."
            )
        ).toBeVisible();
    });

    /* =====================================================
       7. ACTUALISATION
    ===================================================== */

    test("Actualiser le suivi des livraisons", async ({
        page,
    }) => {
        const initialCalls = apiTracker.calls;

        await page.getByRole("button", {
            name: "Actualiser",
        }).click();

        await expect
            .poll(() => apiTracker.calls)
            .toBeGreaterThan(initialCalls);

        await expect(
            page.getByRole("heading", {
                name: "Suivi des livraisons",
            })
        ).toBeVisible();
    });

    /* =====================================================
       8. ÉTATS VIDES
    ===================================================== */

    test("Afficher un message lorsque l'API ne retourne aucune commande", async ({
        page,
    }) => {
        apiTracker.options.emptyData = true;

        await page.getByRole("button", {
            name: "Actualiser",
        }).click();

        await expect(
            page.getByText("Aucune commande à suivre", {
                exact: true,
            })
        ).toBeVisible();

        await expect(
            page.getByText(
                "Les commandes de votre département apparaîtront ici."
            )
        ).toBeVisible();
    });

    /* =====================================================
       9. GESTION DES ERREURS
    ===================================================== */

    test("Afficher une erreur lorsque le serveur ne répond pas", async ({
        page,
    }) => {
        apiTracker.options.fail = true;

        await page.getByRole("button", {
            name: "Actualiser",
        }).click();

        const retryButtons = page.getByRole("button", {
            name: "Réessayer",
        });

        await expect(retryButtons.first()).toBeVisible();
        await expect(retryButtons.last()).toBeVisible();
    });

    test("Réessayer le chargement après une erreur", async ({
        page,
    }) => {
        apiTracker.options.fail = true;

        await page.getByRole("button", {
            name: "Actualiser",
        }).click();

        const retryButtons = page.getByRole("button", {
            name: "Réessayer",
        });

        await expect(retryButtons.first()).toBeVisible();
        await expect(retryButtons.last()).toBeVisible();

        apiTracker.options.fail = false;

        await retryButtons.last().click();

        await expect(
            page.getByRole("heading", {
                name: "Suivi des livraisons",
            })
        ).toBeVisible();

        await expect(
            getRequestHeaders(page)
        ).toHaveCount(2);
    });
});
