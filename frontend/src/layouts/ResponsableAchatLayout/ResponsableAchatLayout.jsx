
import React, { useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";

import useAuth from "../../hooks/useAuth";

import ResponsableAchatSidebar from "../../components/responsableAchat/Sidebar/ResponsableAchatSidebar";
import ResponsableAchatHeader from "../../components/responsableAchat/Header/ResponsableAchatHeader";

import "./ResponsableAchatLayout.css";

const MENU_ITEMS = [
    {
        id: "dashboard",
        path: "/purchase/dashboard",
        title: "Dashboard",
        subtitle: "Vue globale de votre activité d'achat"
    },
    {
        id: "requests",
        path: "/purchase/requests",
        title: "Demandes approuvées",
        subtitle: "Gestion des demandes validées par les managers"
    },
    {
        id: "consultations",
        path: "/purchase/consultations",
        title: "Consultations fournisseurs",
        subtitle: "Envoi et suivi des demandes de devis"
    },
    {
        id: "quotes",
        path: "/purchase/quotes",
        title: "Devis reçus",
        subtitle: "Gestion des offres et des pièces jointes"
    },
    {
        id: "comparison",
        path: "/purchase/comparison",
        title: "Comparaison des devis",
        subtitle: "Analyse et comparaison des offres fournisseurs"
    },
    {
        id: "receipts",
        path: "/purchase/receipts",
        title: "Réception des articles",
        subtitle: "Suivi des quantités reçues et des livraisons"
    },
    {
        id: "profile",
        path: "/purchase/profile",
        title: "Mon profil",
    },
];

const ResponsableAchatLayout = () => {
    const [collapsed, setCollapsed] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    const { user, logout } = useAuth();

    const navigate = useNavigate();
    const location = useLocation();

    const currentPage =
        MENU_ITEMS.find(
            (item) =>
                location.pathname === item.path ||
                location.pathname.startsWith(`${item.path}/`)
        ) || MENU_ITEMS[0];

    const handleNavigate = (path) => {
        navigate(path);
        setMobileMenuOpen(false);
    };

    const handleLogout = async () => {
        try {
            await logout();
            navigate("/login", { replace: true });
        } catch (error) {
            console.error(
                "[ResponsableAchatLayout] Erreur lors de la déconnexion :",
                error
            );
        }
    };

    const handleSidebarToggle = () => {
        setCollapsed((previous) => !previous);
    };

    const handleMobileMenuToggle = () => {
        setMobileMenuOpen((previous) => !previous);
    };

    const handleOverlayClick = () => {
        setMobileMenuOpen(false);
    };

    return (
        <div
            className={`responsable-achat-layout ${
                collapsed ? "responsable-achat-sidebar-collapsed" : ""
            }`}
        >
            {/* MOBILE OVERLAY */}
            {mobileMenuOpen && (
                <div
                    className="responsable-achat-sidebar-overlay"
                    onClick={handleOverlayClick}
                    aria-hidden="true"
                />
            )}

            {/* SIDEBAR */}
            <div
                className={`responsable-achat-sidebar-wrapper ${
                    mobileMenuOpen ? "mobile-menu-open" : ""
                }`}
            >
                <ResponsableAchatSidebar
                    collapsed={collapsed}
                    onToggle={handleSidebarToggle}
                    activePage={currentPage.id}
                    onNavigate={handleNavigate}
                    onLogout={handleLogout}
                />
            </div>

            {/* MAIN CONTENT */}
            <div className="responsable-achat-main">
                <ResponsableAchatHeader
                    user={user}
                    pageTitle={currentPage.title}
                    pageSubtitle={currentPage.subtitle}
                    onMobileMenuToggle={handleMobileMenuToggle}
                />

                <main className="responsable-achat-content">
                    <Outlet />
                </main>
            </div>
        </div>
    );
};

export default ResponsableAchatLayout;
