
import React from "react";

import {
    FiBell,
    FiChevronDown,
    FiMenu,
} from "react-icons/fi";

import "./EmployeeHeader.css";

const EmployeeHeader = ({
    user,
    pageTitle,
    onMobileMenuToggle,
}) => {
    const firstName =
        user?.first_name || user?.firstName || "";

    const lastName =
        user?.last_name || user?.lastName || "";

    const fullName =
        `${firstName} ${lastName}`.trim() || "Employé";

    const initials = fullName
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join("");

    return (
        <header className="employee-header">

            {/* LEFT */}
            <div className="employee-header-left">

                <button
                    type="button"
                    className="employee-mobile-menu-button"
                    onClick={onMobileMenuToggle}
                    aria-label="Ouvrir le menu de navigation"
                >
                    <FiMenu />
                </button>

                <div className="employee-header-page-info">
                    <h1>
                        {pageTitle || "Tableau de bord"}
                    </h1>

                    <p>
                        Bienvenue dans votre espace employé.
                    </p>
                </div>

            </div>

            {/* RIGHT */}
            <div className="employee-header-right">

                <button
                    type="button"
                    className="employee-header-notification"
                    aria-label="Notifications"
                    title="Notifications"
                >
                    <FiBell />

                    <span className="employee-notification-indicator" />
                </button>

                <div className="employee-header-divider" />

                <div className="employee-header-user">

                    <div className="employee-header-avatar">
                        {initials}
                    </div>

                    <div className="employee-header-user-info">
                        <strong>{fullName}</strong>
                        <span>Employé</span>
                    </div>

                    <FiChevronDown className="employee-header-user-chevron" />

                </div>

            </div>

        </header>
    );
};

export default EmployeeHeader;
