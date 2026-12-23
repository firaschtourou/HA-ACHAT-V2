
import React, {
    createContext,
    useCallback,
    useEffect,
    useState
} from "react";

import authService from "../services/api/authService";
import tokenStorage from "../utils/tokenStorage";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [isLoading, setIsLoading] = useState(true);

    // Connexion
    const login = useCallback(async (credentials) => {
        const response = await authService.login(credentials);

        const authData = response.data;

        const accessToken = authData?.accessToken;
        const authenticatedUser = authData?.user;

        if (!accessToken || !authenticatedUser) {
            throw new Error("Réponse d'authentification invalide.");
        }

        tokenStorage.setToken(accessToken);
        setUser(authenticatedUser);

        return authenticatedUser;
    }, []);

    // Déconnexion
    const logout = useCallback(async () => {
        try {
            if (tokenStorage.hasToken()) {
                await authService.logout();
            }
        } finally {
            tokenStorage.removeToken();
            setUser(null);
        }
    }, []);

    // Actualiser les informations utilisateur
    const updateUser = useCallback((updatedUser) => {
        if (!updatedUser || typeof updatedUser !== "object") {
            return;
        }

        setUser((currentUser) => ({
            ...currentUser,
            ...updatedUser,
        }));
    }, []);

    // Actualiser le profil depuis le backend
    const refreshUser = useCallback(async () => {
        const response = await authService.getCurrentUser();

        const authenticatedUser =
            response?.data?.data?.user ||
            response?.data?.data ||
            response?.data?.user ||
            response?.data ||
            response?.user ||
            response;

        if (!authenticatedUser?.role) {
            throw new Error(
                "Impossible de récupérer le profil utilisateur."
            );
        }

        setUser(authenticatedUser);

        return authenticatedUser;
    }, []);

    // Vérifier la session au démarrage
    useEffect(() => {
        const initializeAuth = async () => {
            try {
                if (tokenStorage.hasToken()) {
                    await refreshUser();
                }
            } catch (error) {
                tokenStorage.removeToken();
                setUser(null);
            } finally {
                setIsLoading(false);
            }
        };

        initializeAuth();
    }, [refreshUser]);

    const value = {
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        login,
        logout,
        updateUser,
        refreshUser,
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = React.useContext(AuthContext);

    if (!context) {
        throw new Error(
            "useAuth doit être utilisé à l'intérieur de AuthProvider."
        );
    }

    return context;
};
export default AuthContext;
