
import React from "react";

import {
    FiSearch,
    FiFilter,
    FiX,
    FiRotateCcw,
    FiSliders
} from "react-icons/fi";

import "./SupplierFilters.css";

const SupplierFilters = ({
    search,
    status,
    onSearchChange,
    onStatusChange,
    onReset
}) => {
    const hasFilters = search.trim() !== "" || status !== "";

    const activeFiltersCount = [
        search.trim() !== "",
        status !== ""
    ].filter(Boolean).length;

    return (
        <section className="supplier-filters">

            {/* Header */}

            <div className="supplier-filters-heading">

                <div className="supplier-filters-heading-icon">
                    <FiSliders />
                </div>

                <div className="supplier-filters-heading-text">
                    <h3>Filtres et recherche</h3>

                    <p>
                        Retrouvez rapidement un fournisseur.
                    </p>
                </div>

                {hasFilters && (
                    <span className="supplier-filters-count">
                        {activeFiltersCount} filtre(s) actif(s)
                    </span>
                )}

            </div>

            {/* Controls */}

            <div className="supplier-filters-controls">

                {/* Search */}

                <div className="supplier-search">

                    <FiSearch className="supplier-search-icon" />

                    <input
                        type="search"
                        placeholder="Rechercher par nom, e-mail, téléphone..."
                        value={search}
                        onChange={(event) =>
                            onSearchChange(event.target.value)
                        }
                        maxLength={150}
                        aria-label="Rechercher un fournisseur"
                    />

                    {search && (
                        <button
                            type="button"
                            className="supplier-search-clear"
                            onClick={() => onSearchChange("")}
                            aria-label="Effacer la recherche"
                            title="Effacer"
                        >
                            <FiX />
                        </button>
                    )}

                </div>

                {/* Status */}

                <div className={`supplier-filter-status ${
                    status !== "" ? "has-value" : ""
                }`}>

                    <FiFilter className="supplier-filter-status-icon" />

                    <select
                        value={status}
                        onChange={(event) =>
                            onStatusChange(event.target.value)
                        }
                        aria-label="Filtrer par statut"
                    >
                        <option value="">Tous les statuts</option>
                        <option value="true">Fournisseurs actifs</option>
                        <option value="false">Fournisseurs inactifs</option>
                    </select>

                </div>

                {/* Reset */}

                {hasFilters && (
                    <button
                        type="button"
                        className="supplier-reset-filters"
                        onClick={onReset}
                    >
                        <FiRotateCcw />
                        <span>Réinitialiser</span>
                    </button>
                )}

            </div>

            {/* Active filter indicator */}

            {hasFilters && (
                <div className="supplier-filters-active">

                    <span className="supplier-filters-active-label">
                        Filtres appliqués :
                    </span>

                    {search.trim() !== "" && (
                        <span className="supplier-filter-chip">
                            <FiSearch />
                            <span>
                                {search.trim()}
                            </span>

                            <button
                                type="button"
                                onClick={() => onSearchChange("")}
                                aria-label="Supprimer le filtre de recherche"
                            >
                                <FiX />
                            </button>
                        </span>
                    )}

                    {status !== "" && (
                        <span className="supplier-filter-chip">
                            <FiFilter />

                            <span>
                                {status === "true" ? "Actifs" : "Inactifs"}
                            </span>

                            <button
                                type="button"
                                onClick={() => onStatusChange("")}
                                aria-label="Supprimer le filtre de statut"
                            >
                                <FiX />
                            </button>
                        </span>
                    )}

                </div>
            )}

        </section>
    );
};

export default SupplierFilters;
