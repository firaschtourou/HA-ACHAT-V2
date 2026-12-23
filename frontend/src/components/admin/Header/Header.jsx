
import React from "react";

import {
    FiChevronDown,
    FiMenu,
} from "react-icons/fi";

import NotificationBell from "../../../components/notifications/NotificationBell";

import "./Header.css";

const Header = ({
    user,
    pageTitle,
    onMobileMenuToggle,
}) => {
    const firstName = user?.first_name || user?.firstName || "";
    const lastName = user?.last_name || user?.lastName || "";

    const fullName =
        `${firstName} ${lastName}`.trim() || "Administrateur";

    const initials = fullName
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join("");

    return (
        <header className="admin-header">

            {/* LEFT SECTION */}
            <div className="header-left">

                <button
                    type="button"
                    className="mobile-menu-button"
                    onClick={onMobileMenuToggle}
                    aria-label="Ouvrir le menu"
                >
                    <FiMenu />
                </button>

                <div className="header-page-info">
                    <h1>{pageTitle || "Dashboard"}</h1>
                    <p>
                        Bienvenue dans votre espace d'administration.
                    </p>
                </div>

            </div>

            {/* RIGHT SECTION */}
            <div className="header-right">

                <NotificationBell basePath="/admin" />

                <div className="header-user">

                    <div className="header-avatar">
                        {initials}
                    </div>

                    <div className="header-user-info">
                        <strong>{fullName}</strong>
                        <span>Administrateur</span>
                    </div>

                    <FiChevronDown className="header-user-chevron" />

                </div>

            </div>

        </header>
    );
};

export default Header;
