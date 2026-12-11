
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
        status: false,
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
        status: true,
    },
    {
        id: 2,
        name: "Ressources Humaines",
        code: "RH",
        status: true,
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
    let users = INITIAL_USERS.map((user) => ({ ...user }));

    const state = {
        failCreate: false,
        failUpdate: false,
        failDelete: false,
        failToggle: false,
        lastCreatedUser: null,
        lastUpdatedUser: null,
        lastToggle: null,
        lastDeletedId: null,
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

        /* USERS */

        if (
            pathname.endsWith("/admin/users") &&
            method === "GET"
        ) {
            return json({
                success: true,
                data: users,
            });
        }

        if (
            pathname.endsWith("/admin/users") &&
            method === "POST"
        ) {
            if (state.failCreate) {
                return json(
                    {
                        success: false,
                        message: "Erreur lors de la création.",
                    },
                    400
                );
            }

            const body = request.postDataJSON();

            state.lastCreatedUser = body;

            const newUser = {
                id: 200,
                ...body,
                department:
                    INITIAL_DEPARTMENTS.find(
                        (department) =>
                            String(department.id) ===
                            String(body.departmentId)
                    )?.name || null,
            };

            users.push(newUser);

            return json({
                success: true,
                message: "Utilisateur créé avec succès.",
                data: newUser,
            }, 201);
        }

        const statusMatch = pathname.match(
            /\/admin\/users\/(\d+)\/status$/
        );

        if (statusMatch && method === "PATCH") {
            if (state.failToggle) {
                return json(
                    {
                        success: false,
                        message: "Impossible de modifier le statut.",
                    },
                    400
                );
            }

            const id = Number(statusMatch[1]);
            const body = request.postDataJSON();

            state.lastToggle = {
                id,
                body,
            };

            const user = users.find(
                (item) => Number(item.id) === id
            );

            if (!user) {
                return json(
                    {
                        success: false,
                        message: "Utilisateur introuvable.",
                    },
                    404
                );
            }

            user.status = body.status;

            return json({
                success: true,
                data: user,
            });
        }

        const userMatch = pathname.match(
            /\/admin\/users\/(\d+)$/
        );

        if (userMatch) {
            const id = Number(userMatch[1]);

            if (method === "PUT") {
                if (state.failUpdate) {
                    return json(
                        {
                            success: false,
                            message: "Erreur lors de la modification.",
                        },
                        400
                    );
                }

                const body = request.postDataJSON();

                state.lastUpdatedUser = {
                    id,
                    body,
                };

                const index = users.findIndex(
                    (item) => Number(item.id) === id
                );

                if (index === -1) {
                    return json(
                        {
                            success: false,
                            message: "Utilisateur introuvable.",
                        },
                        404
                    );
                }

                users[index] = {
                    ...users[index],
                    ...body,
                };

                return json({
                    success: true,
                    data: users[index],
                });
            }

            if (method === "DELETE") {
                if (state.failDelete) {
                    return json(
                        {
                            success: false,
                            message: "Erreur lors de la suppression.",
                        },
                        400
                    );
                }

                state.lastDeletedId = id;

                users = users.filter(
                    (item) => Number(item.id) !== id
                );

                return json({
                    success: true,
                    message: "Utilisateur supprimé avec succès.",
                });
            }
        }

        /* DEPARTMENTS */

        if (
            pathname.endsWith("/admin/departments/managers") &&
            method === "GET"
        ) {
            return json({
                success: true,
                data: INITIAL_MANAGERS,
            });
        }

        if (
            pathname.endsWith("/admin/departments") &&
            method === "GET"
        ) {
            return json({
                success: true,
                data: INITIAL_DEPARTMENTS,
            });
        }

        /* RESOURCE CATEGORIES */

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
    };
}

/* =========================================================
   NAVIGATION
========================================================= */

async function openAdminUsers(page) {
    await page.goto(`${BASE_URL}/admin/users`);

    await expect(
        page.locator(".admin-users-table")
    ).toBeVisible({ timeout: 15000 });
}

/* =========================================================
   TESTS
========================================================= */

test.describe("Admin - Gestion des utilisateurs", () => {
    let api;

    test.beforeEach(async ({ page }) => {
        api = createApiMocks();

        await page.route("**/api/admin/**", api.handler);

        await loginAsAdmin(page);

        await openAdminUsers(page);
    });

    /* =====================================================
       01 - AFFICHAGE
    ===================================================== */

    test("01 - Afficher la page de gestion des utilisateurs", async ({
        page,
    }) => {
        await expect(
            page.locator(".admin-users-table")
        ).toBeVisible();

        await expect(
            page.getByRole("button", {
                name: /ajouter un utilisateur/i,
            })
        ).toBeVisible();

        await expect(
            page.getByText("Ahmed Ben Ali")
        ).toBeVisible();

        await expect(
            page.getByText("Sarra Trabelsi")
        ).toBeVisible();
    });

    /* =====================================================
       02 - AFFICHAGE DES INFORMATIONS
    ===================================================== */

    test("02 - Afficher les informations des utilisateurs", async ({
        page,
    }) => {
        const row = page
            .locator(".admin-users-table tbody tr")
            .filter({ hasText: "Ahmed Ben Ali" });

        await expect(row).toBeVisible();

        await expect(
            row.getByText("ahmed.benali@ha.com")
        ).toBeVisible();

        await expect(
            row.getByText("Technicien")
        ).toBeVisible();

        await expect(
            row.locator(".admin-role-badge")
        ).toBeVisible();

        await expect(
            row.locator(".admin-status-badge")
        ).toBeVisible();
    });

    /* =====================================================
       03 - RECHERCHE PAR NOM
    ===================================================== */

    test("03 - Rechercher un utilisateur par son nom", async ({
        page,
    }) => {
        const search = page.locator(".admin-search-box input");

        await search.fill("Ahmed");

        await expect(
            page.getByText("Ahmed Ben Ali")
        ).toBeVisible();

        await expect(
            page.getByText("Sarra Trabelsi")
        ).toHaveCount(0);
    });

    /* =====================================================
       04 - RECHERCHE PAR EMAIL
    ===================================================== */

    test("04 - Rechercher un utilisateur par son email", async ({
        page,
    }) => {
        const search = page.locator(".admin-search-box input");

        await search.fill("sarra.trabelsi");

        await expect(
            page.getByText("Sarra Trabelsi")
        ).toBeVisible();

        await expect(
            page.getByText("Ahmed Ben Ali")
        ).toHaveCount(0);
    });

    /* =====================================================
       05 - RECHERCHE SANS RÉSULTAT
    ===================================================== */
test("05 - Afficher un message lorsqu'aucun utilisateur ne correspond", async ({
    page,
}) => {
    const search = page.locator(".admin-search-box input");

    await search.fill("UtilisateurInexistant123");

    const emptyState = page.locator(
        "td.admin-empty-state"
    );

    await expect(emptyState).toBeVisible();

    await expect(emptyState).toHaveText(
        "Aucun utilisateur trouvé."
    );

    await expect(
        page.locator(".admin-users-table tbody tr")
    ).toHaveCount(1);
});
    /* =====================================================
       06 - FILTRE PAR RÔLE
    ===================================================== */

    test("06 - Filtrer les utilisateurs par rôle", async ({
        page,
    }) => {
        const roleFilter = page.locator("select").filter({
            has: page.locator('option[value="EMPLOYEE"]'),
        }).first();

        await roleFilter.selectOption("EMPLOYEE");

        await expect(
            page.getByText("Ahmed Ben Ali")
        ).toBeVisible();

        await expect(
            page.getByText("Sarra Trabelsi")
        ).toHaveCount(0);
    });

    /* =====================================================
       07 - FILTRE PAR DÉPARTEMENT
    ===================================================== */

    test("07 - Filtrer les utilisateurs par département", async ({
        page,
    }) => {
        const departmentFilter = page.locator("select").filter({
            has: page.locator('option[value="1"]'),
        }).first();

        await departmentFilter.selectOption("1");

        await expect(
            page.getByText("Ahmed Ben Ali")
        ).toBeVisible();

        await expect(
            page.getByText("Sarra Trabelsi")
        ).toHaveCount(0);
    });

    /* =====================================================
       08 - OUVERTURE MODALE CRÉATION
    ===================================================== */

    test("08 - Ouvrir la fenêtre de création d'un utilisateur", async ({
        page,
    }) => {
        await page
            .getByRole("button", {
                name: /ajouter un utilisateur/i,
            })
            .click();

        await expect(
            page.locator(".admin-modal")
        ).toBeVisible();

        await expect(
            page.getByRole("heading", {
                name: /ajouter un utilisateur/i,
            })
        ).toBeVisible();

        await expect(
            page.locator("#firstName")
        ).toBeVisible();

        await expect(
            page.locator("#lastName")
        ).toBeVisible();

        await expect(
            page.locator("#email")
        ).toBeVisible();

        await expect(
            page.locator("#password")
        ).toBeVisible();
    });

    /* =====================================================
       09 - VALIDATION PRÉNOM
    ===================================================== */

    test("09 - Refuser la création sans prénom", async ({
        page,
    }) => {
        await page
            .getByRole("button", {
                name: /ajouter un utilisateur/i,
            })
            .click();

        await page.locator("#lastName").fill("Test");
        await page.locator("#email").fill("test@ha.com");
        await page.locator("#password").fill("Password123");

        await page
            .getByRole("button", {
                name: /créer l'utilisateur/i,
            })
            .click();

        await expect(
            page.locator(".admin-modal-error")
        ).toContainText("Le prénom est obligatoire.");

        expect(api.state.lastCreatedUser).toBeNull();
    });

    /* =====================================================
       10 - VALIDATION EMAIL
    ===================================================== */
test("10 - Refuser une adresse email invalide", async ({
    page,
}) => {
    await page
        .getByRole("button", {
            name: /ajouter un utilisateur/i,
        })
        .click();

    await page.locator("#firstName").fill("Test");
    await page.locator("#lastName").fill("User");
    await page.locator("#email").fill("email-invalide");
    await page.locator("#password").fill("Password123");

    const emailInput = page.locator("#email");

    // Vérifier la validation native HTML5.
    const validity = await emailInput.evaluate(
        (element) => ({
            typeMismatch: element.validity.typeMismatch,
            valid: element.validity.valid,
        })
    );

    expect(validity.typeMismatch).toBe(true);
    expect(validity.valid).toBe(false);

    await page
        .getByRole("button", {
            name: /créer l'utilisateur/i,
        })
        .click();

    // Le navigateur doit empêcher l'envoi.
    expect(api.state.lastCreatedUser).toBeNull();

    await expect(
        page.locator(".admin-modal")
    ).toBeVisible();
});

    /* =====================================================
       11 - VALIDATION MOT DE PASSE
    ===================================================== */

    test("11 - Refuser un mot de passe de moins de 8 caractères", async ({
        page,
    }) => {
        await page
            .getByRole("button", {
                name: /ajouter un utilisateur/i,
            })
            .click();

        await page.locator("#firstName").fill("Test");
        await page.locator("#lastName").fill("User");
        await page.locator("#email").fill("test@ha.com");
        await page.locator("#password").fill("123");

        await page
            .getByRole("button", {
                name: /créer l'utilisateur/i,
            })
            .click();

        await expect(
            page.locator(".admin-modal-error")
        ).toContainText(
            "Le mot de passe doit contenir au moins 8 caractères."
        );

        expect(api.state.lastCreatedUser).toBeNull();
    });

    /* =====================================================
       12 - CRÉATION UTILISATEUR
    ===================================================== */

    test("12 - Créer un nouvel utilisateur avec succès", async ({
        page,
    }) => {
        await page
            .getByRole("button", {
                name: /ajouter un utilisateur/i,
            })
            .click();

        await page.locator("#firstName").fill("Nour");
        await page.locator("#lastName").fill("Ben Salem");
        await page.locator("#email").fill("NOUR@HA.COM");
        await page.locator("#password").fill("Password123");
        await page.locator("#role").selectOption("EMPLOYEE");
        await page.locator("#departmentId").selectOption("1");
        await page.locator("#position").fill("Développeur");

        await page
            .getByRole("button", {
                name: /créer l'utilisateur/i,
            })
            .click();

        await expect
            .poll(() => api.state.lastCreatedUser)
            .toBeTruthy();

        expect(api.state.lastCreatedUser).toMatchObject({
            firstName: "Nour",
            lastName: "Ben Salem",
            email: "nour@ha.com",
            role: "EMPLOYEE",
            departmentId: 1,
            position: "Développeur",
        });

        await expect(
            page.locator(".admin-alert-success")
        ).toContainText("Utilisateur créé avec succès.");
    });

    /* =====================================================
       13 - ERREUR CRÉATION
    ===================================================== */

    test("13 - Afficher une erreur lorsque la création échoue", async ({
        page,
    }) => {
        api.state.failCreate = true;

        await page
            .getByRole("button", {
                name: /ajouter un utilisateur/i,
            })
            .click();

        await page.locator("#firstName").fill("Nour");
        await page.locator("#lastName").fill("Test");
        await page.locator("#email").fill("nour.test@ha.com");
        await page.locator("#password").fill("Password123");

        await page
            .getByRole("button", {
                name: /créer l'utilisateur/i,
            })
            .click();

        await expect(
            page.locator(".admin-modal")
        ).toBeVisible();

        await expect(
            page.locator(".admin-modal-error")
        ).toBeVisible();
    });

    /* =====================================================
       14 - OUVERTURE MODALE MODIFICATION
    ===================================================== */

    test("14 - Ouvrir la modification d'un utilisateur", async ({
        page,
    }) => {
        const row = page
            .locator(".admin-users-table tbody tr")
            .filter({ hasText: "Ahmed Ben Ali" });

        await row.getByTitle("Modifier").click();

        await expect(
            page.locator(".admin-modal")
        ).toBeVisible();

        await expect(
            page.getByRole("heading", {
                name: /modifier l'utilisateur/i,
            })
        ).toBeVisible();

        await expect(
            page.locator("#firstName")
        ).toHaveValue("Ahmed");

        await expect(
            page.locator("#lastName")
        ).toHaveValue("Ben Ali");

        await expect(
            page.locator("#email")
        ).toHaveValue("ahmed.benali@ha.com");
    });

    /* =====================================================
       15 - MODIFICATION UTILISATEUR
    ===================================================== */

    test("15 - Modifier un utilisateur avec succès", async ({
        page,
    }) => {
        const row = page
            .locator(".admin-users-table tbody tr")
            .filter({ hasText: "Ahmed Ben Ali" });

        await row.getByTitle("Modifier").click();

        await page.locator("#firstName").fill("Ahmed Modified");
        await page.locator("#position").fill("Développeur Senior");

        await page
            .getByRole("button", {
                name: /enregistrer les modifications/i,
            })
            .click();

        await expect
            .poll(() => api.state.lastUpdatedUser)
            .toBeTruthy();

        expect(api.state.lastUpdatedUser.id).toBe(101);

        expect(api.state.lastUpdatedUser.body).toMatchObject({
            firstName: "Ahmed Modified",
            position: "Développeur Senior",
        });

        await expect(
            page.locator(".admin-alert-success")
        ).toContainText("Utilisateur modifié avec succès.");
    });

    /* =====================================================
       16 - MODIFICATION SANS NOUVEAU MOT DE PASSE
    ===================================================== */

    test("16 - Modifier un utilisateur sans changer son mot de passe", async ({
        page,
    }) => {
        const row = page
            .locator(".admin-users-table tbody tr")
            .filter({ hasText: "Ahmed Ben Ali" });

        await row.getByTitle("Modifier").click();

        await page.locator("#position").fill("Technicien confirmé");

        await page
            .getByRole("button", {
                name: /enregistrer les modifications/i,
            })
            .click();

        await expect
            .poll(() => api.state.lastUpdatedUser)
            .toBeTruthy();

        expect(
            api.state.lastUpdatedUser.body
        ).not.toHaveProperty("password");
    });

    /* =====================================================
       17 - ANNULATION MODIFICATION
    ===================================================== */

    test("17 - Fermer la fenêtre de modification sans enregistrer", async ({
        page,
    }) => {
        const row = page
            .locator(".admin-users-table tbody tr")
            .filter({ hasText: "Ahmed Ben Ali" });

        await row.getByTitle("Modifier").click();

        await page.locator("#firstName").fill("Modification temporaire");

        await page
            .locator(".admin-modal")
            .getByRole("button", {
                name: /annuler|fermer/i,
            })
            .click();

        await expect(
            page.locator(".admin-modal")
        ).toHaveCount(0);

        expect(api.state.lastUpdatedUser).toBeNull();
    });

    /* =====================================================
       18 - OUVERTURE CONFIRMATION SUPPRESSION
    ===================================================== */

    test("18 - Afficher la confirmation avant suppression", async ({
        page,
    }) => {
        const row = page
            .locator(".admin-users-table tbody tr")
            .filter({ hasText: "Ahmed Ben Ali" });

        await row.getByTitle("Supprimer").click();

        await expect(
            page.locator(".admin-delete-modal")
        ).toBeVisible();

        await expect(
            page.getByRole("heading", {
                name: /supprimer cet utilisateur/i,
            })
        ).toBeVisible();

        expect(api.state.lastDeletedId).toBeNull();
    });

    /* =====================================================
       19 - ANNULATION SUPPRESSION
    ===================================================== */

    test("19 - Annuler la suppression d'un utilisateur", async ({
        page,
    }) => {
        const row = page
            .locator(".admin-users-table tbody tr")
            .filter({ hasText: "Ahmed Ben Ali" });

        await row.getByTitle("Supprimer").click();

        await page
            .locator(".admin-delete-cancel")
            .click();

        await expect(
            page.locator(".admin-delete-modal")
        ).toHaveCount(0);

        expect(api.state.lastDeletedId).toBeNull();

        await expect(
            page.getByText("Ahmed Ben Ali")
        ).toBeVisible();
    });

    /* =====================================================
       20 - CONFIRMATION SUPPRESSION
    ===================================================== */
test("20 - Supprimer un utilisateur après confirmation", async ({
    page,
}) => {
    const initialRows = page.locator(
        ".admin-users-table tbody tr"
    );

    // Vérifier le nombre initial d'utilisateurs.
    await expect(initialRows).toHaveCount(4);

    const row = page
        .locator(".admin-users-table tbody tr")
        .filter({ hasText: "Ahmed Ben Ali" });

    await expect(row).toBeVisible();

    await row.getByTitle("Supprimer").click();

    // Vérifier la fenêtre de confirmation.
    await expect(
        page.locator(".admin-delete-modal")
    ).toBeVisible();

    await page
        .getByRole("button", {
            name: /confirmer la suppression/i,
        })
        .click();

    // Vérifier que la requête DELETE a bien été exécutée.
    await expect
        .poll(() => api.state.lastDeletedId)
        .toBe(101);

    // Vérifier la fermeture de la fenêtre.
    await expect(
        page.locator(".admin-delete-modal")
    ).toHaveCount(0);

    // Vérifier que la liste contient maintenant 3 utilisateurs.
    await expect(initialRows).toHaveCount(3);

    // Vérifier que l'utilisateur supprimé n'est plus affiché.
    await expect(
        page.getByText("Ahmed Ben Ali")
    ).toHaveCount(0);

    // Vérifier l'alerte de succès.
    const successAlert = page.locator(
        ".admin-alert-success"
    );

    await expect(successAlert).toBeVisible();

    await expect(successAlert).toContainText(
        "L'utilisateur Ahmed Ben Ali a été supprimé avec succès."
    );
});
    /* =====================================================
       21 - ERREUR SUPPRESSION
    ===================================================== */

    test("21 - Afficher une erreur lorsque la suppression échoue", async ({
        page,
    }) => {
        api.state.failDelete = true;

        const row = page
            .locator(".admin-users-table tbody tr")
            .filter({ hasText: "Ahmed Ben Ali" });

        await row.getByTitle("Supprimer").click();

        await page
            .getByRole("button", {
                name: /confirmer la suppression/i,
            })
            .click();

        await expect(
            page.locator(".admin-alert-error")
        ).toBeVisible();
    });

    /* =====================================================
       22 - DÉSACTIVATION UTILISATEUR
    ===================================================== */

    test("22 - Désactiver un utilisateur actif", async ({
        page,
    }) => {
        const row = page
            .locator(".admin-users-table tbody tr")
            .filter({ hasText: "Ahmed Ben Ali" });

        await row.getByTitle("Désactiver").click();

        await expect
            .poll(() => api.state.lastToggle)
            .toBeTruthy();

        expect(api.state.lastToggle).toEqual({
            id: 101,
            body: {
                status: false,
            },
        });

        await expect(
            page.locator(".admin-alert-success")
        ).toContainText("Utilisateur désactivé avec succès.");
    });

    /* =====================================================
       23 - ACTIVATION UTILISATEUR
    ===================================================== */

    test("23 - Activer un utilisateur inactif", async ({
        page,
    }) => {
        const row = page
            .locator(".admin-users-table tbody tr")
            .filter({ hasText: "Mohamed Gharbi" });

        await row.getByTitle("Activer").click();

        await expect
            .poll(() => api.state.lastToggle)
            .toBeTruthy();

        expect(api.state.lastToggle).toEqual({
            id: 103,
            body: {
                status: true,
            },
        });

        await expect(
            page.locator(".admin-alert-success")
        ).toContainText("Utilisateur activé avec succès.");
    });

    /* =====================================================
       24 - ERREUR CHANGEMENT STATUT
    ===================================================== */

    test("24 - Afficher une erreur si le changement de statut échoue", async ({
        page,
    }) => {
        api.state.failToggle = true;

        const row = page
            .locator(".admin-users-table tbody tr")
            .filter({ hasText: "Ahmed Ben Ali" });

        await row.getByTitle("Désactiver").click();

        await expect(
            page.locator(".admin-alert-error")
        ).toBeVisible();
    });

    /* =====================================================
       25 - FERMETURE ALERTE
    ===================================================== */

    test("25 - Fermer une alerte de succès", async ({
        page,
    }) => {
        const row = page
            .locator(".admin-users-table tbody tr")
            .filter({ hasText: "Ahmed Ben Ali" });

        await row.getByTitle("Désactiver").click();

        const alert = page.locator(".admin-alert-success");

        await expect(alert).toBeVisible();

        await alert.locator("button").click();

        await expect(alert).toHaveCount(0);
    });
});
