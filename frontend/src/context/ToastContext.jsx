
import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState
} from "react";

import Toast from "../components/common/Toast/Toast";

const ToastContext = createContext(null);

export const ToastProvider = ({ children }) => {
    const [toasts, setToasts] = useState([]);
    const timersRef = useRef(new Map());

    const removeToast = useCallback((id) => {
        const timer = timersRef.current.get(id);

        if (timer) {
            clearTimeout(timer);
            timersRef.current.delete(id);
        }

        setToasts((current) =>
            current.filter((toast) => toast.id !== id)
        );
    }, []);

    const showToast = useCallback((type, message, options = {}) => {
        const id = `${Date.now()}-${Math.random()}`;

        const toast = {
            id,
            type,
            message,
            title: options.title
        };

        setToasts((current) => [...current, toast]);

        const duration = options.duration ?? 4000;

        if (duration > 0) {
            const timer = setTimeout(() => {
                removeToast(id);
            }, duration);

            timersRef.current.set(id, timer);
        }

        return id;
    }, [removeToast]);

    const success = useCallback(
        (message, options) => showToast("success", message, options),
        [showToast]
    );

    const error = useCallback(
        (message, options) => showToast("error", message, options),
        [showToast]
    );

    const warning = useCallback(
        (message, options) => showToast("warning", message, options),
        [showToast]
    );

    const info = useCallback(
        (message, options) => showToast("info", message, options),
        [showToast]
    );

    useEffect(() => {
        const timers = timersRef.current;

        return () => {
            timers.forEach((timer) => clearTimeout(timer));
            timers.clear();
        };
    }, []);

    const value = {
        success,
        error,
        warning,
        info,
        removeToast
    };

    return (
        <ToastContext.Provider value={value}>
            {children}

            <div className="toast-container" aria-live="polite">
                {toasts.map((toast) => (
                    <Toast
                        key={toast.id}
                        {...toast}
                        onClose={removeToast}
                    />
                ))}
            </div>
        </ToastContext.Provider>
    );
};

export const useToast = () => {
    const context = useContext(ToastContext);

    if (!context) {
        throw new Error("useToast doit être utilisé dans ToastProvider.");
    }

    return context;
};
