
import React, { useState } from "react";
import {
    Outlet,
    useLocation,
    useNavigate,
} from "react-router-dom";

import EmployeeSidebar from "../../components/employee/Sidebar/EmployeeSidebar";
import EmployeeHeader from "../../components/employee/Header/EmployeeHeader";
import useAuth from "../../hooks/useAuth";

import "./EmployeeLayout.css";

const EMPLOYEE_MENU_ITEMS = [
    {
        id: "dashboard",
        path: "/employee/dashboard",
        title: "Tableau de bord",
    },
    {
        id: "new-request",
        path: "/employee/requests/new",
        title: "Nouvelle demande d'achat",
    },
    {
        id: "my-requests",
        path: "/employee/requests",
        title: "Mes demandes",
    },
    {
        id: "tracking",
        path: "/employee/tracking",
        title: "Mes articles et réceptions",
    },
    {
        id: "profile",
        path: "/employee/profile",
        title: "Mon profil",
    },
];

const EmployeeLayout = () => {
    const [collapsed, setCollapsed] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    const { user, logout } = useAuth();

    const navigate = useNavigate();
    const location = useLocation();

    const currentPage =
        EMPLOYEE_MENU_ITEMS.find(
            (item) =>
                location.pathname === item.path ||
                location.pathname.startsWith(`${item.path}/`)
        ) || EMPLOYEE_MENU_ITEMS[0];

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
                "Erreur lors de la déconnexion :",
                error
            );
        }
    };

    return (
        <div className="employee-layout">
            <div
                className={`employee-sidebar-overlay ${
                    mobileMenuOpen ? "visible" : ""
                }`}
                onClick={() => setMobileMenuOpen(false)}
            />

            <div
                className={`employee-sidebar-mobile ${
                    mobileMenuOpen ? "open" : ""
                }`}
            >
                <EmployeeSidebar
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
                className={`employee-main ${
                    collapsed ? "sidebar-collapsed" : ""
                }`}
            >
                <EmployeeHeader
                    user={user}
                    pageTitle={currentPage.title}
                    onMobileMenuToggle={() =>
                        setMobileMenuOpen(true)
                    }
                />

                <main className="employee-content">
                    <Outlet />
                </main>
            </div>
        </div>
    );
};

export default EmployeeLayout;
