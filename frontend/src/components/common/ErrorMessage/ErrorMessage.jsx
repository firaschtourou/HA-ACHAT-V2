import React from "react";
import { FiAlertCircle, FiRefreshCw } from "react-icons/fi";
import "./ErrorMessage.css";

const ErrorMessage = ({
    title = "Une erreur est survenue",
    message = "Impossible de charger les données.",
    onRetry,
    retryLabel = "Réessayer"
}) => {
    return (
        <div className="error-message" role="alert">
            <div className="error-message-icon">
                <FiAlertCircle />
            </div>

            <div className="error-message-content">
                <h3>{title}</h3>
                <p>{message}</p>

                {onRetry && (
                    <button
                        type="button"
                        className="error-message-retry"
                        onClick={onRetry}
                    >
                        <FiRefreshCw />
                        <span>{retryLabel}</span>
                    </button>
                )}
            </div>
        </div>
    );
};

export default ErrorMessage;
