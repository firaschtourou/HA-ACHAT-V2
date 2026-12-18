
import React from "react";

import {
    FiGrid,
    FiPlusCircle,
    FiClipboard,
    FiPackage,
    FiLogOut,
    FiChevronLeft,
    FiChevronRight,
    FiShoppingBag,
    FiUser,
} from "react-icons/fi";

import "./EmployeeSidebar.css";

const EmployeeSidebar = ({
    collapsed,
    onToggle,
    activePage,
    onNavigate,
    onLogout,
}) => {
    const menuItems = [
        {
            id: "dashboard",
            label: "Tableau de bord",
            icon: <FiGrid />,
            path: "/employee/dashboard",
        },
        {
            id: "new-request",
            label: "Nouvelle demande",
            icon: <FiPlusCircle />,
            path: "/employee/requests/new",
        },
        {
            id: "my-requests",
            label: "Mes demandes",
            icon: <FiClipboard />,
            path: "/employee/requests",
        },
        {
            id: "tracking",
            label: "Mes articles et réceptions",
            icon: <FiPackage />,
            path: "/employee/tracking",
        },
        {
            id: "profile",
            label: "Mon profil",
            icon: <FiUser />,
            path: "/employee/profile",
        },
    ];

    return (
        <aside
            className={`employee-sidebar ${
                collapsed ? "collapsed" : ""
            }`}
        >
            {/* BRAND */}
            <div className="employee-sidebar-brand">
                <div className="employee-brand-logo">
                    <FiShoppingBag />
                </div>

                {!collapsed && (
                    <div className="employee-brand-info">
                        <h2>HA ACHAT</h2>
                        <span>Resource Management</span>
                    </div>
                )}
            </div>

            {/* NAVIGATION */}
            <nav className="employee-sidebar-navigation">
                {!collapsed && (
                    <p className="employee-section-title">
                        ESPACE EMPLOYÉ
                    </p>
                )}

                {menuItems.map((item) => (
                    <button
                        key={item.id}
                        type="button"
                        className={`employee-sidebar-link ${
                            activePage === item.id ? "active" : ""
                        }`}
                        onClick={() => onNavigate(item.path)}
                        title={collapsed ? item.label : ""}
                        aria-label={item.label}
                        aria-current={
                            activePage === item.id ? "page" : undefined
                        }
                    >
                        <span className="employee-sidebar-icon">
                            {item.icon}
                        </span>

                        {!collapsed && (
                            <span className="employee-link-label">
                                {item.label}
                            </span>
                        )}
                    </button>
                ))}
            </nav>

            {/* FOOTER */}
            <div className="employee-sidebar-footer">
                <button
                    type="button"
                    className="employee-sidebar-link employee-logout-link"
                    onClick={onLogout}
                    title={collapsed ? "Déconnexion" : ""}
                >
                    <span className="employee-sidebar-icon">
                        <FiLogOut />
                    </span>

                    {!collapsed && (
                        <span className="employee-link-label">
                            Déconnexion
                        </span>
                    )}
                </button>
            </div>

            {/* COLLAPSE BUTTON */}
            <button
                type="button"
                className="employee-sidebar-toggle"
                onClick={onToggle}
                aria-label={
                    collapsed
                        ? "Agrandir la sidebar"
                        : "Réduire la sidebar"
                }
            >
                {collapsed ? (
                    <FiChevronRight />
                ) : (
                    <FiChevronLeft />
                )}
            </button>
        </aside>
    );
};

export default EmployeeSidebar;
