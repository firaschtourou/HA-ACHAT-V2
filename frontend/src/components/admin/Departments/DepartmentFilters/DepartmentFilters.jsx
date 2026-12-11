
import React from "react";
import {
    FiSearch,
    FiFilter,
    FiRefreshCw
} from "react-icons/fi";

import "./DepartmentFilters.css";

const DepartmentFilters = ({
    filters,
    managers = [],
    onFilterChange,
    onReset
}) => {
    const handleChange = (event) => {
        const { name, value } = event.target;

        onFilterChange(name, value);
    };

    return (
        <div className="department-filters">
            <div className="department-search">
                <FiSearch className="department-search-icon" />

                <input
                    type="text"
                    name="search"
                    value={filters.search}
                    onChange={handleChange}
                    placeholder="Rechercher un département..."
                />
            </div>

            <div className="department-filter-group">
                <div className="department-filter-select">
                    <FiFilter />

                    <select
                        name="status"
                        value={filters.status}
                        onChange={handleChange}
                    >
                        <option value="">Tous les statuts</option>
                        <option value="true">Actif</option>
                        <option value="false">Inactif</option>
                    </select>
                </div>

                <div className="department-filter-select">
                    <select
                        name="managerId"
                        value={filters.managerId}
                        onChange={handleChange}
                    >
                        <option value="">Tous les responsables</option>

                        {managers.map((manager) => (
                            <option
                                key={manager.id}
                                value={manager.id}
                            >
                                {manager.first_name} {manager.last_name}
                            </option>
                        ))}
                    </select>
                </div>

                <button
                    type="button"
                    className="department-filter-reset"
                    onClick={onReset}
                    title="Réinitialiser les filtres"
                >
                    <FiRefreshCw />
                    <span>Réinitialiser</span>
                </button>
            </div>
        </div>
    );
};

export default DepartmentFilters;
