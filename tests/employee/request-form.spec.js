
const { test, expect } = require("@playwright/test");
const dotenv = require("dotenv");
const path = require("path");

dotenv.config({
    path: path.resolve(__dirname, "../.env.test"),
});

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";

const EMPLOYEE_EMAIL = process.env.EMPLOYEE_EMAIL;
const EMPLOYEE_PASSWORD = process.env.EMPLOYEE_PASSWORD;

const API = "**/api/employee";

const DEPARTMENTS = {
    success: true,
    data: [
        { id: 1, name: "Informatique" },
        { id: 2, name: "Ressources Humaines" },
    ],
};

const CATEGORIES = {
    success: true,
    data: [
        { id: 10, name: "Matériel informatique" },
        { id: 11, name: "Accessoires informatiques" },
    ],
};

const BENEFICIARIES = {
    success: true,
    data: [
        {
            id: 101,
            first_name: "Ahmed",
            last_name: "Ben Ali",
            email: "ahmed.benali@ha.com.tn",
        },
        {
            id: 102,
            first_name: "Sami",
            last_name: "Trabelsi",
            email: "sami.trabelsi@ha.com.tn",
        },
    ],
};

const SUCCESS_CREATE_RESPONSE = {
    success: true,
    data: { id: 987 },
};

const VALID_FORM = {
    title: "Demande de matériel informatique",
    description:
        "Cette demande concerne le matériel nécessaire au département.",
    articleName: "Ordinateur portable",
    department: "1",
    category: "10",
    beneficiary: "101",
    quantity: "1",
    priority: "HAUTE",
    note: "Matériel nécessaire pour le travail quotidien.",
};

// ======================================================
// AUTHENTIFICATION
// ======================================================

async function loginAsEmployee(page) {
    if (!EMPLOYEE_EMAIL || !EMPLOYEE_PASSWORD) {
        throw new Error(
            "Les variables EMPLOYEE_EMAIL et EMPLOYEE_PASSWORD " +
            "doivent être configurées dans tests/.env.test."
        );
    }

    await page.goto(`${BASE_URL}/login`);

    await page.locator("#login-email").fill(EMPLOYEE_EMAIL);
    await page.locator("#login-password").fill(EMPLOYEE_PASSWORD);

    await page.getByRole("button", {
        name: "Se connecter",
    }).click();

    await expect(page).not.toHaveURL(/\/login/);

    await expect(
        page.locator(".sidebar__logout")
    ).toBeVisible();
}

// ======================================================
// SIMULATION DES API
// ======================================================

async function installApiMocks(page, options = {}) {
    const {
        departments = DEPARTMENTS,
        categories = CATEGORIES,
        beneficiaries = BENEFICIARIES,
        createStatus = 201,
        createResponse = SUCCESS_CREATE_RESPONSE,
        onCreate = null,
    } = options;

    await page.route(`${API}/**`, async (route) => {
        const request = route.request();
        const url = new URL(request.url());
        const pathname = url.pathname;
        const method = request.method();

        // Départements
        if (
            method === "GET" &&
            pathname.endsWith("/departments")
        ) {
            return route.fulfill({
                status: 200,
                contentType: "application/json",
                body: JSON.stringify(departments),
            });
        }

        // Catégories
        const categoryMatch = pathname.match(
            /\/departments\/(\d+)\/categories$/
        );

        if (method === "GET" && categoryMatch) {
            return route.fulfill({
                status: 200,
                contentType: "application/json",
                body: JSON.stringify(categories),
            });
        }

        // Bénéficiaires
        const beneficiaryMatch = pathname.match(
            /\/departments\/(\d+)\/beneficiaries$/
        );

        if (method === "GET" && beneficiaryMatch) {
            return route.fulfill({
                status: 200,
                contentType: "application/json",
                body: JSON.stringify(beneficiaries),
            });
        }

        // Création d'une demande
        if (
            method === "POST" &&
            pathname.endsWith("/requests")
        ) {
            const payload = request.postDataJSON();

            if (onCreate) {
                onCreate(payload);
            }

            return route.fulfill({
                status: createStatus,
                contentType: "application/json",
                body: JSON.stringify(createResponse),
            });
        }

        return route.continue();
    });
}

// ======================================================
// OUVERTURE DU FORMULAIRE
// ======================================================

async function openForm(page, options = {}) {
    await loginAsEmployee(page);

    await installApiMocks(page, options);

    await page.goto(`${BASE_URL}/requests/create`);

    await expect(
        page.locator(".request-form")
    ).toBeVisible();

    await expect(
        page.locator("#request-title")
    ).toBeVisible();

    await expect(
        page.locator("#request-description")
    ).toBeVisible();

    await expect(
        page.locator("#department-1")
    ).toBeVisible();
}

// ======================================================
// SÉLECTION DU DÉPARTEMENT
// ======================================================

async function selectDepartment(page, departmentId = "1") {
    await page.locator("#department-1").selectOption(departmentId);

    await expect(
        page.locator("#category-1")
    ).toBeEnabled();

    await expect(
        page.getByLabel("Bénéficiaire 1 de l'article 1")
    ).toBeEnabled();
}

// ======================================================
// REMPLISSAGE DU FORMULAIRE
// ======================================================

async function fillValidForm(page) {
    await page.locator("#request-title").fill(VALID_FORM.title);

    await page.locator("#request-description").fill(
        VALID_FORM.description
    );

    await page.locator("#article-name-1").fill(
        VALID_FORM.articleName
    );

    await selectDepartment(page);

    await page.locator("#category-1").selectOption(
        VALID_FORM.category
    );

    await page.getByLabel(
        "Bénéficiaire 1 de l'article 1"
    ).selectOption(VALID_FORM.beneficiary);

    await page.locator("#quantity-1").fill(
        VALID_FORM.quantity
    );

    await page.locator("#item-priority-1").selectOption(
        VALID_FORM.priority
    );

    await page.locator("#note-1").fill(VALID_FORM.note);
}

// ======================================================
// SOUMISSION
// ======================================================

async function submitForm(page) {
    await page.getByRole("button", {
        name: "Soumettre la demande",
    }).click();
}

// ======================================================
// TESTS
// IMPORTANT : test.only POUR LES DEUX TESTS FAILED
// ======================================================

test.describe("Employé - Tests complets du formulaire de demande", () => {

    test.beforeEach(async ({ page }) => {
        await openForm(page);
    });

    // ==================================================
    // TEST 10 - AJOUTER UN BÉNÉFICIAIRE
    // ==================================================

    test.only(
        "10 - Ajouter un bénéficiaire supplémentaire",
        async ({ page }) => {

            await selectDepartment(page);

            // La quantité doit être supérieure au nombre actuel
            await page.locator("#quantity-1").fill("2");

            const addBeneficiaryButton = page.getByRole("button", {
                name: "Ajouter un bénéficiaire",
            });

            await expect(
                addBeneficiaryButton
            ).toBeEnabled();

            await addBeneficiaryButton.click();

            await expect(
                page.getByLabel("Bénéficiaire 2 de l'article 1")
            ).toBeVisible();

            await expect(
                page.getByLabel("Bénéficiaire 2 de l'article 1")
            ).toBeEnabled();
        }
    );

    // ==================================================
    // TEST 20 - LIMITE DE 500 CARACTÈRES
    // ==================================================

    test.only(
        "20 - Limiter la note à 500 caractères maximum",
        async ({ page }) => {

            await fillValidForm(page);

            const note = page.locator("#note-1");

            // Vérifier la limite HTML
            await expect(note).toHaveAttribute(
                "maxlength",
                "500"
            );

            // Essayer de saisir 501 caractères
            await note.fill("A".repeat(501));

            const noteValue = await note.inputValue();

            // Le navigateur limite automatiquement à 500 caractères
            expect(noteValue).toHaveLength(500);

            await expect(note).toHaveAttribute(
                "maxlength",
                "500"
            );

            // La valeur est valide puisqu'elle ne dépasse pas 500
            await expect(note).toHaveAttribute(
                "aria-invalid",
                "false"
            );
        }
    );

});
