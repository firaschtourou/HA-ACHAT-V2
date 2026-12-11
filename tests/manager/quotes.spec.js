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
const MANAGER_EMAIL = process.env.MANAGER_EMAIL;
const MANAGER_PASSWORD = process.env.MANAGER_PASSWORD;
const MANAGER_API = "**/api/manager/**";

/* =========================================================
   DONNÉES DE TEST
========================================================= */

const MOCK_REQUEST = {
    id: 101,
    request_id: 101,
    request_number: "DEM-2026-101",
    title: "Demande de matériel informatique",
    employee_name: "Employé Test",
    requester_name: "Employé Test",
    employee_email: "employe.test@ha.com.tn",
    department: "Informatique",
    department_name: "Informatique",
    status: "EN_DEVIS",
    created_at: "2026-11-10T09:30:00.000Z",
};

function createExtractedItem(
    id,
    designation,
    quantity,
    unitPrice,
    extractionStatus = "CONFIRMED"
) {
    return {
        id,
        extracted_item_id: id,
        designation,
        description: designation,
        quantity,
        requested_quantity: quantity,
        unit: "Pièce",
        unit_price: unitPrice,
        unit_price_ht: unitPrice,
        unit_price_ttc: unitPrice,
        total_price: quantity * unitPrice,
        total: quantity * unitPrice,
        line_total_ttc: quantity * unitPrice,
        extraction_status: extractionStatus,
        matching_status: "CONFIRMED",
        confidence: 0.98,
    };
}

const MOCK_QUOTES = [
    {
        id: 201,
        quote_id: 201,
        request_id: 101,
        request_number: "DEM-2026-101",
        request: MOCK_REQUEST,
        supplier_id: 301,
        supplier: {
            id: 301,
            supplier_id: 301,
            name: "Best Buy",
            company_name: "Best Buy",
            email: "contact@bestbuy.tn",
        },
        supplier_name: "Best Buy",
        supplier_email: "contact@bestbuy.tn",
        status: "RECU",
        quote_status: "RECU",
        handling_status: "NON_TRAITE",
        total_amount: 2500,
        total_ttc: 2500,
        currency: "TND",
        attachments: [
            {
                id: 501,
                attachment_id: 501,
                filename: "devis_bestbuy.pdf",
                original_filename: "devis_bestbuy.pdf",
                name: "devis_bestbuy.pdf",
                file_name: "devis_bestbuy.pdf",
                mime_type: "application/pdf",
                content_type: "application/pdf",
            },
            {
                id: 502,
                attachment_id: 502,
                filename: "catalogue_bestbuy.pdf",
                original_filename: "catalogue_bestbuy.pdf",
                name: "catalogue_bestbuy.pdf",
                file_name: "catalogue_bestbuy.pdf",
                mime_type: "application/pdf",
                content_type: "application/pdf",
            },
        ],
        extracted_items: [
            createExtractedItem(
                1001,
                "Ordinateur portable",
                2,
                1000
            ),
            createExtractedItem(
                1002,
                "Souris sans fil",
                5,
                100
            ),
            createExtractedItem(
                1003,
                "Écran 24 pouces",
                2,
                150,
                "NEEDS_REVIEW"
            ),
        ],
    },
    {
        id: 202,
        quote_id: 202,
        request_id: 101,
        request_number: "DEM-2026-101",
        request: MOCK_REQUEST,
        supplier_id: 302,
        supplier: {
            id: 302,
            supplier_id: 302,
            name: "Mytek",
            company_name: "Mytek",
            email: "contact@mytek.tn",
        },
        supplier_name: "Mytek",
        supplier_email: "contact@mytek.tn",
        status: "RECU",
        quote_status: "RECU",
        handling_status: "NON_TRAITE",
        total_amount: 1800,
        total_ttc: 1800,
        currency: "TND",
        attachments: [
            {
                id: 503,
                attachment_id: 503,
                filename: "devis_mytek.pdf",
                original_filename: "devis_mytek.pdf",
                name: "devis_mytek.pdf",
                file_name: "devis_mytek.pdf",
                mime_type: "application/pdf",
                content_type: "application/pdf",
            },
        ],
        extracted_items: [
            createExtractedItem(
                2001,
                "Clavier professionnel",
                3,
                200
            ),
            createExtractedItem(
                2002,
                "Station d'accueil",
                2,
                600
            ),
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
    await expect(page.locator(".sidebar__logout")).toBeVisible();

    await page.goto(`${BASE_URL}/manager/quotes`);

    await expect(page).toHaveURL(/\/manager\/quotes$/);
    await expect(
        page.getByRole("heading", {
            name: "Devis fournisseurs",
        })
    ).toBeVisible();
}

/* =========================================================
   MOCK API
========================================================= */

async function mockManagerQuotesApi(page) {
    const tracker = {
        getQuotes: 0,
        getRequestQuotes: 0,
        saveSelections: 0,
        getAttachments: 0,
        lastGetUrl: null,
        lastSelectionUrl: null,
        lastSelectionBody: null,
        options: {
            emptyList: false,
            failGet: false,
            failDetails: false,
            failSave: false,
            failAttachment: false,
            lockedQuote: false,
        },
    };

    await page.route(MANAGER_API, async (route) => {
        const apiRequest = route.request();
        const url = new URL(apiRequest.url());
        const pathname = url.pathname;
        const method = apiRequest.method();

        /* GET /api/manager/quotes */

        if (
            method === "GET" &&
            /\/api\/manager\/quotes\/?$/.test(pathname)
        ) {
            tracker.getQuotes += 1;
            tracker.lastGetUrl = apiRequest.url();

            if (tracker.options.failGet) {
                await route.fulfill({
                    status: 500,
                    contentType: "application/json",
                    body: JSON.stringify({
                        success: false,
                        message: "Erreur serveur de test.",
                    }),
                });
                return;
            }

            const quotes = tracker.options.emptyList
                ? []
                : MOCK_QUOTES;

            await route.fulfill({
                status: 200,
                contentType: "application/json",
                body: JSON.stringify({
                    success: true,
                    data: quotes,
                }),
            });
            return;
        }

        /* GET /api/manager/requests/:id/quotes */

        const requestQuotesMatch = pathname.match(
            /\/manager\/requests\/(\d+)\/quotes$/
        );

        if (method === "GET" && requestQuotesMatch) {
            tracker.getRequestQuotes += 1;

            if (tracker.options.failDetails) {
                await route.fulfill({
                    status: 500,
                    contentType: "application/json",
                    body: JSON.stringify({
                        success: false,
                        message: "Impossible de charger les devis.",
                    }),
                });
                return;
            }

            const detailQuotes = tracker.options.lockedQuote
                ? MOCK_QUOTES.map((quote) => ({
                      ...quote,
                      handling_status: "PRISE_EN_CHARGE",
                  }))
                : MOCK_QUOTES;

            await route.fulfill({
                status: 200,
                contentType: "application/json",
                body: JSON.stringify({
                    success: true,
                    data: {
                        request: MOCK_REQUEST,
                        quotes: detailQuotes,
                        statistics: {},
                    },
                }),
            });
            return;
        }

        /* PATCH /api/manager/quotes/:id/selection */

        const selectionMatch = pathname.match(
            /\/manager\/quotes\/(\d+)\/selection$/
        );

        if (method === "PATCH" && selectionMatch) {
            tracker.saveSelections += 1;
            tracker.lastSelectionUrl = apiRequest.url();

            try {
                tracker.lastSelectionBody = apiRequest.postDataJSON();
            } catch {
                tracker.lastSelectionBody = null;
            }

            if (tracker.options.failSave) {
                await route.fulfill({
                    status: 500,
                    contentType: "application/json",
                    body: JSON.stringify({
                        success: false,
                        message: "Erreur lors de l'enregistrement.",
                    }),
                });
                return;
            }

            await route.fulfill({
                status: 200,
                contentType: "application/json",
                body: JSON.stringify({
                    success: true,
                    message: "Sélections enregistrées.",
                }),
            });
            return;
        }

        /* GET /api/manager/quotes/attachments/:id */

        const attachmentMatch = pathname.match(
            /\/manager\/quotes\/attachments\/(\d+)$/
        );

        if (method === "GET" && attachmentMatch) {
            tracker.getAttachments += 1;

            if (tracker.options.failAttachment) {
                await route.fulfill({
                    status: 404,
                    contentType: "application/json",
                    body: JSON.stringify({
                        success: false,
                        message: "Pièce jointe introuvable.",
                    }),
                });
                return;
            }

            await route.fulfill({
                status: 200,
                contentType: "application/pdf",
                headers: {
                    "Content-Disposition":
                        'inline; filename="devis_bestbuy.pdf"',
                },
                body: Buffer.from(
                    "%PDF-1.4\n%Test PDF document\n%%EOF"
                ),
            });
            return;
        }

        await route.continue();
    });

    return tracker;
}

/* =========================================================
   HELPERS
========================================================= */

function getRequestCard(page) {
    return page.locator(".mq-request-card").filter({
        hasText: /(?:DEM-2026-101|DEMANDE\s*#101)/,
    });
}

async function openRequestDetails(page) {
    const card = getRequestCard(page);

    await expect(card).toBeVisible();

    await card.getByRole("button", {
        name: "Consulter",
    }).click();

    await expect(
        page.locator("#mq-detail-title")
    ).toBeVisible();

    await expect(
        page.locator("#mq-detail-title")
    ).toHaveText("Demande de matériel informatique");

    await expect(
        page.getByText("Chargement de tous les devis et articles...")
    ).toHaveCount(0);
}

async function openTab(page, name) {
    const dialog = page.getByRole("dialog", {
        name: "Demande de matériel informatique",
    });

    await dialog.getByRole("button", {
        name: new RegExp(`^${name}`),
    }).click();
}

function getDetailDialog(page) {
    return page.getByRole("dialog", {
        name: "Demande de matériel informatique",
    });
}

function getSelectionCheckbox(page, designation) {
    return getDetailDialog(page).getByRole("checkbox", {
        name: `Sélectionner ${designation}`,
    });
}

async function selectArticle(page, designation) {
    const checkbox = getSelectionCheckbox(page, designation);

    await expect(checkbox).toBeVisible();
    await expect(checkbox).toBeEnabled();

    await checkbox.check();

    await expect(checkbox).toBeChecked();
}

async function refreshQuotes(page) {
    await page.getByRole("button", {
        name: "Actualiser",
    }).click();
}

/* =========================================================
   TESTS
========================================================= */

test.describe("Manager - Devis fournisseurs", () => {
    let apiTracker;

    test.beforeEach(async ({ page }) => {
        apiTracker = await mockManagerQuotesApi(page);
        await loginAsManager(page);
    });

    /* 1. AFFICHAGE */

    test("Afficher la page des devis fournisseurs", async ({ page }) => {
        await expect(
            page.getByRole("heading", {
                name: "Devis fournisseurs",
            })
        ).toBeVisible();

        await expect(
            page.getByRole("button", {
                name: "Actualiser",
            })
        ).toBeVisible();

        await expect(getRequestCard(page)).toBeVisible();
    });


test("Afficher les cartes statistiques", async ({ page }) => {
    await expect(
        page.locator(".mq-stat-label").filter({
            hasText: /^Total des devis$/,
        })
    ).toBeVisible();

    await expect(
        page.locator(".mq-stat-label").filter({
            hasText: /^Devis reçus$/,
        })
    ).toBeVisible();

    // Vérifier les autres statistiques
    // en ciblant également leurs éléments spécifiques.
});



test("Afficher les informations de la demande dans sa carte", async ({ page }) => {
    const card = getRequestCard(page);

    await expect(card).toBeVisible();

    await expect(card).toContainText("DEM-2026-101");
    await expect(card).toContainText("Demande de matériel informatique");

    await expect(card).toContainText("2 fournisseur(s)");
    await expect(card).toContainText("2 devis");
    await expect(card).toContainText("4 300,000 TND");
    await expect(card).toContainText("2 devis associés");
    await expect(card).toContainText("3 pièce(s) jointe(s)");

    // Les noms des fournisseurs sont vérifiés
    // dans la fenêtre des détails, pas dans la carte.
});


    /* 2. RECHERCHE */


test("Afficher le champ de recherche", async ({ page }) => {
    await expect(
        page.getByRole("searchbox", {
            name: "Rechercher une demande",
        })
    ).toBeVisible();
});


    test("Rechercher une demande par identifiant", async ({ page }) => {
        const searchInput = page.getByRole("searchbox", {
            name: "Rechercher une demande",
        });

        await searchInput.fill("101");
        await expect(getRequestCard(page)).toBeVisible();
    });

    test("Rechercher une demande par fournisseur", async ({ page }) => {
        const searchInput = page.getByRole("searchbox", {
            name: "Rechercher une demande",
        });

        await searchInput.fill("Best Buy");
        await expect(getRequestCard(page)).toBeVisible();
    });

    test("Afficher un résultat vide lorsque la recherche ne correspond à aucune demande", async ({ page }) => {
        await page.getByRole("searchbox", {
            name: "Rechercher une demande",
        }).fill("DEMANDE_INEXISTANTE_999");

        await expect(
            page.getByText("Aucune demande trouvée", {
                exact: true,
            })
        ).toBeVisible();

        await expect(
            page.locator(".mq-request-card")
        ).toHaveCount(0);
    });

    /* 3. FILTRE PAR STATUT */

    test("Afficher le filtre par statut", async ({ page }) => {
        await expect(
            page.getByRole("combobox", {
                name: "Filtrer par statut",
            })
        ).toBeVisible();
    });

    test("Filtrer les devis par statut", async ({ page }) => {
        const statusFilter = page.getByRole("combobox", {
            name: "Filtrer par statut",
        });

        await statusFilter.selectOption("RECU");
        await expect(getRequestCard(page)).toBeVisible();

        await statusFilter.selectOption("EN_DEVIS");

        await expect(
            page.getByText("Aucune demande trouvée", {
                exact: true,
            })
        ).toBeVisible();
    });

    /* 4. ACTUALISATION */

    test("Actualiser la liste des devis", async ({ page }) => {
        const initialCount = apiTracker.getQuotes;

        await refreshQuotes(page);

        await expect
            .poll(() => apiTracker.getQuotes)
            .toBeGreaterThan(initialCount);

        await expect(getRequestCard(page)).toBeVisible();
    });

    /* 5. ÉTATS VIDES ET ERREURS */

    test("Afficher un message lorsque la liste des devis est vide", async ({ page }) => {
        apiTracker.options.emptyList = true;

        await refreshQuotes(page);

        await expect(
            page.getByText("Aucune demande trouvée", {
                exact: true,
            })
        ).toBeVisible();

        await expect(
            page.locator(".mq-request-card")
        ).toHaveCount(0);
    });

    test("Afficher un message lorsque le serveur renvoie une erreur", async ({ page }) => {
        apiTracker.options.failGet = true;

        await refreshQuotes(page);

        await expect(
            page.getByRole("alert")
        ).toContainText("Erreur serveur de test.");
    });

    /* 6. DÉTAILS DE LA DEMANDE */

    test("Ouvrir les détails d'une demande", async ({ page }) => {
        await openRequestDetails(page);

        await expect(
            getDetailDialog(page).getByText(
                "DEMANDE #101",
                { exact: true }
            )
        ).toBeVisible();

        expect(apiTracker.getRequestQuotes).toBeGreaterThan(0);
    });

    test("Afficher les informations récapitulatives des devis", async ({ page }) => {
        await openRequestDetails(page);

        const dialog = getDetailDialog(page);

        await expect(
            dialog.getByText("Nombre de devis", {
                exact: true,
            })
        ).toBeVisible();

        await expect(
            dialog.getByText("Fournisseurs", {
                exact: true,
            })
        ).toBeVisible();

        await expect(
            dialog.getByText("Articles extraits", {
                exact: true,
            })
        ).toBeVisible();

        await expect(
            dialog.getByText("Pièces jointes", {
                exact: true,
            })
        ).toBeVisible();
    });

    test("Fermer la fenêtre des détails", async ({ page }) => {
        await openRequestDetails(page);

        await getDetailDialog(page)
            .getByRole("button", {
                name: "Fermer",
            })
            .last()
            .click();

        await expect(
            page.getByRole("dialog", {
                name: "Demande de matériel informatique",
            })
        ).toHaveCount(0);
    });

    /* 7. ARTICLES EXTRAITS */

    test("Afficher les articles extraits", async ({ page }) => {
        await openRequestDetails(page);
        await openTab(page, "Articles");

        const table = getDetailDialog(page).locator(".mq-items-table");

        await expect(table).toBeVisible();
        await expect(table).toContainText("Ordinateur portable");
        await expect(table).toContainText("Souris sans fil");
    });

    test("Afficher les articles des différents fournisseurs", async ({ page }) => {
        await openRequestDetails(page);
        await openTab(page, "Articles");

        const table = getDetailDialog(page).locator(".mq-items-table");

        await expect(table).toContainText("Ordinateur portable");
        await expect(table).toContainText("Clavier professionnel");
        await expect(table).toContainText("Station d'accueil");
    });

    test("Trier les désignations des articles", async ({ page }) => {
        await openRequestDetails(page);
        await openTab(page, "Articles");

        const sortButton = getDetailDialog(page).getByRole(
            "button",
            {
                name: /Tri actuel/,
            }
        );

        await expect(sortButton).toBeVisible();

        const initialLabel = await sortButton.getAttribute("aria-label");

        await sortButton.click();

        await expect
            .poll(() => sortButton.getAttribute("aria-label"))
            .not.toBe(initialLabel);
    });

    /* 8. SÉLECTION DES ARTICLES */

    test("Afficher la case de sélection d'un article confirmé", async ({ page }) => {
        await openRequestDetails(page);
        await openTab(page, "Articles");

        const checkbox = getSelectionCheckbox(
            page,
            "Ordinateur portable"
        );

        await expect(checkbox).toBeVisible();
        await expect(checkbox).toBeEnabled();
    });

    test("Ne pas autoriser la sélection d'un article non confirmé", async ({ page }) => {
        await openRequestDetails(page);
        await openTab(page, "Articles");

        const checkbox = getSelectionCheckbox(
            page,
            "Écran 24 pouces"
        );

        await expect(checkbox).toBeDisabled();
    });

    test("Sélectionner un article confirmé", async ({ page }) => {
        await openRequestDetails(page);
        await openTab(page, "Articles");

        await selectArticle(page, "Ordinateur portable");

        await expect(
            getDetailDialog(page).locator(
                ".mq-quantity-control input"
            )
        ).toBeVisible();
    });

    test("Modifier la quantité d'un article sélectionné", async ({ page }) => {
        await openRequestDetails(page);
        await openTab(page, "Articles");

        await selectArticle(page, "Ordinateur portable");

        const quantityInput = getDetailDialog(page).locator(
            ".mq-quantity-control input"
        ).first();

        await quantityInput.fill("4");
        await expect(quantityInput).toHaveValue("4");
    });

    test("Limiter une quantité à la valeur maximale autorisée", async ({ page }) => {
        await openRequestDetails(page);
        await openTab(page, "Articles");

        await selectArticle(page, "Ordinateur portable");

        const quantityInput = getDetailDialog(page).locator(
            ".mq-quantity-control input"
        ).first();

        await quantityInput.fill("10001");
        await expect(quantityInput).toHaveValue("10000");
    });

    /* 9. ENREGISTREMENT DES SÉLECTIONS */

    test("Afficher le bouton d'enregistrement après une sélection", async ({ page }) => {
        await openRequestDetails(page);
        await openTab(page, "Articles");

        await selectArticle(page, "Ordinateur portable");

        await expect(
            getDetailDialog(page).getByRole("button", {
                name: "Enregistrer les sélections",
            })
        ).toBeVisible();
    });

    test("Enregistrer les sélections des articles", async ({ page }) => {
        await openRequestDetails(page);
        await openTab(page, "Articles");

        await selectArticle(page, "Ordinateur portable");
        await selectArticle(page, "Souris sans fil");

        await getDetailDialog(page).getByRole("button", {
            name: "Enregistrer les sélections",
        }).click();

        await expect
            .poll(() => apiTracker.saveSelections)
            .toBeGreaterThan(0);

        expect(apiTracker.lastSelectionBody).toHaveProperty("items");
        expect(apiTracker.lastSelectionBody.items.length).toBeGreaterThan(0);
    });

    test("Envoyer les identifiants et quantités des articles sélectionnés", async ({ page }) => {
        await openRequestDetails(page);
        await openTab(page, "Articles");

        await selectArticle(page, "Ordinateur portable");

        await getDetailDialog(page).getByRole("button", {
            name: "Enregistrer les sélections",
        }).click();

        await expect
            .poll(() => apiTracker.saveSelections)
            .toBeGreaterThan(0);

        const body = apiTracker.lastSelectionBody;

        expect(body).not.toBeNull();

        expect(body.items).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    extracted_item_id: 1001,
                    quantity: 2,
                }),
            ])
        );
    });

    /* 10. FOURNISSEURS */


test("Afficher l'onglet des fournisseurs", async ({ page }) => {
    await loginAsManager(page);
    await mockManagerQuotesApi(page);
    await openRequestDetails(page);

    await openTab(page, "Fournisseurs");

    const dialog = getDetailDialog(page);
    const providers = dialog.locator(".mq-provider-card");

    await expect(providers).toHaveCount(2);

    const bestBuyCard = providers.filter({ hasText: "Best Buy" });
    const mytekCard = providers.filter({ hasText: "Mytek" });

    await expect(bestBuyCard).toHaveCount(1);
    await expect(bestBuyCard).toContainText("Best Buy");

    await expect(mytekCard).toHaveCount(1);
    await expect(mytekCard).toContainText("Mytek");
});


    test("Replier les informations d'un fournisseur", async ({ page }) => {
        await openRequestDetails(page);
        await openTab(page, "Fournisseurs");

        const provider = getDetailDialog(page)
            .locator(".mq-provider-card")
            .filter({
                hasText: "Best Buy",
            });

        const toggleButton = provider.locator(".mq-provider-heading");

        await expect(toggleButton).toHaveAttribute(
            "aria-expanded",
            "true"
        );

        await toggleButton.click();

        await expect(toggleButton).toHaveAttribute(
            "aria-expanded",
            "false"
        );
    });

    test("Replier puis déplier les informations d'un fournisseur", async ({ page }) => {
        await openRequestDetails(page);
        await openTab(page, "Fournisseurs");

        const provider = getDetailDialog(page)
            .locator(".mq-provider-card")
            .filter({
                hasText: "Mytek",
            });

        const toggleButton = provider.locator(".mq-provider-heading");

        await toggleButton.click();

        await expect(toggleButton).toHaveAttribute(
            "aria-expanded",
            "false"
        );

        await toggleButton.click();

        await expect(toggleButton).toHaveAttribute(
            "aria-expanded",
            "true"
        );
    });

    /* 11. PIÈCES JOINTES */

    test("Afficher l'onglet des pièces jointes", async ({ page }) => {
        await openRequestDetails(page);
        await openTab(page, "Pièces jointes");

        const attachments = getDetailDialog(page).locator(
            ".mq-attachments-list"
        );

        await expect(attachments).toBeVisible();
        await expect(attachments).toContainText("devis_bestbuy.pdf");
    });

    test("Ouvrir l'aperçu d'une pièce jointe PDF", async ({ page }) => {
        await openRequestDetails(page);
        await openTab(page, "Pièces jointes");

        await getDetailDialog(page).getByRole("button", {
            name: "Ouvrir",
        }).first().click();

        const preview = page.getByRole("dialog", {
            name: "Aperçu de la pièce jointe",
        });

        await expect(preview).toBeVisible();

        await expect(
            preview.getByTitle("devis_bestbuy.pdf")
        ).toBeVisible();

        await expect
            .poll(() => apiTracker.getAttachments)
            .toBeGreaterThan(0);
    });

    test("Fermer l'aperçu d'une pièce jointe", async ({ page }) => {
        await openRequestDetails(page);
        await openTab(page, "Pièces jointes");

        await getDetailDialog(page).getByRole("button", {
            name: "Ouvrir",
        }).first().click();

        const preview = page.getByRole("dialog", {
            name: "Aperçu de la pièce jointe",
        });

        await expect(preview).toBeVisible();

        await preview.getByRole("button", {
            name: "Fermer l'aperçu",
        }).click();

        await expect(preview).toHaveCount(0);
    });

    test("Afficher le bouton de téléchargement d'une pièce jointe", async ({ page }) => {
        await openRequestDetails(page);
        await openTab(page, "Pièces jointes");

        await getDetailDialog(page).getByRole("button", {
            name: "Ouvrir",
        }).first().click();

        const preview = page.getByRole("dialog", {
            name: "Aperçu de la pièce jointe",
        });

        await expect(
            preview.getByRole("button", {
                name: "Télécharger",
            })
        ).toBeVisible();
    });

    test("Télécharger une pièce jointe", async ({ page }) => {
        await openRequestDetails(page);
        await openTab(page, "Pièces jointes");

        await getDetailDialog(page).getByRole("button", {
            name: "Ouvrir",
        }).first().click();

        const preview = page.getByRole("dialog", {
            name: "Aperçu de la pièce jointe",
        });

        await expect(preview).toBeVisible();

        const downloadPromise = page.waitForEvent("download");

        await preview.getByRole("button", {
            name: "Télécharger",
        }).click();

        const download = await downloadPromise;

        expect(download.suggestedFilename()).toBe(
            "devis_bestbuy.pdf"
        );
    });

    /* 12. VERROUILLAGE */

    test("Désactiver la sélection des articles d'un devis pris en charge", async ({ page }) => {
        apiTracker.options.lockedQuote = true;

        await openRequestDetails(page);
        await openTab(page, "Articles");

        const checkbox = getSelectionCheckbox(
            page,
            "Ordinateur portable"
        );

        await expect(checkbox).toBeDisabled();
    });

    /* 13. ERREURS DES DÉTAILS ET ENREGISTREMENT */

    test("Afficher une erreur lorsque le chargement des détails échoue", async ({ page }) => {
        apiTracker.options.failDetails = true;

        await getRequestCard(page).getByRole("button", {
            name: "Consulter",
        }).click();

        await expect(
            getDetailDialog(page).getByRole("alert")
        ).toContainText(
            "Impossible de charger les devis."
        );
    });

    test("Afficher une erreur lorsque l'enregistrement des sélections échoue", async ({ page }) => {
        apiTracker.options.failSave = true;

        await openRequestDetails(page);
        await openTab(page, "Articles");

        await selectArticle(page, "Ordinateur portable");

        await getDetailDialog(page).getByRole("button", {
            name: "Enregistrer les sélections",
        }).click();

        await expect
            .poll(() => apiTracker.saveSelections)
            .toBeGreaterThan(0);

        await expect(
            getDetailDialog(page).getByRole("alert")
        ).toContainText(
            "Erreur lors de l'enregistrement."
        );
    });
});
