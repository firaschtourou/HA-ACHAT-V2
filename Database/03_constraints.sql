/*
===============================================================================
 HAMADI ABID - IT RESOURCE MANAGEMENT
 Fichier : 03_constraints.sql
===============================================================================

 Base de données :
     ha_resource_management

 Objectif :
     Ajouter les contraintes métier supplémentaires après la création
     des tables.

 IMPORTANT :
     Les contraintes principales (PK, FK, UNIQUE, CHECK de base)
     sont déjà définies dans 02_tables.sql.

===============================================================================
*/


/*
===============================================================================
 1. CONTRAINTES SUR LES UTILISATEURS
===============================================================================
*/

ALTER TABLE users
DROP CONSTRAINT IF EXISTS chk_users_email_format;

ALTER TABLE users
ADD CONSTRAINT chk_users_email_format
CHECK (
    email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$'
);


/*
===============================================================================
 2. CONTRAINTES SUR LES RESSOURCES
===============================================================================
*/

/*
 Une ressource ne peut pas avoir une quantité disponible
 supérieure à sa quantité totale.
*/

ALTER TABLE resources
DROP CONSTRAINT IF EXISTS chk_resources_available_not_greater;

ALTER TABLE resources
ADD CONSTRAINT chk_resources_available_not_greater
CHECK (available_quantity <= quantity);


/*
 Une ressource avec un stock disponible supérieur à 0
 ne peut pas être en rupture de stock.
*/

ALTER TABLE resources
DROP CONSTRAINT IF EXISTS chk_resources_stock_status;

ALTER TABLE resources
ADD CONSTRAINT chk_resources_stock_status
CHECK (
    NOT (
        status = 'RUPTURE_STOCK'
        AND available_quantity > 0
    )
);


/*
===============================================================================
 3. CONTRAINTES SUR LES DEMANDES
===============================================================================
*/

/*
 Une demande doit avoir un titre non vide.
*/

ALTER TABLE requests
DROP CONSTRAINT IF EXISTS chk_requests_title_not_empty;

ALTER TABLE requests
ADD CONSTRAINT chk_requests_title_not_empty
CHECK (LENGTH(TRIM(title)) > 0);


/*
 Une demande doit avoir un numéro non vide.
*/

ALTER TABLE requests
DROP CONSTRAINT IF EXISTS chk_requests_number_not_empty;

ALTER TABLE requests
ADD CONSTRAINT chk_requests_number_not_empty
CHECK (LENGTH(TRIM(request_number)) > 0);


/*
===============================================================================
 4. CONTRAINTES SUR LES ARTICLES DES DEMANDES
===============================================================================
*/

/*
 La quantité demandée doit être strictement positive.
*/

ALTER TABLE request_items
DROP CONSTRAINT IF EXISTS chk_request_items_quantity_positive;

ALTER TABLE request_items
ADD CONSTRAINT chk_request_items_quantity_positive
CHECK (quantity > 0);


/*
===============================================================================
 5. CONTRAINTES SUR LES ACHATS
===============================================================================
*/

/*
 Le numéro d'achat ne doit pas être vide.
*/

ALTER TABLE achats
DROP CONSTRAINT IF EXISTS chk_achats_number_not_empty;

ALTER TABLE achats
ADD CONSTRAINT chk_achats_number_not_empty
CHECK (LENGTH(TRIM(achat_number)) > 0);


/*
 Le montant total d'un achat doit être positif ou égal à zéro.
*/

ALTER TABLE achats
DROP CONSTRAINT IF EXISTS chk_achats_amount_positive;

ALTER TABLE achats
ADD CONSTRAINT chk_achats_amount_positive
CHECK (total_amount >= 0);


/*
 La date prévue ne peut pas être avant la date de l'achat.
*/

ALTER TABLE achats
DROP CONSTRAINT IF EXISTS chk_achats_dates;

ALTER TABLE achats
ADD CONSTRAINT chk_achats_dates
CHECK (
    expected_date IS NULL
    OR achat_date IS NULL
    OR expected_date >= achat_date
);


/*
===============================================================================
 6. CONTRAINTES SUR LES ARTICLES D'ACHAT
===============================================================================
*/

/*
 La quantité achetée doit être strictement positive.
*/

ALTER TABLE achat_items
DROP CONSTRAINT IF EXISTS chk_achat_items_quantity_positive;

ALTER TABLE achat_items
ADD CONSTRAINT chk_achat_items_quantity_positive
CHECK (quantity > 0);


/*
 Le prix unitaire doit être positif ou égal à zéro.
*/

ALTER TABLE achat_items
DROP CONSTRAINT IF EXISTS chk_achat_items_price_positive;

ALTER TABLE achat_items
ADD CONSTRAINT chk_achat_items_price_positive
CHECK (unit_price >= 0);


/*
===============================================================================
 7. CONTRAINTES SUR LES NOTIFICATIONS
===============================================================================
*/

/*
 Le titre d'une notification ne doit pas être vide.
*/

ALTER TABLE notifications
DROP CONSTRAINT IF EXISTS chk_notifications_title_not_empty;

ALTER TABLE notifications
ADD CONSTRAINT chk_notifications_title_not_empty
CHECK (LENGTH(TRIM(title)) > 0);


/*
 Le message d'une notification ne doit pas être vide.
*/

ALTER TABLE notifications
DROP CONSTRAINT IF EXISTS chk_notifications_message_not_empty;

ALTER TABLE notifications
ADD CONSTRAINT chk_notifications_message_not_empty
CHECK (LENGTH(TRIM(message)) > 0);


/*
===============================================================================
 8. CONTRAINTES SUR LES MOUVEMENTS DE STOCK
===============================================================================
*/

/*
 La quantité d'un mouvement doit être strictement positive.
*/

ALTER TABLE resource_movements
DROP CONSTRAINT IF EXISTS chk_resource_movements_quantity_positive;

ALTER TABLE resource_movements
ADD CONSTRAINT chk_resource_movements_quantity_positive
CHECK (quantity > 0);


/*
===============================================================================
 FIN DU FICHIER
===============================================================================
*/
