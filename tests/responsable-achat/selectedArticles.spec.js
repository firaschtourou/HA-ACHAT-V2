
import { test, expect } from "@playwright/test";

/* =========================================================
   CONFIGURATION
========================================================= */

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";

const ACHAT_EMAIL =
    process.env.ACHAT_EMAIL || "amel.masmoudi@hamadiabid.com";

const ACHAT_PASSWORD =
    process.env.ACHAT_PASSWORD || "1234567";

const PAGE_URL = `${BASE_URL}/purchase/selected-articles`;

const SELECTED_ARTICLES_API =
    "**/api/responsable-achat/selected-articles";

const CONFIRM_HANDLING_API =
    "**/api/responsable-achat/selected-articles/confirm-handling";

/* =========================================================
   DONNÉES DE TEST
========================================================= */

const createArticle = (overrides = {}) => ({
    selection_id: 1,
    request_id: 101,
    request_number: "DA-TEST-001",
    request_title: "Demande informatique",
    request_created_at: "2026-11-15T10:00:00.000Z",
    request_status: "APPROUVEE",

    supplier_id: 10,
    supplier_name: "Alpha Fournitures",

    quote_id: 501,
    quote_number: "DEV-TEST-001",
    quote_status: "RECU",

    extracted_item_id: 1001,
    selected_article: "Ordinateur portable",
    article_name: "Ordinateur portable",
    supplier_reference: "PC-ALPHA-001",

    selected_quantity: 2,
    extracted_quantity: 2,

    unit_price_ht: 1000,
    unit_price_ttc: 1200,
    line_total_ttc: 2400,
    currency: "TND",

    matching_status: "CONFIRME",
    handling_status: "EN_ATTENTE",
    handling_confirmed_at: null,
    handling_confirmed_by: null,

    ...overrides,
});

const createRows = () => [
    createArticle({
        selection_id: 1,
        extracted_item_id: 1001,
        selected_article: "Ordinateur portable",
        article_name: "Ordinateur portable",
        supplier_reference: "PC-ALPHA-001",
        selected_quantity: 2,
        unit_price_ttc: 1200,
        line_total_ttc: 2400,
    }),

    createArticle({
        selection_id: 2,
        extracted_item_id: 1002,
        selected_article: "Souris sans fil",
        article_name: "Souris sans fil",
        supplier_reference: "MOUSE-ALPHA-002",
        selected_quantity: 3,
        unit_price_ttc: 35,
        line_total_ttc: 105,
    }),

    createArticle({
        selection_id: 3,
        extracted_item_id: 1003,
        supplier_id: 20,
        supplier_name: "Beta Informatique",
        selected_article: "Clavier mécanique",
        article_name: "Clavier mécanique",
        supplier_reference: "KEY-BETA-003",
        selected_quantity: 2,
        unit_price_ttc: 80,
        line_total_ttc: 160,
    }),

    createArticle({
        selection_id: 4,
        request_id: 102,
        request_number: "DA-TEST-002",
        request_title: "Demande de matériel bureautique",
        request_created_at: "2026-11-14T10:00:00.000Z",
        supplier_id: 30,
        supplier_name: "Gamma Bureautique",
        selected_article: "Imprimante",
        article_name: "Imprimante",
        supplier_reference: "IMP-GAMMA-004",
        selected_quantity: 1,
        unit_price_ttc: 450,
        line_total_ttc: 450,
    }),

    createArticle({
        selection_id: 5,
        request_id: 103,
        request_number: "DA-TEST-003",
        request_title: "Demande de fournitures",
        request_created_at: "2026-11-13T10:00:00.000Z",
        supplier_id: 40,
        supplier_name: "Delta Services",
        selected_article: "Papier A4",
        article_name: "Papier A4",
        supplier_reference: "PAPER-DELTA-005",
        selected_quantity: 10,
        unit_price_ttc: 15,
        line_total_ttc: 150,
    }),
];

const createPaginatedRows = () =>
    Array.from({ length: 11 }, (_, index) =>
        createArticle({
            selection_id: index + 1,
            request_id: 200 + index,
            request_number: `DA-PAGE-${String(index + 1).padStart(3, "0")}`,
            request_title: `Demande pagination ${index + 1}`,
            request_created_at: `2026-11-${String(
                17 - index
            ).padStart(2, "0")}T10:00:00.000Z`,
            supplier_id: 100 + index,
            supplier_name: `Fournisseur ${index + 1}`,
            extracted_item_id: 2000 + index,
            selected_article: `Article pagination ${index + 1}`,
            article_name: `Article pagination ${index + 1}`,
            supplier_reference: `REF-PAGE-${index + 1}`,
            selected_quantity: 1,
            unit_price_ttc: 100,
            line_total_ttc: 100,
        })
    );

/* =========================================================
   HELPERS API
========================================================= */

const fulfillJson = async (route, data, status = 200) => {
    await route.fulfill({
        status,
        contentType: "application/json",
        body: JSON.stringify(data),
    });
};

/**
 * Installe le mock GET et permet de modifier les données
 * qui seront renvoyées lors des prochains chargements.
 */
const installSelectedArticlesMock = async (
    page,
    initialRows = createRows()
) => {
    let rows = initialRows.map((row) => ({ ...row }));

    let getCount = 0;

    await page.route(SELECTED_ARTICLES_API, async (route) => {
        getCount += 1;

        await fulfillJson(route, {
            success: true,
            data: rows,
        });
    });

    return {
        getCount: () => getCount,

        setRows: (nextRows) => {
            rows = nextRows.map((row) => ({ ...row }));
        },

        getRows: () => rows,
    };
};

/**
 * Modifie le statut de prise en charge d'un fournisseur
 * dans les données utilisées par le mock GET.
 */
const markSupplierAsHandled = (rows, requestId, supplierId) =>
    rows.map((row) => {
        if (
            Number(row.request_id) === Number(requestId) &&
            Number(row.supplier_id) === Number(supplierId)
        ) {
            return {
                ...row,
                handling_status: "PRISE_EN_CHARGE",
                handling_confirmed_at: "2026-11-18T10:00:00.000Z",
                handling_confirmed_by: "Responsable Achat",
            };
        }

        return row;
    });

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

    await page.getByRole("button", {
        name: "Se connecter",
    }).click();

    await expect(
        page.locator(".sidebar__logout")
    ).toBeVisible({ timeout: 15000 });

    await expect
        .poll(async () =>
            page.evaluate(() =>
                localStorage.getItem("ha_it_access_token")
            )
        )
        .not.toBeNull();
};

/* =========================================================
   HELPERS PAGE
========================================================= */

const openSelectedArticlesPage = async (page) => {
    await page.goto(PAGE_URL);

    await expect(
        page.locator(".selected-articles-page")
    ).toBeVisible();

    await expect(
        page.getByRole("heading", {
            name: "Articles sélectionnés par le Manager",
        })
    ).toBeVisible();
};

const getRequestCard = (page, requestNumber) =>
    page.locator(".sa-request-card").filter({
        hasText: requestNumber,
    });

const getSupplierCard = (requestCard, supplierName) =>
    requestCard.locator(".sa-supplier-card").filter({
        hasText: supplierName,
    });

/**
 * Attend qu'une demande soit chargée et l'ouvre si nécessaire.
 */
const expandRequest = async (page, requestNumber) => {
    const card = getRequestCard(page, requestNumber);

    await expect(card).toBeVisible();

    const header = card.locator(".sa-request-header");

    await expect(header).toBeVisible();

    if (await header.getAttribute("aria-expanded") !== "true") {
        await header.click();
    }

    await expect(header).toHaveAttribute("aria-expanded", "true");

    await expect(
        card.locator(".sa-request-content")
    ).toBeVisible();

    return card;
};

/**
 * Remplit le champ de recherche.
 */
const searchFor = async (page, value) => {
    const searchInput = page.locator(
        '.sa-search input[aria-label="Rechercher une demande ou un article"]'
    );

    await expect(searchInput).toBeVisible();

    await searchInput.fill(value);

    return searchInput;
};

/**
 * Récupère le bouton de confirmation d'un fournisseur.
 */
const getSupplierConfirmationButton = async (
    page,
    requestNumber,
    supplierName
) => {
    const requestCard = await expandRequest(page, requestNumber);

    const supplierCard = getSupplierCard(
        requestCard,
        supplierName
    );

    await expect(supplierCard).toBeVisible();

    const confirmButton = supplierCard.locator(
        ".sa-purchase-order-button"
    );

    await expect(confirmButton).toBeVisible();

    return {
        requestCard,
        supplierCard,
        confirmButton,
    };
};

/* =========================================================
   SUITE DE TESTS
========================================================= */

test.describe("Responsable Achat - Articles sélectionnés", () => {
    test.beforeEach(async ({ page }) => {
        await loginAsResponsableAchat(page);
    });

    /* =====================================================
       01. AFFICHAGE DE LA PAGE
    ===================================================== */

    test("01 - Afficher la page Articles sélectionnés", async ({
        page,
    }) => {
        await installSelectedArticlesMock(page);

        await openSelectedArticlesPage(page);

        await expect(
            page.getByRole("heading", {
                name: "Articles sélectionnés par le Manager",
            })
        ).toBeVisible();

        await expect(
            page.getByText("Demandes et articles sélectionnés")
        ).toBeVisible();

        await expect(
            page.locator(".sa-refresh-button")
        ).toBeVisible();
    });

    /* =====================================================
       02. STATISTIQUES
    ===================================================== */

    test("02 - Afficher les statistiques des articles sélectionnés", async ({
        page,
    }) => {
        await installSelectedArticlesMock(page);

        await openSelectedArticlesPage(page);

        const stats = page.locator(".sa-stats-grid");

        await expect(stats).toBeVisible();

        await expect(stats).toContainText("Demandes concernées");
        await expect(stats).toContainText("Articles sélectionnés");
        await expect(stats).toContainText("Quantité totale");
        await expect(stats).toContainText("Fournisseurs");

        await expect(stats).toContainText("3");
        await expect(stats).toContainText("5");
        await expect(stats).toContainText("18");
        await expect(stats).toContainText("4");
    });

    /* =====================================================
       03. MONTANT GLOBAL
    ===================================================== */

    test("03 - Afficher le montant global des articles sélectionnés", async ({
        page,
    }) => {
        await installSelectedArticlesMock(page);

        await openSelectedArticlesPage(page);

        const globalTotal = page.locator(".sa-global-total");

        await expect(globalTotal).toBeVisible();

        await expect(globalTotal).toContainText(
            "Montant global des articles sélectionnés"
        );

        const amount = await globalTotal
            .locator(".sa-global-total-info strong")
            .innerText();

        const normalizedAmount = amount.replace(/[\s\u00a0\u202f]/g, "");

        expect(normalizedAmount).toContain("3265,000");
        expect(amount).toContain("DT");
    });

    /* =====================================================
       04. CHARGEMENT API
    ===================================================== */

    test("04 - Charger les articles depuis l'API", async ({
        page,
    }) => {
        const apiMock = await installSelectedArticlesMock(page);

        await openSelectedArticlesPage(page);

        await expect(
            page.locator(".sa-request-card")
        ).toHaveCount(3);

        expect(apiMock.getCount()).toBeGreaterThan(0);
    });

    /* =====================================================
       05. REGROUPEMENT PAR DEMANDE
    ===================================================== */

    test("05 - Regrouper les articles par demande", async ({
        page,
    }) => {
        await installSelectedArticlesMock(page);

        await openSelectedArticlesPage(page);

        await expect(
            page.locator(".sa-request-card")
        ).toHaveCount(3);

        const requestsList = page.locator(".sa-requests-list");

        await expect(requestsList).toContainText("DA-TEST-001");
        await expect(requestsList).toContainText("DA-TEST-002");
        await expect(requestsList).toContainText("DA-TEST-003");
    });

    /* =====================================================
       06. REGROUPEMENT PAR FOURNISSEUR
    ===================================================== */

    test("06 - Regrouper les articles d'une demande par fournisseur", async ({
        page,
    }) => {
        await installSelectedArticlesMock(page);

        await openSelectedArticlesPage(page);

        const request = await expandRequest(page, "DA-TEST-001");

        const suppliers = request.locator(".sa-supplier-card");

        await expect(suppliers).toHaveCount(2);

        await expect(suppliers.nth(0)).toContainText(
            "Alpha Fournitures"
        );

        await expect(suppliers.nth(1)).toContainText(
            "Beta Informatique"
        );
    });

    /* =====================================================
       07. DÉPLIER / REPLIER UNE DEMANDE
    ===================================================== */

    test("07 - Déplier et replier une demande", async ({
        page,
    }) => {
        await installSelectedArticlesMock(page);

        await openSelectedArticlesPage(page);

        const request = getRequestCard(page, "DA-TEST-001");

        const header = request.locator(".sa-request-header");

        await expect(header).toBeVisible();

        // État initial : replié.
        await expect(header).toHaveAttribute(
            "aria-expanded",
            "false"
        );

        await expect(
            request.locator(".sa-request-content")
        ).toHaveCount(0);

        // Déplier.
        await header.click();

        await expect(header).toHaveAttribute(
            "aria-expanded",
            "true"
        );

        await expect(
            request.locator(".sa-request-content")
        ).toBeVisible();

        // Replier.
        await header.click();

        await expect(header).toHaveAttribute(
            "aria-expanded",
            "false"
        );

        await expect(
            request.locator(".sa-request-content")
        ).toHaveCount(0);
    });

    /* =====================================================
       08. TOUT DÉVELOPPER
    ===================================================== */

    test("08 - Développer toutes les demandes", async ({
        page,
    }) => {
        await installSelectedArticlesMock(page);

        await openSelectedArticlesPage(page);

        const expandButton = page.getByRole("button", {
            name: "Tout développer",
        });

        await expect(expandButton).toBeVisible();

        await expandButton.click();

        const requestHeaders = page.locator(".sa-request-header");

        const count = await requestHeaders.count();

        expect(count).toBe(3);

        for (let index = 0; index < count; index++) {
            await expect(
                requestHeaders.nth(index)
            ).toHaveAttribute("aria-expanded", "true");
        }

        await expect(
            page.getByRole("button", {
                name: "Tout réduire",
            })
        ).toBeVisible();
    });

    /* =====================================================
       09. TOUT RÉDUIRE
    ===================================================== */

    test("09 - Réduire toutes les demandes", async ({
        page,
    }) => {
        await installSelectedArticlesMock(page);

        await openSelectedArticlesPage(page);

        // Développer d'abord toutes les demandes.
        await page.getByRole("button", {
            name: "Tout développer",
        }).click();

        const requestHeaders = page.locator(".sa-request-header");

        const count = await requestHeaders.count();

        expect(count).toBe(3);

        for (let index = 0; index < count; index++) {
            await expect(
                requestHeaders.nth(index)
            ).toHaveAttribute("aria-expanded", "true");
        }

        // Réduire toutes les demandes.
        await page.getByRole("button", {
            name: "Tout réduire",
        }).click();

        for (let index = 0; index < count; index++) {
            await expect(
                requestHeaders.nth(index)
            ).toHaveAttribute("aria-expanded", "false");
        }

        await expect(
            page.getByRole("button", {
                name: "Tout développer",
            })
        ).toBeVisible();
    });

    /* =====================================================
       10. DÉTAILS D'UN ARTICLE
    ===================================================== */

    test("10 - Afficher les détails d'un article", async ({
        page,
    }) => {
        await installSelectedArticlesMock(page);

        await openSelectedArticlesPage(page);

        const request = await expandRequest(page, "DA-TEST-001");

        const article = request.locator(".sa-article-card").first();

        await expect(article).toBeVisible();

        await expect(
            article.locator(".sa-article-heading h4")
        ).toContainText("Ordinateur portable");

        await expect(article).toContainText(
            "Référence fournisseur"
        );

        await expect(article).toContainText(
            "PC-ALPHA-001"
        );

        await expect(article).toContainText(
            "Quantité sélectionnée"
        );

        await expect(article).toContainText(
            "Prix unitaire TTC"
        );

        await expect(article).toContainText(
            "Total TTC sélectionné"
        );

        await expect(article).toContainText(
            "Devis :"
        );
    });

    /* =====================================================
       11. RECHERCHE PAR DEMANDE
    ===================================================== */

    test("11 - Rechercher une demande par sa référence", async ({
        page,
    }) => {
        await installSelectedArticlesMock(page);

        await openSelectedArticlesPage(page);

        await searchFor(page, "DA-TEST-001");

        const request = getRequestCard(page, "DA-TEST-001");

        await expect(request).toBeVisible();

        await expect(
            request.locator(".sa-request-content")
        ).toBeVisible();

        await expect(
            page.locator(".sa-request-card")
        ).toHaveCount(1);
    });

    /* =====================================================
       12. RECHERCHE PAR FOURNISSEUR
    ===================================================== */

    test("12 - Rechercher un fournisseur", async ({
        page,
    }) => {
        await installSelectedArticlesMock(page);

        await openSelectedArticlesPage(page);

        await searchFor(page, "Alpha Fournitures");

        const supplier = page
            .locator(".sa-supplier-card")
            .filter({ hasText: "Alpha Fournitures" });

        await expect(supplier).toBeVisible();

        await expect(supplier).toContainText(
            "Alpha Fournitures"
        );

        await expect(
            page.locator(".sa-article-card")
        ).toHaveCount(2);
    });

    /* =====================================================
       13. RECHERCHE PAR ARTICLE
    ===================================================== */

    test("13 - Rechercher un article", async ({
        page,
    }) => {
        await installSelectedArticlesMock(page);

        await openSelectedArticlesPage(page);

        await searchFor(page, "Ordinateur portable");

        const article = page
            .locator(".sa-article-card")
            .filter({ hasText: "Ordinateur portable" });

        await expect(article).toBeVisible();

        await expect(
            page.locator(".sa-article-card")
        ).toHaveCount(1);
    });

    /* =====================================================
       14. RECHERCHE PAR RÉFÉRENCE FOURNISSEUR
    ===================================================== */

    test("14 - Rechercher un article par sa référence fournisseur", async ({
        page,
    }) => {
        await installSelectedArticlesMock(page);

        await openSelectedArticlesPage(page);

        await searchFor(page, "PC-ALPHA-001");

        const article = page
            .locator(".sa-article-card")
            .filter({ hasText: "PC-ALPHA-001" });

        await expect(article).toBeVisible();

        await expect(
            page.locator(".sa-article-card")
        ).toHaveCount(1);
    });

    /* =====================================================
       15. RECHERCHE SANS RÉSULTAT
    ===================================================== */

    test("15 - Afficher un message lorsqu'aucun résultat n'est trouvé", async ({
        page,
    }) => {
        await installSelectedArticlesMock(page);

        await openSelectedArticlesPage(page);

        await searchFor(page, "ARTICLE_INEXISTANT_XYZ");

        await expect(
            page.getByRole("heading", {
                name: "Aucun résultat trouvé",
            })
        ).toBeVisible();

        await expect(
            page.locator(".sa-state")
        ).toContainText(
            "Aucune demande, aucun fournisseur ou article ne correspond à votre recherche."
        );

        await expect(
            page.locator(".sa-request-card")
        ).toHaveCount(0);
    });

    /* =====================================================
       16. AUCUNE SÉLECTION
    ===================================================== */

    test("16 - Afficher un message lorsqu'aucun article n'est sélectionné", async ({
        page,
    }) => {
        await installSelectedArticlesMock(page, []);

        await openSelectedArticlesPage(page);

        await expect(
            page.getByText("Aucune sélection disponible")
        ).toBeVisible();

        await expect(
            page.locator(".sa-request-card")
        ).toHaveCount(0);
    });

    /* =====================================================
       17. ERREUR DE CHARGEMENT API
    ===================================================== */

    test("17 - Afficher une erreur lorsque le chargement API échoue", async ({
        page,
    }) => {
        await page.route(
            SELECTED_ARTICLES_API,
            async (route) => {
                await fulfillJson(
                    route,
                    {
                        success: false,
                        message: "Erreur serveur de test",
                    },
                    500
                );
            }
        );

        await openSelectedArticlesPage(page);

        await expect(
            page.locator(".sa-state-error[role='alert']")
        ).toBeVisible();

        await expect(
            page.getByRole("heading", {
                name: "Impossible de charger les demandes",
            })
        ).toBeVisible();

        await expect(
            page.locator(".sa-state-error")
        ).toContainText("Erreur serveur de test");

        await expect(
            page.getByRole("button", {
                name: "Réessayer",
            })
        ).toBeVisible();
    });

    /* =====================================================
       18. ACTUALISER LES ARTICLES
    ===================================================== */

    test("18 - Actualiser la liste des articles sélectionnés", async ({
        page,
    }) => {
        const apiMock = await installSelectedArticlesMock(page);

        await openSelectedArticlesPage(page);

        const initialCount = apiMock.getCount();

        await page.locator(".sa-refresh-button").click();

        await expect
            .poll(() => apiMock.getCount())
            .toBeGreaterThan(initialCount);

        await expect(
            page.locator(".sa-request-card")
        ).toHaveCount(3);
    });

    /* =====================================================
       19. PAGINATION
    ===================================================== */

    test("19 - Afficher la pagination lorsque plus de dix demandes existent", async ({
        page,
    }) => {
        await installSelectedArticlesMock(
            page,
            createPaginatedRows()
        );

        await openSelectedArticlesPage(page);

        await expect(
            page.locator(".sa-request-card")
        ).toHaveCount(10);

        await expect(
            page.locator(".sa-pagination")
        ).toBeVisible();

        await expect(
            page.locator(".sa-pagination-info")
        ).toContainText("sur 11 demandes");

        await page.getByRole("button", {
            name: "Page suivante",
        }).click();

        await expect(
            page.locator(".sa-request-card")
        ).toHaveCount(1);

        await expect(
            page.locator(".sa-request-card")
        ).toContainText("DA-PAGE-011");
    });

    /* =====================================================
       20. CONFIRMER LA PRISE EN CHARGE
    ===================================================== */

    test("20 - Confirmer la prise en charge des articles d'un fournisseur", async ({
        page,
    }) => {
        const apiMock = await installSelectedArticlesMock(page);

        await page.route(
            CONFIRM_HANDLING_API,
            async (route) => {
                apiMock.setRows(
                    markSupplierAsHandled(
                        apiMock.getRows(),
                        101,
                        10
                    )
                );

                await fulfillJson(route, {
                    success: true,
                    message: "Prise en charge confirmée",
                });
            }
        );

        await openSelectedArticlesPage(page);

        const {
            supplierCard,
            confirmButton,
        } = await getSupplierConfirmationButton(
            page,
            "DA-TEST-001",
            "Alpha Fournitures"
        );

        await expect(confirmButton).toBeEnabled();

        await confirmButton.click();

        await expect(
            supplierCard.locator(".sa-supplier-send-result")
        ).toContainText("Prise en charge confirmée");

        await expect(confirmButton).toBeDisabled();

        await expect(confirmButton).toContainText(
            "Prise en charge confirmée"
        );
    });

    /* =====================================================
       21. ÉVITER LES DOUBLES CONFIRMATIONS
    ===================================================== */

    test("21 - Empêcher l'envoi de plusieurs confirmations simultanées", async ({
        page,
    }) => {
        const apiMock = await installSelectedArticlesMock(page);

        let confirmationCalls = 0;
        let releaseConfirmation;

        const confirmationResponse = new Promise((resolve) => {
            releaseConfirmation = resolve;
        });

        await page.route(
            CONFIRM_HANDLING_API,
            async (route) => {
                confirmationCalls += 1;

                await confirmationResponse;

                apiMock.setRows(
                    markSupplierAsHandled(
                        apiMock.getRows(),
                        101,
                        10
                    )
                );

                await fulfillJson(route, {
                    success: true,
                    message: "Prise en charge confirmée",
                });
            }
        );

        await openSelectedArticlesPage(page);

        const {
            supplierCard,
            confirmButton,
        } = await getSupplierConfirmationButton(
            page,
            "DA-TEST-001",
            "Alpha Fournitures"
        );

        await expect(confirmButton).toBeEnabled();

        // Première confirmation.
        await confirmButton.click();

        await expect(confirmButton).toContainText(
            "Confirmation en cours..."
        );

        await expect(confirmButton).toBeDisabled();

        // Deuxième tentative pendant que la première est en cours.
        // Le bouton est désactivé : Playwright force le clic pour vérifier
        // que l'application ne déclenche pas une deuxième requête.
        await confirmButton.click({
            force: true,
        });

        await expect
            .poll(() => confirmationCalls)
            .toBe(1);

        expect(confirmationCalls).toBe(1);

        // Libérer la réponse du serveur.
        releaseConfirmation();

        await expect(
            supplierCard.locator(".sa-supplier-send-result")
        ).toContainText("Prise en charge confirmée");

        await expect(confirmButton).toBeDisabled();

        expect(confirmationCalls).toBe(1);
    });

    /* =====================================================
       22. PRISE EN CHARGE DÉJÀ CONFIRMÉE
    ===================================================== */

    test("22 - Afficher une prise en charge déjà confirmée", async ({
        page,
    }) => {
        const rows = createRows().map((row) => {
            if (
                Number(row.request_id) === 101 &&
                Number(row.supplier_id) === 10
            ) {
                return {
                    ...row,
                    handling_status: "PRISE_EN_CHARGE",
                    handling_confirmed_at: "2026-11-18T10:00:00.000Z",
                    handling_confirmed_by: "Responsable Achat",
                };
            }

            return row;
        });

        await installSelectedArticlesMock(page, rows);

        await openSelectedArticlesPage(page);

        const {
            supplierCard,
            confirmButton,
        } = await getSupplierConfirmationButton(
            page,
            "DA-TEST-001",
            "Alpha Fournitures"
        );

        await expect(
            supplierCard.locator(".sa-supplier-send-result")
        ).toContainText("Prise en charge confirmée");

        await expect(confirmButton).toBeDisabled();

        await expect(confirmButton).toContainText(
            "Prise en charge confirmée"
        );
    });

    /* =====================================================
       23. ERREUR DE CONFIRMATION
    ===================================================== */

    test("23 - Afficher une erreur lorsque la confirmation échoue", async ({
        page,
    }) => {
        await installSelectedArticlesMock(page);

        await page.route(
            CONFIRM_HANDLING_API,
            async (route) => {
                await fulfillJson(
                    route,
                    {
                        success: false,
                        message: "Impossible de confirmer la prise en charge",
                    },
                    500
                );
            }
        );

        await openSelectedArticlesPage(page);

        const {
            supplierCard,
            confirmButton,
        } = await getSupplierConfirmationButton(
            page,
            "DA-TEST-001",
            "Alpha Fournitures"
        );

        await confirmButton.scrollIntoViewIfNeeded();

        await expect(confirmButton).toBeEnabled();

        await confirmButton.click();

        await expect(
            supplierCard.locator(".sa-supplier-send-error")
        ).toBeVisible();

        await expect(
            supplierCard.locator(".sa-supplier-send-error")
        ).toContainText(
            "Impossible de confirmer la prise en charge"
        );

        // Après l'échec, le bouton doit redevenir disponible.
        await expect(confirmButton).toBeEnabled();
    });
});
