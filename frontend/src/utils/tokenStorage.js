const TOKEN_KEY = "ha_it_access_token";

const tokenStorage = {
    getToken() {
        return localStorage.getItem(TOKEN_KEY);
    },

    setToken(token) {
        if (!token) {
            throw new Error("Token invalide.");
        }

        localStorage.setItem(TOKEN_KEY, token);
    },

    removeToken() {
        localStorage.removeItem(TOKEN_KEY);
    },

    hasToken() {
        return Boolean(localStorage.getItem(TOKEN_KEY));
    }
};

export default tokenStorage;
