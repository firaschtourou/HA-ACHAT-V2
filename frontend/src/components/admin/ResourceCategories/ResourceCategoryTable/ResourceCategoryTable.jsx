
import React from "react";

import {
    FiEye,
    FiEdit2,
    FiTrash2,
    FiCheckCircle,
    FiXCircle,
    FiPackage,
    FiTruck
} from "react-icons/fi";

import "./ResourceCategoryTable.css";

const ResourceCategoryTable = ({
    categories = [],
    onView,
    onEdit,
    onToggleStatus,
    onDelete
}) => {
    const formatDate = (date) => {
        if (!date) return "—";

        return new Date(date).toLocaleDateString("fr-FR", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric"
        });
    };

    if (categories.length === 0) {
        return (
            <div className="resource-category-table__empty">
                <FiPackage />

                <h3>Aucune catégorie trouvée</h3>

                <p>
                    Aucune catégorie de ressources ne correspond
                    à votre recherche.
                </p>
            </div>
        );
    }

    return (
        <div className="resource-category-table__container">
            <div className="resource-category-table__scroll">
                <table className="resource-category-table">
                    <thead>
                        <tr>
                            <th>Catégorie</th>
                            <th>Département</th>
                            <th>Ressources</th>
                            <th>Fournisseurs</th>
                            <th>Statut</th>
                            <th>Date de création</th>
                            <th>Actions</th>
                        </tr>
                    </thead>

                    <tbody>
                        {categories.map((category) => (
                            <tr key={category.id}>
                                <td>
                                    <div className="resource-category-table__category">
                                        <strong>{category.name}</strong>

                                        <span>
                                            {category.description || "Aucune description"}
                                        </span>
                                    </div>
                                </td>

                                <td>
                                    <span className="resource-category-table__department">
                                        {category.department_name || "—"}
                                    </span>
                                </td>

                                <td>
                                    <span className="resource-category-table__count">
                                        <FiPackage />
                                        {category.resources_count ?? 0}
                                    </span>
                                </td>

                                <td>
                                    <span className="resource-category-table__count">
                                        <FiTruck />
                                        {category.suppliers_count ?? 0}
                                    </span>
                                </td>

                                <td>
                                    <span
                                        className={`resource-category-table__status ${
                                            category.status
                                                ? "resource-category-table__status--active"
                                                : "resource-category-table__status--inactive"
                                        }`}
                                    >
                                        {category.status ? (
                                            <>
                                                <FiCheckCircle />
                                                Actif
                                            </>
                                        ) : (
                                            <>
                                                <FiXCircle />
                                                Inactif
                                            </>
                                        )}
                                    </span>
                                </td>

                                <td>
                                    {formatDate(category.created_at)}
                                </td>

                                <td>
                                    <div className="resource-category-table__actions">
                                        <button
                                            type="button"
                                            className="resource-category-table__action resource-category-table__action--view"
                                            title="Consulter"
                                            aria-label={`Consulter ${category.name}`}
                                            onClick={() => onView(category)}
                                        >
                                            <FiEye />
                                        </button>

                                        <button
                                            type="button"
                                            className="resource-category-table__action resource-category-table__action--edit"
                                            title="Modifier"
                                            aria-label={`Modifier ${category.name}`}
                                            onClick={() => onEdit(category)}
                                        >
                                            <FiEdit2 />
                                        </button>

                                        <button
                                            type="button"
                                            className={`resource-category-table__action ${
                                                category.status
                                                    ? "resource-category-table__action--toggle"
                                                    : "resource-category-table__action--activate"
                                            }`}
                                            title={
                                                category.status
                                                    ? "Désactiver"
                                                    : "Activer"
                                            }
                                            aria-label={
                                                category.status
                                                    ? `Désactiver ${category.name}`
                                                    : `Activer ${category.name}`
                                            }
                                            onClick={() =>
                                                onToggleStatus(category)
                                            }
                                        >
                                            {category.status ? (
                                                <FiXCircle />
                                            ) : (
                                                <FiCheckCircle />
                                            )}
                                        </button>

                                        <button
                                            type="button"
                                            className="resource-category-table__action resource-category-table__action--delete"
                                            title="Supprimer"
                                            aria-label={`Supprimer ${category.name}`}
                                            onClick={() => onDelete(category)}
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

export default ResourceCategoryTable;
