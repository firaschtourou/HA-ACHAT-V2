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

/* =========================================================
   DONNÉES DE TEST
========================================================= */

const INITIAL_DEPARTMENTS = [
    {
        id: 1,
        name: "Informatique",
        status: true,
    },
    {
        id: 2,
        name: "Ressources Humaines",
        status: true,
    },
    {
        id: 3,
        name: "Finance",
        status: true,
    },
];

const CATEGORY_NAMES = [
    "Ordinateurs",
    "Imprimantes",
    "Réseau",
    "Accessoires informatiques",
    "Logiciels",
    "Mobilier",
    "Téléphones",
    "Écrans",
    "Claviers",
    "Souris",
    "Serveurs",
    "Stockage",
    "Sécurité informatique",
    "Fournitures",
    "Maintenance",
    "Périphériques",
    "Câbles",
    "Onduleurs",
    "Projecteurs",
    "Tablettes",
    "Équipements audio",
    "Caméras",
    "Autres équipements",
];

const INITIAL_CATEGORIES = CATEGORY_NAMES.map(
    (name, index) => ({
        id: index + 1,
        name,
        description: `Description de la catégorie ${name}`,
        status: index % 2 === 0,
        department_id: index % 2 === 0 ? 1 : 2,
        department_name:
            index % 2 === 0
                ? "Informatique"
                : "Ressources Humaines",
        created_at: "2026-01-15T10:00:00.000Z",
    })
);

/* =========================================================
   MOCK API
========================================================= */

function createApiMocks() {
    const state = {
        categories: INITIAL_CATEGORIES.map((category) => ({
            ...category,
        })),

        departments: INITIAL_DEPARTMENTS.map((department) => ({
            ...department,
        })),

        lastCreatedCategory: null,
        lastUpdatedCategory: null,
        lastDeletedId: null,
        lastStatusUpdate: null,

        getCategoriesCalls: [],
        getDepartmentsCalls: [],

        failGetCategories: false,
        failGetDepartments: false,
        failCreate: false,
        failUpdate: false,
        failDelete: false,
        failStatusUpdate: false,
    };

    const jsonResponse = (data, status = 200) => ({
        status,
        contentType: "application/json",
        body: JSON.stringify(data),
    });

    const handler = async (route) => {
        const request = route.request();
        const method = request.method();
        const url = new URL(request.url());
        const pathname = url.pathname;

        /* ---------------------------------------------
           GET DEPARTMENTS
        --------------------------------------------- */

        if (
            pathname.endsWith("/admin/departments") &&
            method === "GET"
        ) {
            state.getDepartmentsCalls.push({
                url: request.url(),
            });

            if (state.failGetDepartments) {
                return route.fulfill(
                    jsonResponse(
                        {
                            message:
                                "Impossible de charger les départements.",
                        },
                        500
                    )
                );
            }

            return route.fulfill(
                jsonResponse({
                    data: {
                        items: state.departments,
                    },
                })
            );
        }

        /* ---------------------------------------------
           GET RESOURCE CATEGORIES
        --------------------------------------------- */

        if (
            pathname.endsWith("/admin/resource-categories") &&
            method === "GET"
        ) {
            const page = Number(
                url.searchParams.get("page") || 1
            );

            const limit = Number(
                url.searchParams.get("limit") || 10
            );

            const search = (
                url.searchParams.get("search") || ""
            ).trim().toLowerCase();

            const status = url.searchParams.get("status");

            state.getCategoriesCalls.push({
                page,
                limit,
                search,
                status,
                url: request.url(),
            });

            if (state.failGetCategories) {
                return route.fulfill(
                    jsonResponse(
                        {
                            message:
                                "Erreur lors du chargement des catégories.",
                        },
                        500
                    )
                );
            }

            let filteredCategories = [
                ...state.categories,
            ];

            if (search) {
                filteredCategories =
                    filteredCategories.filter((category) => {
                        return (
                            category.name
                                .toLowerCase()
                                .includes(search) ||
                            category.description
                                .toLowerCase()
                                .includes(search)
                        );
                    });
            }

            if (status !== null) {
                const active = status === "true";

                filteredCategories =
                    filteredCategories.filter(
                        (category) =>
                            Boolean(category.status) === active
                    );
            }

            const totalItems = filteredCategories.length;

            const totalPages = Math.max(
                1,
                Math.ceil(totalItems / limit)
            );

            const currentPage = Math.min(
                Math.max(page, 1),
                totalPages
            );

            const startIndex =
                (currentPage - 1) * limit;

            const items = filteredCategories.slice(
                startIndex,
                startIndex + limit
            );

            return route.fulfill(
                jsonResponse({
                    data: {
                        items,
                        pagination: {
                            page: currentPage,
                            limit,
                            totalItems,
                            totalPages,
                        },
                    },
                })
            );
        }

        /* ---------------------------------------------
           CREATE RESOURCE CATEGORY
        --------------------------------------------- */

        if (
            pathname.endsWith("/admin/resource-categories") &&
            method === "POST"
        ) {
            const body = request.postDataJSON();

            if (state.failCreate) {
                return route.fulfill(
                    jsonResponse(
                        {
                            message:
                                "Erreur lors de la création de la catégorie.",
                        },
                        400
                    )
                );
            }

            const department = state.departments.find(
                (item) =>
                    item.id === Number(body.department_id)
            );

            const newCategory = {
                id:
                    Math.max(
                        0,
                        ...state.categories.map((item) =>
                            Number(item.id)
                        )
                    ) + 1,

                name: body.name,
                description: body.description || "",
                status: body.status,
                department_id: Number(body.department_id),
                department_name: department?.name || null,
                created_at: new Date().toISOString(),
            };

            state.categories.unshift(newCategory);
            state.lastCreatedCategory = {
                ...body,
            };

            return route.fulfill(
                jsonResponse(
                    {
                        message: "Catégorie créée avec succès.",
                        data: newCategory,
                    },
                    201
                )
            );
        }

        /* ---------------------------------------------
           UPDATE CATEGORY STATUS
           PATCH /:id/status
        --------------------------------------------- */

        const statusMatch = pathname.match(
            /\/admin\/resource-categories\/([^/]+)\/status$/
        );

        if (statusMatch && method === "PATCH") {
            const id = Number(
                decodeURIComponent(statusMatch[1])
            );

            const body = request.postDataJSON();

            if (state.failStatusUpdate) {
                return route.fulfill(
                    jsonResponse(
                        {
                            message:
                                "Impossible de modifier le statut.",
                        },
                        500
                    )
                );
            }

            const category = state.categories.find(
                (item) => Number(item.id) === id
            );

            if (!category) {
                return route.fulfill(
                    jsonResponse(
                        {
                            message: "Catégorie introuvable.",
                        },
                        404
                    )
                );
            }

            category.status = body.status;

            state.lastStatusUpdate = {
                id,
                status: body.status,
                method: "PATCH",
            };

            return route.fulfill(
                jsonResponse({
                    message: "Statut modifié avec succès.",
                    data: category,
                })
            );
        }

        /* ---------------------------------------------
           GET CATEGORY BY ID
        --------------------------------------------- */

        const categoryGetMatch = pathname.match(
            /\/admin\/resource-categories\/([^/]+)$/
        );

        if (categoryGetMatch && method === "GET") {
            const id = Number(
                decodeURIComponent(categoryGetMatch[1])
            );

            const category = state.categories.find(
                (item) => Number(item.id) === id
            );

            if (!category) {
                return route.fulfill(
                    jsonResponse(
                        {
                            message: "Catégorie introuvable.",
                        },
                        404
                    )
                );
            }

            return route.fulfill(
                jsonResponse({
                    data: category,
                })
            );
        }

        /* ---------------------------------------------
           UPDATE RESOURCE CATEGORY
           PUT /:id
        --------------------------------------------- */

        const categoryUpdateMatch = pathname.match(
            /\/admin\/resource-categories\/([^/]+)$/
        );

        if (categoryUpdateMatch && method === "PUT") {
            const id = Number(
                decodeURIComponent(categoryUpdateMatch[1])
            );

            const body = request.postDataJSON();

            if (state.failUpdate) {
                return route.fulfill(
                    jsonResponse(
                        {
                            message:
                                "Erreur lors de la mise à jour de la catégorie.",
                        },
                        400
                    )
                );
            }

            const category = state.categories.find(
                (item) => Number(item.id) === id
            );

            if (!category) {
                return route.fulfill(
                    jsonResponse(
                        {
                            message: "Catégorie introuvable.",
                        },
                        404
                    )
                );
            }

            Object.assign(category, {
                name: body.name,
                description: body.description || "",
                status: body.status,
                department_id: Number(body.department_id),
                department_name:
                    state.departments.find(
                        (department) =>
                            department.id ===
                            Number(body.department_id)
                    )?.name || null,
            });

            state.lastUpdatedCategory = {
                id,
                ...body,
            };

            return route.fulfill(
                jsonResponse({
                    message:
                        "Catégorie mise à jour avec succès.",
                    data: category,
                })
            );
        }

        /* ---------------------------------------------
           DELETE RESOURCE CATEGORY
        --------------------------------------------- */

        const categoryDeleteMatch = pathname.match(
            /\/admin\/resource-categories\/([^/]+)$/
        );

        if (categoryDeleteMatch && method === "DELETE") {
            const id = Number(
                decodeURIComponent(categoryDeleteMatch[1])
            );

            if (state.failDelete) {
                return route.fulfill(
                    jsonResponse(
                        {
                            message:
                                "Impossible de supprimer cette catégorie.",
                        },
                        400
                    )
                );
            }

            const exists = state.categories.some(
                (item) => Number(item.id) === id
            );

            if (!exists) {
                return route.fulfill(
                    jsonResponse(
                        {
                            message: "Catégorie introuvable.",
                        },
                        404
                    )
                );
            }

            state.categories = state.categories.filter(
                (item) => Number(item.id) !== id
            );

            state.lastDeletedId = id;

            return route.fulfill(
                jsonResponse({
                    message:
                        "Catégorie supprimée avec succès.",
                })
            );
        }

        /* ---------------------------------------------
           FALLBACK
        --------------------------------------------- */

        return route.fulfill(
            jsonResponse(
                {
                    message: `Route mock non gérée : ${method} ${pathname}`,
                },
                404
            )
        );
    };

    return {
        state,
        handler,
    };
}

/* =========================================================
   AUTHENTIFICATION
========================================================= */

async function loginAsAdmin(page) {
    if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
        throw new Error(
            "ADMIN_EMAIL et ADMIN_PASSWORD doivent être définis dans tests/.env.test."
        );
    }

    await page.goto(`${BASE_URL}/login`);

    await page.evaluate(() => {
        localStorage.clear();
        sessionStorage.clear();
    });

    await page.reload();

    await page.locator("#login-email").fill(ADMIN_EMAIL);

    await page
        .locator("#login-password")
        .fill(ADMIN_PASSWORD);

    await page
        .getByRole("button", {
            name: /se connecter/i,
        })
        .click();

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

/* =========================================================
   CONFIGURATION DES TESTS
========================================================= */

test.describe("Admin - Gestion des catégories de ressources", () => {
    let api;

    test.beforeEach(async ({ page }) => {
        api = createApiMocks();

        await page.route(
            "**/api/admin/**",
            api.handler
        );

        await loginAsAdmin(page);

        await page.goto(
            `${BASE_URL}/admin/resource-categories`
        );

        await expect(
            page.locator(".arc-table")
        ).toBeVisible();

        await expect(
            page.locator(".arc-table tbody tr")
        ).toHaveCount(10);
    });

    /* =====================================================
       01 - AFFICHAGE INITIAL
    ===================================================== */

    test("01 - Afficher la page des catégories", async ({
        page,
    }) => {
        await expect(
            page.getByRole("heading", {
                name: "Catégories de ressources",
            })
        ).toBeVisible();

        await expect(
            page.getByText("Catégories enregistrées")
        ).toBeVisible();

        await expect(
            page.locator(".arc-summary strong")
        ).toHaveText("23");

        await expect(
            page.locator(".arc-pagination-info")
        ).toContainText("1–10");

        await expect(
            page.locator(".arc-pagination-info")
        ).toContainText("23");
    });

    /* =====================================================
       02 - PREMIÈRE PAGE
    ===================================================== */

    test("02 - Afficher les catégories de la première page", async ({
        page,
    }) => {
        const rows = page.locator(".arc-table tbody tr");

        await expect(rows).toHaveCount(10);

        await expect(
            rows.first()
        ).toContainText("Ordinateurs");

        await expect(
            rows.nth(1)
        ).toContainText("Imprimantes");

        await expect(
            page.locator(".arc-page-indicator")
        ).toContainText("Page 1 / 3");
    });

    /* =====================================================
       03 - PAGINATION SUIVANTE
    ===================================================== */

    test("03 - Passer à la page suivante", async ({
        page,
    }) => {
        await page
            .getByRole("button", {
                name: "Suivant",
            })
            .click();

        await expect(
            page.locator(".arc-page-indicator")
        ).toContainText("Page 2 / 3");

        await expect(
            page.locator(".arc-table tbody tr")
        ).toHaveCount(10);

        await expect(
            page.locator(".arc-table tbody")
        ).toContainText("Serveurs");
    });

    /* =====================================================
       04 - PAGINATION PRÉCÉDENTE
    ===================================================== */

    test("04 - Revenir à la page précédente", async ({
        page,
    }) => {
        await page
            .getByRole("button", {
                name: "Suivant",
            })
            .click();

        await expect(
            page.locator(".arc-page-indicator")
        ).toContainText("Page 2 / 3");

        await page
            .getByRole("button", {
                name: "Précédent",
            })
            .click();

        await expect(
            page.locator(".arc-page-indicator")
        ).toContainText("Page 1 / 3");
    });

    /* =====================================================
       05 - DERNIÈRE PAGE
    ===================================================== */

    test("05 - Accéder à la dernière page", async ({
        page,
    }) => {
        await page
            .getByRole("button", {
                name: "Dernière page",
            })
            .click();

        await expect(
            page.locator(".arc-page-indicator")
        ).toContainText("Page 3 / 3");

        await expect(
            page.locator(".arc-table tbody tr")
        ).toHaveCount(3);
    });

    /* =====================================================
       06 - PREMIÈRE PAGE
    ===================================================== */

    test("06 - Revenir directement à la première page", async ({
        page,
    }) => {
        await page
            .getByRole("button", {
                name: "Dernière page",
            })
            .click();

        await expect(
            page.locator(".arc-page-indicator")
        ).toContainText("Page 3 / 3");

        await page
            .getByRole("button", {
                name: "Première page",
            })
            .click();

        await expect(
            page.locator(".arc-page-indicator")
        ).toContainText("Page 1 / 3");
    });

    /* =====================================================
       07 - CHANGER LE NOMBRE DE LIGNES
    ===================================================== */

    test("07 - Modifier le nombre de catégories par page", async ({
        page,
    }) => {
        await page
            .locator("#arc-limit")
            .selectOption("25");

        await expect(
            page.locator(".arc-table tbody tr")
        ).toHaveCount(23);

        await expect(
            page.locator(".arc-page-indicator")
        ).toContainText("Page 1 / 1");

        await expect(
            page.locator(".arc-pagination-info")
        ).toContainText("1–23");
    });

    /* =====================================================
       08 - RECHERCHE PAR NOM
    ===================================================== */

    test("08 - Rechercher une catégorie par son nom", async ({
        page,
    }) => {
        await page
            .locator("#arc-search")
            .fill("Ordinateurs");

        await expect(
            page.locator(".arc-table tbody")
        ).toContainText("Ordinateurs");

        await expect(
            page.locator(".arc-table tbody tr")
        ).toHaveCount(1);

        await expect(
            page.locator(".arc-pagination-info")
        ).toContainText("1 catégorie(s)");
    });

    /* =====================================================
       09 - RECHERCHE PAR DESCRIPTION
    ===================================================== */

    test("09 - Rechercher une catégorie par sa description", async ({
        page,
    }) => {
        await page
            .locator("#arc-search")
            .fill("Description de la catégorie Imprimantes");

        await expect(
            page.locator(".arc-table tbody")
        ).toContainText("Imprimantes");

        await expect(
            page.locator(".arc-table tbody tr")
        ).toHaveCount(1);
    });

    /* =====================================================
       10 - RECHERCHE SANS RÉSULTAT
    ===================================================== */

    test("10 - Afficher un message si aucun résultat ne correspond", async ({
        page,
    }) => {
        await page
            .locator("#arc-search")
            .fill("CategorieInexistanteXYZ");

        await expect(
            page.getByText("Aucun résultat trouvé")
        ).toBeVisible();

        await expect(
            page.locator(".arc-table tbody tr")
        ).toHaveCount(1);

        await expect(
            page.locator(".arc-table tbody")
        ).toContainText(
            "Modifiez vos critères de recherche."
        );
    });

    /* =====================================================
       11 - FILTRE ACTIVES
    ===================================================== */
/* =====================================================
   11 - FILTRE ACTIVES
===================================================== */

test("11 - Filtrer uniquement les catégories actives", async ({
    page,
}) => {
    await page
        .locator("#arc-status")
        .selectOption("true");

    const rows = page.locator(".arc-table tbody tr");

    // 12 catégories actives au total, mais 10 par page.
    await expect(rows).toHaveCount(10);

    // Vérifier les informations de pagination.
    await expect(
        page.locator(".arc-pagination-info")
    ).toContainText("1–10");

    await expect(
        page.locator(".arc-pagination-info")
    ).toContainText("12");

    // Vérifier que toutes les catégories affichées sont actives.
    await expect(
        page.locator(".arc-table tbody")
    ).not.toContainText("Inactive");

    // Vérifier le paramètre transmis à l'API.
    await expect
        .poll(() => api.state.getCategoriesCalls.at(-1)?.status)
        .toBe("true");

    // Vérifier le nombre total de catégories actives.
    const activeCategories = api.state.categories.filter(
        (category) => category.status === true
    );

    expect(activeCategories).toHaveLength(12);
});

    /* =====================================================
       12 - FILTRE INACTIVES
    ===================================================== */

    test("12 - Filtrer uniquement les catégories inactives", async ({
        page,
    }) => {
        await page
            .locator("#arc-status")
            .selectOption("false");

        await expect(
            page.locator(".arc-table tbody tr")
        ).toHaveCount(10);

        const lastCall =
            api.state.getCategoriesCalls.at(-1);

        expect(lastCall.status).toBe("false");
    });

    /* =====================================================
       13 - COMBINER RECHERCHE ET FILTRE
    ===================================================== */

    test("13 - Combiner la recherche et le filtre de statut", async ({
        page,
    }) => {
        await page
            .locator("#arc-search")
            .fill("Ordinateurs");

        await page
            .locator("#arc-status")
            .selectOption("true");

        await expect(
            page.locator(".arc-table tbody")
        ).toContainText("Ordinateurs");

        await expect(
            page.locator(".arc-table tbody tr")
        ).toHaveCount(1);

        const lastCall =
            api.state.getCategoriesCalls.at(-1);

        expect(lastCall.search).toBe("ordinateurs");
        expect(lastCall.status).toBe("true");
    });

    /* =====================================================
       14 - ACTUALISER
    ===================================================== */

    test("14 - Actualiser les catégories et les départements", async ({
        page,
    }) => {
        const previousCategoryCalls =
            api.state.getCategoriesCalls.length;

        const previousDepartmentCalls =
            api.state.getDepartmentsCalls.length;

        await page
            .getByRole("button", {
                name: /actualiser/i,
            })
            .click();

        await expect
            .poll(
                () =>
                    api.state.getCategoriesCalls.length
            )
            .toBeGreaterThan(previousCategoryCalls);

        await expect
            .poll(
                () =>
                    api.state.getDepartmentsCalls.length
            )
            .toBeGreaterThan(previousDepartmentCalls);
    });

    /* =====================================================
       15 - OUVRIR LA MODALE DE CRÉATION
    ===================================================== */

    test("15 - Ouvrir la modale de création d'une catégorie", async ({
        page,
    }) => {
        await page
            .getByRole("button", {
                name: /ajouter une catégorie/i,
            })
            .first()
            .click();

        await expect(
            page.getByRole("dialog")
        ).toBeVisible();

        await expect(
            page.getByRole("heading", {
                name: "Nouvelle catégorie",
            })
        ).toBeVisible();

        await expect(
            page.locator("#arc-name")
        ).toHaveValue("");

        await expect(
            page.locator("#arc-description")
        ).toHaveValue("");

        await expect(
            page.locator("#arc-department")
        ).toBeEnabled();

        await expect(
            page.locator("#arc-department option")
        ).toHaveCount(4);
    });

    /* =====================================================
       16 - VALIDATION NOM OBLIGATOIRE
    ===================================================== */

    test("16 - Refuser une catégorie avec un nom composé uniquement d'espaces", async ({
        page,
    }) => {
        await page
            .getByRole("button", {
                name: /ajouter une catégorie/i,
            })
            .first()
            .click();

        await page.locator("#arc-name").fill("   ");

        await page
            .locator("#arc-department")
            .selectOption("1");

        await page
            .getByRole("button", {
                name: "Créer la catégorie",
            })
            .click();

        await expect(
            page.getByRole("alert")
        ).toContainText(
            "Le nom de la catégorie est obligatoire."
        );

        expect(
            api.state.lastCreatedCategory
        ).toBeNull();
    });

    /* =====================================================
       17 - VALIDATION DÉPARTEMENT
    ===================================================== */
/* =====================================================
   17 - VALIDATION DÉPARTEMENT
===================================================== */

test("17 - Refuser la création sans département valide", async ({
    page,
}) => {
    await page
        .getByRole("button", {
            name: /ajouter une catégorie/i,
        })
        .first()
        .click();

    await expect(
        page.getByRole("dialog")
    ).toBeVisible();

    await page
        .locator("#arc-name")
        .fill("Nouvelle catégorie test");

    // Aucun département sélectionné.
    await page
        .locator("#arc-department")
        .selectOption("");

    // Désactiver la validation HTML native pour vérifier
    // le message de validation personnalisé de React.
    await page
        .locator(".arc-form")
        .evaluate((form) => {
            form.noValidate = true;
        });

    await page
        .getByRole("button", {
            name: "Créer la catégorie",
        })
        .click();

    await expect(
        page.getByRole("alert")
    ).toContainText(
        "Veuillez sélectionner un département valide."
    );

    // Vérifier qu'aucune requête de création n'a été effectuée.
    expect(
        api.state.lastCreatedCategory
    ).toBeNull();

    // La modale doit rester ouverte.
    await expect(
        page.getByRole("dialog")
    ).toBeVisible();
});
    /* =====================================================
       18 - CRÉATION
    ===================================================== */

    test("18 - Créer une nouvelle catégorie", async ({
        page,
    }) => {
        await page
            .getByRole("button", {
                name: /ajouter une catégorie/i,
            })
            .first()
            .click();

        await page
            .locator("#arc-name")
            .fill("Matériel de test");

        await page
            .locator("#arc-description")
            .fill("Catégorie créée pendant le test Playwright.");

        await page
            .locator("#arc-department")
            .selectOption("1");

        await page
            .locator("#arc-active")
            .check();

        await page
            .getByRole("button", {
                name: "Créer la catégorie",
            })
            .click();

        await expect(
            page.locator(".arc-alert-success")
        ).toContainText(
            "Catégorie créée avec succès."
        );

        await expect(
            page.locator(".arc-modal-overlay")
        ).toHaveCount(0);

        expect(
            api.state.lastCreatedCategory
        ).toEqual({
            name: "Matériel de test",
            description:
                "Catégorie créée pendant le test Playwright.",
            status: true,
            department_id: 1,
        });

        await expect(
            page.locator(".arc-table tbody")
        ).toContainText("Matériel de test");
    });

    /* =====================================================
       19 - ERREUR CRÉATION
    ===================================================== */

    test("19 - Afficher une erreur si la création échoue", async ({
        page,
    }) => {
        api.state.failCreate = true;

        await page
            .getByRole("button", {
                name: /ajouter une catégorie/i,
            })
            .first()
            .click();

        await page
            .locator("#arc-name")
            .fill("Catégorie erreur");

        await page
            .locator("#arc-department")
            .selectOption("1");

        await page
            .getByRole("button", {
                name: "Créer la catégorie",
            })
            .click();

        await expect(
            page.locator(".arc-modal-overlay")
        ).toBeVisible();

        await expect(
            page.locator(".arc-form [role='alert']")
        ).toContainText(
            "Erreur lors de la création de la catégorie."
        );
    });

    /* =====================================================
       20 - FERMETURE MODALE CRÉATION
    ===================================================== */

    test("20 - Fermer la modale de création et réinitialiser le formulaire", async ({
        page,
    }) => {
        await page
            .getByRole("button", {
                name: /ajouter une catégorie/i,
            })
            .first()
            .click();

        await page
            .locator("#arc-name")
            .fill("Catégorie temporaire");

        await page
            .getByRole("button", {
                name: "Annuler",
            })
            .click();

        await expect(
            page.locator(".arc-modal-overlay")
        ).toHaveCount(0);

        await page
            .getByRole("button", {
                name: /ajouter une catégorie/i,
            })
            .first()
            .click();

        await expect(
            page.locator("#arc-name")
        ).toHaveValue("");
    });

    /* =====================================================
       21 - OUVRIR MODIFICATION
    ===================================================== */

    test("21 - Ouvrir la modale de modification avec les données existantes", async ({
        page,
    }) => {
        const row = page
            .locator(".arc-table tbody tr")
            .filter({
                hasText: "Ordinateurs",
            });

        await row
            .getByRole("button", {
                name: "Modifier Ordinateurs",
            })
            .click();

        await expect(
            page.getByRole("heading", {
                name: "Modifier la catégorie",
            })
        ).toBeVisible();

        await expect(
            page.locator("#arc-name")
        ).toHaveValue("Ordinateurs");

        await expect(
            page.locator("#arc-description")
        ).toHaveValue(
            "Description de la catégorie Ordinateurs"
        );

        await expect(
            page.locator("#arc-department")
        ).toHaveValue("1");

        await expect(
            page.locator("#arc-active")
        ).toBeChecked();
    });

    /* =====================================================
       22 - MODIFICATION
    ===================================================== */

    test("22 - Modifier une catégorie existante", async ({
        page,
    }) => {
        const row = page
            .locator(".arc-table tbody tr")
            .filter({
                hasText: "Ordinateurs",
            });

        await row
            .getByRole("button", {
                name: "Modifier Ordinateurs",
            })
            .click();

        await page
            .locator("#arc-name")
            .fill("Ordinateurs portables");

        await page
            .locator("#arc-description")
            .fill("Ordinateurs destinés aux collaborateurs.");

        await page
            .locator("#arc-department")
            .selectOption("2");

        await page
            .getByRole("button", {
                name: "Enregistrer les modifications",
            })
            .click();

        await expect(
            page.locator(".arc-alert-success")
        ).toContainText(
            "Catégorie mise à jour avec succès."
        );

        expect(
            api.state.lastUpdatedCategory
        ).toEqual({
            id: 1,
            name: "Ordinateurs portables",
            description:
                "Ordinateurs destinés aux collaborateurs.",
            status: true,
            department_id: 2,
        });

        await expect(
            page.locator(".arc-table tbody")
        ).toContainText("Ordinateurs portables");

        await expect(
            page.locator(".arc-table tbody")
        ).toContainText("Ressources Humaines");
    });

    /* =====================================================
       23 - ERREUR MODIFICATION
    ===================================================== */

    test("23 - Afficher une erreur si la modification échoue", async ({
        page,
    }) => {
        api.state.failUpdate = true;

        const row = page
            .locator(".arc-table tbody tr")
            .filter({
                hasText: "Ordinateurs",
            });

        await row
            .getByRole("button", {
                name: "Modifier Ordinateurs",
            })
            .click();

        await page
            .locator("#arc-name")
            .fill("Nom modifié");

        await page
            .getByRole("button", {
                name: "Enregistrer les modifications",
            })
            .click();

        await expect(
            page.locator(".arc-modal-overlay")
        ).toBeVisible();

        await expect(
            page.locator(".arc-form [role='alert']")
        ).toContainText(
            "Erreur lors de la mise à jour de la catégorie."
        );
    });

    /* =====================================================
       24 - OUVRIR CONFIRMATION DÉSACTIVATION
    ===================================================== */

    test("24 - Ouvrir la confirmation de désactivation", async ({
        page,
    }) => {
        const row = page
            .locator(".arc-table tbody tr")
            .filter({
                hasText: "Ordinateurs",
            });

        await row
            .getByRole("button", {
                name: "Désactiver Ordinateurs",
            })
            .click();

        await expect(
            page.getByRole("alertdialog")
        ).toBeVisible();

        await expect(
            page.getByRole("heading", {
                name: "Confirmer la désactivation",
            })
        ).toBeVisible();

        await expect(
            page.getByRole("alertdialog")
        ).toContainText("Ordinateurs");

        expect(
            api.state.lastStatusUpdate
        ).toBeNull();
    });

    /* =====================================================
       25 - ANNULER DÉSACTIVATION
    ===================================================== */

    test("25 - Annuler la désactivation d'une catégorie", async ({
        page,
    }) => {
        const row = page
            .locator(".arc-table tbody tr")
            .filter({
                hasText: "Ordinateurs",
            });

        await row
            .getByRole("button", {
                name: "Désactiver Ordinateurs",
            })
            .click();

        await page
            .getByRole("button", {
                name: "Annuler",
            })
            .click();

        await expect(
            page.getByRole("alertdialog")
        ).toHaveCount(0);

        expect(
            api.state.lastStatusUpdate
        ).toBeNull();
    });

    /* =====================================================
       26 - CONFIRMER DÉSACTIVATION
    ===================================================== */
/* =====================================================
   26 - CONFIRMER DÉSACTIVATION
===================================================== */

test("26 - Désactiver une catégorie après confirmation", async ({
    page,
}) => {
    const row = page
        .locator(".arc-table tbody tr")
        .filter({
            hasText: "Ordinateurs",
        });

    await expect(row).toBeVisible();

    // Vérifier que la catégorie est initialement active.
    expect(
        api.state.categories.find(
            (category) => category.id === 1
        ).status
    ).toBe(true);

    await row
        .getByRole("button", {
            name: "Désactiver Ordinateurs",
        })
        .click();

    // Vérifier la confirmation.
    await expect(
        page.getByRole("alertdialog")
    ).toBeVisible();

    await expect(
        page.getByRole("heading", {
            name: "Confirmer la désactivation",
        })
    ).toBeVisible();

    await page
        .getByRole("button", {
            name: "Oui, désactiver",
        })
        .click();

    // Vérifier le message de succès.
    await expect(
        page.locator(".arc-alert-success")
    ).toContainText(
        "La catégorie « Ordinateurs » a été désactivée avec succès."
    );

    // Vérifier que le statut a réellement été modifié dans le mock.
    await expect
        .poll(() =>
            api.state.categories.find(
                (category) => category.id === 1
            )?.status
        )
        .toBe(false);

    // Vérifier le statut affiché dans le tableau.
    const updatedRow = page
        .locator(".arc-table tbody tr")
        .filter({
            hasText: "Ordinateurs",
        });

    await expect(updatedRow).toContainText("Inactive");

    // Vérifier la fermeture de la confirmation.
    await expect(
        page.getByRole("alertdialog")
    ).toHaveCount(0);
});

    /* =====================================================
       27 - ACTIVER UNE CATÉGORIE
    ===================================================== */

    test("27 - Activer une catégorie inactive après confirmation", async ({
        page,
    }) => {
        const row = page
            .locator(".arc-table tbody tr")
            .filter({
                hasText: "Imprimantes",
            });

        await expect(row).toContainText("Inactive");

        await row
            .getByRole("button", {
                name: "Activer Imprimantes",
            })
            .click();

        await expect(
            page.getByRole("heading", {
                name: "Confirmer l'activation",
            })
        ).toBeVisible();

        await page
            .getByRole("button", {
                name: "Oui, activer",
            })
            .click();

        await expect(
            page.locator(".arc-alert-success")
        ).toContainText(
            "La catégorie « Imprimantes » a été activée avec succès."
        );

        expect(
            api.state.lastStatusUpdate
        ).toEqual({
            id: 2,
            status: true,
            method: "PATCH",
        });

        await expect(
            page.locator(".arc-table tbody tr")
                .filter({
                    hasText: "Imprimantes",
                })
        ).toContainText("Active");
    });

    /* =====================================================
       28 - ERREUR CHANGEMENT STATUT
    ===================================================== */

    test("28 - Afficher une erreur si le changement de statut échoue", async ({
        page,
    }) => {
        api.state.failUpdate = true;

        const row = page
            .locator(".arc-table tbody tr")
            .filter({
                hasText: "Ordinateurs",
            });

        await row
            .getByRole("button", {
                name: "Désactiver Ordinateurs",
            })
            .click();

        await page
            .getByRole("button", {
                name: "Oui, désactiver",
            })
            .click();

        await expect(
            page.locator(".arc-alert-error")
        ).toContainText(
            "Erreur lors de la mise à jour de la catégorie."
        );

        await expect(
            page.getByRole("alertdialog")
        ).toBeVisible();

        expect(
            api.state.categories.find(
                (category) => category.id === 1
            ).status
        ).toBe(true);
    });

    /* =====================================================
       29 - OUVRIR CONFIRMATION SUPPRESSION
    ===================================================== */

    test("29 - Ouvrir la confirmation de suppression", async ({
        page,
    }) => {
        const row = page
            .locator(".arc-table tbody tr")
            .filter({
                hasText: "Ordinateurs",
            });

        await row
            .getByRole("button", {
                name: "Supprimer Ordinateurs",
            })
            .click();

        await expect(
            page.getByRole("alertdialog")
        ).toBeVisible();

        await expect(
            page.getByRole("heading", {
                name: "Confirmer la suppression",
            })
        ).toBeVisible();

        await expect(
            page.getByRole("alertdialog")
        ).toContainText("Ordinateurs");

        expect(api.state.lastDeletedId).toBeNull();
    });

    /* =====================================================
       30 - ANNULER SUPPRESSION
    ===================================================== */

    test("30 - Annuler la suppression d'une catégorie", async ({
        page,
    }) => {
        const row = page
            .locator(".arc-table tbody tr")
            .filter({
                hasText: "Ordinateurs",
            });

        await row
            .getByRole("button", {
                name: "Supprimer Ordinateurs",
            })
            .click();

        await page
            .getByRole("button", {
                name: "Annuler",
            })
            .click();

        await expect(
            page.getByRole("alertdialog")
        ).toHaveCount(0);

        await expect(
            page.locator(".arc-table tbody")
        ).toContainText("Ordinateurs");

        expect(api.state.lastDeletedId).toBeNull();
    });

    /* =====================================================
       31 - CONFIRMER SUPPRESSION
    ===================================================== */

    test("31 - Supprimer une catégorie après confirmation", async ({
        page,
    }) => {
        const initialRows = page.locator(
            ".arc-table tbody tr"
        );

        await expect(initialRows).toHaveCount(10);

        const row = initialRows.filter({
            hasText: "Ordinateurs",
        });

        await expect(row).toHaveCount(1);

        await row
            .getByRole("button", {
                name: "Supprimer Ordinateurs",
            })
            .click();

        const modal = page.getByRole("alertdialog");

        await expect(modal).toBeVisible();
        await expect(modal).toContainText("Ordinateurs");

        await page
            .getByRole("button", {
                name: "Oui, supprimer",
            })
            .click();

        await expect
            .poll(() => api.state.lastDeletedId)
            .toBe(1);

        await expect(modal).toHaveCount(0);

        await expect(initialRows).toHaveCount(10);

        await expect(
            page.getByText("Ordinateurs", {
                exact: true,
            })
        ).toHaveCount(0);

        await expect(
            page.locator(".arc-alert-success")
        ).toContainText(
            "La catégorie « Ordinateurs » a été supprimée avec succès."
        );
    });

    /* =====================================================
       32 - ERREUR SUPPRESSION
    ===================================================== */

    test("32 - Afficher une erreur si la suppression échoue", async ({
        page,
    }) => {
        api.state.failDelete = true;

        const row = page
            .locator(".arc-table tbody tr")
            .filter({
                hasText: "Ordinateurs",
            });

        await row
            .getByRole("button", {
                name: "Supprimer Ordinateurs",
            })
            .click();

        await page
            .getByRole("button", {
                name: "Oui, supprimer",
            })
            .click();

        await expect(
            page.locator(".arc-alert-error")
        ).toContainText(
            "Impossible de supprimer cette catégorie."
        );

        await expect(
            page.getByRole("alertdialog")
        ).toBeVisible();

        await expect(
            page.locator(".arc-table tbody")
        ).toContainText("Ordinateurs");

        expect(api.state.lastDeletedId).toBeNull();
    });

    /* =====================================================
       33 - FERMER ALERTE SUCCÈS
    ===================================================== */

    test("33 - Fermer le message de succès", async ({
        page,
    }) => {
        const row = page
            .locator(".arc-table tbody tr")
            .filter({
                hasText: "Ordinateurs",
            });

        await row
            .getByRole("button", {
                name: "Supprimer Ordinateurs",
            })
            .click();

        await page
            .getByRole("button", {
                name: "Oui, supprimer",
            })
            .click();

        const successAlert = page.locator(
            ".arc-alert-success"
        );

        await expect(successAlert).toBeVisible();

        await successAlert
            .getByRole("button", {
                name: "Fermer le message",
            })
            .click();

        await expect(successAlert).toHaveCount(0);
    });

    /* =====================================================
       34 - ERREUR CHARGEMENT CATÉGORIES
    ===================================================== */

    test("34 - Afficher une erreur si le chargement des catégories échoue", async ({
        page,
    }) => {
        api.state.failGetCategories = true;

        await page
            .getByRole("button", {
                name: /actualiser/i,
            })
            .click();

        await expect(
            page.locator(".arc-alert-error")
        ).toContainText(
            "Erreur lors du chargement des catégories."
        );

        await expect(
            page.locator(".arc-table tbody")
        ).toContainText("Aucune catégorie disponible");
    });

    /* =====================================================
       35 - ERREUR CHARGEMENT DÉPARTEMENTS
    ===================================================== */
/* =====================================================
   35 - ERREUR CHARGEMENT DÉPARTEMENTS
===================================================== */

test("35 - Afficher une erreur si le chargement des départements échoue", async ({
    page,
}) => {
    // Activer l'erreur avant le nouveau chargement.
    api.state.failGetDepartments = true;

    const previousDepartmentCalls =
        api.state.getDepartmentsCalls.length;

    // Recharger la page pour déclencher une nouvelle requête GET.
    await page.reload();

    // Attendre le chargement de la page.
    await expect(
        page.locator(".arc-table")
    ).toBeVisible();

    // Vérifier que l'API des départements a été appelée à nouveau.
    await expect
        .poll(
            () => api.state.getDepartmentsCalls.length
        )
        .toBeGreaterThan(previousDepartmentCalls);

    // Ouvrir la modale de création.
    await page
        .getByRole("button", {
            name: /ajouter une catégorie/i,
        })
        .first()
        .click();

    await expect(
        page.getByRole("dialog")
    ).toBeVisible();

    // Vérifier le message d'erreur.
    await expect(
        page.locator(".arc-department-error")
    ).toBeVisible();

    await expect(
        page.locator(".arc-department-error")
    ).toContainText(
        "Impossible de charger les départements."
    );

    // Vérifier la présence du bouton de nouvelle tentative.
    await expect(
        page.getByRole("button", {
            name: "Réessayer",
        })
    ).toBeVisible();
});
});
