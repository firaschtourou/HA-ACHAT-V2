/*
===============================================================================
 HAMADI ABID - IT RESOURCE MANAGEMENT
 Fichier : 06_resource_category_department.sql
===============================================================================

 Objectif :
     Associer chaque catégorie de ressource à un département.

 Exemple :
     IT
       ├── Ordinateurs
       ├── Réseau
       └── Serveurs

     Finance
       ├── Calculatrices
       ├── Scanners
       └── Imprimantes

===============================================================================
*/


/*
===============================================================================
 1. AJOUT DEPARTMENT_ID
===============================================================================
*/

ALTER TABLE resource_categories
ADD COLUMN IF NOT EXISTS department_id BIGINT;
