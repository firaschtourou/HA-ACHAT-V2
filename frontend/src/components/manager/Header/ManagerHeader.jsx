
import React from "react";

import {
    FiBell,
    FiChevronDown,
    FiMenu,
} from "react-icons/fi";

import "./ManagerHeader.css";

const ManagerHeader = ({
    user,
    pageTitle,
    onMobileMenuToggle,
}) => {
    const firstName =
        user?.first_name || user?.firstName || "";

    const lastName =
        user?.last_name || user?.lastName || "";

    const fullName =
        `${firstName} ${lastName}`.trim() || "Manager";

    const initials = fullName
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join("");

    return (
        <header className="manager-header">

            {/* LEFT */}
            <div className="manager-header-left">

                <button
                    type="button"
                    className="manager-mobile-menu-button"
                    onClick={onMobileMenuToggle}
                    aria-label="Ouvrir le menu"
                >
                    <FiMenu />
                </button>

                <div className="manager-header-page-info">
                    <h1>
                        {pageTitle || "Dashboard"}
                    </h1>

                    <p>
                        Bienvenue dans votre espace Manager.
                    </p>
                </div>

            </div>

            {/* RIGHT */}
            <div className="manager-header-right">

                <button
                    type="button"
                    className="manager-header-notification"
                    aria-label="Notifications"
                    title="Notifications"
                >
                    <FiBell />
                </button>

                <div className="manager-header-divider" />

                <div className="manager-header-user">

                    <div className="manager-header-avatar">
                        {initials}
                    </div>

                    <div className="manager-header-user-info">
                        <strong>{fullName}</strong>
                        <span>Manager</span>
                    </div>

                    <FiChevronDown className="manager-header-user-chevron" />

                </div>

            </div>

        </header>
    );
};

export default ManagerHeader;
