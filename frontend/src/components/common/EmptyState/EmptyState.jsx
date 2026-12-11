
import React from "react";
import { FiInbox } from "react-icons/fi";

import "./EmptyState.css";

const EmptyState = ({
    title = "Aucune donnée disponible",
    message = "Aucun élément à afficher pour le moment.",
    icon: Icon = FiInbox,
    actionLabel,
    onAction
}) => {
    return (
        <div className="empty-state">
            <div className="empty-state-icon">
                <Icon />
            </div>

            <h3>{title}</h3>
            <p>{message}</p>

            {actionLabel && onAction && (
                <button
                    type="button"
                    className="empty-state-action"
                    onClick={onAction}
                >
                    {actionLabel}
                </button>
            )}
        </div>
    );
};

export default EmptyState;
