
import React from "react";

import {
    FiGrid,
    FiClipboard,
    FiFileText,
    FiTruck,
    FiLogOut,
    FiChevronLeft,
    FiChevronRight,
    FiShoppingBag,
    FiUser,
} from "react-icons/fi";

import "./ManagerSidebar.css";

const ManagerSidebar = ({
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
            path: "/manager/dashboard",
        },
        {
            id: "requests",
            label: "Demandes à traiter",
            icon: <FiClipboard />,
            path: "/manager/requests",
        },
        {
            id: "quotes",
            label: "Devis reçus",
            icon: <FiFileText />,
            path: "/manager/quotes",
        },
        {
            id: "tracking",
            label: "Suivi des commandes",
            icon: <FiTruck />,
            path: "/manager/purchase-order-tracking",
        },
        {
            id: "profile",
            label: "Mon profil",
            icon: <FiUser />,
            path: "/manager/profile",
        },
    ];

    return (
        <aside
            className={`manager-sidebar ${
                collapsed ? "collapsed" : ""
            }`}
        >
            {/* BRAND */}
            <div className="manager-sidebar-brand">
                <div className="manager-brand-icon">
                    <FiShoppingBag />
                </div>

                {!collapsed && (
                    <div className="manager-brand-info">
                        <h2>HA ACHAT</h2>
                        <span>Resource Management</span>
                    </div>
                )}
            </div>

            {/* NAVIGATION */}
            <nav
                className="manager-sidebar-navigation"
                aria-label="Navigation principale Manager"
            >
                {!collapsed && (
                    <p className="manager-sidebar-section-title">
                        ESPACE MANAGER
                    </p>
                )}

                {menuItems.map((item) => (
                    <button
                        key={item.id}
                        type="button"
                        className={`manager-sidebar-link ${
                            activePage === item.id ? "active" : ""
                        }`}
                        onClick={() => onNavigate(item.path)}
                        title={collapsed ? item.label : ""}
                        aria-current={
                            activePage === item.id ? "page" : undefined
                        }
                    >
                        <span className="manager-sidebar-link-icon">
                            {item.icon}
                        </span>

                        {!collapsed && (
                            <span className="manager-sidebar-link-label">
                                {item.label}
                            </span>
                        )}
                    </button>
                ))}
            </nav>

            {/* FOOTER */}
            <div className="manager-sidebar-footer">
                <button
                    type="button"
                    className="manager-sidebar-link manager-logout-link"
                    onClick={onLogout}
                    title={collapsed ? "Déconnexion" : ""}
                >
                    <span className="manager-sidebar-link-icon">
                        <FiLogOut />
                    </span>

                    {!collapsed && (
                        <span className="manager-sidebar-link-label">
                            Déconnexion
                        </span>
                    )}
                </button>
            </div>

            {/* COLLAPSE BUTTON */}
            <button
                type="button"
                className="manager-sidebar-toggle"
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

export default ManagerSidebar;
