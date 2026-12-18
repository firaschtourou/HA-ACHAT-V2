
import React, { useState } from "react";
import {
    Outlet,
    useLocation,
    useNavigate,
} from "react-router-dom";

import Sidebar from "../../components/admin/Sidebar/Sidebar";
import Header from "../../components/admin/Header/Header";
import useAuth from "../../hooks/useAuth";

import "./AdminLayout.css";

const ADMIN_MENU_ITEMS = [
    {
        id: "dashboard",
        path: "/admin/dashboard",
        title: "Dashboard",
    },
    {
        id: "users",
        path: "/admin/users",
        title: "Gestion des utilisateurs",
    },
    {
        id: "departments",
        path: "/admin/departments",
        title: "Gestion des départements",
    },
    {
        id: "resources",
        path: "/admin/resources",
        title: "Gestion des ressources",
    },
    {
        id: "suppliers",
        path: "/admin/suppliers",
        title: "Gestion des fournisseurs",
    },
    {
        id: "settings",
        path: "/admin/settings",
        title: "Paramètres",
    },
    {
        id: "profile",
        path: "/admin/profile",
        title: "Mon profil",
    },
];

const AdminLayout = () => {
    const [collapsed, setCollapsed] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    const { user, logout } = useAuth();

    const navigate = useNavigate();
    const location = useLocation();

    const currentPage =
        ADMIN_MENU_ITEMS.find(
            (item) =>
                location.pathname === item.path ||
                location.pathname.startsWith(`${item.path}/`)
        ) || ADMIN_MENU_ITEMS[0];

    const handleNavigate = (path) => {
        navigate(path);
        setMobileMenuOpen(false);
    };

    const handleLogout = async () => {
        try {
            await logout();
            navigate("/login", { replace: true });
        } catch (error) {
            console.error("Erreur lors de la déconnexion :", error);
        }
    };

    return (
        <div className="admin-layout">
            <div
                className={`admin-sidebar-overlay ${
                    mobileMenuOpen ? "visible" : ""
                }`}
                onClick={() => setMobileMenuOpen(false)}
            />

            <div
                className={`admin-sidebar-mobile ${
                    mobileMenuOpen ? "open" : ""
                }`}
            >
                <Sidebar
                    collapsed={collapsed}
                    onToggle={() =>
                        setCollapsed((previous) => !previous)
                    }
                    activePage={currentPage.id}
                    onNavigate={handleNavigate}
                    onLogout={handleLogout}
                />
            </div>

            <div
                className={`admin-main ${
                    collapsed ? "sidebar-collapsed" : ""
                }`}
            >
                <Header
                    user={user}
                    pageTitle={currentPage.title}
                    onMobileMenuToggle={() =>
                        setMobileMenuOpen(true)
                    }
                />

                <main className="admin-content">
                    <Outlet />
                </main>
            </div>
        </div>
    );
};

export default AdminLayout;
