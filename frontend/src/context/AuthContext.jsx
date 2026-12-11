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

// Les données sont enveloppées dans response.data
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

    // Vérifier la session au démarrage
    useEffect(() => {
        const initializeAuth = async () => {
            try {
                if (tokenStorage.hasToken()) {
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
                            "Impossible de restaurer la session : rôle utilisateur introuvable."
                        );
                    }

                    setUser(authenticatedUser);
                }
            } catch (error) {
                tokenStorage.removeToken();
                setUser(null);
            } finally {
                setIsLoading(false);
            }
        };

        initializeAuth();
    }, []);

    const value = {
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        login,
        logout
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
};

export default AuthContext;
