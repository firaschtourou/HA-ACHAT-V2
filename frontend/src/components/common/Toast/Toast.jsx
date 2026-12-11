
import React from "react";
import {
    FiCheckCircle,
    FiAlertCircle,
    FiAlertTriangle,
    FiInfo,
    FiX
} from "react-icons/fi";

import "./Toast.css";

const TOAST_CONFIG = {
    success: {
        icon: FiCheckCircle,
        title: "Succès"
    },
    error: {
        icon: FiAlertCircle,
        title: "Erreur"
    },
    warning: {
        icon: FiAlertTriangle,
        title: "Attention"
    },
    info: {
        icon: FiInfo,
        title: "Information"
    }
};

const Toast = ({
    id,
    type = "info",
    message,
    title,
    onClose
}) => {
    const config = TOAST_CONFIG[type] || TOAST_CONFIG.info;
    const Icon = config.icon;

    return (
        <div className={`toast toast-${type}`} role="alert">
            <div className="toast-icon">
                <Icon />
            </div>

            <div className="toast-content">
                <strong>{title || config.title}</strong>
                <p>{message}</p>
            </div>

            <button
                type="button"
                className="toast-close"
                onClick={() => onClose(id)}
                aria-label="Fermer la notification"
            >
                <FiX />
            </button>
        </div>
    );
};

export default Toast;
