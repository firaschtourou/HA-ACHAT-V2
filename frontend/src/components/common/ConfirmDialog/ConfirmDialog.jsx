
import React from "react";
import {
    FiAlertTriangle,
    FiCheckCircle,
    FiInfo,
    FiTrash2
} from "react-icons/fi";

import Modal from "../Modal/Modal";

import "./ConfirmDialog.css";

const VARIANTS = {
    danger: {
        icon: FiTrash2,
        title: "Confirmer la suppression",
        confirmText: "Supprimer"
    },
    warning: {
        icon: FiAlertTriangle,
        title: "Confirmer cette action",
        confirmText: "Confirmer"
    },
    success: {
        icon: FiCheckCircle,
        title: "Confirmer l'action",
        confirmText: "Continuer"
    },
    info: {
        icon: FiInfo,
        title: "Confirmation",
        confirmText: "Continuer"
    }
};

const ConfirmDialog = ({
    isOpen,
    onClose,
    onConfirm,
    title,
    message,
    variant = "warning",
    confirmText,
    cancelText = "Annuler",
    isLoading = false
}) => {
    const config = VARIANTS[variant] || VARIANTS.warning;
    const Icon = config.icon;

    const handleConfirm = async () => {
        if (isLoading) return;

        await onConfirm?.();
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={isLoading ? undefined : onClose}
            title={title || config.title}
            size="small"
            showCloseButton={!isLoading}
            closeOnOverlay={!isLoading}
            closeOnEscape={!isLoading}
        >
            <div className="confirm-dialog">
                <div className={`confirm-dialog-icon confirm-${variant}`}>
                    <Icon />
                </div>

                <p className="confirm-dialog-message">
                    {message || "Êtes-vous sûr de vouloir continuer ?"}
                </p>

                <div className="confirm-dialog-actions">
                    <button
                        type="button"
                        className="confirm-cancel-button"
                        onClick={onClose}
                        disabled={isLoading}
                    >
                        {cancelText}
                    </button>

                    <button
                        type="button"
                        className={`confirm-submit-button confirm-submit-${variant}`}
                        onClick={handleConfirm}
                        disabled={isLoading}
                    >
                        {isLoading ? (
                            <>
                                <span className="confirm-button-spinner" />
                                Traitement...
                            </>
                        ) : (
                            confirmText || config.confirmText
                        )}
                    </button>
                </div>
            </div>
        </Modal>
    );
};

export default ConfirmDialog;
