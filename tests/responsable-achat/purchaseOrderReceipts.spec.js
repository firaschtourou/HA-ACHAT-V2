
import { test, expect } from "@playwright/test";

/* =========================================================
   CONFIGURATION
========================================================= */

const BASE_URL =
    process.env.BASE_URL || "http://localhost:3000";

const ACHAT_EMAIL =
    process.env.ACHAT_EMAIL || "amel.masmoudi@hamadiabid.com";

const ACHAT_PASSWORD =
    process.env.ACHAT_PASSWORD || "1234567";

const PAGE_URL = `${BASE_URL}/purchase/receipts`;

// Routes API
const RECEIPTS_API =
    "**/api/responsable-achat/purchase-order-receipts**";

const RECEIVE_API =
    "**/api/responsable-achat/purchase-order-receipts/*/receive";

const HISTORY_API =
    "**/api/responsable-achat/purchase-order-receipts/*/history";

/* =========================================================
   DONNÉES DE TEST
========================================================= */

const createReceipt = (overrides = {}) => ({
    receipt_id: 9001,

    request_id: 101,
    request_number: "DA-TEST-001",
    request_title: "Équipement informatique",
    request_created_at: "2026-11-15T10:00:00.000Z",

    employee_first_name: "Ahmed",
    employee_last_name: "Ben Ali",

    supplier_id: 10,
    supplier_name: "Alpha Fournitures",
    quote_number: "DEV-ALPHA-001",

    article_name: "Ordinateur portable",
    supplier_reference: "PC-ALPHA-001",
    line_number: 1,

    ordered_quantity: 5,
    received_quantity: 2,
    remaining_quantity: 3,

    unit_price_ttc: 1200,
    currency: "TND",

    receipt_status: "PARTIELLEMENT_LIVRE",
    handling_confirmed_at: "2026-11-16T09:00:00.000Z",

    ...overrides,
});

const createReceiptRows = () => [
    // Demande 101 - Fournisseur Alpha
    createReceipt({
        receipt_id: 9001,
        article_name: "Ordinateur portable",
        supplier_reference: "PC-ALPHA-001",
        line_number: 1,
        ordered_quantity: 5,
        received_quantity: 2,
        remaining_quantity: 3,
        receipt_status: "PARTIELLEMENT_LIVRE",
    }),

    createReceipt({
        receipt_id: 9002,
        article_name: "Souris sans fil",
        supplier_reference: "MOUSE-ALPHA-002",
        line_number: 2,
        ordered_quantity: 3,
        received_quantity: 0,
        remaining_quantity: 3,
        receipt_status: "EN_ATTENTE",
    }),

    // Demande 101 - Fournisseur Beta
    createReceipt({
        receipt_id: 9003,
        supplier_id: 20,
        supplier_name: "Beta Informatique",
        quote_number: "DEV-BETA-001",
        article_name: "Clavier mécanique",
        supplier_reference: "KEY-BETA-003",
        line_number: 3,
        ordered_quantity: 2,
        received_quantity: 2,
        remaining_quantity: 0,
        receipt_status: "LIVRE",
    }),

    // Demande 102 - Fournisseur Gamma
    createReceipt({
        receipt_id: 9004,
        request_id: 102,
        request_number: "DA-TEST-002",
        request_title: "Matériel bureautique",
        employee_first_name: "Sami",
        employee_last_name: "Trabelsi",
        supplier_id: 30,
        supplier_name: "Gamma Office",
        quote_number: "DEV-GAMMA-001",
        article_name: "Imprimante laser",
        supplier_reference: "PRINT-GAMMA-004",
        line_number: 1,
        ordered_quantity: 4,
        received_quantity: 0,
        remaining_quantity: 4,
        receipt_status: "EN_ATTENTE",
    }),

    // Demande 103 - Réception complète
    createReceipt({
        receipt_id: 9005,
        request_id: 103,
        request_number: "DA-TEST-003",
        request_title: "Fournitures de bureau",
        employee_first_name: "Amira",
        employee_last_name: "Mansour",
        supplier_id: 40,
        supplier_name: "Delta Distribution",
        quote_number: "DEV-DELTA-001",
        article_name: "Papier A4",
        supplier_reference: "PAPER-DELTA-005",
        line_number: 1,
        ordered_quantity: 2,
        received_quantity: 2,
        remaining_quantity: 0,
        receipt_status: "LIVRE",
    }),
];

/* =========================================================
   HISTORIQUE DE TEST
========================================================= */

const createHistory = () => [
    {
        id: 1,
        quantity_received: 2,
        received_at: "2026-11-17T09:30:00.000Z",
        received_by_first_name: "Amel",
        received_by_last_name: "Masmoudi",
        note: "Première livraison contrôlée.",
    },
];

/* =========================================================
   AUTHENTIFICATION
========================================================= */

const loginAsResponsableAchat = async (page) => {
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

    await page
        .getByRole("button", { name: "Se connecter" })
        .click();

    await expect(
        page.locator(".sidebar__logout")
    ).toBeVisible({ timeout: 15000 });

    await expect
        .poll(
            async () =>
                page.evaluate(() =>
                    localStorage.getItem("ha_it_access_token")
                ),
            { timeout: 15000 }
        )
        .not.toBeNull();
};

/* =========================================================
   UTILITAIRES API
========================================================= */

const fulfillJson = async (route, data, status = 200) => {
    await route.fulfill({
        status,
        contentType: "application/json",
        body: JSON.stringify(data),
    });
};

const installReceiptsMock = async (
    page,
    initialRows = createReceiptRows()
) => {
    let rows = initialRows.map((item) => ({ ...item }));

    let getCalls = 0;
    const requestedUrls = [];

    await page.route(RECEIPTS_API, async (route) => {
        getCalls++;

        const requestUrl = route.request().url();
        requestedUrls.push(requestUrl);

        // Récupérer le paramètre requestId de l'URL.
        const url = new URL(requestUrl);
        const requestId = url.searchParams.get("requestId");

        // Appliquer le filtre demandé par l'utilisateur.
        const filteredRows = requestId
            ? rows.filter(
                  (item) =>
                      String(item.request_id) === String(requestId)
              )
            : rows;

        await fulfillJson(route, {
            success: true,
            data: filteredRows,
        });
    });

    return {
        setRows(nextRows) {
            rows = nextRows.map((item) => ({ ...item }));
        },

        getRows() {
            return rows.map((item) => ({ ...item }));
        },

        getCalls() {
            return getCalls;
        },

        getRequestedUrls() {
            return [...requestedUrls];
        },
    };
};

const updateReceipt = (rows, receiptId, updates) =>
    rows.map((item) =>
        Number(item.receipt_id) === Number(receiptId)
            ? { ...item, ...updates }
            : { ...item }
    );

/* =========================================================
   UTILITAIRES PAGE
========================================================= */

const openReceiptsPage = async (page) => {
    await page.goto(PAGE_URL);

    await expect(
        page.locator(".ra-receipts-page")
    ).toBeVisible();

    await expect(
        page.getByRole("heading", {
            name: "Suivi des réceptions",
        })
    ).toBeVisible();
};

const getRequestCard = (page, requestNumber) =>
    page
        .locator(".ra-request-card")
        .filter({ hasText: requestNumber });

const expandRequest = async (page, requestNumber) => {
    const card = getRequestCard(page, requestNumber);

    await expect(card).toBeVisible();

    const header = card.locator(".ra-request-header");

    if ((await header.getAttribute("aria-expanded")) !== "true") {
        await header.click();
    }

    await expect(header).toHaveAttribute("aria-expanded", "true");

    return card;
};

const expandSupplier = async (requestCard, supplierName) => {
    const supplier = requestCard
        .locator(".ra-supplier-group")
        .filter({ hasText: supplierName });

    await expect(supplier).toBeVisible();

    const header = supplier.locator(".ra-supplier-header");

    if ((await header.getAttribute("aria-expanded")) !== "true") {
        await header.click();
    }

    await expect(header).toHaveAttribute("aria-expanded", "true");

    return supplier;
};

const getArticleRow = async (
    page,
    requestNumber,
    supplierName,
    articleName
) => {
    const requestCard = await expandRequest(page, requestNumber);

    const supplier = await expandSupplier(requestCard, supplierName);

    const row = supplier
        .locator("tbody tr")
        .filter({ hasText: articleName });

    await expect(row).toBeVisible();

    return row;
};

const searchInput = (page) =>
    page.getByPlaceholder(
        "Rechercher une demande, un article, un fournisseur..."
    );

/* =========================================================
   INITIALISATION
========================================================= */

test.beforeEach(async ({ page }) => {
    await loginAsResponsableAchat(page);
});

/* =========================================================
   01 - AFFICHAGE DE LA PAGE
========================================================= */

test("01 - Afficher la page Suivi des réceptions", async ({ page }) => {
    await installReceiptsMock(page);

    await openReceiptsPage(page);

    await expect(
        page.locator(".ra-receipts-header")
    ).toBeVisible();

    await expect(
        page.getByRole("heading", {
            name: "Suivi des réceptions",
        })
    ).toBeVisible();

    await expect(
        page.getByRole("heading", {
            name: "État des quantités",
        })
    ).toBeVisible();

    await expect(
        page.getByRole("heading", {
            name: "Demandes prises en charge",
        })
    ).toBeVisible();
});

/* =========================================================
   02 - AFFICHER LES STATISTIQUES
========================================================= */

test("02 - Afficher correctement les statistiques", async ({ page }) => {
    await installReceiptsMock(page);

    await openReceiptsPage(page);

    const stats = page.locator(".ra-receipts-stats");

    await expect(stats).toContainText("Articles suivis");
    await expect(stats).toContainText("En attente");
    await expect(stats).toContainText("Réceptions partielles");
    await expect(stats).toContainText("Réceptions complètes");

    const cards = stats.locator(".ra-receipt-stat");

    await expect(cards).toHaveCount(4);

    await expect(cards.nth(0)).toContainText("5");
    await expect(cards.nth(1)).toContainText("2");
    await expect(cards.nth(2)).toContainText("1");
    await expect(cards.nth(3)).toContainText("2");
});

/* =========================================================
   03 - PROGRESSION GLOBALE
========================================================= */

test("03 - Afficher correctement la progression globale", async ({ page }) => {
    await installReceiptsMock(page);

    await openReceiptsPage(page);

    const overview = page.locator(".ra-receipts-overview");

    await expect(overview).toBeVisible();

    // 6 unités reçues sur 16 commandées = 37,5 %, arrondi à 38 %.
    await expect(
        overview.locator(".ra-overview-percentage")
    ).toHaveText("38%");

    const numbers = overview.locator(".ra-overview-numbers");

    await expect(numbers).toContainText("16");
    await expect(numbers).toContainText("6");
    await expect(numbers).toContainText("10");
    await expect(numbers).toContainText("3");

    await expect(
        overview.locator(".ra-overview-progress-value")
    ).toHaveAttribute("style", /width:\s*37\.5%/);
});

/* =========================================================
   04 - CHARGEMENT DES DONNÉES API
========================================================= */

test("04 - Charger les articles depuis l'API", async ({ page }) => {
    const mock = await installReceiptsMock(page);

    await openReceiptsPage(page);

    await expect
        .poll(() => mock.getCalls())
        .toBeGreaterThan(0);

    await expect(
        page.locator(".ra-request-card")
    ).toHaveCount(3);

    await expect(page.getByText("DA-TEST-001")).toBeVisible();
    await expect(page.getByText("DA-TEST-002")).toBeVisible();
    await expect(page.getByText("DA-TEST-003")).toBeVisible();
});

/* =========================================================
   05 - REGROUPEMENT PAR DEMANDE
========================================================= */

test("05 - Regrouper les articles par demande", async ({ page }) => {
    await installReceiptsMock(page);

    await openReceiptsPage(page);

    const cards = page.locator(".ra-request-card");

    await expect(cards).toHaveCount(3);

    const firstCard = getRequestCard(page, "DA-TEST-001");

    await expect(firstCard).toContainText("Équipement informatique");
    await expect(firstCard).toContainText("Ahmed Ben Ali");
});

/* =========================================================
   06 - REGROUPEMENT PAR FOURNISSEUR
========================================================= */

test("06 - Afficher les fournisseurs d'une demande", async ({ page }) => {
    await installReceiptsMock(page);

    await openReceiptsPage(page);

    const request = await expandRequest(page, "DA-TEST-001");

    await expect(
        request.locator(".ra-supplier-group")
    ).toHaveCount(2);

    await expect(request).toContainText("Alpha Fournitures");
    await expect(request).toContainText("Beta Informatique");
});

/* =========================================================
   07 - DÉPLIAGE / REPLIAGE D'UNE DEMANDE
========================================================= */

test("07 - Déplier et replier une demande", async ({ page }) => {
    await installReceiptsMock(page);

    await openReceiptsPage(page);

    const card = getRequestCard(page, "DA-TEST-001");
    const header = card.locator(".ra-request-header");

    await expect(header).toHaveAttribute("aria-expanded", "false");

    await header.click();

    await expect(header).toHaveAttribute("aria-expanded", "true");

    await expect(
        card.locator(".ra-request-content")
    ).toBeVisible();

    await header.click();

    await expect(header).toHaveAttribute("aria-expanded", "false");

    await expect(
        card.locator(".ra-request-content")
    ).toHaveCount(0);
});

/* =========================================================
   08 - DÉPLIAGE D'UN FOURNISSEUR
========================================================= */

test(
    "08 - Déplier et replier les articles d'un fournisseur",
    async ({ page }) => {
        await installReceiptsMock(page);

        await openReceiptsPage(page);

        const request = await expandRequest(page, "DA-TEST-001");

        const supplier = request
            .locator(".ra-supplier-group")
            .filter({ hasText: "Alpha Fournitures" });

        const header = supplier.locator(".ra-supplier-header");

        await expect(header).toHaveAttribute("aria-expanded", "false");

        await header.click();

        await expect(header).toHaveAttribute("aria-expanded", "true");

        await expect(
            supplier.locator(".ra-supplier-table")
        ).toBeVisible();

        await expect(
            supplier.locator("tbody tr")
        ).toHaveCount(2);

        await header.click();

        await expect(header).toHaveAttribute("aria-expanded", "false");
    }
);

/* =========================================================
   09 - AFFICHAGE DES INFORMATIONS D'UN ARTICLE
========================================================= */

test("09 - Afficher les informations d'un article", async ({ page }) => {
    await installReceiptsMock(page);

    await openReceiptsPage(page);

    const row = await getArticleRow(
        page,
        "DA-TEST-001",
        "Alpha Fournitures",
        "Ordinateur portable"
    );

    await expect(row).toContainText("PC-ALPHA-001");

    // Format réel affiché par l'application.
    await expect(row).toContainText("1 200,000 TND");

    await expect(row).toContainText("5");
    await expect(row).toContainText("2");
    await expect(row).toContainText("3");

    await expect(row).toContainText("Réception partielle");
});

/* =========================================================
   10 - RECHERCHE PAR DEMANDE
========================================================= */

test("10 - Rechercher une demande par sa référence", async ({ page }) => {
    await installReceiptsMock(page);

    await openReceiptsPage(page);

    await searchInput(page).fill("DA-TEST-002");

    await expect(
        page.locator(".ra-request-card")
    ).toHaveCount(1);

    await expect(
        page.locator(".ra-request-card")
    ).toContainText("DA-TEST-002");
});

/* =========================================================
   11 - RECHERCHE PAR ARTICLE
========================================================= */

test("11 - Rechercher un article par son nom", async ({ page }) => {
    await installReceiptsMock(page);

    await openReceiptsPage(page);

    await searchInput(page).fill("Ordinateur portable");

    const cards = page.locator(".ra-request-card");

    await expect(cards).toHaveCount(1);

    const requestCard = getRequestCard(page, "DA-TEST-001");

    await expect(requestCard).toBeVisible();

    // Déplier la demande et le fournisseur pour rendre la ligne visible.
    await expandRequest(page, "DA-TEST-001");

    await expandSupplier(requestCard, "Alpha Fournitures");

    const row = requestCard
        .locator(".ra-supplier-group")
        .filter({ hasText: "Alpha Fournitures" })
        .locator("tbody tr")
        .filter({ hasText: "Ordinateur portable" });

    await expect(row).toBeVisible();
});

/* =========================================================
   12 - RECHERCHE PAR FOURNISSEUR
========================================================= */

test("12 - Rechercher un fournisseur", async ({ page }) => {
    await installReceiptsMock(page);

    await openReceiptsPage(page);

    await searchInput(page).fill("Gamma Office");

    await expect(
        page.locator(".ra-request-card")
    ).toHaveCount(1);

    const requestCard = getRequestCard(page, "DA-TEST-002");

    await expect(requestCard).toBeVisible();

    await expandRequest(page, "DA-TEST-002");

    const supplier = await expandSupplier(
        requestCard,
        "Gamma Office"
    );

    await expect(supplier).toContainText("Gamma Office");
});

/* =========================================================
   13 - RECHERCHE PAR RÉFÉRENCE FOURNISSEUR
========================================================= */

test(
    "13 - Rechercher un article par sa référence fournisseur",
    async ({ page }) => {
        await installReceiptsMock(page);

        await openReceiptsPage(page);

        await searchInput(page).fill("PC-ALPHA-001");

        await expect(
            page.locator(".ra-request-card")
        ).toHaveCount(1);

        const requestCard = getRequestCard(page, "DA-TEST-001");

        await expect(requestCard).toBeVisible();

        await expandRequest(page, "DA-TEST-001");

        await expandSupplier(requestCard, "Alpha Fournitures");

        const row = requestCard
            .locator(".ra-supplier-group")
            .filter({ hasText: "Alpha Fournitures" })
            .locator("tbody tr")
            .filter({ hasText: "Ordinateur portable" });

        await expect(row).toBeVisible();
        await expect(row).toContainText("PC-ALPHA-001");
    }
);

/* =========================================================
   14 - RECHERCHE SANS RÉSULTAT
========================================================= */

test(
    "14 - Afficher un message lorsque la recherche ne retourne rien",
    async ({ page }) => {
        await installReceiptsMock(page);

        await openReceiptsPage(page);

        await searchInput(page).fill("ARTICLE_INEXISTANT_999");

        await expect(
            page.getByRole("heading", {
                name: "Aucun résultat trouvé",
            })
        ).toBeVisible();

        await expect(
            page.locator(".ra-receipts-empty")
        ).toBeVisible();
    }
);

/* =========================================================
   15 - FILTRE PAR STATUT : EN ATTENTE
========================================================= */

test("15 - Filtrer les demandes en attente", async ({ page }) => {
    await installReceiptsMock(page);

    await openReceiptsPage(page);

    await page
        .getByRole("combobox", {
            name: "Filtrer par statut",
        })
        .selectOption("EN_ATTENTE");

    await expect(
        page.locator(".ra-request-card")
    ).toHaveCount(1);

    await expect(
        page.locator(".ra-request-card")
    ).toContainText("DA-TEST-002");
});

/* =========================================================
   16 - FILTRE PAR STATUT : PARTIELLEMENT LIVRÉ
========================================================= */

test(
    "16 - Filtrer les demandes partiellement livrées",
    async ({ page }) => {
        await installReceiptsMock(page);

        await openReceiptsPage(page);

        await page
            .getByRole("combobox", {
                name: "Filtrer par statut",
            })
            .selectOption("PARTIELLEMENT_LIVRE");

        await expect(
            page.locator(".ra-request-card")
        ).toHaveCount(1);

        await expect(
            page.locator(".ra-request-card")
        ).toContainText("DA-TEST-001");
    }
);

/* =========================================================
   17 - FILTRE PAR STATUT : LIVRÉ
========================================================= */

test(
    "17 - Filtrer les demandes complètement livrées",
    async ({ page }) => {
        await installReceiptsMock(page);

        await openReceiptsPage(page);

        await page
            .getByRole("combobox", {
                name: "Filtrer par statut",
            })
            .selectOption("LIVRE");

        await expect(
            page.locator(".ra-request-card")
        ).toHaveCount(1);

        await expect(
            page.locator(".ra-request-card")
        ).toContainText("DA-TEST-003");
    }
);

/* =========================================================
   18 - FILTRE PAR IDENTIFIANT DE DEMANDE
========================================================= */

test(
    "18 - Filtrer les réceptions par identifiant de demande",
    async ({ page }) => {
        const mock = await installReceiptsMock(page);

        await openReceiptsPage(page);

        const requestInput = page.getByRole("spinbutton", {
            name: "Identifiant de demande",
        });

        await requestInput.fill("102");

        await page
            .getByRole("button", {
                name: "Filtrer",
            })
            .click();

        // Vérifier que la requête API contient le bon identifiant.
        await expect
            .poll(() =>
                mock.getRequestedUrls().some((url) => {
                    const parsedUrl = new URL(url);
                    return parsedUrl.searchParams.get("requestId") === "102";
                })
            )
            .toBe(true);

        // Le mock renvoie maintenant uniquement les lignes de la demande 102.
        await expect(
            page.locator(".ra-request-card")
        ).toHaveCount(1);

        await expect(
            page.locator(".ra-request-card")
        ).toContainText("DA-TEST-002");

        await expect(
            page.locator(".ra-request-card")
        ).not.toContainText("DA-TEST-001");

        await expect(
            page.locator(".ra-request-card")
        ).not.toContainText("DA-TEST-003");
    }
);

/* =========================================================
   19 - VALIDATION IDENTIFIANT DE DEMANDE
========================================================= */

test(
    "19 - Refuser un identifiant de demande invalide",
    async ({ page }) => {
        await installReceiptsMock(page);

        await openReceiptsPage(page);

        await page
            .getByRole("spinbutton", {
                name: "Identifiant de demande",
            })
            .fill("-5");

        await page
            .getByRole("button", {
                name: "Filtrer",
            })
            .click();

        await expect(
            page.locator(".ra-receipts-error")
        ).toContainText(
            "Veuillez saisir un identifiant de demande valide."
        );
    }
);

/* =========================================================
   20 - RÉINITIALISER LES FILTRES
========================================================= */

test("20 - Réinitialiser les filtres de recherche", async ({ page }) => {
    await installReceiptsMock(page);

    await openReceiptsPage(page);

    await searchInput(page).fill("DA-TEST-002");

    await expect(
        page.locator(".ra-request-card")
    ).toHaveCount(1);

    await page
        .getByRole("button", {
            name: "Réinitialiser les filtres",
        })
        .click();

    await expect(searchInput(page)).toHaveValue("");

    await expect(
        page.locator(".ra-request-card")
    ).toHaveCount(3);
});

/* =========================================================
   21 - ACTUALISER LES DONNÉES
========================================================= */

test(
    "21 - Actualiser les données des réceptions",
    async ({ page }) => {
        const mock = await installReceiptsMock(page);

        await openReceiptsPage(page);

        const initialCalls = mock.getCalls();

        await page
            .getByRole("button", {
                name: "Actualiser",
            })
            .click();

        await expect
            .poll(() => mock.getCalls())
            .toBeGreaterThan(initialCalls);

        await expect(
            page.locator(".ra-request-card")
        ).toHaveCount(3);
    }
);

/* =========================================================
   22 - AUCUNE DONNÉE
========================================================= */

test(
    "22 - Afficher le message lorsque aucune réception n'existe",
    async ({ page }) => {
        await installReceiptsMock(page, []);

        await openReceiptsPage(page);

        await expect(
            page.getByRole("heading", {
                name: "Aucune prise en charge à suivre",
            })
        ).toBeVisible();

        await expect(
            page.locator(".ra-request-card")
        ).toHaveCount(0);
    }
);

/* =========================================================
   23 - ERREUR DE CHARGEMENT API
========================================================= */

test(
    "23 - Afficher une erreur lorsque le chargement API échoue",
    async ({ page }) => {
        await page.route(RECEIPTS_API, async (route) => {
            await fulfillJson(
                route,
                {
                    success: false,
                    message:
                        "Erreur lors du chargement des réceptions.",
                },
                500
            );
        });

        await openReceiptsPage(page);

        await expect(
            page.locator(".ra-receipts-error")
        ).toBeVisible();

        await expect(
            page.locator(".ra-receipts-error")
        ).toContainText(
            "Erreur lors du chargement des réceptions."
        );
    }
);

/* =========================================================
   24 - ENREGISTRER UNE RÉCEPTION COMPLÈTE
========================================================= */

test(
    "24 - Enregistrer une réception et actualiser les quantités",
    async ({ page }) => {
        const mock = await installReceiptsMock(page);

        await page.route(RECEIVE_API, async (route) => {
            const payload = route.request().postDataJSON();

            expect(payload.quantityReceived).toBe(3);
            expect(payload.note).toBe(
                "Livraison complète vérifiée."
            );

            mock.setRows(
                updateReceipt(mock.getRows(), 9001, {
                    received_quantity: 5,
                    remaining_quantity: 0,
                    receipt_status: "LIVRE",
                })
            );

            await fulfillJson(route, {
                success: true,
                message: "Réception enregistrée avec succès.",
            });
        });

        await openReceiptsPage(page);

        const row = await getArticleRow(
            page,
            "DA-TEST-001",
            "Alpha Fournitures",
            "Ordinateur portable"
        );

        await row
            .getByRole("button", {
                name: /Recevoir/,
            })
            .click();

        await expect(page.getByRole("dialog")).toBeVisible();

        await expect(
            page.getByRole("heading", {
                name: "Enregistrer une réception",
            })
        ).toBeVisible();

        await expect(
            page.locator("#ra-receive-quantity")
        ).toHaveValue("3");

        await page
            .locator("#ra-receive-note")
            .fill("Livraison complète vérifiée.");

        await page
            .getByRole("button", {
                name: "Confirmer la réception",
            })
            .click();

        await expect(
            page.getByRole("dialog")
        ).toHaveCount(0);

        await expect(
            page.locator(".ra-receipts-success")
        ).toContainText(
            "La réception a été enregistrée avec succès."
        );

        const updatedRow = await getArticleRow(
            page,
            "DA-TEST-001",
            "Alpha Fournitures",
            "Ordinateur portable"
        );

        await expect(updatedRow).toContainText("5");

        await expect(updatedRow).toContainText(
            "Réception complète"
        );

        await expect(
            updatedRow.getByRole("button", {
                name: /Recevoir/,
            })
        ).toHaveCount(0);
    }
);

/* =========================================================
   25 - VALIDATION QUANTITÉ SUPÉRIEURE AU RESTANT
========================================================= */

test(
    "25 - Refuser une quantité supérieure à la quantité restante",
    async ({ page }) => {
        await installReceiptsMock(page);

        let receiveCalls = 0;

        // Intercepter toute tentative d'enregistrement.
        await page.route(RECEIVE_API, async (route) => {
            receiveCalls++;

            await fulfillJson(route, {
                success: true,
                message: "Réception enregistrée.",
            });
        });

        await openReceiptsPage(page);

        const row = await getArticleRow(
            page,
            "DA-TEST-001",
            "Alpha Fournitures",
            "Ordinateur portable"
        );

        await row
            .getByRole("button", {
                name: /Recevoir/,
            })
            .click();

        const dialog = page.getByRole("dialog");
        const quantityInput = page.locator("#ra-receive-quantity");

        await expect(dialog).toBeVisible();

        // La quantité restante est de 3.
        await expect(quantityInput).toHaveAttribute("max", "3");

        // Saisir une quantité supérieure au maximum.
        await quantityInput.fill("10");

        // Vérifier la validation native HTML du navigateur.
        const rangeOverflow = await quantityInput.evaluate(
            (input) => input.validity.rangeOverflow
        );

        expect(rangeOverflow).toBe(true);

        // Tenter de confirmer la réception.
        await dialog
            .getByRole("button", {
                name: "Confirmer la réception",
            })
            .click();

        // La modale doit rester ouverte.
        await expect(dialog).toBeVisible();

        // Le navigateur doit empêcher l'envoi de la requête.
        await expect
            .poll(() => receiveCalls)
            .toBe(0);
    }
);

/* =========================================================
   26 - FERMER LA MODALE DE RÉCEPTION
========================================================= */

test(
    "26 - Fermer la modale de réception avec Annuler",
    async ({ page }) => {
        await installReceiptsMock(page);

        await openReceiptsPage(page);

        const row = await getArticleRow(
            page,
            "DA-TEST-001",
            "Alpha Fournitures",
            "Ordinateur portable"
        );

        await row
            .getByRole("button", {
                name: /Recevoir/,
            })
            .click();

        await expect(page.getByRole("dialog")).toBeVisible();

        await page
            .getByRole("button", {
                name: "Annuler",
            })
            .click();

        await expect(
            page.getByRole("dialog")
        ).toHaveCount(0);
    }
);

/* =========================================================
   27 - ERREUR API LORS DE LA RÉCEPTION
========================================================= */

test(
    "27 - Afficher une erreur lorsque l'enregistrement échoue",
    async ({ page }) => {
        await installReceiptsMock(page);

        await page.route(RECEIVE_API, async (route) => {
            await fulfillJson(
                route,
                {
                    success: false,
                    message:
                        "Impossible d'enregistrer cette réception.",
                },
                500
            );
        });

        await openReceiptsPage(page);

        const row = await getArticleRow(
            page,
            "DA-TEST-001",
            "Alpha Fournitures",
            "Ordinateur portable"
        );

        await row
            .getByRole("button", {
                name: /Recevoir/,
            })
            .click();

        await page
            .locator("#ra-receive-quantity")
            .fill("1");

        await page
            .getByRole("button", {
                name: "Confirmer la réception",
            })
            .click();

        await expect(
            page.locator(".ra-receive-form-error")
        ).toBeVisible();

        await expect(
            page.locator(".ra-receive-form-error")
        ).toContainText(
            "Impossible d'enregistrer cette réception."
        );

        await expect(page.getByRole("dialog")).toBeVisible();
    }
);

/* =========================================================
   28 - OUVRIR L'HISTORIQUE
========================================================= */

test(
    "28 - Consulter l'historique des réceptions",
    async ({ page }) => {
        let historyCalls = 0;

        await installReceiptsMock(page);

        await page.route(HISTORY_API, async (route) => {
            historyCalls++;

            await fulfillJson(route, {
                success: true,
                data: createHistory(),
            });
        });

        await openReceiptsPage(page);

        const row = await getArticleRow(
            page,
            "DA-TEST-001",
            "Alpha Fournitures",
            "Ordinateur portable"
        );

        await row
            .getByRole("button", {
                name: "Historique des réceptions",
            })
            .click();

        await expect(page.getByRole("dialog")).toBeVisible();

        await expect(
            page.getByRole("heading", {
                name: "Historique des réceptions",
            })
        ).toBeVisible();

        await expect(
            page.locator(".ra-receipt-timeline")
        ).toContainText("2");

        await expect(
            page.locator(".ra-receipt-timeline")
        ).toContainText("Amel Masmoudi");

        await expect(
            page.locator(".ra-receipt-timeline")
        ).toContainText("Première livraison contrôlée.");

        expect(historyCalls).toBe(1);
    }
);

/* =========================================================
   29 - HISTORIQUE VIDE
========================================================= */

test(
    "29 - Afficher un message lorsque l'historique est vide",
    async ({ page }) => {
        await installReceiptsMock(page);

        await page.route(HISTORY_API, async (route) => {
            await fulfillJson(route, {
                success: true,
                data: [],
            });
        });

        await openReceiptsPage(page);

        const row = await getArticleRow(
            page,
            "DA-TEST-001",
            "Alpha Fournitures",
            "Ordinateur portable"
        );

        await row
            .getByRole("button", {
                name: "Historique des réceptions",
            })
            .click();

        await expect(page.getByRole("dialog")).toBeVisible();

        await expect(
            page.locator(".ra-receipt-history-empty")
        ).toContainText(
            "Aucune réception enregistrée pour le moment."
        );
    }
);

/* =========================================================
   30 - ERREUR DE CHARGEMENT HISTORIQUE
========================================================= */

test(
    "30 - Afficher une erreur lorsque le chargement de l'historique échoue",
    async ({ page }) => {
        await installReceiptsMock(page);

        await page.route(HISTORY_API, async (route) => {
            await fulfillJson(
                route,
                {
                    success: false,
                    message:
                        "Impossible de récupérer l'historique des réceptions.",
                },
                500
            );
        });

        await openReceiptsPage(page);

        const row = await getArticleRow(
            page,
            "DA-TEST-001",
            "Alpha Fournitures",
            "Ordinateur portable"
        );

        await row
            .getByRole("button", {
                name: "Historique des réceptions",
            })
            .click();

        await expect(
            page.locator(".ra-receipts-error")
        ).toContainText(
            "Impossible de récupérer l'historique des réceptions."
        );

        await expect(
            page.getByRole("dialog")
        ).toHaveCount(0);
    }
);

/* =========================================================
   31 - FERMER L'HISTORIQUE
========================================================= */

test("31 - Fermer la modale de l'historique", async ({ page }) => {
    await installReceiptsMock(page);

    await page.route(HISTORY_API, async (route) => {
        await fulfillJson(route, {
            success: true,
            data: createHistory(),
        });
    });

    await openReceiptsPage(page);

    const row = await getArticleRow(
        page,
        "DA-TEST-001",
        "Alpha Fournitures",
        "Ordinateur portable"
    );

    await row
        .getByRole("button", {
            name: "Historique des réceptions",
        })
        .click();

    await expect(page.getByRole("dialog")).toBeVisible();

    await page
        .getByRole("button", {
            name: "Fermer",
        })
        .last()
        .click();

    await expect(
        page.getByRole("dialog")
    ).toHaveCount(0);
});

/* =========================================================
   32 - FERMETURE MODALE AVEC ESCAPE
========================================================= */

test(
    "32 - Fermer la modale de réception avec la touche Escape",
    async ({ page }) => {
        await installReceiptsMock(page);

        await openReceiptsPage(page);

        const row = await getArticleRow(
            page,
            "DA-TEST-001",
            "Alpha Fournitures",
            "Ordinateur portable"
        );

        await row
            .getByRole("button", {
                name: /Recevoir/,
            })
            .click();

        await expect(page.getByRole("dialog")).toBeVisible();

        await page.keyboard.press("Escape");

        await expect(
            page.getByRole("dialog")
        ).toHaveCount(0);
    }
);
