/*
===============================================================================
 HAMADI ABID - IT RESOURCE MANAGEMENT
 Fichier : 04_indexes.sql
===============================================================================

 Base de données :
     ha_resource_management

 Objectif :
     Créer les index nécessaires pour améliorer les performances
     des recherches et des jointures.

 IMPORTANT :
     Les index accélèrent principalement les opérations SELECT,
     JOIN, WHERE, ORDER BY et certaines recherches.

===============================================================================
*/


/*
===============================================================================
 1. INDEX USERS
===============================================================================
*/

/*
 Recherche fréquente d'un utilisateur par email.
*/
CREATE INDEX IF NOT EXISTS idx_users_email
ON users(email);


/*
 Filtrage des utilisateurs par rôle.
*/
CREATE INDEX IF NOT EXISTS idx_users_role
ON users(role);


/*
 Recherche des utilisateurs d'un département.
*/
CREATE INDEX IF NOT EXISTS idx_users_department_id
ON users(department_id);


/*
 Recherche des utilisateurs actifs.
*/
CREATE INDEX IF NOT EXISTS idx_users_status
ON users(status);


/*
===============================================================================
 2. INDEX DEPARTMENTS
===============================================================================
*/

/*
 Recherche d'un département par nom.
*/
CREATE INDEX IF NOT EXISTS idx_departments_name
ON departments(name);


/*
===============================================================================
 3. INDEX RESOURCE CATEGORIES
===============================================================================
*/

/*
 Recherche d'une catégorie par nom.
*/
CREATE INDEX IF NOT EXISTS idx_resource_categories_name
ON resource_categories(name);


/*
===============================================================================
 4. INDEX RESOURCES
===============================================================================
*/

/*
 Recherche des ressources par catégorie.
*/
CREATE INDEX IF NOT EXISTS idx_resources_category_id
ON resources(category_id);


/*
 Recherche des ressources par département.
*/
CREATE INDEX IF NOT EXISTS idx_resources_department_id
ON resources(department_id);


/*
 Filtrage des ressources par statut.
*/
CREATE INDEX IF NOT EXISTS idx_resources_status
ON resources(status);


/*
 Recherche des ressources par type.
*/
CREATE INDEX IF NOT EXISTS idx_resources_type
ON resources(type);


/*
 Recherche par numéro de série.
*/
CREATE INDEX IF NOT EXISTS idx_resources_serial_number
ON resources(serial_number);


/*
===============================================================================
 5. INDEX REQUESTS
===============================================================================
*/

/*
 Recherche des demandes d'un utilisateur.
*/
CREATE INDEX IF NOT EXISTS idx_requests_user_id
ON requests(user_id);


/*
 Recherche des demandes d'un département.
*/
CREATE INDEX IF NOT EXISTS idx_requests_department_id
ON requests(department_id);


/*
 Filtrage des demandes par statut.
*/
CREATE INDEX IF NOT EXISTS idx_requests_status
ON requests(status);


/*
 Filtrage des demandes par priorité.
*/
CREATE INDEX IF NOT EXISTS idx_requests_priority
ON requests(priority);


/*
 Recherche des demandes par date.
*/
CREATE INDEX IF NOT EXISTS idx_requests_created_at
ON requests(created_at);


/*
 Recherche combinée :
 utilisateur + statut.
*/
CREATE INDEX IF NOT EXISTS idx_requests_user_status
ON requests(user_id, status);


/*
 Recherche combinée :
 statut + date.
*/
CREATE INDEX IF NOT EXISTS idx_requests_status_created_at
ON requests(status, created_at);


/*
===============================================================================
 6. INDEX REQUEST ITEMS
===============================================================================
*/

/*
 Recherche des articles appartenant à une demande.
*/
CREATE INDEX IF NOT EXISTS idx_request_items_request_id
ON request_items(request_id);


/*
 Recherche des demandes contenant une ressource.
*/
CREATE INDEX IF NOT EXISTS idx_request_items_resource_id
ON request_items(resource_id);


/*
===============================================================================
 7. INDEX REQUEST STATUS HISTORY
===============================================================================
*/

/*
 Historique d'une demande.
*/
CREATE INDEX IF NOT EXISTS idx_request_history_request_id
ON request_status_history(request_id);


/*
 Recherche des changements effectués par un utilisateur.
*/
CREATE INDEX IF NOT EXISTS idx_request_history_changed_by
ON request_status_history(changed_by);


/*
 Recherche chronologique de l'historique.
*/
CREATE INDEX IF NOT EXISTS idx_request_history_created_at
ON request_status_history(created_at);


/*
===============================================================================
 8. INDEX ACHATS
===============================================================================
*/

/*
 Recherche d'un achat lié à une demande.
*/
CREATE INDEX IF NOT EXISTS idx_achats_request_id
ON achats(request_id);


/*
 Filtrage des achats par statut.
*/
CREATE INDEX IF NOT EXISTS idx_achats_status
ON achats(status);


/*
 Recherche des achats par date.
*/
CREATE INDEX IF NOT EXISTS idx_achats_date
ON achats(achat_date);


/*
 Recherche des achats créés par un utilisateur.
*/
CREATE INDEX IF NOT EXISTS idx_achats_created_by
ON achats(created_by);


/*
 Recherche combinée :
 statut + date.
*/
CREATE INDEX IF NOT EXISTS idx_achats_status_date
ON achats(status, achat_date);


/*
===============================================================================
 9. INDEX ACHAT ITEMS
===============================================================================
*/

/*
 Recherche des articles d'un achat.
*/
CREATE INDEX IF NOT EXISTS idx_achat_items_achat_id
ON achat_items(achat_id);


/*
 Recherche des achats contenant une ressource.
*/
CREATE INDEX IF NOT EXISTS idx_achat_items_resource_id
ON achat_items(resource_id);


/*
===============================================================================
 10. INDEX NOTIFICATIONS
===============================================================================
*/

/*
 Recherche des notifications d'un utilisateur.
*/
CREATE INDEX IF NOT EXISTS idx_notifications_user_id
ON notifications(user_id);


/*
 Recherche des notifications non lues.
*/
CREATE INDEX IF NOT EXISTS idx_notifications_is_read
ON notifications(is_read);


/*
 Recherche chronologique des notifications.
*/
CREATE INDEX IF NOT EXISTS idx_notifications_created_at
ON notifications(created_at);


/*
 Index combiné très utile pour afficher
 les notifications non lues d'un utilisateur.
*/
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
ON notifications(user_id, is_read);


/*
===============================================================================
 11. INDEX PASSWORD RESET
===============================================================================
*/

/*
 Recherche rapide d'un token de réinitialisation.
*/
CREATE INDEX IF NOT EXISTS idx_password_reset_user_id
ON password_reset_tokens(user_id);


/*
 Recherche des tokens encore valides selon leur date d'expiration.
*/
CREATE INDEX IF NOT EXISTS idx_password_reset_expires_at
ON password_reset_tokens(expires_at);


/*
===============================================================================
 12. INDEX AUDIT LOGS
===============================================================================
*/

/*
 Recherche des actions effectuées par un utilisateur.
*/
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id
ON audit_logs(user_id);


/*
 Recherche des actions par type d'entité.
*/
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity_type
ON audit_logs(entity_type);


/*
 Recherche par date.
*/
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
ON audit_logs(created_at);


/*
 Recherche combinée :
 utilisateur + date.
*/
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_created_at
ON audit_logs(user_id, created_at);


/*
===============================================================================
 13. INDEX RESOURCE MOVEMENTS
===============================================================================
*/

/*
 Historique des mouvements d'une ressource.
*/
CREATE INDEX IF NOT EXISTS idx_resource_movements_resource_id
ON resource_movements(resource_id);


/*
 Recherche des mouvements effectués par un utilisateur.
*/
CREATE INDEX IF NOT EXISTS idx_resource_movements_user_id
ON resource_movements(user_id);


/*
 Filtrage des mouvements par type.
*/
CREATE INDEX IF NOT EXISTS idx_resource_movements_type
ON resource_movements(movement_type);


/*
 Recherche chronologique des mouvements.
*/
CREATE INDEX IF NOT EXISTS idx_resource_movements_created_at
ON resource_movements(created_at);


/*
 Recherche combinée :
 ressource + date.
*/
CREATE INDEX IF NOT EXISTS idx_resource_movements_resource_created_at
ON resource_movements(resource_id, created_at);


/*
===============================================================================
 FIN DU FICHIER
===============================================================================
*/
