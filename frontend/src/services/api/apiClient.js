import axios from "axios";
import tokenStorage from "../../utils/tokenStorage";

const apiClient = axios.create({
    baseURL: process.env.API_BASE_URL,
    timeout: 30000,
    headers: {
        "Content-Type": "application/json"
    }
});

// Ajouter automatiquement le JWT aux requêtes
apiClient.interceptors.request.use(
    (config) => {
        const token = tokenStorage.getToken();

        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }

        return config;
    },
    (error) => Promise.reject(error)
);

export default apiClient;
