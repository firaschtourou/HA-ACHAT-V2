
import axios from "axios";
import tokenStorage from "../../utils/tokenStorage";

const apiClient = axios.create({
    baseURL: process.env.API_BASE_URL,
    timeout: 30000,
});

// Ajouter automatiquement le JWT et gérer le Content-Type
apiClient.interceptors.request.use(
    (config) => {
        const token = tokenStorage.getToken();

        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }

        // FormData : laisser le navigateur définir multipart/form-data
        // avec sa boundary automatiquement.
        if (config.data instanceof FormData) {
            delete config.headers["Content-Type"];
            delete config.headers["content-type"];
        } else if (config.data !== undefined) {
            config.headers["Content-Type"] = "application/json";
        }

        return config;
    },
    (error) => Promise.reject(error)
);

export default apiClient;
