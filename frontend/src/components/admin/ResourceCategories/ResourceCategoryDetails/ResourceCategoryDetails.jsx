
import React from "react";

import {
    FiTag,
    FiBriefcase,
    FiPackage,
    FiTruck,
    FiCalendar,
    FiClock,
    FiCheckCircle,
    FiXCircle,
    FiMail,
    FiPhone,
    FiMapPin
} from "react-icons/fi";

import "./ResourceCategoryDetails.css";

const ResourceCategoryDetails = ({
    category,
    suppliers = [],
    isLoadingSuppliers = false,
    suppliersError = ""
}) => {
    if (!category) return null;

    const formatDate = (date) => {
        if (!date) return "—";

        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) return "—";

        return parsedDate.toLocaleString("fr-FR", {
            day: "2-digit",
            month: "long",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        });
    };

    return (
        <div className="resource-category-details">
            <div className="resource-category-details__header">
                <div className="resource-category-details__icon">
                    <FiTag />
                </div>

                <div className="resource-category-details__heading">
                    <h3>{category.name}</h3>

                    <p>
                        {category.description ||
                            "Aucune description disponible."}
                    </p>
                </div>

                <span
                    className={`resource-category-details__status ${
                        category.status
                            ? "resource-category-details__status--active"
                            : "resource-category-details__status--inactive"
                    }`}
                >
                    {category.status ? (
                        <>
                            <FiCheckCircle />
                            Active
                        </>
                    ) : (
                        <>
                            <FiXCircle />
                            Inactive
                        </>
                    )}
                </span>
            </div>

            <div className="resource-category-details__stats">
                <div className="resource-category-details__stat">
                    <div className="resource-category-details__stat-icon resource-category-details__stat-icon--resources">
                        <FiPackage />
                    </div>

                    <div>
                        <span>Ressources</span>
                        <strong>{category.resources_count ?? 0}</strong>
                    </div>
                </div>

                <div className="resource-category-details__stat">
                    <div className="resource-category-details__stat-icon resource-category-details__stat-icon--suppliers">
                        <FiTruck />
                    </div>

                    <div>
                        <span>Fournisseurs</span>
                        <strong>{category.suppliers_count ?? 0}</strong>
                    </div>
                </div>
            </div>

            <section className="resource-category-details__section">
                <h4>
                    <FiBriefcase />
                    Informations générales
                </h4>

                <div className="resource-category-details__information">
                    <div className="resource-category-details__information-item">
                        <span>Nom de la catégorie</span>
                        <strong>{category.name}</strong>
                    </div>

                    <div className="resource-category-details__information-item">
                        <span>Département</span>
                        <strong>{category.department_name || "—"}</strong>
                    </div>

                    <div className="resource-category-details__information-item">
                        <span>Identifiant</span>
                        <strong>#{category.id}</strong>
                    </div>

                    <div className="resource-category-details__information-item">
                        <span>Statut</span>
                        <strong>
                            {category.status ? "Actif" : "Inactif"}
                        </strong>
                    </div>
                </div>
            </section>

            <section className="resource-category-details__section">
                <h4>
                    <FiCalendar />
                    Historique
                </h4>

                <div className="resource-category-details__history">
                    <div>
                        <FiCalendar />

                        <span>Date de création</span>

                        <strong>
                            {formatDate(category.created_at)}
                        </strong>
                    </div>

                    <div>
                        <FiClock />

                        <span>Dernière modification</span>

                        <strong>
                            {formatDate(category.updated_at)}
                        </strong>
                    </div>
                </div>
            </section>

            <section className="resource-category-details__section">
                <div className="resource-category-details__suppliers-heading">
                    <h4>
                        <FiTruck />
                        Fournisseurs associés
                    </h4>

                    <span>
                        {suppliers.length}
                    </span>
                </div>

                {isLoadingSuppliers ? (
                    <div className="resource-category-details__message">
                        Chargement des fournisseurs...
                    </div>
                ) : suppliersError ? (
                    <div className="resource-category-details__message resource-category-details__message--error">
                        {suppliersError}
                    </div>
                ) : suppliers.length === 0 ? (
                    <div className="resource-category-details__message">
                        Aucun fournisseur associé à cette catégorie.
                    </div>
                ) : (
                    <div className="resource-category-details__supplier-list">
                        {suppliers.map((supplier, index) => (
                            <div
                                className="resource-category-details__supplier"
                                key={supplier.id ?? index}
                            >
                                <div className="resource-category-details__supplier-icon">
                                    <FiTruck />
                                </div>

                                <div className="resource-category-details__supplier-info">
                                    <strong>
                                        {supplier.name ||
                                            supplier.supplier_name ||
                                            "Fournisseur sans nom"}
                                    </strong>

                                    {supplier.email && (
                                        <span>
                                            <FiMail />
                                            {supplier.email}
                                        </span>
                                    )}

                                    {supplier.phone && (
                                        <span>
                                            <FiPhone />
                                            {supplier.phone}
                                        </span>
                                    )}

                                    {supplier.address && (
                                        <span>
                                            <FiMapPin />
                                            {supplier.address}
                                        </span>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
};

export default ResourceCategoryDetails;
