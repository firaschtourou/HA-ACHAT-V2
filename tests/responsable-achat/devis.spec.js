
const { test, expect } = require("@playwright/test");

/* =========================================================
   CONFIGURATION
========================================================= */

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";

const ACHAT_EMAIL = process.env.ACHAT_EMAIL;
const ACHAT_PASSWORD = process.env.ACHAT_PASSWORD;

/* =========================================================
   DONNÉES DE TEST
========================================================= */

function createRequestRows(count = 1) {
    const rows = [];

    for (let i = 1; i <= count; i++) {
        const supplierStatus =
            i % 2 === 0 ? "EN_ATTENTE" : "DEVIS_RECU";

        rows.push({
            request_id: i,
            request_number: `DA-TEST-${String(i).padStart(3, "0")}`,
            request_title: `Demande informatique ${i}`,
            request_status: "EN_DEVIS",
            request_created_at: "2026-11-10T09:00:00.000Z",

            department_name: "Informatique",
            requester_first_name: "Ahmed",
            requester_last_name: "Ben Ali",

            consultation_id: 100 + i,
            consultation_number: `CONS-TEST-${String(i).padStart(3, "0")}`,
            consultation_status: "EN_COURS",
            consultation_created_at: "2026-11-11T10:00:00.000Z",

            consultation_supplier_id: 200 + i,
            supplier_id: 300 + i,
            supplier_name:
                i === 1 ? "Alpha Fournitures" : `Fournisseur Test ${i}`,
            email_to: `supplier${i}@example.com`,

            response_status: supplierStatus,
            email_status: "ENVOYE",
            email_sent_at: "2026-11-12T10:00:00.000Z",

            quote_id: i === 1 ? 500 : null,
            quote_number: i === 1 ? "DEV-TEST-001" : null,
            quote_status: i === 1 ? "RECU" : null,
            quote_received_at:
                i === 1 ? "2026-11-13T11:00:00.000Z" : null,

            quote_attachments:
                i === 1
                    ? JSON.stringify([
                          {
                              id: 1,
                              original_filename: "devis-test.pdf",
                              size_bytes: 204800,
                              created_at: "2026-11-13T11:00:00.000Z",
                          },
                      ])
                    : JSON.stringify([]),
        });
    }

    return rows;
}

const extractionFixture = [
    {
        extraction_id: 900,
        attachment_id: 1,
        original_filename: "devis-test.pdf",
        status: "NEEDS_REVIEW",
        updated_at: "2026-11-13T11:00:00.000Z",

        extracted_data: {
            supplier_name: "Alpha Fournitures",
            quote_date: "2026-11-12",
            totals: {
                total_ttc: 119,
            },
            warnings: [],
        },

        supplier_name: "Alpha Fournitures",
        quote_date: "2026-11-12",
        total_ttc: 119,

        items: [
            {
                id: 1,
                supplier_reference: "PC-001",
                designation: "Ordinateur portable",
                quantity: 1,
                unit_price_ht: 100,
                unit_price_ttc: 119,
                tax_rate: 19,
                line_total_ht: 100,
                line_total_ttc: 119,
            },
        ],
    },
];

/* =========================================================
   AUTHENTIFICATION
========================================================= */

async function loginAsPurchaseManager(page) {
    if (!ACHAT_EMAIL || !ACHAT_PASSWORD) {
        throw new Error(
            "ACHAT_EMAIL ou ACHAT_PASSWORD absent du fichier .env.test"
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

    await expect(page.locator(".sidebar__logout")).toBeVisible({
        timeout: 15000,
    });

    await expect
        .poll(
            () =>
                page.evaluate(() =>
                    localStorage.getItem("ha_it_access_token")
                ),
            { timeout: 15000 }
        )
        .toBeTruthy();
}

/* =========================================================
   MOCK API
========================================================= */

async function mockRequests(page, rows = createRequestRows(1)) {
    await page.route(
        "**/api/responsable-achat/quotes/requests**",
        async (route) => {
            await route.fulfill({
                status: 200,
                contentType: "application/json",
                body: JSON.stringify({
                    success: true,
                    count: rows.length,
                    data: rows,
                }),
            });
        }
    );
}

async function mockExtractions(
    page,
    extractions = extractionFixture
) {
    await page.route(
        "**/api/responsable-achat/quotes/500/extractions**",
        async (route) => {
            await route.fulfill({
                status: 200,
                contentType: "application/json",
                body: JSON.stringify({
                    success: true,
                    count: extractions.length,
                    data: extractions,
                }),
            });
        }
    );
}

async function openDevisPage(page, rows = createRequestRows(1)) {
    await mockRequests(page, rows);

    await page.goto(`${BASE_URL}/purchase/quotes`);

    await expect(
        page.getByRole("heading", {
            name: "Gestion des devis",
        })
    ).toBeVisible();

    await expect(page.locator(".quote-loading")).toHaveCount(0);
}

async function openFirstSupplier(page) {
    const requestCard = page.locator(".quote-request").first();

    await requestCard.locator(".quote-request-summary").click();

    const supplierCard = requestCard.locator(".quote-supplier").first();

    await supplierCard.locator(".quote-supplier-summary").click();

    await expect(
        supplierCard.locator(".quote-supplier-details")
    ).toBeVisible();

    return { requestCard, supplierCard };
}

async function openExtraction(page) {
    await mockExtractions(page);

    const { supplierCard } = await openFirstSupplier(page);

    await supplierCard.getByRole("button", {
        name: /Vérification IA/,
    }).click();

    await expect(
        supplierCard.locator(".quote-extraction")
    ).toBeVisible();

    return supplierCard;
}

/* =========================================================
   TESTS
========================================================= */

test.describe("Responsable Achat - Gestion des devis", () => {
    test.beforeEach(async ({ page }) => {
        await loginAsPurchaseManager(page);
    });

    /* -----------------------------------------------------
       1. ACCÈS À LA PAGE
    ----------------------------------------------------- */

    test("Afficher la page Gestion des devis", async ({ page }) => {
        await openDevisPage(page);

        await expect(page).toHaveURL(/\/purchase\/quotes$/);

        await expect(
            page.getByRole("heading", {
                name: "Gestion des devis",
            })
        ).toBeVisible();

        await expect(
            page.getByRole("heading", {
                name: "Demandes de devis",
            })
        ).toBeVisible();
    });

    /* -----------------------------------------------------
       2. STATISTIQUES
    ----------------------------------------------------- */

    test("Afficher les statistiques des devis", async ({ page }) => {
        await openDevisPage(page);

        const overview = page.locator(".quote-overview");

        await expect(overview).toBeVisible();
        await expect(
            overview.locator(".quote-overview-item")
        ).toHaveCount(4);

        await expect(overview).toContainText("Demandes");
        await expect(overview).toContainText("Fournisseurs");
        await expect(overview).toContainText("Devis reçus");
        await expect(overview).toContainText("Documents");
    });

    /* -----------------------------------------------------
       3. AFFICHAGE DES DEMANDES
    ----------------------------------------------------- */

    test("Afficher les demandes de devis reçues depuis l'API", async ({
        page,
    }) => {
        await openDevisPage(page);

        const requests = page.locator(".quote-request");

        await expect(requests).toHaveCount(1);

        const firstRequest = requests.first();

        await expect(firstRequest).toContainText("DA-TEST-001");
        await expect(firstRequest).toContainText(
            "Demande informatique 1"
        );
        await expect(firstRequest).toContainText("Ahmed Ben Ali");
        await expect(firstRequest).toContainText("Informatique");
    });

    /* -----------------------------------------------------
       4. DÉPLIAGE D'UNE DEMANDE
    ----------------------------------------------------- */

    test("Déplier et replier une demande d'achat", async ({ page }) => {
        await openDevisPage(page);

        const requestCard = page.locator(".quote-request").first();
        const requestButton = requestCard.locator(
            ".quote-request-summary"
        );

        await expect(requestButton).toHaveAttribute(
            "aria-expanded",
            "false"
        );

        await requestButton.click();

        await expect(requestButton).toHaveAttribute(
            "aria-expanded",
            "true"
        );

        await expect(
            requestCard.locator(".quote-request-content")
        ).toBeVisible();

        await expect(requestCard).toContainText("CONS-TEST-001");

        await requestButton.click();

        await expect(requestButton).toHaveAttribute(
            "aria-expanded",
            "false"
        );

        await expect(
            requestCard.locator(".quote-request-content")
        ).toHaveCount(0);
    });

    /* -----------------------------------------------------
       5. DÉPLIAGE D'UN FOURNISSEUR
    ----------------------------------------------------- */

    test("Afficher les informations détaillées d'un fournisseur", async ({
        page,
    }) => {
        await openDevisPage(page);

        const { supplierCard } = await openFirstSupplier(page);

        await expect(supplierCard).toContainText("Alpha Fournitures");
        await expect(supplierCard).toContainText(
            "supplier1@example.com"
        );
        await expect(supplierCard).toContainText("DEV-TEST-001");
        await expect(supplierCard).toContainText(
            "Documents enregistrés"
        );
        await expect(supplierCard).toContainText("devis-test.pdf");
    });

    /* -----------------------------------------------------
       6. RECHERCHE PAR NUMÉRO
    ----------------------------------------------------- */

    test("Rechercher une demande par son numéro", async ({ page }) => {
        await openDevisPage(page, createRequestRows(3));

        const searchInput = page.locator(".quote-search input");

        await expect(searchInput).toBeVisible();
        await searchInput.fill("DA-TEST-002");

        const requests = page.locator(".quote-request");

        await expect(requests).toHaveCount(1);
        await expect(requests.first()).toContainText("DA-TEST-002");
        await expect(requests.first()).not.toContainText("DA-TEST-001");
    });

    /* -----------------------------------------------------
       7. RECHERCHE PAR FOURNISSEUR
    ----------------------------------------------------- */

    test("Rechercher une demande par le nom du fournisseur", async ({ page }) => {
    await openDevisPage(page);

    const searchInput = page.locator(".quote-search input");

    await searchInput.fill("Alpha Fournitures");

    const requests = page.locator(".quote-request");

    // Vérifier que la recherche retourne une seule demande
    await expect(requests).toHaveCount(1);

    // Déplier la demande pour afficher ses fournisseurs
    const requestCard = requests.first();

    await requestCard
        .locator(".quote-request-summary")
        .click();

    // Vérifier que le fournisseur recherché est affiché
    const supplierCard = requestCard
        .locator(".quote-supplier")
        .first();

    await expect(supplierCard).toBeVisible();
    await expect(supplierCard).toContainText("Alpha Fournitures");
});

    /* -----------------------------------------------------
       8. FILTRE PAR STATUT
    ----------------------------------------------------- */

    test("Filtrer les demandes avec le statut Devis reçu", async ({
        page,
    }) => {
        await openDevisPage(page, createRequestRows(4));

        await page
            .locator(".quote-filter-select select")
            .selectOption("DEVIS_RECU");

        const requests = page.locator(".quote-request");

        await expect(requests).toHaveCount(2);

        await expect(requests.nth(0)).toContainText("DA-TEST-001");
        await expect(requests.nth(1)).toContainText("DA-TEST-003");

        await expect(requests.nth(0)).not.toContainText("DA-TEST-002");
        await expect(requests.nth(1)).not.toContainText("DA-TEST-004");
    });

    /* -----------------------------------------------------
       9. RÉINITIALISATION DES FILTRES
    ----------------------------------------------------- */

    test("Réinitialiser la recherche et les filtres", async ({ page }) => {
        await openDevisPage(page, createRequestRows(4));

        const searchInput = page.locator(".quote-search input");

        await expect(searchInput).toBeVisible();

        await searchInput.fill("DA-TEST-001");

        await expect(page.locator(".quote-request")).toHaveCount(1);
        await expect(page.locator(".quote-reset")).toBeVisible();

        await page.locator(".quote-reset").click();

        await expect(searchInput).toHaveValue("");
        await expect(page.locator(".quote-request")).toHaveCount(4);
    });

    /* -----------------------------------------------------
       10. PAGINATION
    ----------------------------------------------------- */

    test("Afficher les demandes avec la pagination", async ({ page }) => {
        await openDevisPage(page, createRequestRows(12));

        let requests = page.locator(".quote-request");

        await expect(requests).toHaveCount(10);
        await expect(page.locator(".quote-pagination")).toBeVisible();

        await page.getByRole("button", {
            name: "Page suivante",
        }).click();

        requests = page.locator(".quote-request");

        await expect(requests).toHaveCount(2);
        await expect(requests.nth(0)).toContainText("DA-TEST-011");
        await expect(requests.nth(1)).toContainText("DA-TEST-012");

        await page.getByRole("button", {
            name: "Page précédente",
        }).click();

        requests = page.locator(".quote-request");

        await expect(requests).toHaveCount(10);
        await expect(requests.first()).toContainText("DA-TEST-001");
    });

    /* -----------------------------------------------------
       11. AUCUNE DEMANDE
    ----------------------------------------------------- */

    test("Afficher le message lorsqu'aucune demande n'est disponible", async ({
        page,
    }) => {
        await openDevisPage(page, []);

        await expect(page.locator(".quote-request")).toHaveCount(0);
        await expect(page.locator(".quote-empty")).toBeVisible();
    });

    /* -----------------------------------------------------
       12. ERREUR API
    ----------------------------------------------------- */

    test("Afficher une erreur lorsque le chargement des demandes échoue", async ({
        page,
    }) => {
        await page.route(
            "**/api/responsable-achat/quotes/requests**",
            async (route) => {
                await route.fulfill({
                    status: 500,
                    contentType: "application/json",
                    body: JSON.stringify({
                        success: false,
                        message: "Erreur serveur de test",
                    }),
                });
            }
        );

        await page.goto(`${BASE_URL}/purchase/quotes`);

        await expect(
            page.getByRole("heading", {
                name: "Gestion des devis",
            })
        ).toBeVisible();

        await expect(page.getByRole("alert")).toBeVisible();

        await expect(
            page.getByRole("button", {
                name: "Réessayer",
            })
        ).toBeVisible();
    });

    /* -----------------------------------------------------
       13. ACTUALISATION
    ----------------------------------------------------- */

    test("Actualiser les demandes de devis", async ({ page }) => {
        let callCount = 0;

        await page.route(
            "**/api/responsable-achat/quotes/requests**",
            async (route) => {
                callCount++;

                await route.fulfill({
                    status: 200,
                    contentType: "application/json",
                    body: JSON.stringify({
                        success: true,
                        count: 1,
                        data: createRequestRows(1),
                    }),
                });
            }
        );

        await page.goto(`${BASE_URL}/purchase/quotes`);

        await expect(page.locator(".quote-request")).toHaveCount(1);

        const initialCallCount = callCount;

        await page.getByRole("button", {
            name: "Actualiser",
        }).click();

        await expect
            .poll(() => callCount)
            .toBeGreaterThan(initialCallCount);

        await expect(page.locator(".quote-request")).toHaveCount(1);
    });

    /* -----------------------------------------------------
       14. VALIDATION FORMAT FICHIER
    ----------------------------------------------------- */

    test("Refuser un fichier avec une extension non autorisée", async ({
        page,
    }) => {
        await openDevisPage(page);

        const { supplierCard } = await openFirstSupplier(page);

        const fileInput = supplierCard.locator(
            'input[aria-label="Sélectionner des documents"]'
        );

        await fileInput.setInputFiles({
            name: "document.exe",
            mimeType: "application/octet-stream",
            buffer: Buffer.from("fichier de test"),
        });

        await expect(supplierCard.getByRole("alert")).toContainText(
            "Format non autorisé"
        );

        await expect(
            supplierCard.locator(".quote-selected-files")
        ).toHaveCount(0);
    });

    /* -----------------------------------------------------
       15. VALIDATION TAILLE FICHIER
    ----------------------------------------------------- */

    test("Refuser un fichier supérieur à 10 Mo", async ({ page }) => {
        await openDevisPage(page);

        const { supplierCard } = await openFirstSupplier(page);

        const fileInput = supplierCard.locator(
            'input[aria-label="Sélectionner des documents"]'
        );

        await fileInput.setInputFiles({
            name: "document.pdf",
            mimeType: "application/pdf",
            buffer: Buffer.alloc(10 * 1024 * 1024 + 1),
        });

        await expect(supplierCard.getByRole("alert")).toContainText(
            "dépasse la limite de 10 Mo"
        );

        await expect(
            supplierCard.locator(".quote-selected-files")
        ).toHaveCount(0);
    });

    /* -----------------------------------------------------
       16. SÉLECTION D'UN DOCUMENT VALIDE
    ----------------------------------------------------- */

    test("Ajouter un document PDF à la liste des fichiers à envoyer", async ({
        page,
    }) => {
        await openDevisPage(page);

        const { supplierCard } = await openFirstSupplier(page);

        const fileInput = supplierCard.locator(
            'input[aria-label="Sélectionner des documents"]'
        );

        await fileInput.setInputFiles({
            name: "nouveau-devis.pdf",
            mimeType: "application/pdf",
            buffer: Buffer.from("%PDF-1.4 test"),
        });

        const selectedFiles = supplierCard.locator(
            ".quote-selected-files"
        );

        await expect(selectedFiles).toBeVisible();
        await expect(selectedFiles).toContainText("nouveau-devis.pdf");

        await expect(
            supplierCard.getByRole("button", {
                name: "Envoyer 1 fichier",
            })
        ).toBeVisible();
    });

    /* -----------------------------------------------------
       17. RETIRER UN DOCUMENT
    ----------------------------------------------------- */

    test("Retirer un document de la liste avant son envoi", async ({
        page,
    }) => {
        await openDevisPage(page);

        const { supplierCard } = await openFirstSupplier(page);

        await supplierCard
            .locator('input[aria-label="Sélectionner des documents"]')
            .setInputFiles({
                name: "nouveau-devis.pdf",
                mimeType: "application/pdf",
                buffer: Buffer.from("%PDF-1.4 test"),
            });

        await supplierCard.getByRole("button", {
            name: "Retirer nouveau-devis.pdf",
        }).click();

        await expect(
            supplierCard.locator(".quote-selected-files")
        ).toHaveCount(0);
    });

    /* -----------------------------------------------------
       18. EXTRACTION IA
    ----------------------------------------------------- */

    test("Afficher les données d'extraction IA d'un devis", async ({
        page,
    }) => {
        await openDevisPage(page);

        const supplierCard = await openExtraction(page);
        const extraction = supplierCard.locator(".quote-extraction");

        await expect(extraction).toBeVisible();

        await expect(extraction).toContainText("Vérification requise");

        // La désignation est un champ de formulaire :
        // on vérifie sa valeur plutôt que le texte du conteneur.
        const designationInput = extraction.getByRole("textbox", {
            name: "Désignation ligne 1",
        });

        await expect(designationInput).toHaveValue(
            "Ordinateur portable"
        );

        await expect(extraction).toContainText("devis-test.pdf");
    });

    /* -----------------------------------------------------
       19. MODIFICATION D'UNE EXTRACTION
    ----------------------------------------------------- */

    test("Modifier et enregistrer les données extraites par l'IA", async ({
        page,
    }) => {
        await openDevisPage(page);

        await mockExtractions(page);

        let reviewPayload = null;

        await page.route(
            "**/api/responsable-achat/quotes/extractions/900/review",
            async (route) => {
                if (route.request().method() === "PUT") {
                    reviewPayload = route.request().postDataJSON();
                }

                await route.fulfill({
                    status: 200,
                    contentType: "application/json",
                    body: JSON.stringify({
                        success: true,
                        message: "Corrections enregistrées",
                        data: {},
                    }),
                });
            }
        );

        const { supplierCard } = await openFirstSupplier(page);

        await supplierCard.getByRole("button", {
            name: /Vérification IA/,
        }).click();

        const designationInput = supplierCard.getByRole("textbox", {
            name: "Désignation ligne 1",
        });

        await expect(designationInput).toHaveValue(
            "Ordinateur portable"
        );

        await designationInput.fill("Ordinateur portable HP");

        await supplierCard.getByRole("button", {
            name: "Enregistrer",
            exact: true,
        }).click();

        await expect
            .poll(() => reviewPayload)
            .not.toBeNull();

        expect(reviewPayload.items[0].designation).toBe(
            "Ordinateur portable HP"
        );

        await expect(supplierCard.getByRole("status")).toContainText(
            "Les corrections ont été enregistrées avec succès."
        );
    });

    /* -----------------------------------------------------
       20. OUVERTURE DE LA MODALE DE CONFIRMATION
    ----------------------------------------------------- */

    test("Afficher la confirmation finale avant de confirmer une extraction", async ({
        page,
    }) => {
        await openDevisPage(page);

        const supplierCard = await openExtraction(page);

        await supplierCard.getByRole("button", {
            name: "Enregistrer et confirmer",
        }).click();

        const dialog = page.getByRole("dialog", {
            name: "Confirmer les données extraites",
        });

        await expect(dialog).toBeVisible();

        await expect(
            dialog.getByText(
                "J'ai vérifié le montant total TTC sur le devis original."
            )
        ).toBeVisible();

        await expect(
            dialog.getByRole("button", {
                name: /Confirmer et enregistrer/,
            })
        ).toBeDisabled();
    });

    /* -----------------------------------------------------
       21. VÉRIFICATION OBLIGATOIRE DU TOTAL TTC
    ----------------------------------------------------- */

test("Activer la confirmation après vérification du montant TTC", async ({ page }) => {
    // Ouvrir la page et charger les demandes de devis
    await openDevisPage(page);

    // Ouvrir l'extraction IA
    const supplierCard = await openExtraction(page);

    // Ouvrir la fenêtre de confirmation
    const saveAndConfirmButton = supplierCard.getByRole("button", {
        name: /Enregistrer et confirmer/,
    });

    await expect(saveAndConfirmButton).toBeVisible();
    await saveAndConfirmButton.click();

    const dialog = page.getByRole("dialog");

    await expect(dialog).toBeVisible();

    await expect(
        dialog.getByRole("heading", {
            name: "Confirmer les données extraites",
        })
    ).toBeVisible();

    // Vérifier la checkbox TTC
    const verificationCheckbox = dialog.locator(
        "#verify-ttc-900"
    );

    await expect(verificationCheckbox).not.toBeChecked();

    // Cliquer sur le label associé
    const verificationLabel = dialog.locator(
        'label[for="verify-ttc-900"]'
    );

    await expect(verificationLabel).toBeVisible();

    await verificationLabel.evaluate((element) => {
        element.click();
    });

    // Vérifier l'activation de la checkbox
    await expect(verificationCheckbox).toBeChecked();

    // Vérifier l'activation du bouton de confirmation
    await expect(
        dialog.getByRole("button", {
            name: /Confirmer et enregistrer/,
        })
    ).toBeEnabled();
});
});
