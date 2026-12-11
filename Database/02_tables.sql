/*
===============================================================================
 HAMADI ABID - IT RESOURCE MANAGEMENT
 Fichier : 02_tables.sql
===============================================================================

 Base de données :
     ha_resource_management

 Objectif :
     Création de toutes les tables principales de l'application.

 IMPORTANT :
     - Ce fichier crée uniquement la structure des tables.
     - Aucune donnée métier n'est insérée ici.
     - Les données initiales seront ajoutées dans 05_seed.sql.
     - La base de données doit être :
           ha_resource_management

===============================================================================
*/


/*
===============================================================================
 1. DEPARTEMENTS
===============================================================================

 Contient les différents départements de l'entreprise.

 Exemples :
     Informatique
     Finance
     Ressources Humaines
     Marketing
     Commercial
     Achats
     Administration

===============================================================================
*/

CREATE TABLE IF NOT EXISTS departments (
    id BIGSERIAL PRIMARY KEY,

    name VARCHAR(100) NOT NULL,

    description TEXT,

    status BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_departments_name
        UNIQUE (name)
);


/*
===============================================================================
 2. UTILISATEURS
===============================================================================

 Contient tous les utilisateurs de l'application.

 Rôles :
     EMPLOYEE
     MANAGER
     RESPONSABLE_ACHAT
     ADMIN

 IMPORTANT :
     Les mots de passe ne sont jamais stockés en clair.

     Seul password_hash est enregistré dans la base de données.

===============================================================================
*/

CREATE TABLE IF NOT EXISTS users (
    id BIGSERIAL PRIMARY KEY,

    first_name VARCHAR(100) NOT NULL,

    last_name VARCHAR(100) NOT NULL,

    email VARCHAR(255) NOT NULL,

    password_hash TEXT NOT NULL,

    role VARCHAR(30) NOT NULL,

    department_id BIGINT,

    position VARCHAR(150),

    status BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_users_email
        UNIQUE (email),

    CONSTRAINT chk_users_role
        CHECK (
            role IN (
                'EMPLOYEE',
                'MANAGER',
                'RESPONSABLE_ACHAT',
                'ADMIN'
            )
        ),

    CONSTRAINT fk_users_department
        FOREIGN KEY (department_id)
        REFERENCES departments(id)
        ON DELETE SET NULL
        ON UPDATE CASCADE
);


/*
===============================================================================
 3. CATEGORIES DES RESSOURCES
===============================================================================

 Permet de classer les ressources informatiques.

 Exemples :
     Ordinateurs
     Imprimantes
     Écrans
     Réseau
     Accessoires
     Logiciels
     Téléphones
     Autres

===============================================================================
*/

CREATE TABLE IF NOT EXISTS resource_categories (
    id BIGSERIAL PRIMARY KEY,

    name VARCHAR(100) NOT NULL,

    description TEXT,

    status BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_resource_categories_name
        UNIQUE (name)
);


/*
===============================================================================
 4. RESSOURCES
===============================================================================

 Contient toutes les ressources informatiques gérées par l'entreprise.

 Exemples :
     Dell Latitude 5440
     HP ProBook
     Écran Samsung
     Souris Logitech
     Imprimante HP

 quantity :
     Quantité totale enregistrée.

 available_quantity :
     Quantité actuellement disponible.

 minimum_stock :
     Seuil minimal de stock.

===============================================================================
*/

CREATE TABLE IF NOT EXISTS resources (
    id BIGSERIAL PRIMARY KEY,

    name VARCHAR(200) NOT NULL,

    category_id BIGINT NOT NULL,

    type VARCHAR(100),

    serial_number VARCHAR(150),

    quantity INTEGER NOT NULL DEFAULT 0,

    available_quantity INTEGER NOT NULL DEFAULT 0,

    minimum_stock INTEGER NOT NULL DEFAULT 0,

    location VARCHAR(150),

    department_id BIGINT,

    status VARCHAR(30) NOT NULL DEFAULT 'DISPONIBLE',

    description TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_resources_serial_number
        UNIQUE (serial_number),

    CONSTRAINT chk_resources_quantity
        CHECK (quantity >= 0),

    CONSTRAINT chk_resources_available_quantity
        CHECK (available_quantity >= 0),

    CONSTRAINT chk_resources_minimum_stock
        CHECK (minimum_stock >= 0),

    CONSTRAINT chk_resources_available_not_greater
        CHECK (available_quantity <= quantity),

    CONSTRAINT chk_resources_status
        CHECK (
            status IN (
                'DISPONIBLE',
                'ATTRIBUE',
                'STOCK_FAIBLE',
                'RUPTURE_STOCK',
                'MAINTENANCE',
                'RETIRE'
            )
        ),

    CONSTRAINT fk_resources_category
        FOREIGN KEY (category_id)
        REFERENCES resource_categories(id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    CONSTRAINT fk_resources_department
        FOREIGN KEY (department_id)
        REFERENCES departments(id)
        ON DELETE SET NULL
        ON UPDATE CASCADE
);


/*
===============================================================================
 5. DEMANDES
===============================================================================

 Table principale des demandes de ressources.

 Exemple :

     DEM-2026-00001
     DEM-2026-00002

===============================================================================
*/

CREATE TABLE IF NOT EXISTS requests (
    id BIGSERIAL PRIMARY KEY,

    request_number VARCHAR(50) NOT NULL,

    user_id BIGINT NOT NULL,

    department_id BIGINT,

    title VARCHAR(200) NOT NULL,

    description TEXT,

    priority VARCHAR(20) NOT NULL DEFAULT 'MOYENNE',

    status VARCHAR(30) NOT NULL DEFAULT 'EN_ATTENTE',

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_requests_request_number
        UNIQUE (request_number),

    CONSTRAINT chk_requests_priority
        CHECK (
            priority IN (
                'FAIBLE',
                'MOYENNE',
                'HAUTE',
                'URGENTE'
            )
        ),

    CONSTRAINT chk_requests_status
        CHECK (
            status IN (
                'EN_ATTENTE',
                'EN_REVISION',
                'APPROUVEE',
                'REJETEE',
                'ACHAT',
                'EN_COURS',
                'LIVREE',
                'ANNULEE'
            )
        ),

    CONSTRAINT fk_requests_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    CONSTRAINT fk_requests_department
        FOREIGN KEY (department_id)
        REFERENCES departments(id)
        ON DELETE SET NULL
        ON UPDATE CASCADE
);


/*
===============================================================================
 6. ARTICLES DES DEMANDES
===============================================================================

 Une demande peut contenir plusieurs ressources.

 Exemple :

     DEM-2026-00001

         Dell Latitude       x1
         Souris Logitech     x1
         Clavier              x1

===============================================================================
*/

CREATE TABLE IF NOT EXISTS request_items (
    id BIGSERIAL PRIMARY KEY,

    request_id BIGINT NOT NULL,

    resource_id BIGINT NOT NULL,

    quantity INTEGER NOT NULL DEFAULT 1,

    note TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_request_items_quantity
        CHECK (quantity > 0),

    CONSTRAINT fk_request_items_request
        FOREIGN KEY (request_id)
        REFERENCES requests(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT fk_request_items_resource
        FOREIGN KEY (resource_id)
        REFERENCES resources(id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE
);


/*
===============================================================================
 7. HISTORIQUE DES STATUTS DES DEMANDES
===============================================================================

 Permet de conserver l'historique complet d'une demande.

 Exemple :

     EN_ATTENTE
          ↓
     EN_REVISION
          ↓
     APPROUVEE
          ↓
     ACHAT
          ↓
     EN_COURS
          ↓
     LIVREE

===============================================================================
*/

CREATE TABLE IF NOT EXISTS request_status_history (
    id BIGSERIAL PRIMARY KEY,

    request_id BIGINT NOT NULL,

    old_status VARCHAR(30),

    new_status VARCHAR(30) NOT NULL,

    changed_by BIGINT,

    comment TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_request_history_new_status
        CHECK (
            new_status IN (
                'EN_ATTENTE',
                'EN_REVISION',
                'APPROUVEE',
                'REJETEE',
                'ACHAT',
                'EN_COURS',
                'LIVREE',
                'ANNULEE'
            )
        ),

    CONSTRAINT fk_request_history_request
        FOREIGN KEY (request_id)
        REFERENCES requests(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT fk_request_history_user
        FOREIGN KEY (changed_by)
        REFERENCES users(id)
        ON DELETE SET NULL
        ON UPDATE CASCADE
);


/*
===============================================================================
 8. ACHATS
===============================================================================

 Contient les opérations d'achat liées aux demandes.

 Exemple :

     ACH-2026-00001
     ACH-2026-00002

===============================================================================
*/

CREATE TABLE IF NOT EXISTS achats (
    id BIGSERIAL PRIMARY KEY,

    achat_number VARCHAR(50) NOT NULL,

    request_id BIGINT,

    supplier VARCHAR(200),

    achat_date DATE,

    expected_date DATE,

    total_amount NUMERIC(12, 3) NOT NULL DEFAULT 0,

    status VARCHAR(30) NOT NULL DEFAULT 'EN_ATTENTE',

    notes TEXT,

    created_by BIGINT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_achats_achat_number
        UNIQUE (achat_number),

    CONSTRAINT chk_achats_total_amount
        CHECK (total_amount >= 0),

    CONSTRAINT chk_achats_status
        CHECK (
            status IN (
                'EN_ATTENTE',
                'COMMANDEE',
                'RECUE',
                'ANNULEE',
                'TERMINEE'
            )
        ),

    CONSTRAINT fk_achats_request
        FOREIGN KEY (request_id)
        REFERENCES requests(id)
        ON DELETE SET NULL
        ON UPDATE CASCADE,

    CONSTRAINT fk_achats_created_by
        FOREIGN KEY (created_by)
        REFERENCES users(id)
        ON DELETE SET NULL
        ON UPDATE CASCADE
);


/*
===============================================================================
 9. ARTICLES DES ACHATS
===============================================================================

 Contient les ressources présentes dans un achat.

===============================================================================
*/

CREATE TABLE IF NOT EXISTS achat_items (
    id BIGSERIAL PRIMARY KEY,

    achat_id BIGINT NOT NULL,

    resource_id BIGINT NOT NULL,

    quantity INTEGER NOT NULL,

    unit_price NUMERIC(12, 3) NOT NULL DEFAULT 0,

    total_price NUMERIC(12, 3)
        GENERATED ALWAYS AS (quantity * unit_price) STORED,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_achat_items_quantity
        CHECK (quantity > 0),

    CONSTRAINT chk_achat_items_unit_price
        CHECK (unit_price >= 0),

    CONSTRAINT fk_achat_items_achat
        FOREIGN KEY (achat_id)
        REFERENCES achats(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,

    CONSTRAINT fk_achat_items_resource
        FOREIGN KEY (resource_id)
        REFERENCES resources(id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE
);


/*
===============================================================================
 10. NOTIFICATIONS
===============================================================================

 Notifications affichées dans l'interface utilisateur.

===============================================================================
*/

CREATE TABLE IF NOT EXISTS notifications (
    id BIGSERIAL PRIMARY KEY,

    user_id BIGINT NOT NULL,

    title VARCHAR(200) NOT NULL,

    message TEXT NOT NULL,

    type VARCHAR(30) NOT NULL DEFAULT 'INFO',

    is_read BOOLEAN NOT NULL DEFAULT FALSE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_notifications_type
        CHECK (
            type IN (
                'INFO',
                'SUCCESS',
                'WARNING',
                'ERROR',
                'DEMANDE',
                'ACHAT'
            )
        ),

    CONSTRAINT fk_notifications_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
);


/*
===============================================================================
 11. TOKENS DE RÉINITIALISATION DU MOT DE PASSE
===============================================================================

 Utilisé pour la fonctionnalité "Mot de passe oublié".

 IMPORTANT :

     Le code/token généré par le backend doit être hashé avant d'être
     enregistré dans cette table.

===============================================================================
*/

CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id BIGSERIAL PRIMARY KEY,

    user_id BIGINT NOT NULL,

    token_hash TEXT NOT NULL,

    expires_at TIMESTAMPTZ NOT NULL,

    used_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_password_reset_token_hash
        UNIQUE (token_hash),

    CONSTRAINT fk_password_reset_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
);


/*
===============================================================================
 12. JOURNAL D'AUDIT
===============================================================================

 Permet de conserver une trace des actions importantes effectuées
 dans l'application.

 Exemples :

     USER_CREATED
     USER_UPDATED
     USER_DELETED
     REQUEST_APPROVED
     REQUEST_REJECTED
     RESOURCE_CREATED
     RESOURCE_UPDATED
     ACHAT_CREATED

===============================================================================
*/

CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGSERIAL PRIMARY KEY,

    user_id BIGINT,

    action VARCHAR(100) NOT NULL,

    entity_type VARCHAR(100),

    entity_id BIGINT,

    description TEXT,

    ip_address INET,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_audit_logs_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE SET NULL
        ON UPDATE CASCADE
);


/*
===============================================================================
 13. MOUVEMENTS DES RESSOURCES
===============================================================================

 Permet de suivre les mouvements de stock.

 Exemples :

     ADDED
     ASSIGNED
     RETURNED
     REMOVED
     ADJUSTED

===============================================================================
*/

CREATE TABLE IF NOT EXISTS resource_movements (
    id BIGSERIAL PRIMARY KEY,

    resource_id BIGINT NOT NULL,

    user_id BIGINT,

    movement_type VARCHAR(30) NOT NULL,

    quantity INTEGER NOT NULL,

    reference_type VARCHAR(50),

    reference_id BIGINT,

    note TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_resource_movements_quantity
        CHECK (quantity > 0),

    CONSTRAINT chk_resource_movements_type
        CHECK (
            movement_type IN (
                'AJOUT',
                'ATTRIBUTION',
                'RETOUR',
                'SUPPRESSION',
                'AJUSTEMENT'
            )
        ),

    CONSTRAINT fk_resource_movements_resource
        FOREIGN KEY (resource_id)
        REFERENCES resources(id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    CONSTRAINT fk_resource_movements_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE SET NULL
        ON UPDATE CASCADE
);


/*
===============================================================================
 FIN DE 02_tables.sql
===============================================================================
*/
