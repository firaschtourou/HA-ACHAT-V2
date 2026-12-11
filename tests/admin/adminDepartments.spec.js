
const { test, expect } = require("@playwright/test");
const path = require("path");

require("dotenv").config({
    path: path.resolve(__dirname, "../.env.test"),
});

/* =========================================================
   CONFIGURATION
========================================================= */

const BASE_URL =
    process.env.BASE_URL || "http://localhost:3000";

const ADMIN_EMAIL =
    process.env.ADMIN_EMAIL || "Admin.ha@ha.com";

const ADMIN_PASSWORD =
    process.env.ADMIN_PASSWORD || "1234567";

/* =========================================================
   DONNÉES DE TEST
========================================================= */

const INITIAL_USERS = [
    {
        id: 101,
        firstName: "Ahmed",
        lastName: "Ben Ali",
        email: "ahmed.benali@ha.com",
        role: "EMPLOYEE",
        departmentId: 1,
        department: "Informatique",
        position: "Technicien",
        status: true,
    },
    {
        id: 102,
        firstName: "Sarra",
        lastName: "Trabelsi",
        email: "sarra.trabelsi@ha.com",
        role: "MANAGER",
        departmentId: 2,
        department: "Ressources Humaines",
        position: "Responsable RH",
        status: true,
    },
    {
        id: 103,
        firstName: "Mohamed",
        lastName: "Gharbi",
        email: "mohamed.gharbi@ha.com",
        role: "RESPONSABLE_ACHAT",
        departmentId: 1,
        department: "Informatique",
        position: "Responsable Achat",
        status: true,
    },
    {
        id: 104,
        firstName: "Admin",
        lastName: "HA",
        email: "admin@ha.com",
        role: "ADMIN",
        departmentId: null,
        department: null,
        position: "Administrateur",
        status: true,
    },
];

const INITIAL_DEPARTMENTS = [
    {
        id: 1,
        name: "Informatique",
        code: "IT",
        managerId: null,
        managerName: "Aucun responsable",
        managerEmail: "",
        description: "Gestion du système informatique.",
        status: true,
    },
    {
        id: 2,
        name: "Ressources Humaines",
        code: "RH",
        managerId: 102,
        managerName: "Sarra Trabelsi",
        managerEmail: "sarra.trabelsi@ha.com",
        description: "Gestion des ressources humaines.",
        status: true,
    },
    {
        id: 3,
        name: "Marketing",
        code: "MKT",
        managerId: null,
        managerName: "",
        managerEmail: "",
        description: "Communication et marketing.",
        status: false,
    },
];

const INITIAL_MANAGERS = [
    {
        id: 102,
        firstName: "Sarra",
        lastName: "Trabelsi",
        email: "sarra.trabelsi@ha.com",
        role: "MANAGER",
        status: true,
    },
];

const INITIAL_CATEGORIES = [
    {
        id: 1,
        name: "Matériel informatique",
        status: true,
    },
];

/* =========================================================
   AUTHENTIFICATION
========================================================= */

async function loginAsAdmin(page) {
    if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
        test.skip(
            true,
            "Identifiants ADMIN absents du fichier .env.test"
        );
    }

    await page.goto(`${BASE_URL}/login`);

    await page.evaluate(() => {
        localStorage.clear();
        sessionStorage.clear();
    });

    await page.reload();

    await page.locator("#login-email").fill(ADMIN_EMAIL);
    await page.locator("#login-password").fill(ADMIN_PASSWORD);

    await page
        .getByRole("button", { name: /se connecter/i })
        .click();

    await expect(
        page.locator(".sidebar__logout")
    ).toBeVisible({ timeout: 15000 });

    await expect
        .poll(
            async () =>
                page.evaluate(() =>
                    localStorage.getItem("ha_it_access_token")
                )
        )
        .toBeTruthy();
}

/* =========================================================
   MOCKS API ADMIN
========================================================= */

function createApiMocks() {
    let users = INITIAL_USERS.map(user => ({ ...user }));

    let departments = INITIAL_DEPARTMENTS.map(
        department => ({ ...department })
    );

    const state = {
        failCreate: false,
        failUpdate: false,
        failDelete: false,
        failToggle: false,

        lastCreatedDepartment: null,
        lastUpdatedDepartment: null,
        lastToggle: null,
        lastDeletedId: null,

        emptyDepartments: false,
    };

    async function handler(route) {
        const request = route.request();
        const url = new URL(request.url());

        const pathname = url.pathname;
        const method = request.method();

        const json = (data, status = 200) =>
            route.fulfill({
                status,
                contentType: "application/json",
                body: JSON.stringify(data),
            });

        /* =================================================
           USERS
        ================================================= */

        if (
            pathname.endsWith("/admin/users") &&
            method === "GET"
        ) {
            return json({
                success: true,
                data: users,
            });
        }

        /* =================================================
           DEPARTMENT MANAGERS
        ================================================= */

        if (
            pathname.endsWith("/admin/departments/managers") &&
            method === "GET"
        ) {
            return json({
                success: true,
                data: INITIAL_MANAGERS,
            });
        }

        /* =================================================
           DEPARTMENTS - GET ALL
        ================================================= */

        if (
            pathname.endsWith("/admin/departments") &&
            method === "GET"
        ) {
            return json({
                success: true,
                data: state.emptyDepartments
                    ? []
                    : departments,
            });
        }

        /* =================================================
           DEPARTMENTS - CREATE
        ================================================= */

        if (
            pathname.endsWith("/admin/departments") &&
            method === "POST"
        ) {
            if (state.failCreate) {
                return json(
                    {
                        success: false,
                        message: "Erreur lors de la création du département.",
                    },
                    400
                );
            }

            const body = request.postDataJSON();

            state.lastCreatedDepartment = body;

            const manager = INITIAL_MANAGERS.find(
                item =>
                    String(item.id) === String(body.managerId)
            );

            const newDepartment = {
                id: 200,
                ...body,
                managerName: manager
                    ? `${manager.firstName} ${manager.lastName}`
                    : "",
                managerEmail: manager?.email || "",
            };

            departments.push(newDepartment);

            return json(
                {
                    success: true,
                    message: "Département créé avec succès.",
                    data: newDepartment,
                },
                201
            );
        }

        /* =================================================
           DEPARTMENTS - STATUS
        ================================================= */

        const departmentStatusMatch = pathname.match(
            /\/admin\/departments\/(\d+)\/status$/
        );

        if (
            departmentStatusMatch &&
            method === "PATCH"
        ) {
            if (state.failToggle) {
                return json(
                    {
                        success: false,
                        message: "Impossible de modifier le statut du département.",
                    },
                    400
                );
            }

            const id = Number(departmentStatusMatch[1]);
            const body = request.postDataJSON();

            state.lastToggle = {
                id,
                body,
            };

            const department = departments.find(
                item => Number(item.id) === id
            );

            if (!department) {
                return json(
                    {
                        success: false,
                        message: "Département introuvable.",
                    },
                    404
                );
            }

            department.status = body.status;

            return json({
                success: true,
                data: department,
            });
        }

        /* =================================================
           DEPARTMENTS - UPDATE / DELETE
        ================================================= */

        const departmentMatch = pathname.match(
            /\/admin\/departments\/(\d+)$/
        );

        if (departmentMatch) {
            const id = Number(departmentMatch[1]);

            /* UPDATE */

            if (method === "PUT") {
                if (state.failUpdate) {
                    return json(
                        {
                            success: false,
                            message: "Erreur lors de la modification du département.",
                        },
                        400
                    );
                }

                const body = request.postDataJSON();

                state.lastUpdatedDepartment = {
                    id,
                    body,
                };

                const index = departments.findIndex(
                    item => Number(item.id) === id
                );

                if (index === -1) {
                    return json(
                        {
                            success: false,
                            message: "Département introuvable.",
                        },
                        404
                    );
                }

                const manager = INITIAL_MANAGERS.find(
                    item =>
                        String(item.id) === String(body.managerId)
                );

                departments[index] = {
                    ...departments[index],
                    ...body,
                    managerName: manager
                        ? `${manager.firstName} ${manager.lastName}`
                        : "",
                    managerEmail: manager?.email || "",
                };

                return json({
                    success: true,
                    message: "Département modifié avec succès.",
                    data: departments[index],
                });
            }

            /* DELETE */

            if (method === "DELETE") {
                if (state.failDelete) {
                    return json(
                        {
                            success: false,
                            message: "Impossible de supprimer le département.",
                        },
                        400
                    );
                }

                const hasMembers = users.some(
                    user =>
                        String(user.departmentId) === String(id)
                );

                if (hasMembers) {
                    return json(
                        {
                            success: false,
                            message:
                                "Impossible de supprimer ce département car des utilisateurs y sont encore affectés.",
                        },
                        409
                    );
                }

                const exists = departments.some(
                    item => Number(item.id) === id
                );

                if (!exists) {
                    return json(
                        {
                            success: false,
                            message: "Département introuvable.",
                        },
                        404
                    );
                }

                state.lastDeletedId = id;

                departments = departments.filter(
                    item => Number(item.id) !== id
                );

                return json({
                    success: true,
                    message: "Département supprimé avec succès.",
                });
            }
        }

        /* =================================================
           RESOURCE CATEGORIES
        ================================================= */

        if (
            pathname.endsWith("/admin/resource-categories") &&
            method === "GET"
        ) {
            return json({
                success: true,
                data: {
                    items: INITIAL_CATEGORIES,
                    total: INITIAL_CATEGORIES.length,
                    page: 1,
                    limit: 100,
                },
            });
        }

        return route.continue();
    }

    return {
        handler,
        state,

        getUsers: () => users,

        getDepartments: () => departments,

        setDepartments: value => {
            departments = value.map(item => ({ ...item }));
        },
    };
}

/* =========================================================
   NAVIGATION
========================================================= */

async function openAdminDepartments(page) {
    await page.goto(`${BASE_URL}/admin/departments`);

    await expect(
        page.locator(".admin-departments")
    ).toBeVisible({ timeout: 15000 });
}

/* =========================================================
   HELPERS
========================================================= */

function getDepartmentCard(page, name) {
    return page
        .locator(".department-card")
        .filter({
            has: page.locator("h2").filter({
                hasText: new RegExp(`^${name}$`),
            }),
        });
}

async function openCreateModal(page) {
    await page
        .getByRole("button", {
            name: /ajouter un département/i,
        })
        .first()
        .click();

    await expect(
        page.getByRole("dialog")
    ).toBeVisible();
}

async function fillDepartmentForm(
    page,
    {
        name = "Département Test",
        code = "TEST",
        managerId = "",
        description = "Description du département test.",
        status = "ACTIVE",
    } = {}
) {
    const modal = page.getByRole("dialog");

    await modal
        .getByLabel(/nom du département/i)
        .fill(name);

    await modal
        .getByLabel(/code du département/i)
        .fill(code);

    await modal
        .getByLabel("Responsable")
        .selectOption(managerId);

    await modal
        .getByLabel("Description")
        .fill(description);

    await modal
        .getByLabel("Statut")
        .selectOption(status);
}

/* =========================================================
   TESTS
========================================================= */

test.describe("Admin - Gestion des départements", () => {
    let api;

    test.beforeEach(async ({ page }) => {
        api = createApiMocks();

        await page.route("**/api/admin/**", api.handler);

        await loginAsAdmin(page);

        await openAdminDepartments(page);
    });

    /* =====================================================
       01 - AFFICHAGE
    ===================================================== */

    test("01 - Afficher la page de gestion des départements", async ({
        page,
    }) => {
        await expect(
            page.locator(".admin-departments")
        ).toBeVisible();

        await expect(
            page.getByRole("heading", {
                name: "Départements",
            })
        ).toBeVisible();

        await expect(
            page.getByRole("button", {
                name: /ajouter un département/i,
            }).first()
        ).toBeVisible();

        await expect(
            page.locator(".department-card")
        ).toHaveCount(3);
    });

    /* =====================================================
       02 - INFORMATIONS
    ===================================================== */

    test("02 - Afficher les informations des départements", async ({
        page,
    }) => {
        const card = getDepartmentCard(page, "Informatique");

        await expect(card).toBeVisible();

        await expect(
            card.locator(".department-card__code")
        ).toHaveText("IT");

        await expect(
            card.locator(".department-card__description")
        ).toContainText("Gestion du système informatique.");

        await expect(card).toContainText("Aucun responsable");
    });

    /* =====================================================
       03 - NOMBRE DE MEMBRES
    ===================================================== */

    test("03 - Afficher le nombre correct de membres par département", async ({
        page,
    }) => {
        const itCard = getDepartmentCard(page, "Informatique");

        const rhCard = getDepartmentCard(
            page,
            "Ressources Humaines"
        );

        const marketingCard = getDepartmentCard(
            page,
            "Marketing"
        );

        await expect(itCard).toContainText("2 membres");
        await expect(rhCard).toContainText("1 membre");
        await expect(marketingCard).toContainText("0 membres");
    });

    /* =====================================================
       04 - RESPONSABLE
    ===================================================== */

    test("04 - Afficher le responsable et son email", async ({
        page,
    }) => {
        const card = getDepartmentCard(
            page,
            "Ressources Humaines"
        );

        await expect(
            card.locator(".department-card__manager")
        ).toContainText("Sarra Trabelsi");

        await expect(
            card.locator(".department-card__manager")
        ).toContainText("sarra.trabelsi@ha.com");
    });

    /* =====================================================
       05 - STATUT
    ===================================================== */

    test("05 - Afficher correctement les statuts des départements", async ({
        page,
    }) => {
        await expect(
            getDepartmentCard(page, "Informatique")
                .locator(".department-status")
        ).toHaveText("ACTIF");

        await expect(
            getDepartmentCard(page, "Marketing")
                .locator(".department-status")
        ).toHaveText("INACTIF");
    });

    /* =====================================================
       06 - MODALE CRÉATION
    ===================================================== */

    test("06 - Ouvrir la fenêtre de création d'un département", async ({
        page,
    }) => {
        await openCreateModal(page);

        const modal = page.getByRole("dialog");

        await expect(
            modal.getByRole("heading", {
                name: "Nouveau département",
            })
        ).toBeVisible();

        await expect(
            modal.getByLabel(/nom du département/i)
        ).toBeVisible();

        await expect(
            modal.getByLabel(/code du département/i)
        ).toBeVisible();

        await expect(
            modal.getByLabel("Responsable")
        ).toBeVisible();

        await expect(
            modal.getByLabel("Description")
        ).toBeVisible();

        await expect(
            modal.getByLabel("Statut")
        ).toBeVisible();
    });

    /* =====================================================
       07 - FERMETURE MODALE
    ===================================================== */

    test("07 - Fermer la fenêtre de création sans enregistrer", async ({
        page,
    }) => {
        await openCreateModal(page);

        const modal = page.getByRole("dialog");

        await modal
            .getByLabel(/nom du département/i)
            .fill("Département temporaire");

        await modal
            .getByRole("button", {
                name: "Annuler",
            })
            .click();

        await expect(
            page.getByRole("dialog")
        ).toHaveCount(0);

        expect(
            api.state.lastCreatedDepartment
        ).toBeNull();

        await expect(
            getDepartmentCard(page, "Département temporaire")
        ).toHaveCount(0);
    });

    /* =====================================================
       08 - VALIDATION NOM VIDE
    ===================================================== */

    test("08 - Refuser un nom de département composé uniquement d'espaces", async ({
        page,
    }) => {
        await openCreateModal(page);

        await fillDepartmentForm(page, {
            name: "   ",
            code: "TEST",
        });

        await page
            .getByRole("dialog")
            .getByRole("button", {
                name: /créer le département/i,
            })
            .click();

        await expect(
            page.getByRole("alert")
        ).toContainText(
            "Le nom du département est obligatoire."
        );

        expect(
            api.state.lastCreatedDepartment
        ).toBeNull();
    });

    /* =====================================================
       09 - VALIDATION LONGUEUR NOM
    ===================================================== */

    test("09 - Refuser un nom de département de moins de deux caractères", async ({
        page,
    }) => {
        await openCreateModal(page);

        await fillDepartmentForm(page, {
            name: "A",
            code: "TEST",
        });

        await page
            .getByRole("dialog")
            .getByRole("button", {
                name: /créer le département/i,
            })
            .click();

        await expect(
            page.getByRole("alert")
        ).toContainText(
            "Le nom du département doit contenir au moins 2 caractères."
        );

        expect(
            api.state.lastCreatedDepartment
        ).toBeNull();
    });

    /* =====================================================
       10 - VALIDATION CODE VIDE
    ===================================================== */

    test("10 - Refuser un code de département composé uniquement d'espaces", async ({
        page,
    }) => {
        await openCreateModal(page);

        await fillDepartmentForm(page, {
            name: "Département Test",
            code: "   ",
        });

        await page
            .getByRole("dialog")
            .getByRole("button", {
                name: /créer le département/i,
            })
            .click();

        await expect(
            page.getByRole("alert")
        ).toContainText(
            "Le code du département est obligatoire."
        );

        expect(
            api.state.lastCreatedDepartment
        ).toBeNull();
    });

    /* =====================================================
       11 - CRÉATION
    ===================================================== */

    test("11 - Créer un département avec succès", async ({
        page,
    }) => {
        await openCreateModal(page);

        await fillDepartmentForm(page, {
            name: "Support Technique",
            code: "support",
            description: "Assistance technique.",
            status: "ACTIVE",
        });

        await page
            .getByRole("dialog")
            .getByRole("button", {
                name: /créer le département/i,
            })
            .click();

        await expect
            .poll(() => api.state.lastCreatedDepartment)
            .toBeTruthy();

        expect(
            api.state.lastCreatedDepartment
        ).toMatchObject({
            name: "Support Technique",
            code: "SUPPORT",
            managerId: null,
            description: "Assistance technique.",
            status: true,
        });

        await expect(
            page.getByRole("dialog")
        ).toHaveCount(0);

        await expect(
            getDepartmentCard(page, "Support Technique")
        ).toBeVisible();
    });

    /* =====================================================
       12 - CRÉATION AVEC RESPONSABLE
    ===================================================== */

    test("12 - Créer un département avec un responsable", async ({
        page,
    }) => {
        await openCreateModal(page);

        await fillDepartmentForm(page, {
            name: "Service RH Test",
            code: "RH-TEST",
            managerId: "102",
        });

        await page
            .getByRole("dialog")
            .getByRole("button", {
                name: /créer le département/i,
            })
            .click();

        await expect
            .poll(() => api.state.lastCreatedDepartment)
            .toBeTruthy();

        expect(
            api.state.lastCreatedDepartment.managerId
        ).toBe(102);

        await expect(
            getDepartmentCard(page, "Service RH Test")
        ).toContainText("Sarra Trabelsi");
    });

    /* =====================================================
       13 - ERREUR CRÉATION
    ===================================================== */

    test("13 - Afficher une erreur lorsque la création échoue", async ({
        page,
    }) => {
        api.state.failCreate = true;

        await openCreateModal(page);

        await fillDepartmentForm(page, {
            name: "Département Erreur",
            code: "ERR",
        });

        await page
            .getByRole("dialog")
            .getByRole("button", {
                name: /créer le département/i,
            })
            .click();

        await expect(
            page.getByRole("dialog")
        ).toBeVisible();

        await expect(
            page.getByRole("alert")
        ).toContainText(
            "Erreur lors de la création du département."
        );

        expect(
            api.state.lastCreatedDepartment
        ).toBeNull();
    });

    /* =====================================================
       14 - OUVERTURE MODIFICATION
    ===================================================== */

    test("14 - Ouvrir la modification d'un département", async ({
        page,
    }) => {
        const card = getDepartmentCard(page, "Informatique");

        await card
            .getByRole("button", {
                name: "Modifier le département",
            })
            .click();

        const modal = page.getByRole("dialog");

        await expect(modal).toBeVisible();

        await expect(
            modal.getByRole("heading", {
                name: "Modifier le département",
            })
        ).toBeVisible();

        await expect(
            modal.getByLabel(/nom du département/i)
        ).toHaveValue("Informatique");

        await expect(
            modal.getByLabel(/code du département/i)
        ).toHaveValue("IT");

        await expect(
            modal.getByLabel("Description")
        ).toHaveValue(
            "Gestion du système informatique."
        );
    });

    /* =====================================================
       15 - MODIFICATION
    ===================================================== */

    test("15 - Modifier un département avec succès", async ({
        page,
    }) => {
        const card = getDepartmentCard(page, "Informatique");

        await card
            .getByRole("button", {
                name: "Modifier le département",
            })
            .click();

        const modal = page.getByRole("dialog");

        await modal
            .getByLabel(/nom du département/i)
            .fill("Informatique Modifiée");

        await modal
            .getByLabel(/code du département/i)
            .fill("it-mod");

        await modal
            .getByLabel("Description")
            .fill("Nouvelle description.");

        await modal
            .getByRole("button", {
                name: /enregistrer les modifications/i,
            })
            .click();

        await expect
            .poll(() => api.state.lastUpdatedDepartment)
            .toBeTruthy();

        expect(
            api.state.lastUpdatedDepartment.id
        ).toBe(1);

        expect(
            api.state.lastUpdatedDepartment.body
        ).toMatchObject({
            name: "Informatique Modifiée",
            code: "IT-MOD",
            description: "Nouvelle description.",
        });

        await expect(
            page.getByRole("dialog")
        ).toHaveCount(0);

        await expect(
            getDepartmentCard(page, "Informatique Modifiée")
        ).toBeVisible();
    });

    /* =====================================================
       16 - ERREUR MODIFICATION
    ===================================================== */

    test("16 - Afficher une erreur lorsque la modification échoue", async ({
        page,
    }) => {
        api.state.failUpdate = true;

        const card = getDepartmentCard(page, "Informatique");

        await card
            .getByRole("button", {
                name: "Modifier le département",
            })
            .click();

        const modal = page.getByRole("dialog");

        await modal
            .getByLabel(/nom du département/i)
            .fill("Informatique Modifiée");

        await modal
            .getByRole("button", {
                name: /enregistrer les modifications/i,
            })
            .click();

        await expect(modal).toBeVisible();

        await expect(
            modal.getByRole("alert")
        ).toContainText(
            "Erreur lors de la modification du département."
        );

        expect(
            api.state.lastUpdatedDepartment
        ).toBeNull();
    });

    /* =====================================================
       17 - DÉSACTIVATION
    ===================================================== */

    test("17 - Désactiver un département actif", async ({
        page,
    }) => {
        const card = getDepartmentCard(page, "Informatique");

        await card
            .getByRole("button", {
                name: "Désactiver le département",
            })
            .click();

        await expect
            .poll(() => api.state.lastToggle)
            .toBeTruthy();

        expect(api.state.lastToggle).toEqual({
            id: 1,
            body: {
                status: false,
            },
        });

        await expect(
            card.locator(".department-status")
        ).toHaveText("INACTIF");
    });

    /* =====================================================
       18 - ACTIVATION
    ===================================================== */

    test("18 - Activer un département inactif", async ({
        page,
    }) => {
        const card = getDepartmentCard(page, "Marketing");

        await card
            .getByRole("button", {
                name: "Activer le département",
            })
            .click();

        await expect
            .poll(() => api.state.lastToggle)
            .toBeTruthy();

        expect(api.state.lastToggle).toEqual({
            id: 3,
            body: {
                status: true,
            },
        });

        await expect(
            card.locator(".department-status")
        ).toHaveText("ACTIF");
    });

    /* =====================================================
       19 - ERREUR CHANGEMENT STATUT
    ===================================================== */

    test("19 - Afficher une erreur si le changement de statut échoue", async ({
        page,
    }) => {
        api.state.failToggle = true;

        const card = getDepartmentCard(page, "Informatique");

        await card
            .getByRole("button", {
                name: "Désactiver le département",
            })
            .click();

        await expect(
            page.getByRole("alert")
        ).toContainText(
            "Impossible de modifier le statut du département."
        );

        await expect(
            card.locator(".department-status")
        ).toHaveText("ACTIF");
    });

    /* =====================================================
       20 - CONFIRMATION SUPPRESSION
    ===================================================== */

    test("20 - Afficher la confirmation avant suppression", async ({
        page,
    }) => {
        const card = getDepartmentCard(page, "Marketing");

        await card
            .getByRole("button", {
                name: "Supprimer le département",
            })
            .click();

        const modal = page.locator(
            ".admin-confirm-modal"
        );

        await expect(modal).toBeVisible();

        await expect(
            modal.getByRole("heading", {
                name: /supprimer le département/i,
            })
        ).toBeVisible();

        await expect(modal).toContainText("Marketing");

        expect(api.state.lastDeletedId).toBeNull();
    });

    /* =====================================================
       21 - ANNULATION SUPPRESSION
    ===================================================== */

    test("21 - Annuler la suppression d'un département", async ({
        page,
    }) => {
        const card = getDepartmentCard(page, "Marketing");

        await card
            .getByRole("button", {
                name: "Supprimer le département",
            })
            .click();

        const modal = page.locator(
            ".admin-confirm-modal"
        );

        await modal
            .getByRole("button", {
                name: "Annuler",
            })
            .click();

        await expect(modal).toHaveCount(0);

        expect(api.state.lastDeletedId).toBeNull();

        await expect(
            getDepartmentCard(page, "Marketing")
        ).toBeVisible();
    });

    /* =====================================================
       22 - SUPPRESSION
    ===================================================== */

    test("22 - Supprimer un département après confirmation", async ({
        page,
    }) => {
        const initialCards = page.locator(
            ".department-card"
        );

        await expect(initialCards).toHaveCount(3);

        const card = getDepartmentCard(page, "Marketing");

        await expect(card).toBeVisible();

        await card
            .getByRole("button", {
                name: "Supprimer le département",
            })
            .click();

        const modal = page.locator(
            ".admin-confirm-modal"
        );

        await expect(modal).toContainText("Marketing");

        await modal
            .getByRole("button", {
                name: "Supprimer",
            })
            .click();

        await expect
            .poll(() => api.state.lastDeletedId)
            .toBe(3);

        await expect(modal).toHaveCount(0);

        await expect(initialCards).toHaveCount(2);

        await expect(
            getDepartmentCard(page, "Marketing")
        ).toHaveCount(0);
    });

    /* =====================================================
       23 - ERREUR SUPPRESSION
    ===================================================== */

    test("23 - Afficher une erreur lorsque la suppression échoue", async ({
        page,
    }) => {
        api.state.failDelete = true;

        const card = getDepartmentCard(page, "Marketing");

        await card
            .getByRole("button", {
                name: "Supprimer le département",
            })
            .click();

        const modal = page.locator(
            ".admin-confirm-modal"
        );

        await modal
            .getByRole("button", {
                name: "Supprimer",
            })
            .click();

        await expect(
            modal.getByRole("alert")
        ).toContainText(
            "Impossible de supprimer le département."
        );

        await expect(modal).toBeVisible();

        expect(api.state.lastDeletedId).toBeNull();

        await expect(
            getDepartmentCard(page, "Marketing")
        ).toBeVisible();
    });

    /* =====================================================
       24 - SUPPRESSION AVEC MEMBRES
    ===================================================== */

    test("24 - Afficher une erreur lorsqu'un département contient encore des utilisateurs", async ({
        page,
    }) => {
        const card = getDepartmentCard(page, "Informatique");

        await card
            .getByRole("button", {
                name: "Supprimer le département",
            })
            .click();

        const modal = page.locator(
            ".admin-confirm-modal"
        );

        await modal
            .getByRole("button", {
                name: "Supprimer",
            })
            .click();

        await expect(
            modal.getByRole("alert")
        ).toContainText(
            "Impossible de supprimer ce département car des utilisateurs y sont encore affectés."
        );

        await expect(modal).toBeVisible();

        expect(api.state.lastDeletedId).toBeNull();

        await expect(
            getDepartmentCard(page, "Informatique")
        ).toBeVisible();
    });

    /* =====================================================
       25 - LISTE VIDE
    ===================================================== */

    test("25 - Afficher le message lorsqu'aucun département n'existe", async ({
        page,
    }) => {
        api.state.emptyDepartments = true;

        await page.reload();

        await expect(
            page.locator(".department-empty")
        ).toBeVisible();

        await expect(
            page.getByRole("heading", {
                name: "Aucun département",
            })
        ).toBeVisible();

        await expect(
            page.locator(".department-card")
        ).toHaveCount(0);

        await expect(
            page.locator(".department-empty")
                .getByRole("button", {
                    name: /ajouter un département/i,
                })
        ).toBeVisible();
    });
});
