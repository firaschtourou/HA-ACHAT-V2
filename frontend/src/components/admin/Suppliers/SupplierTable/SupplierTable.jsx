
import React from "react";

import {
    FiEye,
    FiEdit2,
    FiTrash2,
    FiPower,
    FiMail,
    FiPhone,
    FiMapPin
} from "react-icons/fi";

import "./SupplierTable.css";

const SupplierTable = ({
    suppliers = [],
    isLoading = false,
    onView,
    onEdit,
    onToggleStatus,
    onDelete
}) => {
    if (isLoading) {
        return (
            <div className="supplier-table-state">
                <div className="supplier-table-spinner"></div>
                <p>Chargement des fournisseurs...</p>
            </div>
        );
    }

    if (suppliers.length === 0) {
        return (
            <div className="supplier-table-state">
                <div className="supplier-empty-icon">
                    <FiMail />
                </div>

                <h3>Aucun fournisseur trouvé</h3>

                <p>
                    Aucun fournisseur ne correspond à vos critères
                    de recherche.
                </p>
            </div>
        );
    }

    return (
        <div className="supplier-table-container">
            <div className="supplier-table-wrapper">
                <table className="supplier-table">
                    <thead>
                        <tr>
                            <th>Fournisseur</th>
                            <th>Coordonnées</th>
                            <th>Identifiant fiscal</th>
                            <th>Catégories</th>
                            <th>Statut</th>
                            <th className="supplier-actions-header">
                                Actions
                            </th>
                        </tr>
                    </thead>

                    <tbody>
                        {suppliers.map((supplier) => (
                            <tr key={supplier.id}>
                                <td>
                                    <div className="supplier-name-cell">
                                        <div className="supplier-avatar">
                                            {supplier.name
                                                ?.charAt(0)
                                                .toUpperCase() || "F"}
                                        </div>

                                        <div className="supplier-name-info">
                                            <span className="supplier-name">
                                                {supplier.name}
                                            </span>

                                            <span className="supplier-id">
                                                ID : {supplier.id}
                                            </span>
                                        </div>
                                    </div>
                                </td>

                                <td>
                                    <div className="supplier-contact-cell">
                                        {supplier.email && (
                                            <div>
                                                <FiMail />
                                                <span>{supplier.email}</span>
                                            </div>
                                        )}

                                        {supplier.phone && (
                                            <div>
                                                <FiPhone />
                                                <span>{supplier.phone}</span>
                                            </div>
                                        )}

                                        {supplier.address && (
                                            <div>
                                                <FiMapPin />
                                                <span>{supplier.address}</span>
                                            </div>
                                        )}

                                        {!supplier.email &&
                                            !supplier.phone &&
                                            !supplier.address && (
                                                <span className="supplier-empty-value">
                                                    Non renseigné
                                                </span>
                                            )}
                                    </div>
                                </td>

                                <td>
                                    <span className="supplier-tax-id">
                                        {supplier.taxIdentifier || "—"}
                                    </span>
                                </td>

                                <td>
                                    <div className="supplier-categories">
                                        {supplier.categories?.length > 0 ? (
                                            <>
                                                {supplier.categories
                                                    .slice(0, 2)
                                                    .map((category) => (
                                                        <span
                                                            className="supplier-category-tag"
                                                            key={category.id}
                                                        >
                                                            {category.name}
                                                        </span>
                                                    ))}

                                                {supplier.categories.length > 2 && (
                                                    <span className="supplier-category-more">
                                                        +{supplier.categories.length - 2}
                                                    </span>
                                                )}
                                            </>
                                        ) : (
                                            <span className="supplier-empty-value">
                                                Aucune catégorie
                                            </span>
                                        )}
                                    </div>
                                </td>

                                <td>
                                    <span
                                        className={`supplier-status ${
                                            supplier.status
                                                ? "active"
                                                : "inactive"
                                        }`}
                                    >
                                        <span className="supplier-status-dot"></span>
                                        {supplier.status
                                            ? "Actif"
                                            : "Inactif"}
                                    </span>
                                </td>

                                <td>
                                    <div className="supplier-actions">
                                        <button
                                            type="button"
                                            className="supplier-action-btn view"
                                            title="Consulter"
                                            onClick={() => onView?.(supplier)}
                                        >
                                            <FiEye />
                                        </button>

                                        <button
                                            type="button"
                                            className="supplier-action-btn edit"
                                            title="Modifier"
                                            onClick={() => onEdit?.(supplier)}
                                        >
                                            <FiEdit2 />
                                        </button>

                                        <button
                                            type="button"
                                            className={`supplier-action-btn ${
                                                supplier.status
                                                    ? "deactivate"
                                                    : "activate"
                                            }`}
                                            title={
                                                supplier.status
                                                    ? "Désactiver"
                                                    : "Activer"
                                            }
                                            onClick={() =>
                                                onToggleStatus?.(supplier)
                                            }
                                        >
                                            <FiPower />
                                        </button>

                                        <button
                                            type="button"
                                            className="supplier-action-btn delete"
                                            title="Supprimer"
                                            onClick={() => onDelete?.(supplier)}
                                        >
                                            <FiTrash2 />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default SupplierTable;
