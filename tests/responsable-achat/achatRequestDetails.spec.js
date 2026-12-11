
import { test, expect } from "@playwright/test";

/* =========================================================
   CONFIGURATION
========================================================= */

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";

const ACHAT_EMAIL =
    process.env.ACHAT_EMAIL || "amel.masmoudi@hamadiabid.com";

const ACHAT_PASSWORD =
    process.env.ACHAT_PASSWORD || "1234567";

const REQUEST_ID = 501;
const CONSULTATION_ID = 901;

const PAGE_URL = `${BASE_URL}/purchase/requests/${REQUEST_ID}`;

const REQUEST_API =
    `**/api/responsable-achat/requests/${REQUEST_ID}`;

const SUPPLIERS_API =
    "**/api/responsable-achat/suppliers**";

const CONSULTATIONS_API =
    "**/api/responsable-achat/consultations";

const SEND_EMAILS_API =
    "**/api/responsable-achat/consultations/*/send-emails";

const DELIVERY_API =
    "**/api/responsable-achat/consultations/*/check-email-delivery";

/* =========================================================
   DONNÉES DE TEST
========================================================= */

const MOCK_REQUEST = {
    id: REQUEST_ID,
    title: "Demande de matériel informatique",
    status: "APPROUVEE",
    requester_first_name: "Mohamed",
    requester_last_name: "Ben Ali",
    department_name: "Informatique",
    created_at: "2026-11-10T09:00:00.000Z",
    justification: "Renouvellement du matériel informatique.",
    items: [
        {
            id: 1,
            article_name: "Ordinateur portable",
            category_name: "Informatique",
            beneficiary_department_name: "Informatique",
            quantity: 5,
            priority: "HAUTE",
            note: "RAM minimum 16 Go",
        },
        {
            id: 2,
            article_name: "Clavier",
            category_name: "Accessoires",
            beneficiary_department_name: "Administration",
            quantity: 10,
            priority: "MOYENNE",
            note: "",
        },
    ],
};

const MOCK_SUPPLIERS = [
    {
        id: 11,
        name: "Mytek",
        email: "contact@mytek.tn",
        phone: "70123456",
        address: "Tunis",
    },
    {
        id: 12,
        name: "Best Buy",
        email: "contact@bestbuy.tn",
        phone: "71234567",
        address: "Sfax",
    },
];

const MOCK_EMAIL_RESULTS = [
    {
        consultationSupplierId: 101,
        supplierName: "Mytek",
        email: "contact@mytek.tn",
        emailStatus: "ENVOYE",
        deliveryStatus: "NON_CONFIRME",
    },
    {
        consultationSupplierId: 102,
        supplierName: "Best Buy",
        email: "contact@bestbuy.tn",
        emailStatus: "ENVOYE",
        deliveryStatus: "NON_CONFIRME",
    },
];

/* =========================================================
   HELPERS GÉNÉRAUX
========================================================= */

const fulfillJson = async (route, data, status = 200) => {
    await route.fulfill({
        status,
        contentType: "application/json",
        body: JSON.stringify(data),
    });
};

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

    await expect.poll(
        () =>
            page.evaluate(() =>
                localStorage.getItem("ha_it_access_token")
            ),
        { timeout: 10000 }
    ).not.toBeNull();
};

/* =========================================================
   MOCKS API
========================================================= */

const mockRequestAndSuppliers = async (
    page,
    {
        request = MOCK_REQUEST,
        suppliers = MOCK_SUPPLIERS,
        requestStatus = 200,
        suppliersStatus = 200,
        requestResponse,
        suppliersResponse,
    } = {}
) => {
    await page.route(REQUEST_API, async (route) => {
        if (route.request().method() !== "GET") {
            await route.continue();
            return;
        }

        await fulfillJson(
            route,
            requestResponse ?? {
                success: true,
                message: "Demande récupérée.",
                data: {
                    request,
                },
            },
            requestStatus
        );
    });

    await page.route(SUPPLIERS_API, async (route) => {
        if (route.request().method() !== "GET") {
            await route.continue();
            return;
        }

        await fulfillJson(
            route,
            suppliersResponse ?? {
                success: true,
                message: "Fournisseurs récupérés.",
                data: {
                    suppliers,
                },
            },
            suppliersStatus
        );
    });
};

const mockCreateConsultation = async (
    page,
    {
        consultationId = CONSULTATION_ID,
        status = 200,
        response,
        onRequest,
    } = {}
) => {
    await page.route(CONSULTATIONS_API, async (route) => {
        if (route.request().method() !== "POST") {
            await route.continue();
            return;
        }

        if (onRequest) {
            onRequest(route.request());
        }

        await fulfillJson(
            route,
            response ?? {
                success: true,
                message: "Consultation créée.",
                data: {
                    consultation: {
                        id: consultationId,
                    },
                },
            },
            status
        );
    });
};

const mockSendEmails = async (
    page,
    {
        sent = 2,
        failed = 0,
        skipped = 0,
        results = MOCK_EMAIL_RESULTS,
        status = 200,
        response,
    } = {}
) => {
    await page.route(SEND_EMAILS_API, async (route) => {
        if (route.request().method() !== "POST") {
            await route.continue();
            return;
        }

        await fulfillJson(
            route,
            response ?? {
                success: true,
                message: "Emails traités.",
                data: {
                    summary: {
                        sent,
                        failed,
                        skipped,
                    },
                    results,
                },
            },
            status
        );
    });
};

const openRequestPage = async (page, options = {}) => {
    await loginAsResponsableAchat(page);

    await mockRequestAndSuppliers(page, options);

    await page.goto(PAGE_URL);

    await expect(
        page.locator(".achat-request-details")
    ).toBeVisible();

    await expect(
        page.getByRole("heading", {
            name: "Demande de matériel informatique",
        })
    ).toBeVisible({ timeout: 15000 });
};

const selectSupplier = async (page, supplierName) => {
    const supplier = page
        .locator(".ard-supplier")
        .filter({ hasText: supplierName });

    await expect(supplier).toBeVisible();

    const checkbox = supplier.locator('input[type="checkbox"]');

    // Vérifier si le fournisseur est déjà sélectionné.
    if (!(await checkbox.isChecked())) {
        // Cliquer sur la carte/label plutôt que sur la checkbox masquée.
        await supplier.click();
    }

    await expect(checkbox).toBeChecked();

    return supplier;
};

const openConfirmation = async (page) => {
    await page.getByRole("button", {
        name: /Créer la consultation/,
    }).click();

    const dialog = page.getByRole("dialog");

    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("Confirmer l'envoi");

    return dialog;
};

const confirmSending = async (page) => {
    await page.getByRole("dialog").getByRole("button", {
        name: "Confirmer et envoyer",
    }).click();

    const dialog = page.getByRole("dialog");

    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("Résultat de l'envoi");

    return dialog;
};

const prepareSuccessfulSending = async (page) => {
    await mockCreateConsultation(page);
    await mockSendEmails(page);

    await selectSupplier(page, "Mytek");
    await selectSupplier(page, "Best Buy");

    await openConfirmation(page);
    await confirmSending(page);
};

/* =========================================================
   TESTS
========================================================= */

test.describe("Responsable Achat - Détail d'une demande", () => {

    test.beforeEach(async ({ page }) => {
        await page.setViewportSize({
            width: 1440,
            height: 900,
        });
    });

    /* -----------------------------------------------------
       01 - AFFICHAGE GÉNÉRAL
    ----------------------------------------------------- */

    test("01 - Afficher correctement la page de détail", async ({ page }) => {
        await openRequestPage(page);

        await expect(
            page.locator(".achat-request-details")
        ).toBeVisible();

        await expect(
            page.locator(".ard-header")
        ).toBeVisible();

        await expect(
            page.getByRole("heading", {
                name: "Demande de matériel informatique",
            })
        ).toBeVisible();

        await expect(
            page.locator(".ard-header p")
        ).toContainText(
            "Consultez les articles et sélectionnez les fournisseurs"
        );

        await expect(
            page.locator(".ard-back-link").first()
        ).toHaveAttribute("href", "/purchase/requests");

        await expect(
            page.getByRole("button", {
                name: "Actualiser",
            })
        ).toBeVisible();
    });

    /* -----------------------------------------------------
       02 - INFORMATIONS DE LA DEMANDE
    ----------------------------------------------------- */

    test("02 - Afficher les informations de la demande", async ({ page }) => {
        await openRequestPage(page);

        const card = page.locator(".ard-card").nth(0);

        await expect(card).toContainText("Informations de la demande");
        await expect(card).toContainText(String(REQUEST_ID));
        await expect(card).toContainText("Mohamed Ben Ali");
        await expect(card).toContainText("Informatique");
        await expect(card).toContainText("APPROUVEE");

        await expect(card).toContainText(
            "Renouvellement du matériel informatique."
        );

        await expect(card).toContainText("Date de création");
        await expect(card).toContainText("Justification");
    });

    /* -----------------------------------------------------
       03 - ARTICLES DEMANDÉS
    ----------------------------------------------------- */

    test("03 - Afficher les articles demandés", async ({ page }) => {
        await openRequestPage(page);

        const card = page.locator(".ard-card").nth(1);

        await expect(card).toContainText("Articles demandés");
        await expect(card).toContainText("2 article(s)");

        await expect(card).toContainText("Ordinateur portable");
        await expect(card).toContainText("Clavier");

        await expect(card).toContainText("Informatique");
        await expect(card).toContainText("Accessoires");
        await expect(card).toContainText("Administration");

        await expect(card).toContainText("5");
        await expect(card).toContainText("10");

        await expect(card).toContainText("Haute");
        await expect(card).toContainText("Moyenne");

        await expect(card).toContainText("RAM minimum 16 Go");

        await expect(
            card.locator(".ard-table tbody tr")
        ).toHaveCount(2);
    });

    /* -----------------------------------------------------
       04 - FOURNISSEURS COMPATIBLES
    ----------------------------------------------------- */

    test("04 - Afficher les fournisseurs compatibles", async ({ page }) => {
        await openRequestPage(page);

        const card = page.locator(".ard-card").nth(2);

        await expect(card).toContainText("Fournisseurs compatibles");
        await expect(card).toContainText("2 fournisseur(s)");

        await expect(card).toContainText("Mytek");
        await expect(card).toContainText("contact@mytek.tn");
        await expect(card).toContainText("70123456");
        await expect(card).toContainText("Tunis");

        await expect(card).toContainText("Best Buy");
        await expect(card).toContainText("contact@bestbuy.tn");
        await expect(card).toContainText("71234567");
        await expect(card).toContainText("Sfax");

        await expect(
            page.locator(".ard-supplier")
        ).toHaveCount(2);
    });

    /* -----------------------------------------------------
       05 - SÉLECTION INDIVIDUELLE
    ----------------------------------------------------- */

    test("05 - Sélectionner un fournisseur", async ({ page }) => {
        await openRequestPage(page);

        const supplier = await selectSupplier(page, "Mytek");

        await expect(
            supplier.locator('input[type="checkbox"]')
        ).toBeChecked();

        await expect(supplier).toHaveClass(/ard-supplier-selected/);

        await expect(
            page.locator(".ard-selection-toolbar")
        ).toContainText("1 sur 2 sélectionné(s)");

        await expect(
            page.getByRole("button", {
                name: /Créer la consultation \(1\)/,
            })
        ).toBeEnabled();
    });

    /* -----------------------------------------------------
       06 - DÉSÉLECTION INDIVIDUELLE
    ----------------------------------------------------- */

  test("06 - Désélectionner un fournisseur", async ({ page }) => {
    await openRequestPage(page);

    const supplier = page
        .locator(".ard-supplier")
        .filter({ hasText: "Mytek" });

    const checkbox = supplier.locator('input[type="checkbox"]');

    await expect(supplier).toBeVisible();

    // Étape 1 : sélectionner Mytek s'il ne l'est pas déjà.
    if (!(await checkbox.isChecked())) {
        await supplier.click();
    }

    await expect(checkbox).toBeChecked();
    await expect(supplier).toHaveClass(/ard-supplier-selected/);

    // Étape 2 : désélectionner Mytek.
    await supplier.click();

    await expect(checkbox).not.toBeChecked();
    await expect(supplier).not.toHaveClass(/ard-supplier-selected/);
});

    /* -----------------------------------------------------
       07 - TOUT SÉLECTIONNER
    ----------------------------------------------------- */

    test("07 - Sélectionner tous les fournisseurs", async ({ page }) => {
        await openRequestPage(page);

        await page.getByRole("button", {
            name: "Tout sélectionner",
        }).click();

        await expect(
            page.locator(".ard-supplier input[type='checkbox']")
        ).toHaveCount(2);

        await expect(
            page.locator(".ard-supplier input[type='checkbox']:checked")
        ).toHaveCount(2);

        await expect(
            page.locator(".ard-selection-toolbar")
        ).toContainText("2 sur 2 sélectionné(s)");

        await expect(
            page.getByRole("button", {
                name: "Tout désélectionner",
            })
        ).toBeVisible();
    });

    /* -----------------------------------------------------
       08 - TOUT DÉSÉLECTIONNER
    ----------------------------------------------------- */

    test("08 - Désélectionner tous les fournisseurs", async ({ page }) => {
        await openRequestPage(page);

        await page.getByRole("button", {
            name: "Tout sélectionner",
        }).click();

        await page.getByRole("button", {
            name: "Tout désélectionner",
        }).click();

        await expect(
            page.locator(".ard-supplier input[type='checkbox']:checked")
        ).toHaveCount(0);

        await expect(
            page.locator(".ard-selection-toolbar")
        ).toContainText("0 sur 2 sélectionné(s)");

        await expect(
            page.getByRole("button", {
                name: /Créer la consultation/,
            })
        ).toBeDisabled();
    });

    /* -----------------------------------------------------
       09 - VALIDATION SANS FOURNISSEUR
    ----------------------------------------------------- */

    test("09 - Refuser la création sans fournisseur sélectionné", async ({ page }) => {
        await openRequestPage(page);

        const form = page.locator(".ard-suppliers-grid").locator("xpath=..");

        await form.evaluate((element) => {
            const parentForm = element.closest("form");

            if (parentForm) {
                parentForm.requestSubmit();
            }
        });

        await expect(
            page.locator(".ard-alert-error")
        ).toContainText("Sélectionnez au moins un fournisseur.");

        await expect(
            page.getByRole("dialog")
        ).toHaveCount(0);
    });

    /* -----------------------------------------------------
       10 - OUVERTURE DE LA CONFIRMATION
    ----------------------------------------------------- */

    test("10 - Ouvrir la confirmation de création de consultation", async ({ page }) => {
        await openRequestPage(page);

        await selectSupplier(page, "Mytek");

        const dialog = await openConfirmation(page);

        await expect(dialog).toContainText("Confirmer l'envoi");
        await expect(dialog).toContainText("Mytek");
        await expect(dialog).toContainText("contact@mytek.tn");

        await expect(dialog).toContainText("Fournisseurs sélectionnés");

        await expect(
            dialog.getByRole("button", {
                name: "Annuler",
            })
        ).toBeVisible();

        await expect(
            dialog.getByRole("button", {
                name: "Confirmer et envoyer",
            })
        ).toBeEnabled();
    });

    /* -----------------------------------------------------
       11 - ANNULER LA CONFIRMATION
    ----------------------------------------------------- */

    test("11 - Annuler la confirmation sans perdre la sélection", async ({ page }) => {
        await openRequestPage(page);

        await selectSupplier(page, "Mytek");

        const dialog = await openConfirmation(page);

        await dialog.getByRole("button", {
            name: "Annuler",
        }).click();

        await expect(
            page.getByRole("dialog")
        ).toHaveCount(0);

        await expect(
            page.locator(".ard-supplier input[type='checkbox']:checked")
        ).toHaveCount(1);

        await expect(
            page.locator(".ard-selection-toolbar")
        ).toContainText("1 sur 2 sélectionné(s)");
    });

    /* -----------------------------------------------------
       12 - CRÉATION ET ENVOI RÉUSSI
    ----------------------------------------------------- */

    test("12 - Créer une consultation et envoyer les emails avec succès", async ({ page }) => {
        await openRequestPage(page);

        let consultationBody = null;
        let createRequestCount = 0;
        let sendRequestCount = 0;

        await mockCreateConsultation(page, {
            onRequest: (request) => {
                createRequestCount += 1;
                consultationBody = request.postDataJSON();
            },
        });

        await page.route(SEND_EMAILS_API, async (route) => {
            if (route.request().method() !== "POST") {
                await route.continue();
                return;
            }

            sendRequestCount += 1;

            await fulfillJson(route, {
                success: true,
                message: "Emails envoyés.",
                data: {
                    summary: {
                        sent: 2,
                        failed: 0,
                        skipped: 0,
                    },
                    results: MOCK_EMAIL_RESULTS,
                },
            });
        });

        await selectSupplier(page, "Mytek");
        await selectSupplier(page, "Best Buy");

        await openConfirmation(page);
        const dialog = await confirmSending(page);

        await expect(dialog).toContainText("Consultation #901");
        await expect(dialog).toContainText("Emails envoyés");
        await expect(dialog).toContainText("Mytek");
        await expect(dialog).toContainText("Best Buy");
        await expect(dialog).toContainText("Envoyé");

        await expect(
            dialog.locator(".ard-email-detail-item")
        ).toHaveCount(2);

        expect(createRequestCount).toBe(1);
        expect(sendRequestCount).toBe(1);

        expect(consultationBody).toEqual({
            requestId: REQUEST_ID,
            supplierIds: [11, 12],
            notes: "",
        });
    });

    /* -----------------------------------------------------
       13 - RÉSULTAT PARTIEL
    ----------------------------------------------------- */

    test("13 - Afficher un résultat partiel lorsque certains emails échouent", async ({ page }) => {
        await openRequestPage(page);

        await mockCreateConsultation(page);

        await mockSendEmails(page, {
            sent: 1,
            failed: 1,
            skipped: 0,
            results: [
                {
                    consultationSupplierId: 101,
                    supplierName: "Mytek",
                    email: "contact@mytek.tn",
                    emailStatus: "ENVOYE",
                    deliveryStatus: "NON_CONFIRME",
                },
                {
                    consultationSupplierId: 102,
                    supplierName: "Best Buy",
                    email: "contact@bestbuy.tn",
                    emailStatus: "ECHEC",
                    deliveryStatus: "NON_CONFIRME",
                },
            ],
        });

        await selectSupplier(page, "Mytek");
        await selectSupplier(page, "Best Buy");

        await openConfirmation(page);

        const dialog = await confirmSending(page);

        await expect(dialog).toContainText("Résultat de l'envoi");
        await expect(dialog).toContainText("Emails envoyés");
        await expect(dialog).toContainText("Emails non envoyés");

        await expect(dialog).toContainText("Mytek");
        await expect(dialog).toContainText("Best Buy");

        await expect(dialog).toContainText("Envoyé");
        await expect(dialog).toContainText("Non envoyé");
    });

    /* -----------------------------------------------------
       14 - ERREUR LORS DE L'ENVOI
    ----------------------------------------------------- */

    test("14 - Gérer une erreur lors de l'envoi des emails", async ({ page }) => {
        await openRequestPage(page);

        await mockCreateConsultation(page);

        await page.route(SEND_EMAILS_API, async (route) => {
            if (route.request().method() !== "POST") {
                await route.continue();
                return;
            }

            await fulfillJson(
                route,
                {
                    success: false,
                    message: "Erreur SMTP.",
                },
                500
            );
        });

        await selectSupplier(page, "Mytek");
        await openConfirmation(page);

        const dialog = await confirmSending(page);

        await expect(dialog).toContainText("Résultat de l'envoi");
        await expect(dialog).toContainText("Consultation #901");
        await expect(dialog).toContainText("À vérifier");

        await expect(
            dialog.getByRole("button", {
                name: "Vérifier la livraison",
            })
        ).toBeDisabled();

        await expect(
            dialog.locator(".ard-email-detail-item")
        ).toHaveCount(1);
    });

    /* -----------------------------------------------------
       15 - VÉRIFICATION DE LIVRAISON
    ----------------------------------------------------- */

    test("15 - Vérifier la livraison des emails", async ({ page }) => {
        await openRequestPage(page);

        await mockCreateConsultation(page);

        await mockSendEmails(page, {
            sent: 1,
            failed: 0,
            skipped: 0,
            results: [
                {
                    consultationSupplierId: 101,
                    supplierName: "Mytek",
                    email: "contact@mytek.tn",
                    emailStatus: "ENVOYE",
                    deliveryStatus: "NON_CONFIRME",
                },
            ],
        });

        let deliveryRequestCount = 0;

        await page.route(DELIVERY_API, async (route) => {
            if (route.request().method() !== "POST") {
                await route.continue();
                return;
            }

            deliveryRequestCount += 1;

            await fulfillJson(route, {
                success: true,
                message: "Vérification terminée.",
                data: {
                    summary: {
                        delivered: 1,
                        failed: 0,
                    },
                    results: [
                        {
                            consultationSupplierId: 101,
                            supplierName: "Mytek",
                            email: "contact@mytek.tn",
                            emailStatus: "ENVOYE",
                            deliveryStatus: "DELIVRE",
                        },
                    ],
                },
            });
        });

        await selectSupplier(page, "Mytek");
        await openConfirmation(page);

        const dialog = await confirmSending(page);

        await dialog.getByRole("button", {
            name: "Vérifier la livraison",
        }).click();

        await expect(dialog).toContainText("Livraison confirmée");

        await expect(
            dialog.locator(".ard-delivery-last-check")
        ).toBeVisible();

        await expect.poll(
            () => deliveryRequestCount
        ).toBe(1);
    });

    /* -----------------------------------------------------
       16 - ERREUR DE VÉRIFICATION
    ----------------------------------------------------- */

    test("16 - Afficher une erreur si la vérification de livraison échoue", async ({ page }) => {
        await openRequestPage(page);

        await mockCreateConsultation(page);

        await mockSendEmails(page, {
            sent: 1,
            failed: 0,
            results: [
                {
                    consultationSupplierId: 101,
                    supplierName: "Mytek",
                    email: "contact@mytek.tn",
                    emailStatus: "ENVOYE",
                    deliveryStatus: "NON_CONFIRME",
                },
            ],
        });

        await page.route(DELIVERY_API, async (route) => {
            if (route.request().method() !== "POST") {
                await route.continue();
                return;
            }

            await fulfillJson(
                route,
                {
                    success: false,
                    message: "Erreur de vérification.",
                },
                500
            );
        });

        await selectSupplier(page, "Mytek");
        await openConfirmation(page);

        const dialog = await confirmSending(page);

        await dialog.getByRole("button", {
            name: "Vérifier la livraison",
        }).click();

        await expect(
            dialog.locator(".ard-alert-error")
        ).toContainText(
            "La vérification n'a pas pu être effectuée. Veuillez réessayer."
        );
    });

    /* -----------------------------------------------------
       17 - FERMETURE DU RÉSULTAT
    ----------------------------------------------------- */

    test("17 - Fermer le résultat et retourner à la liste des demandes", async ({ page }) => {
        await openRequestPage(page);

        await prepareSuccessfulSending(page);

        const dialog = page.getByRole("dialog");

        await dialog.getByRole("button", {
            name: "Fermer",
        }).click();

        await expect(page).toHaveURL(
            /\/purchase\/requests$/
        );
    });

    /* -----------------------------------------------------
       18 - AUCUN FOURNISSEUR
    ----------------------------------------------------- */

    test("18 - Afficher le message lorsqu'aucun fournisseur compatible n'existe", async ({ page }) => {
        await loginAsResponsableAchat(page);

        await mockRequestAndSuppliers(page, {
            suppliers: [],
        });

        await page.goto(PAGE_URL);

        await expect(
            page.getByRole("heading", {
                name: "Demande de matériel informatique",
            })
        ).toBeVisible();

        await expect(
            page.getByRole("heading", {
                name: "Aucun fournisseur compatible",
            })
        ).toBeVisible();

        await expect(page.locator(".ard-empty")).toContainText(
            "Aucun fournisseur actif avec une adresse email disponible n'a été trouvé."
        );

        await expect(
            page.locator(".ard-supplier")
        ).toHaveCount(0);
    });

    /* -----------------------------------------------------
       19 - DEMANDE SANS ARTICLES
    ----------------------------------------------------- */

    test("19 - Afficher le message lorsqu'aucun article n'existe", async ({ page }) => {
        await loginAsResponsableAchat(page);

        await mockRequestAndSuppliers(page, {
            request: {
                ...MOCK_REQUEST,
                items: [],
            },
        });

        await page.goto(PAGE_URL);

        await expect(
            page.getByRole("heading", {
                name: "Demande de matériel informatique",
            })
        ).toBeVisible();

        await expect(
            page.getByText("Aucun article disponible.")
        ).toBeVisible();

        await expect(
            page.locator(".ard-table")
        ).toHaveCount(0);
    });

    /* -----------------------------------------------------
       20 - ERREUR CHARGEMENT DEMANDE
    ----------------------------------------------------- */

    test("20 - Afficher une erreur lorsque le chargement de la demande échoue", async ({ page }) => {
        await loginAsResponsableAchat(page);

        await mockRequestAndSuppliers(page, {
            requestStatus: 500,
            requestResponse: {
                success: false,
                message: "Impossible de récupérer la demande.",
            },
        });

        await page.goto(PAGE_URL);

        await expect(
            page.getByRole("heading", {
                name: "Demande introuvable",
            })
        ).toBeVisible();

        await expect(
            page.locator(".ard-state")
        ).toContainText("Impossible de récupérer la demande.");

        await expect(
            page.getByRole("button", {
                name: "Réessayer",
            })
        ).toBeVisible();

        await expect(
            page.getByRole("link", {
                name: /Retour aux demandes/,
            })
        ).toBeVisible();
    });

    /* -----------------------------------------------------
       21 - ERREUR CHARGEMENT FOURNISSEURS
    ----------------------------------------------------- */

    test("21 - Afficher une erreur lorsque le chargement des fournisseurs échoue", async ({ page }) => {
        await loginAsResponsableAchat(page);

        await mockRequestAndSuppliers(page, {
            suppliersStatus: 500,
            suppliersResponse: {
                success: false,
                message: "Erreur fournisseurs.",
            },
        });

        await page.goto(PAGE_URL);

        await expect(
            page.getByRole("heading", {
                name: "Demande introuvable",
            })
        ).toBeVisible();

        await expect(
            page.locator(".ard-state")
        ).toContainText("Erreur fournisseurs.");
    });

    /* -----------------------------------------------------
       22 - IDENTIFIANT INVALIDE
    ----------------------------------------------------- */

    test("22 - Refuser un identifiant de demande invalide", async ({ page }) => {
        await loginAsResponsableAchat(page);

        await page.goto(
            `${BASE_URL}/purchase/requests/abc`
        );

        await expect(
            page.getByRole("heading", {
                name: "Demande introuvable",
            })
        ).toBeVisible();

        await expect(
            page.locator(".ard-state")
        ).toContainText("Identifiant de demande invalide.");

        await expect(
            page.getByRole("button", {
                name: "Réessayer",
            })
        ).toBeVisible();
    });

    /* -----------------------------------------------------
       23 - ACTUALISER LES INFORMATIONS
    ----------------------------------------------------- */

   test("23 - Actualiser les informations de la demande", async ({ page }) => {
    await loginAsResponsableAchat(page);

    let requestCalls = 0;
    let supplierCalls = 0;
    let countRefreshCalls = false;

    await page.route(REQUEST_API, async (route) => {
        if (route.request().method() !== "GET") {
            await route.continue();
            return;
        }

        if (countRefreshCalls) {
            requestCalls += 1;
        }

        await fulfillJson(route, {
            success: true,
            data: {
                request: MOCK_REQUEST,
            },
        });
    });

    await page.route(SUPPLIERS_API, async (route) => {
        if (route.request().method() !== "GET") {
            await route.continue();
            return;
        }

        if (countRefreshCalls) {
            supplierCalls += 1;
        }

        await fulfillJson(route, {
            success: true,
            data: {
                suppliers: MOCK_SUPPLIERS,
            },
        });
    });

    // Chargement initial de la page.
    await page.goto(PAGE_URL);

    await expect(
        page.getByRole("heading", {
            name: "Demande de matériel informatique",
        })
    ).toBeVisible();

    await expect(
        page.locator(".ard-selection-toolbar")
    ).toContainText("0 sur 2 sélectionné(s)");

    // Réinitialiser le comptage et surveiller uniquement l'actualisation.
    requestCalls = 0;
    supplierCalls = 0;
    countRefreshCalls = true;

    await page.getByRole("button", {
        name: "Actualiser",
    }).click();

    await expect.poll(() => requestCalls).toBe(1);
    await expect.poll(() => supplierCalls).toBe(1);

    await expect(
        page.getByRole("heading", {
            name: "Demande de matériel informatique",
        })
    ).toBeVisible();

    await expect(
        page.locator(".ard-selection-toolbar")
    ).toContainText("0 sur 2 sélectionné(s)");
});
});
