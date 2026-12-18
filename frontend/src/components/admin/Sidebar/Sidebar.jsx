
import React from "react";

import {
    FiGrid,
    FiUsers,
    FiBriefcase,
    FiPackage,
    FiTruck,
    FiSettings,
    FiLogOut,
    FiChevronLeft,
    FiChevronRight,
    FiShoppingBag,
    FiUser,
} from "react-icons/fi";

import "./Sidebar.css";

const Sidebar = ({
    collapsed,
    onToggle,
    activePage,
    onNavigate,
    onLogout,
}) => {
    const menuItems = [
        {
            id: "dashboard",
            label: "Dashboard",
            icon: <FiGrid />,
            path: "/admin/dashboard",
        },
        {
            id: "users",
            label: "Utilisateurs",
            icon: <FiUsers />,
            path: "/admin/users",
        },
        {
            id: "departments",
            label: "Départements",
            icon: <FiBriefcase />,
            path: "/admin/departments",
        },
        {
            id: "resources",
            label: "Ressources",
            icon: <FiPackage />,
            path: "/admin/resources",
        },
        {
            id: "suppliers",
            label: "Fournisseurs",
            icon: <FiTruck />,
            path: "/admin/suppliers",
        },
        {
            id: "settings",
            label: "Paramètres",
            icon: <FiSettings />,
            path: "/admin/settings",
        },
        {
            id: "profile",
            label: "Mon profil",
            icon: <FiUser />,
            path: "/admin/profile",
        },
    ];

    return (
        <aside
            className={`admin-sidebar ${
                collapsed ? "collapsed" : ""
            }`}
        >
            {/* BRAND */}
            <div className="sidebar-brand">
                <div className="brand-icon">
                    <FiShoppingBag />
                </div>

                {!collapsed && (
                    <div className="brand-info">
                        <h2>HA ACHAT</h2>
                        <span>Resource Management</span>
                    </div>
                )}
            </div>

            {/* NAVIGATION */}
            <nav className="sidebar-navigation">
                {!collapsed && (
                    <p className="sidebar-section-title">
                        MENU PRINCIPAL
                    </p>
                )}

                {menuItems.map((item) => (
                    <button
                        key={item.id}
                        type="button"
                        className={`sidebar-link ${
                            activePage === item.id ? "active" : ""
                        }`}
                        onClick={() => onNavigate(item.path)}
                        title={collapsed ? item.label : ""}
                    >
                        <span className="sidebar-link-icon">
                            {item.icon}
                        </span>

                        {!collapsed && (
                            <span className="sidebar-link-label">
                                {item.label}
                            </span>
                        )}
                    </button>
                ))}
            </nav>

            {/* FOOTER */}
            <div className="sidebar-footer">
                <button
                    type="button"
                    className="sidebar-link logout-link"
                    onClick={onLogout}
                    title={collapsed ? "Déconnexion" : ""}
                >
                    <span className="sidebar-link-icon">
                        <FiLogOut />
                    </span>

                    {!collapsed && (
                        <span className="sidebar-link-label">
                            Déconnexion
                        </span>
                    )}
                </button>
            </div>

            {/* COLLAPSE BUTTON */}
            <button
                type="button"
                className="sidebar-toggle"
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

export default Sidebar;
