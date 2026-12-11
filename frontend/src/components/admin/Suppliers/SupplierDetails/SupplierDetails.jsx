
import React from "react";

import {
    FiTruck,
    FiMail,
    FiPhone,
    FiMapPin,
    FiHash,
    FiTag,
    FiCalendar,
    FiCheckCircle,
    FiXCircle,
    FiArrowUpRight
} from "react-icons/fi";

import Modal from "../../../common/Modal/Modal";

import "./SupplierDetails.css";

const SupplierDetails = ({
    supplier = null,
    isOpen = false,
    onClose
}) => {
    if (!supplier) return null;

    const formatDate = (date) => {
        if (!date) return "Non renseignée";

        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) {
            return "Non renseignée";
        }

        return parsedDate.toLocaleDateString("fr-FR", {
            day: "2-digit",
            month: "long",
            year: "numeric"
        });
    };

    const isActive = supplier.status === true;

    const renderInformation = (
        Icon,
        label,
        value,
        className = ""
    ) => (
        <div className={`supplier-details-info ${className}`}>
            <div className="supplier-details-info-icon">
                <Icon />
            </div>

            <div className="supplier-details-info-content">
                <span className="supplier-details-info-label">
                    {label}
                </span>

                <span className={`supplier-details-info-value ${
                    !value ? "is-empty" : ""
                }`}>
                    {value || "Non renseigné"}
                </span>
            </div>
        </div>
    );

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title="Fiche fournisseur"
            subtitle="Consultez les informations détaillées de ce fournisseur."
            size="large"
        >
            <div className="supplier-details">

                {/* ========================================
                    SUPPLIER PROFILE
                ======================================== */}

                <section className="supplier-details-profile">

                    <div className="supplier-details-profile-main">

                        <div className="supplier-details-avatar">
                            {supplier.name?.trim()?.charAt(0).toUpperCase() || "F"}
                        </div>

                        <div className="supplier-details-profile-content">

                            <span className="supplier-details-eyebrow">
                                FOURNISSEUR
                            </span>

                            <h3 className="supplier-details-name">
                                {supplier.name || "Fournisseur sans nom"}
                            </h3>

                            <span className="supplier-details-reference">
                                Référence #{supplier.id}
                            </span>

                        </div>

                    </div>

                    <div className={`supplier-details-status ${
                        isActive ? "is-active" : "is-inactive"
                    }`}>
                        {isActive ? <FiCheckCircle /> : <FiXCircle />}

                        <span>
                            {isActive ? "Actif" : "Inactif"}
                        </span>
                    </div>

                </section>

                {/* ========================================
                    CONTACT INFORMATION
                ======================================== */}

                <section className="supplier-details-section">

                    <div className="supplier-details-section-heading">

                        <div className="supplier-details-section-icon">
                            <FiTruck />
                        </div>

                        <div>
                            <h4>Informations générales</h4>
                            <p>Coordonnées et informations administratives</p>
                        </div>

                    </div>

                    <div className="supplier-details-info-grid">

                        {renderInformation(
                            FiMail,
                            "Adresse e-mail",
                            supplier.email
                        )}

                        {renderInformation(
                            FiPhone,
                            "Téléphone",
                            supplier.phone
                        )}

                        {renderInformation(
                            FiMapPin,
                            "Adresse",
                            supplier.address,
                            "is-wide"
                        )}

                        {renderInformation(
                            FiHash,
                            "Identifiant fiscal",
                            supplier.taxIdentifier,
                            "is-wide"
                        )}

                    </div>

                </section>

                {/* ========================================
                    RESOURCE CATEGORIES
                ======================================== */}

                <section className="supplier-details-section">

                    <div className="supplier-details-section-heading">

                        <div className="supplier-details-section-icon">
                            <FiTag />
                        </div>

                        <div>
                            <h4>Catégories associées</h4>
                            <p>
                                Les catégories de ressources proposées
                                par ce fournisseur
                            </p>
                        </div>

                        <span className="supplier-details-count">
                            {supplier.categories?.length || 0}
                        </span>

                    </div>

                    {supplier.categories?.length > 0 ? (

                        <div className="supplier-details-category-list">

                            {supplier.categories.map((category) => (
                                <div
                                    className="supplier-details-category"
                                    key={category.id}
                                >
                                    <span className="supplier-details-category-icon">
                                        <FiTag />
                                    </span>

                                    <span className="supplier-details-category-name">
                                        {category.name}
                                    </span>

                                    <FiArrowUpRight className="supplier-details-category-arrow" />
                                </div>
                            ))}

                        </div>

                    ) : (

                        <div className="supplier-details-empty">
                            <FiTag />

                            <span>
                                Aucune catégorie n'est associée à ce fournisseur.
                            </span>
                        </div>

                    )}

                </section>

                {/* ========================================
                    SYSTEM INFORMATION
                ======================================== */}

                <section className="supplier-details-section">

                    <div className="supplier-details-section-heading">

                        <div className="supplier-details-section-icon">
                            <FiCalendar />
                        </div>

                        <div>
                            <h4>Historique</h4>
                            <p>Informations relatives à la fiche fournisseur</p>
                        </div>

                    </div>

                    <div className="supplier-details-dates">

                        <div className="supplier-details-date">

                            <span className="supplier-details-date-indicator" />

                            <div>
                                <span className="supplier-details-date-label">
                                    Création de la fiche
                                </span>

                                <strong>
                                    {formatDate(supplier.createdAt)}
                                </strong>
                            </div>

                        </div>

                        <div className="supplier-details-date">

                            <span className="supplier-details-date-indicator is-updated" />

                            <div>
                                <span className="supplier-details-date-label">
                                    Dernière modification
                                </span>

                                <strong>
                                    {formatDate(supplier.updatedAt)}
                                </strong>
                            </div>

                        </div>

                    </div>

                </section>

            </div>
        </Modal>
    );
};

export default SupplierDetails;
