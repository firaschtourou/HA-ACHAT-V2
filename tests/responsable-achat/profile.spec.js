
import { test, expect } from "@playwright/test";

/* =========================================================
   CONFIGURATION
========================================================= */

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";

const ACHAT_EMAIL =
    process.env.ACHAT_EMAIL || "amel.masmoudi@hamadiabid.com";

const ACHAT_PASSWORD =
    process.env.ACHAT_PASSWORD || "1234567";

const PROFILE_URL = `${BASE_URL}/profile`;

const PROFILE_API = "**/api/auth/profile";
const PASSWORD_API = "**/api/auth/change-password";
const ME_API = "**/api/auth/me";

const MOCK_USER = {
    id: 10,
    firstName: "Amel",
    lastName: "Masmoudi",
    email: ACHAT_EMAIL,
    role: "RESPONSABLE_ACHAT",
    department: "Achats",
};

const UPDATED_USER = {
    ...MOCK_USER,
    firstName: "AmelTest",
    lastName: "MasmoudiTest",
};

/* =========================================================
   HELPERS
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

    await expect(page.locator(".sidebar__logout")).toBeVisible({
        timeout: 15000,
    });

    await expect.poll(async () =>
        page.evaluate(() =>
            localStorage.getItem("ha_it_access_token")
        )
    ).not.toBeNull();
};

const installProfileMocks = async (
    page,
    {
        profileStatus = 200,
        profileResponse = {
            success: true,
            message: "Votre profil a été modifié avec succès.",
            data: {
                user: UPDATED_USER,
            },
        },
        passwordStatus = 200,
        passwordResponse = {
            success: true,
            message: "Votre mot de passe a été modifié avec succès.",
        },
    } = {}
) => {
    await page.route(PROFILE_API, async (route) => {
        if (route.request().method() !== "PATCH") {
            return route.continue();
        }

        await fulfillJson(
            route,
            profileResponse,
            profileStatus
        );
    });

    await page.route(PASSWORD_API, async (route) => {
        if (route.request().method() !== "PATCH") {
            return route.continue();
        }

        await fulfillJson(
            route,
            passwordResponse,
            passwordStatus
        );
    });
};

const openProfilePage = async (page) => {
    await loginAsResponsableAchat(page);

    await page.goto(PROFILE_URL);

    await expect(
        page.locator(".profile-page")
    ).toBeVisible();

    await expect(
        page.getByRole("heading", {
            name: "Mon profil",
        })
    ).toBeVisible();
};

const openProfileEdit = async (page) => {
    await page.getByRole("button", {
        name: "Modifier mon profil",
    }).click();

    await expect(
        page.locator("#firstName")
    ).toBeVisible();

    await expect(
        page.locator("#lastName")
    ).toBeVisible();
};

const openPasswordEdit = async (page) => {
    await page.locator(".profile-security-row")
        .getByRole("button", {
            name: "Modifier",
        })
        .click();

    await expect(
        page.locator("#currentPassword")
    ).toBeVisible();

    await expect(
        page.locator("#newPassword")
    ).toBeVisible();

    await expect(
        page.locator("#confirmPassword")
    ).toBeVisible();
};

/* =========================================================
   TESTS
========================================================= */

test.describe("Responsable Achat - Mon profil", () => {

    test.beforeEach(async ({ page }) => {
        await installProfileMocks(page);
    });

    /* =====================================================
       01 - AFFICHAGE GENERAL
    ===================================================== */

    test("01 - Afficher la page Mon profil", async ({ page }) => {
        await openProfilePage(page);

        await expect(
            page.getByText("Consultez et gérez vos informations personnelles")
        ).toBeVisible();
    });

    test("02 - Afficher le nom complet de l'utilisateur", async ({ page }) => {
        await openProfilePage(page);

        await expect(
            page.locator(".profile-page__identity-info h2")
        ).toHaveText("Amel Masmoudi");
    });

    test("03 - Afficher les initiales de l'utilisateur", async ({ page }) => {
        await openProfilePage(page);

        await expect(
            page.locator(".profile-page__avatar")
        ).toHaveText("AM");
    });

    test("04 - Afficher le rôle Responsable des achats", async ({ page }) => {
        await openProfilePage(page);

        await expect(
            page.locator(".profile-page__identity-info p")
        ).toHaveText("Responsable des achats");
    });

    test("05 - Afficher le département", async ({ page }) => {
        await openProfilePage(page);

        await expect(
            page.locator(".profile-page__identity-info span")
        ).toHaveText("Achats");
    });

    test("06 - Afficher les informations personnelles", async ({ page }) => {
        await openProfilePage(page);

        const personalCard = page.locator(".profile-page__card").nth(0);

        await expect(
            personalCard.getByText("Prénom")
        ).toBeVisible();

        await expect(
            personalCard.getByText("Nom", { exact: true })
        ).toBeVisible();

        await expect(
            personalCard.getByText("Adresse e-mail")
        ).toBeVisible();

        await expect(
            personalCard.getByText("Amel", { exact: true })
        ).toBeVisible();

        await expect(
            personalCard.getByText("Masmoudi", { exact: true })
        ).toBeVisible();
    });

  test("07 - Afficher les informations professionnelles", async ({ page }) => {
    await openProfilePage(page);

    const professionalCard = page.locator(".profile-page__card").nth(1);

    await expect(
        professionalCard.getByRole("heading", {
            name: "Informations professionnelles",
        })
    ).toBeVisible();

    await expect(
        professionalCard.locator(".profile-field").nth(0)
    ).toContainText("Département");

    await expect(
        professionalCard.locator(".profile-field").nth(0)
    ).toContainText("Achats");

    await expect(
        professionalCard.locator(".profile-field").nth(1)
    ).toContainText("Rôle");

    await expect(
        professionalCard.locator(".profile-field").nth(1)
    ).toContainText("Responsable des achats");
});

    test("08 - Afficher la section sécurité du compte", async ({ page }) => {
        await openProfilePage(page);

        await expect(
            page.getByRole("heading", {
                name: "Sécurité du compte",
            })
        ).toBeVisible();

        await expect(
            page.getByText("Mot de passe", { exact: true })
        ).toBeVisible();
    });

    test("09 - Vérifier que l'adresse e-mail est non modifiable", async ({ page }) => {
        await openProfilePage(page);

        await openProfileEdit(page);

        const email = page.locator("#profileEmail");

        await expect(email).toHaveValue(ACHAT_EMAIL);
        await expect(email).toBeDisabled();
    });

    /* =====================================================
       02 - MODIFICATION DU PROFIL
    ===================================================== */

    test("10 - Ouvrir le formulaire de modification du profil", async ({ page }) => {
        await openProfilePage(page);

        await openProfileEdit(page);

        await expect(
            page.locator("#firstName")
        ).toHaveValue("Amel");

        await expect(
            page.locator("#lastName")
        ).toHaveValue("Masmoudi");
    });

    test("11 - Afficher les boutons Annuler et Enregistrer", async ({ page }) => {
        await openProfilePage(page);

        await openProfileEdit(page);

        await expect(
            page.getByRole("button", { name: "Annuler" }).first()
        ).toBeVisible();

        await expect(
            page.getByRole("button", { name: "Enregistrer" })
        ).toBeVisible();
    });

    test("12 - Annuler la modification du profil", async ({ page }) => {
        await openProfilePage(page);

        await openProfileEdit(page);

        await page.locator("#firstName").fill("AutrePrenom");
        await page.locator("#lastName").fill("AutreNom");

        await page.getByRole("button", {
            name: "Annuler",
        }).click();

        await expect(
            page.locator("#firstName")
        ).not.toBeVisible();

        await expect(
            page.locator(".profile-page__identity-info h2")
        ).toHaveText("Amel Masmoudi");
    });


test("13 - Modifier le prénom et le nom avec succès et vérifier après actualisation", async ({ page }) => {
    let requestBody;
    let profileUpdated = false;

    // Intercepter la modification du profil
    await page.route(PROFILE_API, async (route) => {
        if (route.request().method() !== "PATCH") {
            return route.continue();
        }

        requestBody = route.request().postDataJSON();

        expect(requestBody).toEqual({
            firstName: "AmelTest",
            lastName: "MasmoudiTest",
        });

        profileUpdated = true;

        await fulfillJson(route, {
            success: true,
            message: "Profil modifié avec succès.",
            data: {
                user: {
                    ...UPDATED_USER,
                    firstName: "AmelTest",
                    lastName: "MasmoudiTest",
                },
            },
        });
    });

    // Intercepter la récupération du profil après actualisation
    await page.route(ME_API, async (route) => {
    if (!profileUpdated) {
        return route.continue();
    }

    await fulfillJson(route, {
        success: true,
        message: "Utilisateur récupéré avec succès.",
        data: {
            ...UPDATED_USER,
            firstName: "AmelTest",
            lastName: "MasmoudiTest",
        },
    });
});

    // Connexion et ouverture du profil
    await openProfilePage(page);
    await openProfileEdit(page);

    // Modifier le prénom et le nom
    await page.locator("#firstName").fill("AmelTest");
    await page.locator("#lastName").fill("MasmoudiTest");

    await page.getByRole("button", {
        name: "Enregistrer",
    }).click();

    // Vérifier le message de succès
    await expect(
        page.locator(".profile-alert--success")
    ).toContainText("Profil modifié avec succès.");

    // Vérifier les informations immédiatement
    await expect(
        page.locator(".profile-page__identity-info h2")
    ).toHaveText("AmelTest MasmoudiTest");

    expect(requestBody).toEqual({
        firstName: "AmelTest",
        lastName: "MasmoudiTest",
    });

    // Actualiser la page
    await page.reload();

    // Vérifier que le profil est toujours affiché
    await expect(
        page.locator(".profile-page__identity-info h2")
    ).toHaveText("AmelTest MasmoudiTest");

    // Vérifier également les champs du formulaire
    await openProfileEdit(page);

    await expect(
        page.locator("#firstName")
    ).toHaveValue("AmelTest");

    await expect(
        page.locator("#lastName")
    ).toHaveValue("MasmoudiTest");
});


    test("14 - Supprimer les espaces avant et après le prénom et le nom", async ({ page }) => {
        let requestBody;

        await page.route(PROFILE_API, async (route) => {
            if (route.request().method() !== "PATCH") {
                return route.continue();
            }

            requestBody = route.request().postDataJSON();

            await fulfillJson(route, {
                success: true,
                message: "Profil modifié.",
                data: {
                    user: {
                        ...UPDATED_USER,
                    },
                },
            });
        });

        await openProfilePage(page);
        await openProfileEdit(page);

        await page.locator("#firstName").fill("  AmelTest  ");
        await page.locator("#lastName").fill("  MasmoudiTest  ");

        await page.getByRole("button", {
            name: "Enregistrer",
        }).click();

        expect(requestBody).toEqual({
            firstName: "AmelTest",
            lastName: "MasmoudiTest",
        });
    });

    test("15 - Refuser un prénom vide", async ({ page }) => {
        let requestCount = 0;

        await page.route(PROFILE_API, async (route) => {
            requestCount++;
            await route.continue();
        });

        await openProfilePage(page);
        await openProfileEdit(page);

        await page.locator("#firstName").fill("");
        await page.locator("#lastName").fill("Masmoudi");

        await page.getByRole("button", {
            name: "Enregistrer",
        }).click();

        await expect(
            page.locator("#firstName")
        ).toBeVisible();

        await expect.poll(() => requestCount).toBe(0);
    });

    test("16 - Refuser un nom vide", async ({ page }) => {
        let requestCount = 0;

        await page.route(PROFILE_API, async (route) => {
            requestCount++;
            await route.continue();
        });

        await openProfilePage(page);
        await openProfileEdit(page);

        await page.locator("#firstName").fill("Amel");
        await page.locator("#lastName").fill("");

        await page.getByRole("button", {
            name: "Enregistrer",
        }).click();

        await expect(
            page.locator("#lastName")
        ).toBeVisible();

        await expect.poll(() => requestCount).toBe(0);
    });

    test("17 - Refuser un prénom contenant uniquement des espaces", async ({ page }) => {
        let requestCount = 0;

        await page.route(PROFILE_API, async (route) => {
            requestCount++;
            await route.continue();
        });

        await openProfilePage(page);
        await openProfileEdit(page);

        await page.locator("#firstName").fill("     ");
        await page.locator("#lastName").fill("Masmoudi");

        await page.getByRole("button", {
            name: "Enregistrer",
        }).click();

        await expect(
            page.locator(".profile-alert--error")
        ).toContainText("Le prénom et le nom sont obligatoires.");

        await expect.poll(() => requestCount).toBe(0);
    });

    test("18 - Refuser un nom contenant uniquement des espaces", async ({ page }) => {
        let requestCount = 0;

        await page.route(PROFILE_API, async (route) => {
            requestCount++;
            await route.continue();
        });

        await openProfilePage(page);
        await openProfileEdit(page);

        await page.locator("#firstName").fill("Amel");
        await page.locator("#lastName").fill("     ");

        await page.getByRole("button", {
            name: "Enregistrer",
        }).click();

        await expect(
            page.locator(".profile-alert--error")
        ).toContainText("Le prénom et le nom sont obligatoires.");

        await expect.poll(() => requestCount).toBe(0);
    });

    test("19 - Vérifier la limite de 100 caractères du prénom", async ({ page }) => {
        await openProfilePage(page);
        await openProfileEdit(page);

        await expect(
            page.locator("#firstName")
        ).toHaveAttribute("maxlength", "100");
    });

    test("20 - Vérifier la limite de 100 caractères du nom", async ({ page }) => {
        await openProfilePage(page);
        await openProfileEdit(page);

        await expect(
            page.locator("#lastName")
        ).toHaveAttribute("maxlength", "100");
    });

    test("21 - Afficher une erreur lorsque le serveur refuse la modification", async ({ page }) => {
        await page.route(PROFILE_API, async (route) => {
            await fulfillJson(
                route,
                {
                    success: false,
                    message: "Impossible de modifier le profil.",
                },
                400
            );
        });

        await openProfilePage(page);
        await openProfileEdit(page);

        await page.locator("#firstName").fill("AmelTest");
        await page.locator("#lastName").fill("MasmoudiTest");

        await page.getByRole("button", {
            name: "Enregistrer",
        }).click();

        await expect(
            page.locator(".profile-alert--error")
        ).toContainText("Impossible de modifier le profil.");

        await expect(
            page.locator("#firstName")
        ).toBeVisible();
    });

    test("22 - Afficher les erreurs de validation retournées par le serveur", async ({ page }) => {
        await page.route(PROFILE_API, async (route) => {
            await fulfillJson(
                route,
                {
                    success: false,
                    errors: [
                        { message: "Prénom invalide." },
                        { message: "Nom invalide." },
                    ],
                },
                400
            );
        });

        await openProfilePage(page);
        await openProfileEdit(page);

        await page.locator("#firstName").fill("AmelTest");
        await page.locator("#lastName").fill("MasmoudiTest");

        await page.getByRole("button", {
            name: "Enregistrer",
        }).click();

        await expect(
            page.locator(".profile-alert--error")
        ).toContainText("Prénom invalide. Nom invalide.");
    });

    /* =====================================================
       03 - CHANGEMENT DU MOT DE PASSE
    ===================================================== */

    test("23 - Ouvrir le formulaire de changement du mot de passe", async ({ page }) => {
        await openProfilePage(page);
        await openPasswordEdit(page);

        await expect(
            page.getByText("Mot de passe actuel")
        ).toBeVisible();

        await expect(
            page.getByText("Nouveau mot de passe", { exact: true })
        ).toBeVisible();

        await expect(
            page.getByText("Confirmer le nouveau mot de passe")
        ).toBeVisible();
    });

    test("24 - Afficher les règles de sécurité du mot de passe", async ({ page }) => {
        await openProfilePage(page);
        await openPasswordEdit(page);

        const rules = page.locator(".profile-password-rules");

        await expect(rules).toContainText("Au moins 8 caractères");
        await expect(rules).toContainText("Une lettre majuscule");
        await expect(rules).toContainText("Une lettre minuscule");
        await expect(rules).toContainText("Un chiffre");
    });

    test("25 - Annuler le changement du mot de passe", async ({ page }) => {
        await openProfilePage(page);
        await openPasswordEdit(page);

        await page.locator("#currentPassword").fill("OldPassword123");
        await page.locator("#newPassword").fill("NewPassword123");
        await page.locator("#confirmPassword").fill("NewPassword123");

        await page.locator(".profile-form--password")
            .getByRole("button", {
                name: "Annuler",
            })
            .click();

        await expect(
            page.locator("#currentPassword")
        ).not.toBeVisible();

        await expect(
            page.locator(".profile-security-row")
        ).toBeVisible();
    });

    test("26 - Vérifier que les champs de mot de passe sont masqués par défaut", async ({ page }) => {
        await openProfilePage(page);
        await openPasswordEdit(page);

        await expect(
            page.locator("#currentPassword")
        ).toHaveAttribute("type", "password");

        await expect(
            page.locator("#newPassword")
        ).toHaveAttribute("type", "password");

        await expect(
            page.locator("#confirmPassword")
        ).toHaveAttribute("type", "password");
    });

    test("27 - Afficher et masquer le mot de passe actuel", async ({ page }) => {
        await openProfilePage(page);
        await openPasswordEdit(page);

        const input = page.locator("#currentPassword");

        await page.getByRole("button", {
            name: "Afficher ou masquer le mot de passe actuel",
        }).click();

        await expect(input).toHaveAttribute("type", "text");

        await page.getByRole("button", {
            name: "Afficher ou masquer le mot de passe actuel",
        }).click();

        await expect(input).toHaveAttribute("type", "password");
    });

    test("28 - Afficher et masquer le nouveau mot de passe", async ({ page }) => {
        await openProfilePage(page);
        await openPasswordEdit(page);

        const input = page.locator("#newPassword");

        await input.locator("xpath=..")
            .getByRole("button", {
                name: "Afficher le mot de passe",
            })
            .click();

        await expect(input).toHaveAttribute("type", "text");

        await input.locator("xpath=..")
            .getByRole("button", {
                name: "Masquer le mot de passe",
            })
            .click();

        await expect(input).toHaveAttribute("type", "password");
    });

    test("29 - Refuser un nouveau mot de passe inférieur à 8 caractères", async ({ page }) => {
        let requestCount = 0;

        await page.route(PASSWORD_API, async (route) => {
            requestCount++;
            await route.continue();
        });

        await openProfilePage(page);
        await openPasswordEdit(page);

        await page.locator("#currentPassword").fill("OldPassword123");
        await page.locator("#newPassword").fill("Abc123");
        await page.locator("#confirmPassword").fill("Abc123");

        await page.locator(".profile-form--password")
            .getByRole("button", {
                name: "Changer le mot de passe",
            })
            .click();

        await expect(
            page.locator(".profile-alert--error")
        ).toContainText(
            "Le nouveau mot de passe doit contenir entre 8 et 128 caractères."
        );

        await expect.poll(() => requestCount).toBe(0);
    });

    test("30 - Refuser un mot de passe sans majuscule", async ({ page }) => {
        let requestCount = 0;

        await page.route(PASSWORD_API, async (route) => {
            requestCount++;
            await route.continue();
        });

        await openProfilePage(page);
        await openPasswordEdit(page);

        await page.locator("#currentPassword").fill("OldPassword123");
        await page.locator("#newPassword").fill("newpassword123");
        await page.locator("#confirmPassword").fill("newpassword123");

        await page.locator(".profile-form--password")
            .getByRole("button", {
                name: "Changer le mot de passe",
            })
            .click();

        await expect(
            page.locator(".profile-alert--error")
        ).toContainText("au moins une majuscule");

        await expect.poll(() => requestCount).toBe(0);
    });

    test("31 - Refuser un mot de passe sans minuscule", async ({ page }) => {
        let requestCount = 0;

        await page.route(PASSWORD_API, async (route) => {
            requestCount++;
            await route.continue();
        });

        await openProfilePage(page);
        await openPasswordEdit(page);

        await page.locator("#currentPassword").fill("OldPassword123");
        await page.locator("#newPassword").fill("NEWPASSWORD123");
        await page.locator("#confirmPassword").fill("NEWPASSWORD123");

        await page.locator(".profile-form--password")
            .getByRole("button", {
                name: "Changer le mot de passe",
            })
            .click();

        await expect(
            page.locator(".profile-alert--error")
        ).toContainText("au moins une minuscule");

        await expect.poll(() => requestCount).toBe(0);
    });

    test("32 - Refuser un mot de passe sans chiffre", async ({ page }) => {
        let requestCount = 0;

        await page.route(PASSWORD_API, async (route) => {
            requestCount++;
            await route.continue();
        });

        await openProfilePage(page);
        await openPasswordEdit(page);

        await page.locator("#currentPassword").fill("OldPassword123");
        await page.locator("#newPassword").fill("NewPassword");
        await page.locator("#confirmPassword").fill("NewPassword");

        await page.locator(".profile-form--password")
            .getByRole("button", {
                name: "Changer le mot de passe",
            })
            .click();

        await expect(
            page.locator(".profile-alert--error")
        ).toContainText("au moins un chiffre");

        await expect.poll(() => requestCount).toBe(0);
    });

    test("33 - Refuser une confirmation différente du nouveau mot de passe", async ({ page }) => {
        let requestCount = 0;

        await page.route(PASSWORD_API, async (route) => {
            requestCount++;
            await route.continue();
        });

        await openProfilePage(page);
        await openPasswordEdit(page);

        await page.locator("#currentPassword").fill("OldPassword123");
        await page.locator("#newPassword").fill("NewPassword123");
        await page.locator("#confirmPassword").fill("DifferentPassword123");

        await page.locator(".profile-form--password")
            .getByRole("button", {
                name: "Changer le mot de passe",
            })
            .click();

        await expect(
            page.locator(".profile-alert--error")
        ).toContainText(
            "La confirmation du nouveau mot de passe ne correspond pas."
        );

        await expect.poll(() => requestCount).toBe(0);
    });

    test("34 - Refuser un nouveau mot de passe identique à l'ancien", async ({ page }) => {
        let requestCount = 0;

        await page.route(PASSWORD_API, async (route) => {
            requestCount++;
            await route.continue();
        });

        await openProfilePage(page);
        await openPasswordEdit(page);

        await page.locator("#currentPassword").fill("SamePassword123");
        await page.locator("#newPassword").fill("SamePassword123");
        await page.locator("#confirmPassword").fill("SamePassword123");

        await page.locator(".profile-form--password")
            .getByRole("button", {
                name: "Changer le mot de passe",
            })
            .click();

        await expect(
            page.locator(".profile-alert--error")
        ).toContainText(
            "Le nouveau mot de passe doit être différent de l'ancien."
        );

        await expect.poll(() => requestCount).toBe(0);
    });

    /* =====================================================
       04 - API CHANGEMENT DU MOT DE PASSE
    ===================================================== */

    test("35 - Changer le mot de passe avec succès", async ({ page }) => {
        let requestBody;

        await page.route(PASSWORD_API, async (route) => {
            requestBody = route.request().postDataJSON();

            await fulfillJson(route, {
                success: true,
                message: "Mot de passe modifié avec succès.",
            });
        });

        await openProfilePage(page);
        await openPasswordEdit(page);

        await page.locator("#currentPassword").fill("OldPassword123");
        await page.locator("#newPassword").fill("NewPassword123");
        await page.locator("#confirmPassword").fill("NewPassword123");

        await page.locator(".profile-form--password")
            .getByRole("button", {
                name: "Changer le mot de passe",
            })
            .click();

        await expect(
            page.locator(".profile-alert--success")
        ).toContainText("Mot de passe modifié avec succès.");

        await expect(
            page.locator("#currentPassword")
        ).not.toBeVisible();

        expect(requestBody).toEqual({
            currentPassword: "OldPassword123",
            newPassword: "NewPassword123",
            confirmPassword: "NewPassword123",
        });
    });

    test("36 - Afficher une erreur lorsque le mot de passe actuel est incorrect", async ({ page }) => {
        await page.route(PASSWORD_API, async (route) => {
            await fulfillJson(
                route,
                {
                    success: false,
                    message: "Le mot de passe actuel est incorrect.",
                },
                400
            );
        });

        await openProfilePage(page);
        await openPasswordEdit(page);

        await page.locator("#currentPassword").fill("WrongPassword123");
        await page.locator("#newPassword").fill("NewPassword123");
        await page.locator("#confirmPassword").fill("NewPassword123");

        await page.locator(".profile-form--password")
            .getByRole("button", {
                name: "Changer le mot de passe",
            })
            .click();

        await expect(
            page.locator(".profile-alert--error")
        ).toContainText("Le mot de passe actuel est incorrect.");

        await expect(
            page.locator("#currentPassword")
        ).toBeVisible();
    });

    test("37 - Afficher les erreurs de validation API du mot de passe", async ({ page }) => {
        await page.route(PASSWORD_API, async (route) => {
            await fulfillJson(
                route,
                {
                    success: false,
                    errors: [
                        { message: "Mot de passe invalide." },
                        { message: "Confirmation invalide." },
                    ],
                },
                400
            );
        });

        await openProfilePage(page);
        await openPasswordEdit(page);

        await page.locator("#currentPassword").fill("OldPassword123");
        await page.locator("#newPassword").fill("NewPassword123");
        await page.locator("#confirmPassword").fill("NewPassword123");

        await page.locator(".profile-form--password")
            .getByRole("button", {
                name: "Changer le mot de passe",
            })
            .click();

        await expect(
            page.locator(".profile-alert--error")
        ).toContainText(
            "Mot de passe invalide. Confirmation invalide."
        );
    });

});
