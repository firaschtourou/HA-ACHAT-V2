
import React, { useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";

import  useAuth  from "../../hooks/useAuth";

import ManagerSidebar from "../../components/manager/Sidebar/ManagerSidebar";
import ManagerHeader from "../../components/manager/Header/ManagerHeader";

import "./ManagerLayout.css";

const MENU_ITEMS = [
    {
        id: "dashboard",
        path: "/manager/dashboard",
        title: "Dashboard",
    },
    {
        id: "requests",
        path: "/manager/requests",
        title: "Demandes à traiter",
    },
    {
        id: "quotes",
        path: "/manager/quotes",
        title: "Gestion des devis",
    },
    {
        id: "tracking",
        path: "/manager/purchase-order-tracking",
        title: "Suivi des livraisons",
    },
    {
        id: "profile",
        path: "/manager/profile",
        title: "Mon profil",
    },
];

const ManagerLayout = () => {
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
                "[ManagerLayout] Erreur lors de la déconnexion :",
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
            className={`manager-layout ${
                collapsed ? "manager-sidebar-collapsed" : ""
            }`}
        >
            {/* Overlay mobile */}
            {mobileMenuOpen && (
                <div
                    className="manager-sidebar-overlay"
                    onClick={handleOverlayClick}
                    aria-hidden="true"
                />
            )}

            {/* Sidebar */}
            <div
                className={`manager-sidebar-mobile ${
                    mobileMenuOpen ? "mobile-menu-open" : ""
                }`}
            >
                <ManagerSidebar
                    collapsed={collapsed}
                    onToggle={handleSidebarToggle}
                    activePage={currentPage.id}
                    onNavigate={handleNavigate}
                    onLogout={handleLogout}
                />
            </div>

            {/* Main content */}
            <div className="manager-main">
                <ManagerHeader
                    user={user}
                    pageTitle={currentPage.title}
                    onMobileMenuToggle={handleMobileMenuToggle}
                />

                <main className="manager-content">
                    <Outlet />
                </main>
            </div>
        </div>
    );
};

export default ManagerLayout;
