
import React from "react";
import {
    LayoutDashboard,
    ClipboardList,
    Mail,
    FileText,
    GitCompareArrows,
    PackageCheck,
    ChevronLeft,
    ChevronRight,
    LogOut,
    ShoppingCart,
    User
} from "lucide-react";

import "./ResponsableAchatSidebar.css";

const MENU_ITEMS = [
    {
        id: "dashboard",
        title: "Dashboard",
        path: "/purchase/dashboard",
        icon: LayoutDashboard
    },
    {
        id: "requests",
        title: "Demandes approuvées",
        path: "/purchase/requests",
        icon: ClipboardList
    },
    {
        id: "consultations",
        title: "Consultations fournisseurs",
        path: "/purchase/consultations",
        icon: Mail
    },
    {
        id: "quotes",
        title: "Devis reçus",
        path: "/purchase/quotes",
        icon: FileText
    },
    {
        id: "comparison",
        title: "Comparaison des devis",
        path: "/purchase/comparison",
        icon: GitCompareArrows
    },
    {
        id: "receipts",
        title: "Réception des articles",
        path: "/purchase/receipts",
        icon: PackageCheck
    },
    {
        id: "profile",
        title: "Mon profil",
        path: "/purchase/profile",
        icon: User
    }
];

const ResponsableAchatSidebar = ({
    collapsed = false,
    onToggle,
    activePage,
    onNavigate,
    onLogout
}) => {
    return (
        <aside
            className={`responsable-sidebar ${
                collapsed ? "responsable-sidebar-collapsed" : ""
            }`}
        >
            {/* BRAND */}
            <div className="responsable-sidebar-brand">
                <div className="responsable-sidebar-logo">
                    <ShoppingCart size={23} strokeWidth={2.2} />
                </div>

                {!collapsed && (
                    <div className="responsable-sidebar-brand-info">
                        <h2>HA ACHAT</h2>
                        <span>Hamadi Abid Resource Management</span>
                    </div>
                )}
            </div>

            {/* COLLAPSE BUTTON */}
            <button
                type="button"
                className="responsable-sidebar-toggle"
                onClick={onToggle}
                title={collapsed ? "Agrandir le menu" : "Réduire le menu"}
                aria-label={collapsed ? "Agrandir le menu" : "Réduire le menu"}
            >
                {collapsed
                    ? <ChevronRight size={17} />
                    : <ChevronLeft size={17} />
                }
            </button>

            {/* SECTION TITLE */}
            {!collapsed && (
                <div className="responsable-sidebar-section">
                    ESPACE ACHAT
                </div>
            )}

            {/* NAVIGATION */}
            <nav className="responsable-sidebar-navigation">
                {MENU_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const isActive = activePage === item.id;

                    return (
                        <button
                            key={item.id}
                            type="button"
                            className={`responsable-sidebar-link ${
                                isActive ? "active" : ""
                            }`}
                            onClick={() => onNavigate(item.path)}
                            title={collapsed ? item.title : undefined}
                            aria-label={item.title}
                            aria-current={isActive ? "page" : undefined}
                        >
                            <Icon
                                size={19}
                                strokeWidth={1.9}
                                className="responsable-sidebar-link-icon"
                            />

                            {!collapsed && (
                                <span>{item.title}</span>
                            )}
                        </button>
                    );
                })}
            </nav>

            {/* BOTTOM AREA */}
            <div className="responsable-sidebar-bottom">
                <div className="responsable-sidebar-role">
                    <div className="responsable-sidebar-role-icon">
                        <ShoppingCart size={17} />
                    </div>

                    {!collapsed && (
                        <div className="responsable-sidebar-role-info">
                            <strong>Responsable d'achat</strong>
                            <span>Gestion des achats</span>
                        </div>
                    )}
                </div>

                <button
                    type="button"
                    className="responsable-sidebar-logout"
                    onClick={onLogout}
                    title="Déconnexion"
                >
                    <LogOut size={18} />

                    {!collapsed && <span>Déconnexion</span>}
                </button>
            </div>
        </aside>
    );
};

export default ResponsableAchatSidebar;
