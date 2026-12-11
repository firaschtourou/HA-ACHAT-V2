
import React from "react";
import { FiLoader } from "react-icons/fi";

import "./Loading.css";

const Loading = ({
    type = "spinner",
    size = "medium",
    text = "Chargement...",
    fullScreen = false,
    overlay = false,
    color = "#f58220"
}) => {
    if (type === "button") {
        return (
            <span
                className="loading-button-spinner"
                style={{ borderTopColor: color }}
                aria-label={text}
                role="status"
            />
        );
    }

    if (type === "icon") {
        return (
            <FiLoader
                className="loading-icon"
                style={{ color }}
                aria-label={text}
            />
        );
    }

    return (
        <div
            className={[
                "loading-container",
                `loading-${size}`,
                fullScreen ? "loading-fullscreen" : "",
                overlay ? "loading-overlay" : ""
            ].filter(Boolean).join(" ")}
            role="status"
            aria-live="polite"
        >
            <div
                className="loading-spinner"
                style={{ borderTopColor: color }}
            />

            {text && (
                <p className="loading-text">{text}</p>
            )}
        </div>
    );
};

export default Loading;
