/*
===============================================================================
 HAMADI ABID - IT RESOURCE MANAGEMENT
 Database initialization
===============================================================================

 Database name:
     ha_resource_management

 Project:
     IT Resource Management System

 Purpose:
     This file is responsible for initializing the PostgreSQL database.

 IMPORTANT:
     - This file does NOT create application tables.
     - Tables will be created in 02_tables.sql.
     - Constraints will be created in 03_constraints.sql.
     - Indexes will be created in 04_indexes.sql.
     - Initial data will be inserted in 05_seed.sql.

 PostgreSQL version:
     Compatible with PostgreSQL 14+

===============================================================================
*/


/*
===============================================================================
 1. DATABASE
===============================================================================

 The database is created separately from the application schema.

 If the database already exists, do NOT execute CREATE DATABASE again.

 Current database:
     ha_resource_management

===============================================================================
*/


/*
===============================================================================
 2. REQUIRED EXTENSIONS
===============================================================================

 Extensions are installed inside the selected database.

 pgcrypto:
     Used later for secure UUID generation and cryptographic operations.

 uuid-ossp:
     Provides UUID generation functions.

 We keep both available because the backend may use UUIDs in the future.

===============================================================================
*/

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE EXTENSION IF NOT EXISTS "pgcrypto";


/*
===============================================================================
 3. DATABASE SCHEMA
===============================================================================

 PostgreSQL creates a "public" schema by default.

 We will use the public schema for this project.

 The schema is explicitly created here to make the database initialization
 predictable when the project is deployed on another PostgreSQL server.

===============================================================================
*/

CREATE SCHEMA IF NOT EXISTS public;


/*
===============================================================================
 4. DATABASE COMMENT
===============================================================================
*/

COMMENT ON DATABASE ha_resource_management IS
'Hamadi Abid Resource Management System';


/*
===============================================================================
 5. APPLICATION INFORMATION
===============================================================================

 Project modules planned for this database:

     Authentication
     Users
     Departments
     Resources
     Resource Categories
     Requests
     Request Items
     Request Status History
     Purchases
     Purchase Items
     Notifications
     Password Reset
     Audit Logs
     Resource Movements

===============================================================================
*/


/*
===============================================================================
 6. DATABASE DESIGN PRINCIPLES
===============================================================================

 Security:
     - Passwords must never be stored as plain text.
     - Passwords will be stored using password_hash.
     - Password hashing will be handled by the backend.
     - Password reset codes/tokens must never be stored in plain text
       in production.

 Data integrity:
     - Primary keys identify records.
     - Foreign keys maintain relationships.
     - UNIQUE constraints prevent duplicate business identifiers.
     - CHECK constraints validate important values.

 Performance:
     - Indexes will be created in 04_indexes.sql.
     - Frequently searched columns such as email, status and request_number
       will be indexed.

 Auditability:
     - Important actions will be tracked.
     - Request status changes will be stored in a dedicated history table.

===============================================================================
*/


/*
===============================================================================
 7. MAIN DATABASE MODULES
===============================================================================

 USERS
 ├── Employee
 ├── Manager
 ├── Responsable Achat
 └── Administrator


 ORGANIZATION
 └── Departments


 RESOURCES
 ├── Resource Categories
 └── Resources


 REQUEST MANAGEMENT
 ├── Requests
 ├── Request Items
 └── Request Status History


 PURCHASE MANAGEMENT
 ├── Purchases
 └── Purchase Items


 SYSTEM
 ├── Notifications
 ├── Password Reset
 └── Audit Logs


 INVENTORY
 └── Resource Movements

===============================================================================
*/


/*
===============================================================================
 8. PLANNED TABLE RELATIONSHIPS
===============================================================================

 departments
      │
      ├───────────────┐
      │               │
      ▼               ▼
    users          resources
      │               │
      │               │
      ▼               ▼
   requests     resource_categories
      │
      ├─────────────────────┐
      │                     │
      ▼                     ▼
request_items      request_status_history
      │
      │
      ▼
  resources


 requests
      │
      ▼
 purchases
      │
      ▼
 purchase_items
      │
      ▼
 resources


 users
      │
      ├──── notifications
      │
      ├──── password_reset_tokens
      │
      └──── audit_logs

===============================================================================
*/


/*
===============================================================================
 9. APPLICATION ROLES
===============================================================================

 The following roles are defined by the frontend application:

     EMPLOYEE
     MANAGER
     RESPONSABLE_ACHAT
     ADMIN

 These values will be enforced later using a PostgreSQL CHECK constraint
 or a dedicated role table depending on the final backend architecture.

===============================================================================
*/


/*
===============================================================================
 10. REQUEST STATUS VALUES
===============================================================================

 Planned request workflow:

     PENDING
         ↓
     MANAGER_REVIEW
         ↓
     APPROVED
         ↓
     PURCHASE
         ↓
     DELIVERED

 Possible alternative states:

     REJECTED
     CANCELLED
     IN_PROGRESS

 These values will be implemented in 02_tables.sql / 03_constraints.sql.

===============================================================================
*/


/*
===============================================================================
 11. RESOURCE STATUS VALUES
===============================================================================

 Planned resource statuses:

     AVAILABLE
     ASSIGNED
     LOW_STOCK
     OUT_OF_STOCK
     MAINTENANCE
     RETIRED

===============================================================================
*/


/*
===============================================================================
 12. PURCHASE STATUS VALUES
===============================================================================

 Planned purchase statuses:

     PENDING
     ORDERED
     RECEIVED
     CANCELLED
     COMPLETED

===============================================================================
*/


/*
===============================================================================
 13. PRIORITY VALUES
===============================================================================

 Planned request priorities:

     LOW
     MEDIUM
     HIGH
     URGENT

===============================================================================
*/


/*
===============================================================================
 14. TIMEZONE
===============================================================================

 Tunisia uses Africa/Tunis.

 PostgreSQL TIMESTAMPTZ stores timestamps with timezone awareness.

 The backend will normally send/receive timestamps in UTC while the frontend
 can display them using the user's local timezone.

===============================================================================
*/


/*
===============================================================================
 15. FINAL DATABASE CHECK
===============================================================================

 The following query can be used to verify that this script is executed
 against the correct database.

===============================================================================
*/

SELECT
    current_database() AS database_name,
    current_schema() AS schema_name,
    current_user AS connected_user,
    version() AS postgresql_version;


/*
===============================================================================
 END OF 01_database.sql
===============================================================================
*/
