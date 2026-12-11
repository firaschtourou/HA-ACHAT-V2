export const ROLES = {
    EMPLOYEE: "EMPLOYEE",
    MANAGER: "MANAGER",
    PURCHASE_MANAGER: "PURCHASE_MANAGER",
    ADMIN: "ADMIN",
};

export const ROLE_PERMISSIONS = {
    EMPLOYEE: [
        "REQUEST_CREATE",
        "REQUEST_VIEW_OWN",
        "REQUEST_CANCEL_OWN",
    ],

    MANAGER: [
        "REQUEST_VIEW_ALL",
        "REQUEST_APPROVE",
        "REQUEST_REJECT",
        "REQUEST_EDIT",
        "REQUEST_VIEW_HISTORY",
    ],

    PURCHASE_MANAGER: [
        "REQUEST_VIEW_APPROVED",
        "PURCHASE_CREATE",
        "PURCHASE_VIEW",
        "PURCHASE_UPDATE",
        "PURCHASE_RECEIVE",
    ],

    ADMIN: [
        "USER_VIEW",
        "USER_CREATE",
        "USER_EDIT",
        "USER_DELETE",
        "SYSTEM_SETTINGS",
        "ALL_REQUESTS",
        "ALL_PURCHASES",
        "REPORTS",
    ],
};
