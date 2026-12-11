
import React, { useEffect } from "react";
import { FiX } from "react-icons/fi";

import "./Modal.css";

const Modal = ({
    isOpen,
    onClose,
    title,
    subtitle,
    children,
    size = "medium",
    showCloseButton = true,
    closeOnOverlay = true,
    closeOnEscape = true,
    footer = null
}) => {
    useEffect(() => {
        if (!isOpen) return;

        const handleEscape = (event) => {
            if (event.key === "Escape" && closeOnEscape) {
                onClose?.();
            }
        };

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        document.addEventListener("keydown", handleEscape);

        return () => {
            document.body.style.overflow = previousOverflow;
            document.removeEventListener("keydown", handleEscape);
        };
    }, [isOpen, onClose, closeOnEscape]);

    if (!isOpen) return null;

    const handleOverlayClick = (event) => {
        if (
            closeOnOverlay &&
            event.target === event.currentTarget
        ) {
            onClose?.();
        }
    };

    return (
        <div
            className="modal-overlay"
            onMouseDown={handleOverlayClick}
        >
            <div
                className={`modal-container modal-${size}`}
                role="dialog"
                aria-modal="true"
                aria-labelledby="modal-title"
            >
                <div className="modal-header">
                    <div className="modal-heading">
                        <h2 id="modal-title">{title}</h2>

                        {subtitle && (
                            <p>{subtitle}</p>
                        )}
                    </div>

                    {showCloseButton && (
                        <button
                            type="button"
                            className="modal-close-button"
                            onClick={onClose}
                            aria-label="Fermer"
                        >
                            <FiX />
                        </button>
                    )}
                </div>

                <div className="modal-body">
                    {children}
                </div>

                {footer && (
                    <div className="modal-footer">
                        {footer}
                    </div>
                )}
            </div>
        </div>
    );
};

export default Modal;
