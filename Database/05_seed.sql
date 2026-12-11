/*
===============================================================================
 HAMADI ABID - IT RESOURCE MANAGEMENT
 Fichier : 05_seed.sql
===============================================================================

 Données initiales de l'application.

 ORDRE :
 1. departments
 2. resource_categories
 3. users
 4. resources
 5. requests
 6. request_items
 7. request_status_history
 8. achats
 9. achat_items
 10. notifications
 11. resource_movements
 12. password_reset_tokens
 13. audit_logs

===============================================================================
*/


/*
===============================================================================
 1. DEPARTMENTS
===============================================================================
*/

INSERT INTO departments (
    name,
    description,
    status
)
VALUES
(
    'IT',
    'Département informatique et systèmes d''information.',
    TRUE
),
(
    'Finance',
    'Département chargé de la gestion financière et comptable.',
    TRUE
),
(
    'Ressources Humaines',
    'Département chargé de la gestion des employés et des ressources humaines.',
    TRUE
),
(
    'Marketing',
    'Département chargé du marketing, de la communication et de la promotion.',
    TRUE
),
(
    'Commercial',
    'Département chargé des ventes et de la relation commerciale.',
    TRUE
),
(
    'Logistique',
    'Département chargé de la logistique et de la gestion des opérations.',
    TRUE
),
(
    'Direction',
    'Direction générale et gestion de l''entreprise.',
    TRUE
),
(
    'Achats',
    'Département chargé des achats et des relations avec les fournisseurs.',
    TRUE
)
ON CONFLICT (name) DO NOTHING;


INSERT INTO resource_categories (
    name,
    description,
    status
)
VALUES
(
    'Ordinateurs',
    'Ordinateurs portables et ordinateurs de bureau utilisés par les employés.',
    TRUE
),
(
    'Écrans',
    'Moniteurs et écrans externes utilisés avec les postes informatiques.',
    TRUE
),
(
    'Imprimantes',
    'Imprimantes, imprimantes multifonctions et équipements d''impression.',
    TRUE
),
(
    'Réseau',
    'Équipements réseau tels que switches, routeurs et points d''accès.',
    TRUE
),
(
    'Téléphones',
    'Téléphones et smartphones professionnels attribués aux employés.',
    TRUE
),
(
    'Accessoires informatiques',
    'Claviers, souris, webcams, casques et autres accessoires informatiques.',
    TRUE
),
(
    'Stockage',
    'Disques SSD, disques durs, clés USB et autres supports de stockage.',
    TRUE
),
(
    'Périphériques',
    'Scanners, lecteurs de codes-barres et autres périphériques.',
    TRUE
),
(
    'Logiciels',
    'Licences, applications et logiciels utilisés par l''entreprise.',
    TRUE
),
(
    'Mobilier informatique',
    'Bureaux, supports d''écrans et autres équipements liés aux postes informatiques.',
    TRUE
)
ON CONFLICT (name) DO NOTHING;


INSERT INTO resource_categories (
    name,
    description,
    department_id,
    status
)
VALUES

/* =========================
   IT
   ========================= */

(
    'Serveurs',
    'Serveurs physiques et équipements de calcul utilisés par le département IT.',
    (SELECT id FROM departments WHERE name = 'IT'),
    TRUE
),
(
    'Sécurité informatique',
    'Équipements et solutions dédiés à la sécurité informatique.',
    (SELECT id FROM departments WHERE name = 'IT'),
    TRUE
),


/* =========================
   FINANCE
   ========================= */

(
    'Calculatrices',
    'Calculatrices utilisées par le département Finance.',
    (SELECT id FROM departments WHERE name = 'Finance'),
    TRUE
),
(
    'Imprimantes financières',
    'Imprimantes utilisées pour les documents financiers.',
    (SELECT id FROM departments WHERE name = 'Finance'),
    TRUE
),
(
    'Scanners',
    'Scanners utilisés pour numériser les documents financiers.',
    (SELECT id FROM departments WHERE name = 'Finance'),
    TRUE
),
(
    'Lecteurs de documents',
    'Lecteurs et équipements de traitement des documents.',
    (SELECT id FROM departments WHERE name = 'Finance'),
    TRUE
),
(
    'Ordinateurs financiers',
    'Postes informatiques utilisés par les collaborateurs Finance.',
    (SELECT id FROM departments WHERE name = 'Finance'),
    TRUE
),
(
    'Écrans financiers',
    'Moniteurs utilisés par les collaborateurs Finance.',
    (SELECT id FROM departments WHERE name = 'Finance'),
    TRUE
),
(
    'Accessoires financiers',
    'Accessoires informatiques utilisés par Finance.',
    (SELECT id FROM departments WHERE name = 'Finance'),
    TRUE
),
(
    'Logiciels comptables',
    'Logiciels utilisés pour la comptabilité et la gestion financière.',
    (SELECT id FROM departments WHERE name = 'Finance'),
    TRUE
),
(
    'Licences financières',
    'Licences logicielles utilisées par Finance.',
    (SELECT id FROM departments WHERE name = 'Finance'),
    TRUE
),
(
    'Classeurs numériques',
    'Solutions et supports de classement numérique des documents.',
    (SELECT id FROM departments WHERE name = 'Finance'),
    TRUE
),
(
    'Onduleurs',
    'Onduleurs destinés à protéger les équipements financiers.',
    (SELECT id FROM departments WHERE name = 'Finance'),
    TRUE
),
(
    'Équipements de bureau',
    'Équipements informatiques et bureautiques de Finance.',
    (SELECT id FROM departments WHERE name = 'Finance'),
    TRUE
),


/* =========================
   RESSOURCES HUMAINES
   ========================= */

(
    'Ordinateurs RH',
    'Ordinateurs utilisés par les collaborateurs RH.',
    (SELECT id FROM departments WHERE name = 'Ressources Humaines'),
    TRUE
),
(
    'Écrans RH',
    'Moniteurs utilisés par les collaborateurs RH.',
    (SELECT id FROM departments WHERE name = 'Ressources Humaines'),
    TRUE
),
(
    'Imprimantes RH',
    'Imprimantes utilisées pour les documents RH.',
    (SELECT id FROM departments WHERE name = 'Ressources Humaines'),
    TRUE
),
(
    'Scanners RH',
    'Scanners utilisés pour les dossiers administratifs.',
    (SELECT id FROM departments WHERE name = 'Ressources Humaines'),
    TRUE
),
(
    'Téléphones RH',
    'Téléphones professionnels du département RH.',
    (SELECT id FROM departments WHERE name = 'Ressources Humaines'),
    TRUE
),
(
    'Accessoires RH',
    'Accessoires informatiques destinés au département RH.',
    (SELECT id FROM departments WHERE name = 'Ressources Humaines'),
    TRUE
),
(
    'Logiciels RH',
    'Logiciels de gestion des ressources humaines.',
    (SELECT id FROM departments WHERE name = 'Ressources Humaines'),
    TRUE
),
(
    'Licences RH',
    'Licences logicielles utilisées par le département RH.',
    (SELECT id FROM departments WHERE name = 'Ressources Humaines'),
    TRUE
),
(
    'Stockage RH',
    'Supports de stockage utilisés pour les documents RH.',
    (SELECT id FROM departments WHERE name = 'Ressources Humaines'),
    TRUE
),
(
    'Équipements de visioconférence',
    'Équipements utilisés pour les réunions et entretiens à distance.',
    (SELECT id FROM departments WHERE name = 'Ressources Humaines'),
    TRUE
),
(
    'Mobilier RH',
    'Mobilier informatique utilisé par le département RH.',
    (SELECT id FROM departments WHERE name = 'Ressources Humaines'),
    TRUE
),
(
    'Équipements de bureau RH',
    'Équipements bureautiques du département RH.',
    (SELECT id FROM departments WHERE name = 'Ressources Humaines'),
    TRUE
),


/* =========================
   MARKETING
   ========================= */

(
    'Ordinateurs Marketing',
    'Ordinateurs utilisés pour les activités marketing.',
    (SELECT id FROM departments WHERE name = 'Marketing'),
    TRUE
),
(
    'Écrans Marketing',
    'Moniteurs destinés aux activités marketing.',
    (SELECT id FROM departments WHERE name = 'Marketing'),
    TRUE
),
(
    'Caméras',
    'Caméras utilisées pour la création de contenu.',
    (SELECT id FROM departments WHERE name = 'Marketing'),
    TRUE
),
(
    'Appareils photo',
    'Appareils photo destinés aux activités de communication.',
    (SELECT id FROM departments WHERE name = 'Marketing'),
    TRUE
),
(
    'Microphones',
    'Microphones utilisés pour les contenus audio et vidéo.',
    (SELECT id FROM departments WHERE name = 'Marketing'),
    TRUE
),
(
    'Trépieds',
    'Trépieds pour appareils photo et caméras.',
    (SELECT id FROM departments WHERE name = 'Marketing'),
    TRUE
),
(
    'Éclairage',
    'Équipements d''éclairage pour la création de contenu.',
    (SELECT id FROM departments WHERE name = 'Marketing'),
    TRUE
),
(
    'Tablettes graphiques',
    'Tablettes utilisées pour la création graphique.',
    (SELECT id FROM departments WHERE name = 'Marketing'),
    TRUE
),
(
    'Logiciels de design',
    'Logiciels utilisés pour la conception graphique.',
    (SELECT id FROM departments WHERE name = 'Marketing'),
    TRUE
),
(
    'Licences créatives',
    'Licences de logiciels de création et de design.',
    (SELECT id FROM departments WHERE name = 'Marketing'),
    TRUE
),
(
    'Stockage multimédia',
    'Supports de stockage pour les contenus multimédias.',
    (SELECT id FROM departments WHERE name = 'Marketing'),
    TRUE
),
(
    'Accessoires Marketing',
    'Accessoires utilisés pour les activités marketing.',
    (SELECT id FROM departments WHERE name = 'Marketing'),
    TRUE
),


/* =========================
   COMMERCIAL
   ========================= */

(
    'Ordinateurs commerciaux',
    'Ordinateurs utilisés par les équipes commerciales.',
    (SELECT id FROM departments WHERE name = 'Commercial'),
    TRUE
),
(
    'Tablettes commerciales',
    'Tablettes utilisées lors des activités commerciales.',
    (SELECT id FROM departments WHERE name = 'Commercial'),
    TRUE
),
(
    'Téléphones commerciaux',
    'Téléphones professionnels des équipes commerciales.',
    (SELECT id FROM departments WHERE name = 'Commercial'),
    TRUE
),
(
    'Écrans commerciaux',
    'Moniteurs utilisés par les équipes commerciales.',
    (SELECT id FROM departments WHERE name = 'Commercial'),
    TRUE
),
(
    'Imprimantes commerciales',
    'Imprimantes utilisées par le département Commercial.',
    (SELECT id FROM departments WHERE name = 'Commercial'),
    TRUE
),
(
    'Scanners commerciaux',
    'Scanners utilisés pour les documents commerciaux.',
    (SELECT id FROM departments WHERE name = 'Commercial'),
    TRUE
),
(
    'Lecteurs codes-barres',
    'Lecteurs utilisés pour les produits et opérations commerciales.',
    (SELECT id FROM departments WHERE name = 'Commercial'),
    TRUE
),
(
    'Accessoires commerciaux',
    'Accessoires informatiques des équipes commerciales.',
    (SELECT id FROM departments WHERE name = 'Commercial'),
    TRUE
),
(
    'Logiciels CRM',
    'Solutions CRM utilisées par les équipes commerciales.',
    (SELECT id FROM departments WHERE name = 'Commercial'),
    TRUE
),
(
    'Licences commerciales',
    'Licences logicielles utilisées par Commercial.',
    (SELECT id FROM departments WHERE name = 'Commercial'),
    TRUE
),
(
    'Supports de présentation',
    'Équipements utilisés pour les présentations commerciales.',
    (SELECT id FROM departments WHERE name = 'Commercial'),
    TRUE
),
(
    'Équipements de démonstration',
    'Équipements utilisés pour les démonstrations commerciales.',
    (SELECT id FROM departments WHERE name = 'Commercial'),
    TRUE
),


/* =========================
   LOGISTIQUE
   ========================= */

(
    'Ordinateurs logistiques',
    'Ordinateurs utilisés par la logistique.',
    (SELECT id FROM departments WHERE name = 'Logistique'),
    TRUE
),
(
    'Tablettes logistiques',
    'Tablettes utilisées pour les opérations logistiques.',
    (SELECT id FROM departments WHERE name = 'Logistique'),
    TRUE
),
(
    'Scanners codes-barres',
    'Scanners utilisés pour identifier les produits.',
    (SELECT id FROM departments WHERE name = 'Logistique'),
    TRUE
),
(
    'Lecteurs RFID',
    'Lecteurs RFID utilisés pour le suivi des produits.',
    (SELECT id FROM departments WHERE name = 'Logistique'),
    TRUE
),
(
    'Imprimantes étiquettes',
    'Imprimantes utilisées pour les étiquettes.',
    (SELECT id FROM departments WHERE name = 'Logistique'),
    TRUE
),
(
    'Terminaux mobiles',
    'Terminaux mobiles utilisés par les équipes logistiques.',
    (SELECT id FROM departments WHERE name = 'Logistique'),
    TRUE
),
(
    'Écrans logistiques',
    'Écrans utilisés dans les opérations logistiques.',
    (SELECT id FROM departments WHERE name = 'Logistique'),
    TRUE
),
(
    'Imprimantes logistiques',
    'Imprimantes utilisées par la logistique.',
    (SELECT id FROM departments WHERE name = 'Logistique'),
    TRUE
),
(
    'Réseau logistique',
    'Équipements réseau utilisés dans les espaces logistiques.',
    (SELECT id FROM departments WHERE name = 'Logistique'),
    TRUE
),
(
    'Accessoires logistiques',
    'Accessoires informatiques utilisés en logistique.',
    (SELECT id FROM departments WHERE name = 'Logistique'),
    TRUE
),
(
    'Logiciels logistiques',
    'Logiciels utilisés pour la gestion logistique.',
    (SELECT id FROM departments WHERE name = 'Logistique'),
    TRUE
),
(
    'Équipements de suivi',
    'Équipements permettant le suivi des opérations logistiques.',
    (SELECT id FROM departments WHERE name = 'Logistique'),
    TRUE
),


/* =========================
   DIRECTION
   ========================= */

(
    'Ordinateurs Direction',
    'Ordinateurs utilisés par la Direction.',
    (SELECT id FROM departments WHERE name = 'Direction'),
    TRUE
),
(
    'Écrans Direction',
    'Moniteurs utilisés par la Direction.',
    (SELECT id FROM departments WHERE name = 'Direction'),
    TRUE
),
(
    'Téléphones Direction',
    'Téléphones professionnels de la Direction.',
    (SELECT id FROM departments WHERE name = 'Direction'),
    TRUE
),
(
    'Tablettes Direction',
    'Tablettes utilisées par la Direction.',
    (SELECT id FROM departments WHERE name = 'Direction'),
    TRUE
),
(
    'Imprimantes Direction',
    'Imprimantes utilisées par la Direction.',
    (SELECT id FROM departments WHERE name = 'Direction'),
    TRUE
),
(
    'Scanners Direction',
    'Scanners utilisés par la Direction.',
    (SELECT id FROM departments WHERE name = 'Direction'),
    TRUE
),
(
    'Équipements visioconférence',
    'Équipements utilisés pour les réunions de Direction.',
    (SELECT id FROM departments WHERE name = 'Direction'),
    TRUE
),
(
    'Caméras conférence',
    'Caméras utilisées pour les réunions à distance.',
    (SELECT id FROM departments WHERE name = 'Direction'),
    TRUE
),
(
    'Microphones conférence',
    'Microphones destinés aux réunions.',
    (SELECT id FROM departments WHERE name = 'Direction'),
    TRUE
),
(
    'Accessoires Direction',
    'Accessoires informatiques utilisés par la Direction.',
    (SELECT id FROM departments WHERE name = 'Direction'),
    TRUE
),
(
    'Logiciels Direction',
    'Logiciels utilisés par la Direction.',
    (SELECT id FROM departments WHERE name = 'Direction'),
    TRUE
),
(
    'Mobilier Direction',
    'Mobilier informatique utilisé par la Direction.',
    (SELECT id FROM departments WHERE name = 'Direction'),
    TRUE
),


/* =========================
   ACHATS
   ========================= */

(
    'Ordinateurs Achats',
    'Ordinateurs utilisés par le département Achats.',
    (SELECT id FROM departments WHERE name = 'Achats'),
    TRUE
),
(
    'Écrans Achats',
    'Moniteurs utilisés par le département Achats.',
    (SELECT id FROM departments WHERE name = 'Achats'),
    TRUE
),
(
    'Téléphones Achats',
    'Téléphones professionnels du département Achats.',
    (SELECT id FROM departments WHERE name = 'Achats'),
    TRUE
),
(
    'Imprimantes Achats',
    'Imprimantes utilisées par le département Achats.',
    (SELECT id FROM departments WHERE name = 'Achats'),
    TRUE
),
(
    'Scanners Achats',
    'Scanners utilisés pour les documents d''achat.',
    (SELECT id FROM departments WHERE name = 'Achats'),
    TRUE
),
(
    'Tablettes Achats',
    'Tablettes utilisées par les équipes Achats.',
    (SELECT id FROM departments WHERE name = 'Achats'),
    TRUE
),
(
    'Lecteurs codes-barres Achats',
    'Lecteurs utilisés pour les opérations d''achat et de réception.',
    (SELECT id FROM departments WHERE name = 'Achats'),
    TRUE
),
(
    'Accessoires Achats',
    'Accessoires informatiques du département Achats.',
    (SELECT id FROM departments WHERE name = 'Achats'),
    TRUE
),
(
    'Logiciels achats',
    'Logiciels utilisés pour la gestion des achats.',
    (SELECT id FROM departments WHERE name = 'Achats'),
    TRUE
),
(
    'Licences achats',
    'Licences logicielles utilisées par le département Achats.',
    (SELECT id FROM departments WHERE name = 'Achats'),
    TRUE
),
(
    'Stockage Achats',
    'Supports de stockage utilisés par le département Achats.',
    (SELECT id FROM departments WHERE name = 'Achats'),
    TRUE
),
(
    'Équipements de bureau Achats',
    'Équipements bureautiques du département Achats.',
    (SELECT id FROM departments WHERE name = 'Achats'),
    TRUE
)

ON CONFLICT (department_id, name) DO NOTHING;



-- ============================================================
-- SEED : REQUESTS
-- 24 demandes réalistes
-- ============================================================

INSERT INTO requests (
    request_number,
    user_id,
    department_id,
    title,
    description,
    priority,
    status
)
SELECT
    v.request_number,
    u.id,
    d.id,
    v.title,
    v.description,
    v.priority,
    v.status
FROM (
    VALUES

    -- =========================
    -- IT
    -- =========================

    (
        'REQ-2026-0001',
        'Ahmed',
        'IT',
        'Besoin d''un ordinateur portable',
        'Demande d''un ordinateur portable pour les activités quotidiennes du département IT.',
        'HAUTE',
        'EN_ATTENTE'
    ),

    (
        'REQ-2026-0002',
        'Mohamed',
        'IT',
        'Remplacement d''un écran',
        'Demande de remplacement d''un écran défectueux utilisé pour le travail quotidien.',
        'MOYENNE',
        'EN_REVISION'
    ),

    (
        'REQ-2026-0003',
        'Firas',
        'IT',
        'Équipement réseau supplémentaire',
        'Demande de matériel réseau supplémentaire pour améliorer l''infrastructure informatique.',
        'URGENTE',
        'APPROUVEE'
    ),

    -- =========================
    -- FINANCE
    -- =========================

    (
        'REQ-2026-0004',
        'Sami',
        'Finance',
        'Besoin d''une calculatrice',
        'Demande d''une calculatrice professionnelle pour les opérations financières.',
        'FAIBLE',
        'EN_ATTENTE'
    ),

    (
        'REQ-2026-0005',
        'Amine',
        'Finance',
        'Scanner de documents',
        'Demande d''un scanner pour numériser les documents comptables.',
        'MOYENNE',
        'APPROUVEE'
    ),

    (
        'REQ-2026-0006',
        'Nadia',
        'Finance',
        'Remplacement d''un ordinateur',
        'Demande de remplacement d''un ordinateur devenu insuffisant pour les applications financières.',
        'HAUTE',
        'ACHAT'
    ),

    -- =========================
    -- RESSOURCES HUMAINES
    -- =========================

    (
        'REQ-2026-0007',
        'Ines',
        'Ressources Humaines',
        'Ordinateur portable',
        'Demande d''un ordinateur portable pour les tâches administratives du service RH.',
        'HAUTE',
        'EN_ATTENTE'
    ),

    (
        'REQ-2026-0008',
        'Marwa',
        'Ressources Humaines',
        'Téléphone professionnel',
        'Demande d''un téléphone professionnel pour les communications avec les collaborateurs.',
        'MOYENNE',
        'EN_REVISION'
    ),

    (
        'REQ-2026-0009',
        'Sonia',
        'Ressources Humaines',
        'Équipement de visioconférence',
        'Demande d''un équipement de visioconférence pour les réunions à distance.',
        'HAUTE',
        'APPROUVEE'
    ),

    -- =========================
    -- MARKETING
    -- =========================

    (
        'REQ-2026-0010',
        'Yassine',
        'Marketing',
        'Caméra pour création de contenu',
        'Demande d''une caméra pour la création de contenus marketing.',
        'HAUTE',
        'APPROUVEE'
    ),

    (
        'REQ-2026-0011',
        'Malek',
        'Marketing',
        'Microphone',
        'Demande d''un microphone pour les vidéos et contenus audio.',
        'MOYENNE',
        'EN_ATTENTE'
    ),

    (
        'REQ-2026-0012',
        'Rania',
        'Marketing',
        'Tablette graphique',
        'Demande d''une tablette graphique pour les travaux de conception et de design.',
        'MOYENNE',
        'ACHAT'
    ),

    -- =========================
    -- COMMERCIAL
    -- =========================

    (
        'REQ-2026-0013',
        'Karim',
        'Commercial',
        'Tablette commerciale',
        'Demande d''une tablette pour les présentations et activités commerciales.',
        'HAUTE',
        'EN_COURS'
    ),

    (
        'REQ-2026-0014',
        'Omar',
        'Commercial',
        'Lecteur de codes-barres',
        'Demande d''un lecteur de codes-barres pour les activités commerciales.',
        'MOYENNE',
        'EN_ATTENTE'
    ),

    (
        'REQ-2026-0015',
        'Hanen',
        'Commercial',
        'Téléphone professionnel',
        'Demande d''un téléphone professionnel pour les communications avec les clients.',
        'HAUTE',
        'LIVREE'
    ),

    -- =========================
    -- LOGISTIQUE
    -- =========================

    (
        'REQ-2026-0016',
        'Walid',
        'Logistique',
        'Scanner codes-barres',
        'Demande d''un scanner codes-barres pour le suivi des marchandises.',
        'URGENTE',
        'EN_COURS'
    ),

    (
        'REQ-2026-0017',
        'Hichem',
        'Logistique',
        'Terminal mobile',
        'Demande d''un terminal mobile pour les opérations logistiques.',
        'HAUTE',
        'APPROUVEE'
    ),

    (
        'REQ-2026-0018',
        'Sabrine',
        'Logistique',
        'Imprimante étiquettes',
        'Demande d''une imprimante d''étiquettes pour les opérations de stockage.',
        'MOYENNE',
        'ACHAT'
    ),

    -- =========================
    -- DIRECTION
    -- =========================

    (
        'REQ-2026-0019',
        'Nabil',
        'Direction',
        'Ordinateur portable',
        'Demande d''un ordinateur portable destiné aux activités de direction.',
        'HAUTE',
        'APPROUVEE'
    ),

    (
        'REQ-2026-0020',
        'Leila',
        'Direction',
        'Téléphone professionnel',
        'Demande d''un téléphone professionnel pour les communications professionnelles.',
        'MOYENNE',
        'EN_ATTENTE'
    ),

    (
        'REQ-2026-0021',
        'Khaled',
        'Direction',
        'Équipement de visioconférence',
        'Demande d''un équipement de visioconférence pour les réunions de direction.',
        'URGENTE',
        'EN_COURS'
    ),

    -- =========================
    -- ACHATS
    -- =========================

    (
        'REQ-2026-0022',
        'Sarra',
        'Achats',
        'Ordinateur portable',
        'Demande d''un ordinateur portable pour la gestion des opérations d''achat.',
        'HAUTE',
        'EN_ATTENTE'
    ),

    (
        'REQ-2026-0023',
        'Wassim',
        'Achats',
        'Scanner de documents',
        'Demande d''un scanner pour la numérisation des documents fournisseurs.',
        'MOYENNE',
        'EN_REVISION'
    ),

    (
        'REQ-2026-0024',
        'Amel',
        'Achats',
        'Lecteur de codes-barres',
        'Demande d''un lecteur de codes-barres pour faciliter la gestion des articles.',
        'HAUTE',
        'APPROUVEE'
    )

) AS v(
    request_number,
    first_name,
    department_name,
    title,
    description,
    priority,
    status
)
JOIN users u
    ON u.first_name = v.first_name
JOIN departments d
    ON d.name = v.department_name
ON CONFLICT (request_number) DO NOTHING;
