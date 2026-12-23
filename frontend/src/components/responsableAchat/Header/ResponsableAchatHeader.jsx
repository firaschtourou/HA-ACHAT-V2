
import React from "react";

import {
    Menu,
    CalendarDays,
    ChevronDown
} from "lucide-react";

import NotificationBell from "../../../components/notifications/NotificationBell";

import "./ResponsableAchatHeader.css";

const ResponsableAchatHeader = ({
    user,
    pageTitle = "Dashboard",
    pageSubtitle = "Vue globale de votre activité d'achat",
    onMobileMenuToggle
}) => {
    const firstName =
        user?.first_name || user?.firstName || "";

    const lastName =
        user?.last_name || user?.lastName || "";

    const fullName =
        `${firstName} ${lastName}`.trim() ||
        user?.email ||
        "Utilisateur";

    const initials =
        `${firstName.charAt(0)}${lastName.charAt(0)}`
            .toUpperCase() || "U";

    const role = user?.role
        ?.replaceAll("_", " ")
        .toLowerCase()
        .replace(/\b\w/g, (char) => char.toUpperCase()) ||
        "Responsable d'achat";

    const formattedDate = new Intl.DateTimeFormat("fr-FR", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
    }).format(new Date());

    return (
        <header className="responsable-header">

            {/* LEFT SECTION */}
            <div className="responsable-header-left">

                <button
                    type="button"
                    className="responsable-header-menu-button"
                    onClick={onMobileMenuToggle}
                    aria-label="Ouvrir le menu"
                >
                    <Menu size={22} />
                </button>

                <div className="responsable-header-page-info">
                    <h1>{pageTitle}</h1>
                    <p>{pageSubtitle}</p>
                </div>

            </div>

            {/* RIGHT SECTION */}
            <div className="responsable-header-right">

                <div className="responsable-header-date">
                    <CalendarDays size={17} />
                    <span>{formattedDate}</span>
                </div>

                <NotificationBell basePath="/purchase" />

                <div className="responsable-header-divider" />

                <div className="responsable-header-profile">

                    <div className="responsable-header-avatar">
                        {initials}
                    </div>

                    <div className="responsable-header-profile-info">
                        <strong>{fullName}</strong>
                        <span>{role}</span>
                    </div>

                    <ChevronDown
                        size={16}
                        className="responsable-header-chevron"
                    />

                </div>

            </div>

        </header>
    );
};

export default ResponsableAchatHeader;
