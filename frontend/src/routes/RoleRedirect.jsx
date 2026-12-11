import React from "react";
import { Navigate } from "react-router-dom";
import useAuth from "../hooks/useAuth";

const RoleRedirect = () => {
    const { user, isAuthenticated, isLoading } = useAuth();

    if (isLoading) {
        return (
            <div className="protected-route-loading">
                Chargement de votre espace...
            </div>
        );
    }

    if (!isAuthenticated) {
        return <Navigate to="/login" replace />;
    }

    const roleRoutes = {
        EMPLOYEE: "/employee/dashboard",
        MANAGER: "/manager/dashboard",
        RESPONSABLE_ACHAT: "/purchase/dashboard",
        ADMIN: "/admin/dashboard"
    };

    const destination = roleRoutes[user?.role];

    if (!destination) {
        return <Navigate to="/unauthorized" replace />;
    }

    return <Navigate to={destination} replace />;
};

export default RoleRedirect;
