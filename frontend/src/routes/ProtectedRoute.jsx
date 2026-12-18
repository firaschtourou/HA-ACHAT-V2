
import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import useAuth from "../hooks/useAuth";

const ProtectedRoute = ({ children, allowedRoles = [] }) => {
    const { user, isAuthenticated, isLoading } = useAuth();
    const location = useLocation();

    // DEBUG : vérifier les autorisations
    console.log("PROTECTED ROUTE:", {
        pathname: location.pathname,
        userRole: user?.role,
        allowedRoles,
        isAuthorized: allowedRoles.includes(user?.role),
    });

    // Attendre la vérification de la session
    if (isLoading) {
        return (
            <div className="protected-route-loading">
                Chargement de votre session...
            </div>
        );
    }

    // Rediriger les utilisateurs non connectés
    if (!isAuthenticated) {
        return (
            <Navigate
                to="/login"
                state={{ from: location }}
                replace
            />
        );
    }

    // Vérifier les autorisations selon le rôle
    if (
        allowedRoles.length > 0 &&
        !allowedRoles.includes(user?.role)
    ) {
        return <Navigate to="/unauthorized" replace />;
    }

    return children;
};

export default ProtectedRoute;
