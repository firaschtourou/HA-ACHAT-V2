
const { test, expect } = require("@playwright/test");
const dotenv = require("dotenv");
const path = require("path");

dotenv.config({
    path: path.resolve(__dirname, "../.env.test"),
});

const BASE_URL =
    process.env.BASE_URL || "http://localhost:3000";

const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

const SUPPLIERS_URL = `${BASE_URL}/admin/suppliers`;

/* ==========================================================
   DONNÉES DE TEST
========================================================== */

const INITIAL_CATEGORIES = [
    {
        id: 1,
        name: "Informatique",
        status: true,
        departmentName: "Informatique",
    },
    {
        id: 2,
        name: "informatique",
        status: true,
        departmentName: "Direction informatique",
    },
    {
        id: 3,
        name: "Mobilier",
        status: true,
        departmentName: "Administration",
    },
    {
        id: 4,
        name: "Fournitures",
        status: true,
        departmentName: "Administration",
    },
    {
        id: 5,
        name: "Catégorie inactive",
        status: false,
        departmentName: "Finance",
    },
];

const INITIAL_SUPPLIERS = [
    {
        id: 1,
        name: "Tech Solutions",
        email: "contact@techsolutions.tn",
        phone: "+216 71 123 456",
        address: "Tunis, Tunisie",
        taxIdentifier: "1234567A",
        status: true,
        categories: [
            { id: 1, name: "Informatique" },
            { id: 2, name: "informatique" },
        ],
    },
    {
        id: 2,
        name: "Bureau Plus",
        email: "contact@bureauplus.tn",
        phone: "+216 72 222 333",
        address: "Sfax, Tunisie",
        taxIdentifier: "7654321B",
        status: true,
        categories: [
            { id: 3, name: "Mobilier" },
            { id: 4, name: "Fournitures" },
        ],
    },
    {
        id: 3,
        name: "Ancien Fournisseur",
        email: "ancien@example.tn",
        phone: "+216 73 444 555",
        address: "Sousse, Tunisie",
        taxIdentifier: null,
        status: false,
        categories: [
            { id: 1, name: "Informatique" },
        ],
    },
];

/* ==========================================================
   MOCKS API
========================================================== */

function createApiMocks() {
    const state = {
        suppliers: INITIAL_SUPPLIERS.map((supplier) => ({
            ...supplier,
            categories: supplier.categories.map((category) => ({
                ...category,
            })),
        })),

        categories: INITIAL_CATEGORIES.map((category) => ({
            ...category,
        })),

        lastCreatedSupplier: null,
        lastUpdatedSupplier: null,
        lastDeletedId: null,
        lastStatusUpdate: null,

        getSuppliersCalls: [],
        getCategoriesCalls: [],
        getResourceCategoriesCalls: [],
        createCalls: [],
        updateCalls: [],
        deleteCalls: [],
        statusCalls: [],

        failGetSuppliers: false,
        failGetCategories: false,
        failCreate: false,
        failUpdate: false,
        failDelete: false,
        failStatusUpdate: false,

        deleteStatusCode: 409,
    };

    async function handler(route) {
        const request = route.request();
        const url = new URL(request.url());
        const pathname = url.pathname;
        const method = request.method();

        const json = (status, data) =>
            route.fulfill({
                status,
                contentType: "application/json",
                body: JSON.stringify(data),
            });

        const getBody = () => {
            try {
                return request.postDataJSON();
            } catch {
                return {};
            }
        };

        /* GET catégories de ressources */

if (
    pathname.endsWith("/admin/resource-categories") &&
    method === "GET"
) {
    const params = Object.fromEntries(url.searchParams.entries());

    state.getResourceCategoriesCalls.push({
        method,
        pathname,
        params,
    });

    return json(200, {
        success: true,
        data: {
            items: [],
            pagination: {
                page: Number(params.page || 1),
                limit: Number(params.limit || 10),
                totalItems: 0,
                totalPages: 0,
            },
        },
    });
}

        /* GET catégories */

        if (
            pathname.endsWith("/admin/suppliers/categories") &&
            method === "GET"
        ) {
            state.getCategoriesCalls.push({
                method,
                pathname,
            });

            if (state.failGetCategories) {
                return json(500, {
                    message: "Impossible de charger les catégories.",
                });
            }

            return json(200, {
                data: {
                    items: state.categories,
                },
            });
        }

        /* GET fournisseurs */

        if (
            pathname.endsWith("/admin/suppliers") &&
            method === "GET"
        ) {
            const params = Object.fromEntries(url.searchParams.entries());

            state.getSuppliersCalls.push({
                method,
                pathname,
                params,
            });

            if (state.failGetSuppliers) {
                return json(500, {
                    message: "Impossible de charger les fournisseurs.",
                });
            }

            let filtered = [...state.suppliers];

            if (params.search) {
                const search = params.search.toLowerCase();

                filtered = filtered.filter((supplier) =>
                    [
                        supplier.name,
                        supplier.email,
                        supplier.phone,
                    ].some((value) =>
                        String(value || "")
                            .toLowerCase()
                            .includes(search)
                    )
                );
            }

            if (params.status !== undefined) {
                const active = params.status === "true";

                filtered = filtered.filter(
                    (supplier) => supplier.status === active
                );
            }

            const page = Number(params.page || 1);
            const limit = Number(params.limit || 100);
            const start = (page - 1) * limit;

            return json(200, {
                data: {
                    items: filtered.slice(start, start + limit),
                    pagination: {
                        page,
                        limit,
                        totalItems: filtered.length,
                        totalPages: Math.ceil(filtered.length / limit),
                    },
                },
            });
        }

        /* POST fournisseur */

        if (
            pathname.endsWith("/admin/suppliers") &&
            method === "POST"
        ) {
            const body = getBody();

            state.createCalls.push(body);

            if (state.failCreate) {
                return json(500, {
                    message: "Impossible de créer le fournisseur.",
                });
            }

            const newSupplier = {
                id: Math.max(
                    0,
                    ...state.suppliers.map((supplier) => supplier.id)
                ) + 1,

                ...body,
                status: true,

                categories: (body.categoryIds || [])
                    .map((id) =>
                        state.categories.find(
                            (category) => String(category.id) === String(id)
                        )
                    )
                    .filter(Boolean)
                    .map((category) => ({
                        id: category.id,
                        name: category.name,
                    })),
            };

            state.suppliers.push(newSupplier);
            state.lastCreatedSupplier = newSupplier;

            return json(201, {
                message: "Fournisseur créé avec succès.",
                data: newSupplier,
            });
        }

        /* PATCH activation / désactivation */

        const deactivateMatch = pathname.match(
            /\/admin\/suppliers\/([^/]+)\/deactivate$/
        );

        const activateMatch = pathname.match(
            /\/admin\/suppliers\/([^/]+)\/activate$/
        );

        if (
            (deactivateMatch || activateMatch) &&
            method === "PATCH"
        ) {
            const id = Number(
                (deactivateMatch || activateMatch)[1]
            );

            const active = Boolean(activateMatch);

            state.statusCalls.push({
                id,
                status: active,
                method,
                pathname,
            });

            if (state.failStatusUpdate) {
                return json(500, {
                    message: "Impossible de modifier le statut du fournisseur.",
                });
            }

            const supplier = state.suppliers.find(
                (item) => item.id === id
            );

            if (!supplier) {
                return json(404, {
                    message: "Fournisseur introuvable.",
                });
            }

            supplier.status = active;

            state.lastStatusUpdate = {
                id,
                status: active,
                method,
                pathname,
            };

            return json(200, {
                message: "Statut modifié avec succès.",
            });
        }

        /* PUT modification */

        const updateMatch = pathname.match(
            /\/admin\/suppliers\/([^/]+)$/
        );

        if (updateMatch && method === "PUT") {
            const id = Number(updateMatch[1]);
            const body = getBody();

            state.updateCalls.push({
                id,
                body,
                method,
            });

            if (state.failUpdate) {
                return json(500, {
                    message: "Impossible de modifier le fournisseur.",
                });
            }

            const supplier = state.suppliers.find(
                (item) => item.id === id
            );

            if (!supplier) {
                return json(404, {
                    message: "Fournisseur introuvable.",
                });
            }

            Object.assign(supplier, body);

            supplier.categories = (body.categoryIds || [])
                .map((categoryId) =>
                    state.categories.find(
                        (category) =>
                            String(category.id) === String(categoryId)
                    )
                )
                .filter(Boolean)
                .map((category) => ({
                    id: category.id,
                    name: category.name,
                }));

            state.lastUpdatedSupplier = {
                id,
                ...body,
            };

            return json(200, {
                message: "Fournisseur modifié avec succès.",
                data: supplier,
            });
        }

        /* DELETE fournisseur */

        if (updateMatch && method === "DELETE") {
            const id = Number(updateMatch[1]);

            state.deleteCalls.push({
                id,
                method,
            });

            if (state.failDelete) {
                return json(state.deleteStatusCode, {
                    message:
                        state.deleteStatusCode === 409
                            ? "Ce fournisseur est utilisé dans une consultation ou un devis."
                            : "Impossible de supprimer le fournisseur.",
                    code:
                        state.deleteStatusCode === 409
                            ? "SUPPLIER_IN_USE"
                            : "SERVER_ERROR",
                });
            }

            state.suppliers = state.suppliers.filter(
                (supplier) => supplier.id !== id
            );

            state.lastDeletedId = id;

            return json(200, {
                message: "Fournisseur supprimé avec succès.",
            });
        }

        return json(404, {
            message: `Route mock non reconnue : ${method} ${pathname}`,
        });
    }

    return {
        state,
        handler,
    };
}

/* ==========================================================
   AUTHENTIFICATION
========================================================== */

async function loginAsAdmin(page) {
    await page.goto(`${BASE_URL}/login`);

    await page.locator("#login-email").fill(ADMIN_EMAIL);
    await page.locator("#login-password").fill(ADMIN_PASSWORD);

    await page.getByRole("button", {
        name: /se connecter/i,
    }).click();

    await expect(
        page.locator(".sidebar__logout")
    ).toBeVisible();

    await expect
        .poll(() =>
            page.evaluate(() =>
                localStorage.getItem("ha_it_access_token")
            )
        )
        .not.toBeNull();
}

/* ==========================================================
   CONFIGURATION DES TESTS
========================================================== */

let api;

test.beforeEach(async ({ page }) => {
    api = createApiMocks();

    await page.route("**/api/admin/**", api.handler);

    await loginAsAdmin(page);

    await page.goto(SUPPLIERS_URL);

    await expect(
        page.getByRole("heading", {
            name: "Gestion des fournisseurs",
        })
    ).toBeVisible();
});

/* ==========================================================
   01 — CHARGEMENT
========================================================== */

test("01 - Afficher la page et les fournisseurs", async ({ page }) => {
    await expect(
        page.getByRole("heading", {
            name: "Gestion des fournisseurs",
        })
    ).toBeVisible();

    await expect(
        page.getByText("Tech Solutions")
    ).toBeVisible();

    await expect(
        page.getByText("Bureau Plus")
    ).toBeVisible();

    await expect(
        page.getByText("Ancien Fournisseur")
    ).toBeVisible();

    await expect(
        page.locator(".supplier-table tbody tr")
    ).toHaveCount(3);

    await expect(
        page.locator(".suppliers-count")
    ).toContainText("3");

    expect(api.state.getSuppliersCalls.length).toBeGreaterThan(0);
    expect(api.state.getCategoriesCalls.length).toBeGreaterThan(0);
});

/* ==========================================================
   02 — CATÉGORIES
========================================================== */

test("02 - Afficher uniquement les catégories actives", async ({ page }) => {
    await expect(
        page.locator(".supplier-category-option")
    ).toHaveCount(3);

    await expect(
        page.locator(".supplier-categories")
    ).not.toContainText("Catégorie inactive");
});

test("03 - Regrouper les catégories ayant le même nom", async ({ page }) => {
    const options = page.locator(".supplier-category-option");

    const informatique = options.filter({
        hasText: /^Informatique$/i,
    });

    await expect(informatique).toHaveCount(1);

    await expect(informatique).toHaveAttribute(
        "title",
        "Départements : Direction informatique, Informatique"
    );
});

test("04 - Sélectionner et désélectionner une catégorie", async ({ page }) => {
    const option = page.locator(".supplier-category-option").filter({
        hasText: /^Mobilier$/,
    });

    const checkbox = option.locator('input[type="checkbox"]');

    await checkbox.check();

    await expect(checkbox).toBeChecked();

    await expect(
        page.locator(".supplier-categories")
    ).toContainText("1 catégorie(s) sélectionnée(s)");

    await checkbox.uncheck();

    await expect(checkbox).not.toBeChecked();

    await expect(
        page.locator(".supplier-categories")
    ).toContainText("0 catégorie(s) sélectionnée(s)");
});

/* ==========================================================
   05 — CRÉATION
========================================================== */

test("05 - Créer un fournisseur avec des données valides", async ({ page }) => {
    await page.locator('input[name="name"]').fill("Nouveau Fournisseur");

    await page.locator('input[name="email"]').fill(
        "contact@nouveau.tn"
    );

    await page.locator('input[name="phone"]').fill(
        "+216 70 111 222"
    );

    await page.locator('input[name="taxIdentifier"]').fill(
        "12345678A"
    );

    await page.locator('textarea[name="address"]').fill(
        "Tunis, Tunisie"
    );

    await page.locator(".supplier-category-option")
        .filter({ hasText: /^Informatique$/i })
        .locator('input[type="checkbox"]')
        .check();

    await page.getByRole("button", {
        name: "Créer le fournisseur",
    }).click();

    await expect(
        page.locator(".suppliers-alert-success")
    ).toContainText("Fournisseur créé avec succès.");

    await expect(
        page.getByText("Nouveau Fournisseur")
    ).toBeVisible();

    expect(api.state.lastCreatedSupplier).not.toBeNull();

    expect(api.state.lastCreatedSupplier.name).toBe(
        "Nouveau Fournisseur"
    );

    expect(api.state.lastCreatedSupplier.email).toBe(
        "contact@nouveau.tn"
    );

    expect(api.state.lastCreatedSupplier.categoryIds).toEqual(["1"]);
});

test("06 - Refuser la création avec un nom trop court", async ({ page }) => {
    await page.locator('input[name="name"]').fill("A");

    await page.locator('input[name="email"]').fill("test@example.tn");
    await page.locator('input[name="phone"]').fill("+216 70 111 222");

    await page.getByRole("button", {
        name: "Créer le fournisseur",
    }).click();

    await expect(page.getByRole("alert")).toContainText(
        "Le nom doit contenir entre 2 et 150 caractères."
    );

    expect(api.state.lastCreatedSupplier).toBeNull();
});

test("07 - Refuser une adresse e-mail invalide", async ({ page }) => {
    await page.locator('input[name="name"]').fill("Fournisseur Test");
    await page.locator('input[name="email"]').fill("email-invalide");
    await page.locator('input[name="phone"]').fill("+216 70 111 222");

    await page.locator(".supplier-category-option")
        .filter({ hasText: /^Mobilier$/ })
        .locator("input")
        .check();

    await page.getByRole("button", {
        name: "Créer le fournisseur",
    }).click();

    await expect(page.getByRole("alert")).toContainText(
        "Veuillez saisir une adresse e-mail valide."
    );

    expect(api.state.lastCreatedSupplier).toBeNull();
});

test("08 - Refuser un numéro de téléphone invalide", async ({ page }) => {
    await page.locator('input[name="name"]').fill("Fournisseur Test");
    await page.locator('input[name="email"]').fill("test@example.tn");
    await page.locator('input[name="phone"]').fill("123");

    await page.locator(".supplier-category-option")
        .filter({ hasText: /^Mobilier$/ })
        .locator("input")
        .check();

    await page.getByRole("button", {
        name: "Créer le fournisseur",
    }).click();

    await expect(page.getByRole("alert")).toContainText(
        "Le téléphone doit contenir entre 6 et 15 chiffres"
    );

    expect(api.state.lastCreatedSupplier).toBeNull();
});

test("09 - Refuser la création sans catégorie", async ({ page }) => {
    await page.locator('input[name="name"]').fill("Fournisseur Test");
    await page.locator('input[name="email"]').fill("test@example.tn");
    await page.locator('input[name="phone"]').fill("+216 70 111 222");

    await page.getByRole("button", {
        name: "Créer le fournisseur",
    }).click();

    await expect(page.getByRole("alert")).toContainText(
        "Sélectionnez au moins une catégorie de ressource."
    );

    expect(api.state.lastCreatedSupplier).toBeNull();
});

test("10 - Afficher une erreur si la création échoue", async ({ page }) => {
    api.state.failCreate = true;

    await page.locator('input[name="name"]').fill("Fournisseur Erreur");
    await page.locator('input[name="email"]').fill("erreur@example.tn");
    await page.locator('input[name="phone"]').fill("+216 70 111 222");

    await page.locator(".supplier-category-option")
        .filter({ hasText: /^Mobilier$/ })
        .locator("input")
        .check();

    await page.getByRole("button", {
        name: "Créer le fournisseur",
    }).click();

    await expect(page.getByRole("alert")).toContainText(
        "Impossible de créer le fournisseur."
    );
});

/* ==========================================================
   11 — MODIFICATION
========================================================== */

test("11 - Charger les données d'un fournisseur dans le formulaire", async ({ page }) => {
    await page.getByRole("button", {
        name: "Modifier Tech Solutions",
    }).click();

    await expect(
        page.getByRole("heading", {
            name: "Modifier le fournisseur",
        })
    ).toBeVisible();

    await expect(
        page.locator('input[name="name"]')
    ).toHaveValue("Tech Solutions");

    await expect(
        page.locator('input[name="email"]')
    ).toHaveValue("contact@techsolutions.tn");

    await expect(
        page.locator('input[name="phone"]')
    ).toHaveValue("+216 71 123 456");

    await expect(
        page.locator('input[name="taxIdentifier"]')
    ).toHaveValue("1234567A");

    await expect(
        page.locator('textarea[name="address"]')
    ).toHaveValue("Tunis, Tunisie");

    await expect(
        page.getByRole("button", {
            name: "Enregistrer les modifications",
        })
    ).toBeVisible();
});

test("12 - Modifier un fournisseur", async ({ page }) => {
    await page.getByRole("button", {
        name: "Modifier Tech Solutions",
    }).click();

    await page.locator('input[name="name"]').fill(
        "Tech Solutions Updated"
    );

    await page.locator('input[name="email"]').fill(
        "updated@techsolutions.tn"
    );

    await page.getByRole("button", {
        name: "Enregistrer les modifications",
    }).click();

    await expect(
        page.locator(".suppliers-alert-success")
    ).toContainText("Fournisseur modifié avec succès.");

    expect(api.state.lastUpdatedSupplier).not.toBeNull();

    expect(api.state.lastUpdatedSupplier.id).toBe(1);

    expect(api.state.lastUpdatedSupplier.name).toBe(
        "Tech Solutions Updated"
    );

    expect(api.state.lastUpdatedSupplier.email).toBe(
        "updated@techsolutions.tn"
    );
});

test("13 - Annuler la modification d'un fournisseur", async ({ page }) => {
    await page.getByRole("button", {
        name: "Modifier Tech Solutions",
    }).click();

    await page.locator('input[name="name"]').fill(
        "Nom temporaire"
    );

    await page.getByRole("button", {
        name: "Annuler",
    }).click();

    await expect(
        page.getByRole("heading", {
            name: "Nouveau fournisseur",
        })
    ).toBeVisible();

    await expect(
        page.locator('input[name="name"]')
    ).toHaveValue("");

    expect(api.state.lastUpdatedSupplier).toBeNull();
});

/* ==========================================================
   14 — RECHERCHE
========================================================== */

test("14 - Rechercher un fournisseur par son nom", async ({ page }) => {
    const search = page.getByRole("searchbox", {
        name: "Rechercher un fournisseur",
    });

    await search.fill("Tech Solutions");

    await expect(
        page.locator(".supplier-table tbody tr")
    ).toHaveCount(1);

    await expect(
        page.locator(".supplier-table tbody")
    ).toContainText("Tech Solutions");

    await expect(
        page.locator(".supplier-table tbody")
    ).not.toContainText("Bureau Plus");
});

test("15 - Rechercher un fournisseur par son e-mail", async ({ page }) => {
    await page.getByRole("searchbox", {
        name: "Rechercher un fournisseur",
    }).fill("bureauplus");

    await expect(
        page.locator(".supplier-table tbody tr")
    ).toHaveCount(1);

    await expect(
        page.locator(".supplier-table tbody")
    ).toContainText("Bureau Plus");
});

test("16 - Respecter le délai de recherche de 350 ms", async ({ page }) => {
    const initialCalls = api.state.getSuppliersCalls.length;

    await page.getByRole("searchbox", {
        name: "Rechercher un fournisseur",
    }).fill("Tech");

    await page.waitForTimeout(150);

    expect(api.state.getSuppliersCalls.length).toBe(initialCalls);

    await expect.poll(
        () => api.state.getSuppliersCalls.length
    ).toBeGreaterThan(initialCalls);

    expect(
        api.state.getSuppliersCalls.at(-1).params.search
    ).toBe("Tech");
});

/* ==========================================================
   17 — FILTRAGE PAR STATUT
========================================================== */

test("17 - Filtrer les fournisseurs actifs", async ({ page }) => {
    await page.getByRole("combobox", {
        name: "Filtrer par statut",
    }).selectOption("active");

    await expect(
        page.locator(".supplier-table tbody tr")
    ).toHaveCount(2);

    await expect(
        page.locator(".supplier-table tbody")
    ).not.toContainText("Ancien Fournisseur");

    await expect.poll(
        () => api.state.getSuppliersCalls.at(-1)?.params.status
    ).toBe("true");
});

test("18 - Filtrer les fournisseurs désactivés", async ({ page }) => {
    await page.getByRole("combobox", {
        name: "Filtrer par statut",
    }).selectOption("inactive");

    await expect(
        page.locator(".supplier-table tbody tr")
    ).toHaveCount(1);

    await expect(
        page.locator(".supplier-table tbody")
    ).toContainText("Ancien Fournisseur");

    await expect.poll(
        () => api.state.getSuppliersCalls.at(-1)?.params.status
    ).toBe("false");
});

/* ==========================================================
   19 — ACTIVATION / DÉSACTIVATION
========================================================== */

test("19 - Annuler la désactivation d'un fournisseur", async ({ page }) => {
    await page.getByRole("button", {
        name: "Désactiver Tech Solutions",
    }).click();

    await expect(
        page.getByRole("alertdialog")
    ).toBeVisible();

    await page.getByRole("button", {
        name: "Annuler",
    }).click();

    await expect(
        page.getByRole("alertdialog")
    ).toHaveCount(0);

    expect(api.state.lastStatusUpdate).toBeNull();

    expect(
        api.state.suppliers.find((supplier) => supplier.id === 1).status
    ).toBe(true);
});

test("20 - Désactiver un fournisseur après confirmation", async ({ page }) => {
    await page.getByRole("button", {
        name: "Désactiver Tech Solutions",
    }).click();

    await expect(
        page.getByRole("alertdialog")
    ).toBeVisible();

    await expect(
        page.getByRole("heading", {
            name: "Désactiver le fournisseur",
        })
    ).toBeVisible();

    await page.getByRole("button", {
        name: "Oui, désactiver",
    }).click();

    await expect(
        page.locator(".suppliers-alert-success")
    ).toContainText(
        'Le fournisseur "Tech Solutions" a été désactivé avec succès.'
    );

    expect(api.state.lastStatusUpdate).toEqual(
        expect.objectContaining({
            id: 1,
            status: false,
            method: "PATCH",
        })
    );

    await expect(
        page.locator(".supplier-table tbody")
    ).toContainText("Désactivé");
});

test("21 - Réactiver un fournisseur après confirmation", async ({ page }) => {
    await page.getByRole("button", {
        name: "Activer Ancien Fournisseur",
    }).click();

    await expect(
        page.getByRole("heading", {
            name: "Activer le fournisseur",
        })
    ).toBeVisible();

    await page.getByRole("button", {
        name: "Oui, activer",
    }).click();

    await expect(
        page.locator(".suppliers-alert-success")
    ).toContainText(
        'Le fournisseur "Ancien Fournisseur" a été activé avec succès.'
    );

    expect(api.state.lastStatusUpdate).toEqual(
        expect.objectContaining({
            id: 3,
            status: true,
            method: "PATCH",
        })
    );
});

test("22 - Afficher une erreur si le changement de statut échoue", async ({ page }) => {
    api.state.failStatusUpdate = true;

    await page.getByRole("button", {
        name: "Désactiver Tech Solutions",
    }).click();

    await page.getByRole("button", {
        name: "Oui, désactiver",
    }).click();

    await expect(page.getByRole("alert")).toContainText(
        "Impossible de modifier le statut du fournisseur."
    );

    expect(
        api.state.suppliers.find((supplier) => supplier.id === 1).status
    ).toBe(true);
});

/* ==========================================================
   23 — SUPPRESSION
========================================================== */

test("23 - Annuler la suppression d'un fournisseur", async ({ page }) => {
    await page.getByRole("button", {
        name: "Supprimer Tech Solutions",
    }).click();

    await expect(
        page.getByRole("alertdialog")
    ).toBeVisible();

    await expect(
        page.getByRole("heading", {
            name: "Confirmer la suppression",
        })
    ).toBeVisible();

    await page.getByRole("button", {
        name: "Annuler",
    }).click();

    await expect(
        page.getByRole("alertdialog")
    ).toHaveCount(0);

    expect(api.state.lastDeletedId).toBeNull();

    await expect(
        page.getByText("Tech Solutions")
    ).toBeVisible();
});

/* ==========================================================
   24 — SUPPRESSION CONFIRMÉE
========================================================== */

test("24 - Supprimer un fournisseur après confirmation", async ({ page }) => {
    await page.getByRole("button", {
        name: "Supprimer Tech Solutions",
    }).click();

    await page.getByRole("button", {
        name: "Oui, supprimer",
    }).click();

    await expect(
        page.locator(".suppliers-alert-success")
    ).toContainText(
        'Le fournisseur "Tech Solutions" a été supprimé avec succès.'
    );

    expect(api.state.lastDeletedId).toBe(1);

    await expect(
        page.locator(".supplier-table tbody tr")
    ).toHaveCount(2);

    await expect(
        page.locator(".supplier-table tbody")
    ).not.toContainText("Tech Solutions");
});

/* ==========================================================
   25 — ERREURS DE SUPPRESSION
========================================================== */

test("25 - Refuser la suppression d'un fournisseur utilisé", async ({ page }) => {
    api.state.failDelete = true;
    api.state.deleteStatusCode = 409;

    await page.getByRole("button", {
        name: "Supprimer Tech Solutions",
    }).click();

    await page.getByRole("button", {
        name: "Oui, supprimer",
    }).click();

    await expect(page.getByRole("alert")).toContainText(
        "Ce fournisseur est utilisé dans une consultation ou un devis."
    );

    await expect(
        page.getByRole("alertdialog")
    ).toBeVisible();

    await expect(
        page.getByText("Tech Solutions")
    ).toBeVisible();

    expect(api.state.lastDeletedId).toBeNull();
});

test("26 - Afficher une erreur serveur lors de la suppression", async ({ page }) => {
    api.state.failDelete = true;
    api.state.deleteStatusCode = 500;

    await page.getByRole("button", {
        name: "Supprimer Tech Solutions",
    }).click();

    await page.getByRole("button", {
        name: "Oui, supprimer",
    }).click();

    await expect(page.getByRole("alert")).toContainText(
        "Impossible de supprimer le fournisseur."
    );

    expect(api.state.lastDeletedId).toBeNull();
});

/* ==========================================================
   27 — ERREURS DE CHARGEMENT
========================================================== */

test("27 - Afficher une erreur si le chargement des fournisseurs échoue", async ({ page }) => {
    api.state.failGetSuppliers = true;

    await page.reload();

    await expect(page.getByRole("alert")).toContainText(
        "Impossible de charger les fournisseurs."
    );
});

test("28 - Afficher une erreur si le chargement des catégories échoue", async ({ page }) => {
    api.state.failGetCategories = true;

    await page.reload();

    await expect(page.getByRole("alert")).toContainText(
        "Impossible de charger les catégories."
    );
});

/* ==========================================================
   29 — ÉTAT VIDE
========================================================== */

test("29 - Afficher un message si aucun fournisseur ne correspond", async ({ page }) => {
    await page.getByRole("searchbox", {
        name: "Rechercher un fournisseur",
    }).fill("Fournisseur inexistant");

    await expect(
        page.getByText(
            "Aucun fournisseur ne correspond à votre recherche."
        )
    ).toBeVisible();

    await expect(
        page.locator(".supplier-table")
    ).toHaveCount(0);
});
