
import React from "react";

import {
    FiSearch,
    FiFilter,
    FiRefreshCw
} from "react-icons/fi";

import "./ResourceCategoryFilters.css";

const ResourceCategoryFilters = ({
    filters,
    departments = [],
    onFilterChange,
    onReset
}) => {
    const handleChange = (event) => {
        const { name, value } = event.target;

        onFilterChange(name, value);
    };

    const hasActiveFilters = Object.values(filters).some(
        (value) => String(value || "").trim() !== ""
    );

    return (
        <section className="resource-category-filters">
            <div className="resource-category-filters__header">
                <div className="resource-category-filters__title">
                    <FiFilter />

                    <div>
                        <h3>Filtres</h3>
                        <p>Affinez la liste des catégories de ressources.</p>
                    </div>
                </div>

                <button
                    type="button"
                    className="resource-category-filters__reset"
                    onClick={onReset}
                    disabled={!hasActiveFilters}
                >
                    <FiRefreshCw />
                    Réinitialiser
                </button>
            </div>

            <div className="resource-category-filters__fields">
                <div className="resource-category-filters__field resource-category-filters__field--search">
                    <label htmlFor="resource-category-search">
                        Recherche
                    </label>

                    <div className="resource-category-filters__input-wrapper">
                        <FiSearch />

                        <input
                            id="resource-category-search"
                            type="search"
                            name="search"
                            placeholder="Nom ou description..."
                            value={filters.search || ""}
                            onChange={handleChange}
                        />
                    </div>
                </div>

                <div className="resource-category-filters__field">
                    <label htmlFor="resource-category-department">
                        Département
                    </label>

                    <select
                        id="resource-category-department"
                        name="department_id"
                        value={filters.department_id || ""}
                        onChange={handleChange}
                    >
                        <option value="">Tous les départements</option>

                        {departments.map((department) => (
                            <option
                                key={department.id}
                                value={department.id}
                            >
                                {department.name}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="resource-category-filters__field">
                    <label htmlFor="resource-category-status">
                        Statut
                    </label>

                    <select
                        id="resource-category-status"
                        name="status"
                        value={filters.status || ""}
                        onChange={handleChange}
                    >
                        <option value="">Tous les statuts</option>
                        <option value="true">Actif</option>
                        <option value="false">Inactif</option>
                    </select>
                </div>
            </div>
        </section>
    );
};

export default ResourceCategoryFilters;
