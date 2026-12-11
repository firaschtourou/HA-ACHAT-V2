
import React from "react";
import {
    FiSearch,
    FiFilter,
    FiX
} from "react-icons/fi";

import "./UserFilters.css";

const UserFilters = ({
    filters,
    onFilterChange,
    onReset
}) => {
    const handleChange = (event) => {
        const { name, value } = event.target;

        onFilterChange({
            ...filters,
            [name]: value
        });
    };

    const hasActiveFilters =
        filters.search ||
        filters.role ||
        filters.status !== "";

    return (
        <div className="user-filters">
            <div className="user-search">
                <FiSearch className="user-search-icon" />

                <input
                    type="text"
                    name="search"
                    placeholder="Rechercher par nom, prénom ou email..."
                    value={filters.search}
                    onChange={handleChange}
                />
            </div>

            <div className="user-filter-group">
                <div className="user-filter-select">
                    <FiFilter />

                    <select
                        name="role"
                        value={filters.role}
                        onChange={handleChange}
                    >
                        <option value="">Tous les rôles</option>
                        <option value="EMPLOYEE">Employé</option>
                        <option value="MANAGER">Manager</option>
                        <option value="RESPONSABLE_ACHAT">
                            Responsable Achat
                        </option>
                        <option value="ADMIN">Administrateur</option>
                    </select>
                </div>

                <select
                    className="user-status-filter"
                    name="status"
                    value={filters.status}
                    onChange={handleChange}
                >
                    <option value="">Tous les statuts</option>
                    <option value="true">Actif</option>
                    <option value="false">Inactif</option>
                </select>

                {hasActiveFilters && (
                    <button
                        type="button"
                        className="user-filter-reset"
                        onClick={onReset}
                    >
                        <FiX />
                        Réinitialiser
                    </button>
                )}
            </div>
        </div>
    );
};

export default UserFilters;
