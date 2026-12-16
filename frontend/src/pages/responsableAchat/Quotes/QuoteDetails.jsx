
import React, {
    useCallback,
    useEffect,
    useMemo,
    useState
} from "react";

import {
    useNavigate,
    useParams,
    useLocation
} from "react-router-dom";

import {
    ArrowLeft,
    RefreshCw,
    FileText,
    CheckCircle2,
    AlertCircle,
    Clock,
    Loader2,
    ShieldCheck,
    Plus,
    Trash2,
    Calculator,
    Sparkles
} from "lucide-react";

import responsableAchatService from "../../../services/api/responsableAchat/responsableAchatService";

import "./QuoteDetails.css";

/* =========================================================
   HELPERS
========================================================= */

const unwrap = (response) => {
    let result = response?.data ?? response;

    if (result?.data !== undefined) {
        result = result.data;
    }

    return result;
};

const toNumber = (value) => {
    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        return 0;
    }

    const number = Number(value);

    return Number.isFinite(number) ? number : 0;
};

const roundMoney = (value) =>
    Math.round(
        (toNumber(value) + Number.EPSILON) * 1000
    ) / 1000;

/**
 * Calcul automatique du total TTC d'une ligne.
 *
 * Total ligne TTC = Quantité × Prix unitaire TTC
 */
const getLineTotalTTC = (item) => {
    return roundMoney(
        toNumber(item.quantity) *
        toNumber(item.unit_price_ttc)
    );
};

/**
 * Format monétaire tunisien.
 */
const formatMoney = (value) => {
    return (
        new Intl.NumberFormat("fr-TN", {
            minimumFractionDigits: 3,
            maximumFractionDigits: 3
        }).format(toNumber(value)) + " TND"
    );
};

/**
 * Format date.
 */
const formatDate = (value) => {
    if (!value) {
        return "Non renseignée";
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "Non renseignée";
    }

    return date.toLocaleDateString("fr-FR");
};

/* =========================================================
   EXTRACTION STATUS
========================================================= */

const STATUS_LABELS = {
    PROCESSING: "En cours de traitement",
    EXTRACTED: "Extraction terminée",
    NEEDS_REVIEW: "À vérifier",
    FAILED: "Échec de l'extraction",
    CONFIRMED: "Confirmée"
};

const STATUS_CLASSES = {
    PROCESSING: "processing",
    EXTRACTED: "extracted",
    NEEDS_REVIEW: "review",
    FAILED: "failed",
    CONFIRMED: "confirmed"
};

const getStatusLabel = (status) => {
    return STATUS_LABELS[status] || status || "Statut inconnu";
};

const getStatusClass = (status) => {
    return STATUS_CLASSES[status] || "unknown";
};

/* =========================================================
   ITEM HELPERS
========================================================= */

const createEmptyItem = () => ({
    id: `new-${Date.now()}-${Math.random()}`,

    supplier_reference: "",
    designation: "",

    quantity: 1,

    unit_price_ht: "",
    unit_price_ttc: "",

    tax_rate: 19,

    line_total_ht: "",
    line_total_ttc: ""
});

const normalizeItem = (item, index) => ({
    id: item.id ?? `item-${index}`,

    supplier_reference:
        item.supplier_reference ?? "",

    designation:
        item.designation ?? "",

    quantity:
        item.quantity ?? 1,

    unit_price_ht:
        item.unit_price_ht ?? "",

    unit_price_ttc:
        item.unit_price_ttc ?? "",

    tax_rate:
        item.tax_rate ?? 19,

    line_total_ht:
        item.line_total_ht ?? "",

    line_total_ttc:
        item.line_total_ttc ?? ""
});

/* =========================================================
   EXTRACTION NORMALIZATION
========================================================= */
const normalizeDateForApi = (value) => {
    const today = getTodayDate();

    if (!value) return today;

    const date = String(value).trim();

    // Format AAAA-MM-JJ ou date ISO
    let match = date.match(/^(\d{4})-(\d{2})-(\d{2})/);

    if (match) {
        const [, year, month, day] = match;
        const parsed = new Date(
            Number(year),
            Number(month) - 1,
            Number(day)
        );

        if (
            parsed.getFullYear() === Number(year) &&
            parsed.getMonth() === Number(month) - 1 &&
            parsed.getDate() === Number(day)
        ) {
            return `${year}-${month}-${day}`;
        }

        return today;
    }

    // Format JJ/MM/AAAA ou JJ-MM-AAAA
    match = date.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);

    if (match) {
        const [, day, month, year] = match;

        const parsed = new Date(
            Number(year),
            Number(month) - 1,
            Number(day)
        );

        if (
            parsed.getFullYear() === Number(year) &&
            parsed.getMonth() === Number(month) - 1 &&
            parsed.getDate() === Number(day)
        ) {
            return `${year}-${month}-${day}`;
        }

        return today;
    }

    // Date non reconnue : utiliser la date du jour
    return today;
};

const getTodayDate = () => {
    const now = new Date();

    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
};


const normalizeExtraction = (extraction) => {
    const extractedData = extraction?.extracted_data || {};

    let items = extraction?.items;

    if (!Array.isArray(items) || items.length === 0) {
        items = extractedData.items || extractedData.articles || [];
    }

    const detectedDate =
        extractedData.quote_date ||
        extractedData.date_devis ||
        extraction?.quote_date ||
        extraction?.date_devis;

    return {
        ...extraction,

        supplier_name:
            extractedData.supplier_name ??
            extractedData.fournisseur ??
            "",

        // Si aucune date n'est détectée, utiliser la date actuelle.
        quote_date: detectedDate
            ? String(detectedDate).slice(0, 10)
            : getTodayDate(),

        total_ttc:
            extractedData.total_ttc ??
            extractedData.total_amount_ttc ??
            extractedData.total_ttc_verified ??
            "",

        items: Array.isArray(items)
            ? items.map(normalizeItem)
            : []
    };
};


/* =========================================================
   COMPONENT
========================================================= */

function QuoteDetails() {
    const { quoteId } = useParams();

    const navigate = useNavigate();

    const location = useLocation();

    /* -----------------------------------------------------
       CONTEXT
    ----------------------------------------------------- */

    const consultation = location.state?.consultation;

    const quote = location.state?.quote;

    /* -----------------------------------------------------
       STATES
    ----------------------------------------------------- */

    const [extractions, setExtractions] = useState([]);

    const [selectedExtractionId, setSelectedExtractionId] =
        useState(null);

    const [quoteDate, setQuoteDate] = useState("");

    const [fiscalStamp, setFiscalStamp] = useState(0);

    const [items, setItems] = useState([]);

    const [loading, setLoading] = useState(true);

    const [confirming, setConfirming] = useState(false);

    const [error, setError] = useState("");

    const [success, setSuccess] = useState("");

    /* -----------------------------------------------------
       SELECTED EXTRACTION
    ----------------------------------------------------- */

    const selectedExtraction = useMemo(() => {
        return extractions.find(
            (extraction) =>
                String(
                    extraction.extraction_id ?? extraction.id
                ) === String(selectedExtractionId)
        ) || null;
    }, [extractions, selectedExtractionId]);

    /* -----------------------------------------------------
       SUPPLIER INFORMATION
       
       Priority:
       1. Supplier associated with the consultation quote.
       2. Supplier associated with the consultation supplier
          returned by the backend.

       Never use the OCR supplier name.
    ----------------------------------------------------- */

    const supplierDisplayName = useMemo(() => {
        return (
            quote?.supplier_name ||
            quote?.supplier?.name ||
            selectedExtraction?.consultation_supplier_name ||
            selectedExtraction?.supplier?.name ||
            "Fournisseur associé à la consultation"
        );
    }, [quote, selectedExtraction]);

    /* -----------------------------------------------------
       EDIT PERMISSIONS
    ----------------------------------------------------- */

    const canEdit = Boolean(
        selectedExtraction &&
        selectedExtraction.status !== "CONFIRMED" &&
        selectedExtraction.status !== "FAILED" &&
        selectedExtraction.status !== "PROCESSING"
    );

    /* -----------------------------------------------------
       LOAD EXTRACTIONS
    ----------------------------------------------------- */

    const loadExtractions = useCallback(async () => {
        try {
            setLoading(true);

            setError("");

            const response =
                await responsableAchatService.getQuoteExtractions(
                    quoteId
                );

            const result = unwrap(response);

            const rows = Array.isArray(result)
                ? result
                : result?.extractions ||
                  result?.rows ||
                  [];

            const normalized = rows.map(
                normalizeExtraction
            );

            setExtractions(normalized);

            /*
             * Preserve the selected extraction when refreshing.
             * If it no longer exists, select the first extraction.
             */
            setSelectedExtractionId((currentId) => {
                const currentExtraction = normalized.find(
                    (item) =>
                        String(
                            item.extraction_id ?? item.id
                        ) === String(currentId)
                );

                if (currentExtraction) {
                    return (
                        currentExtraction.extraction_id ??
                        currentExtraction.id
                    );
                }

                if (normalized.length > 0) {
                    return (
                        normalized[0].extraction_id ??
                        normalized[0].id
                    );
                }

                return null;
            });

            if (normalized.length === 0) {
                setItems([]);
            }
        } catch (err) {
            console.error(
                "Erreur chargement extractions :",
                err
            );

            setError(
                err.response?.data?.message ||
                "Impossible de charger les données de l'extraction."
            );
        } finally {
            setLoading(false);
        }
    }, [quoteId]);

    /* -----------------------------------------------------
       INITIAL LOAD
    ----------------------------------------------------- */

    useEffect(() => {
        loadExtractions();
    }, [loadExtractions]);

    /* -----------------------------------------------------
       LOAD SELECTED EXTRACTION DATA
    ----------------------------------------------------- */

    useEffect(() => {
        if (!selectedExtraction) {
            return;
        }

        setQuoteDate(
            selectedExtraction.quote_date
                ? String(
                    selectedExtraction.quote_date
                ).slice(0, 10)
                : ""
        );

        setFiscalStamp(
            toNumber(selectedExtraction.fiscal_stamp)
        );

        setItems(
            selectedExtraction.items.map(
                normalizeItem
            )
        );
    }, [selectedExtraction]);

    /* -----------------------------------------------------
       UPDATE ITEM
    ----------------------------------------------------- */

    const updateItem = (index, field, value) => {
        setItems((previous) =>
            previous.map((item, itemIndex) =>
                itemIndex === index
                    ? {
                        ...item,
                        [field]: value
                    }
                    : item
            )
        );
    };

    /* -----------------------------------------------------
       ADD ITEM
    ----------------------------------------------------- */

    const addItem = () => {
        setItems((previous) => [
            ...previous,
            createEmptyItem()
        ]);
    };

    /* -----------------------------------------------------
       REMOVE ITEM
    ----------------------------------------------------- */

    const removeItem = (index) => {
        setItems((previous) =>
            previous.filter(
                (_, itemIndex) => itemIndex !== index
            )
        );
    };

    /* -----------------------------------------------------
       TOTAL CALCULATIONS
    ----------------------------------------------------- */

    const articlesTotal = useMemo(() => {
        return roundMoney(
            items.reduce(
                (total, item) =>
                    total + getLineTotalTTC(item),
                0
            )
        );
    }, [items]);

    const calculatedTotal = useMemo(() => {
        return roundMoney(
            articlesTotal + toNumber(fiscalStamp)
        );
    }, [articlesTotal, fiscalStamp]);

    /* -----------------------------------------------------
       SELECT EXTRACTION
    ----------------------------------------------------- */

    const handleSelectExtraction = (id) => {
        if (confirming) {
            return;
        }

        setSelectedExtractionId(id);

        setError("");

        setSuccess("");
    };

    /* -----------------------------------------------------
       CONFIRM EXTRACTION
       
       1. Validate items.
       2. Calculate all line totals TTC.
       3. Calculate final TTC.
       4. Save review.
       5. Confirm extraction.
    ----------------------------------------------------- */

    
    const handleConfirm = async () => {
        if (!selectedExtraction || confirming) {
            return;
        }

        if (!canEdit) {
            return;
        }

        setError("");
        setSuccess("");

        /* ---------------------------------------------
        VALIDATE ITEMS
        --------------------------------------------- */

        if (items.length === 0) {
            setError(
                "Le devis doit contenir au moins un article."
            );
            return;
        }

        const invalidItem = items.find((item) => {
            const designationIsEmpty =
                !String(item.designation || "").trim();

            const quantityIsInvalid =
                item.quantity === "" ||
                !Number.isFinite(Number(item.quantity)) ||
                toNumber(item.quantity) <= 0;

            const priceIsInvalid =
                item.unit_price_ttc === "" ||
                !Number.isFinite(Number(item.unit_price_ttc)) ||
                toNumber(item.unit_price_ttc) < 0;

            return (
                designationIsEmpty ||
                quantityIsInvalid ||
                priceIsInvalid
            );
        });

        if (invalidItem) {
            setError(
                "Vérifiez les désignations, quantités et prix TTC des articles."
            );
            return;
        }

        /* ---------------------------------------------
        VALIDATE FISCAL STAMP
        --------------------------------------------- */

        if (
            fiscalStamp === "" ||
            !Number.isFinite(Number(fiscalStamp)) ||
            toNumber(fiscalStamp) < 0
        ) {
            setError(
                "Le montant du timbre fiscal est invalide."
            );
            return;
        }

        /* ---------------------------------------------
        EXTRACTION ID
        --------------------------------------------- */

        const extractionId =
            selectedExtraction.extraction_id ??
            selectedExtraction.id;

        /* ---------------------------------------------
        DATE
        Si absente, utiliser aujourd'hui.
        --------------------------------------------- */

        
        const finalQuoteDate = normalizeDateForApi(quoteDate);

        /* ---------------------------------------------
        BUILD REVIEW PAYLOAD
        --------------------------------------------- */

        const payload = {
            quote_date: finalQuoteDate,
            total_ttc: calculatedTotal,
            total_ttc_verified: true,
            items: items.map((item) => ({
                ...item,
                line_total_ttc: getLineTotalTTC(item)
            }))
        };

    /* ---------------------------------------------
       SAVE AND CONFIRM
    --------------------------------------------- */

    try {
        setConfirming(true);

        // STEP 1 : Enregistrer les corrections.
        await responsableAchatService.updateQuoteExtractionReview(
            extractionId,
            payload
        );

        // STEP 2 : Confirmer l'extraction.
        await responsableAchatService.confirmQuoteExtraction(
            extractionId,
            {}
        );

        setSuccess(
            "Le devis a été corrigé et confirmé avec succès."
        );

        await loadExtractions();

    } catch (err) {
        console.error(
            "Erreur confirmation extraction :",
            err
        );

        setError(
            err.response?.data?.message ||
            "Impossible d'enregistrer et de confirmer le devis."
        );

    } finally {
        setConfirming(false);
    }
};


    /* =====================================================
       RENDER
    ===================================================== */

    return (
        <div className="quote-details-page">

            {/* =================================================
                HEADER
            ================================================= */}

            <div className="quote-details-header">

                <button
                    type="button"
                    className="qd-back-button"
                    onClick={() =>
                        navigate("/purchase/quotes")
                    }
                    disabled={confirming}
                >
                    <ArrowLeft size={18} />
                    Retour aux devis
                </button>

                <div className="qd-header-content">

                    <div>
                        <div className="qd-title-line">
                            <Sparkles size={22} />

                            <h1>
                                Vérification du devis
                            </h1>
                        </div>

                        <p>
                            Contrôle et validation des données
                            extraites automatiquement par
                            l'intelligence artificielle.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="qd-refresh-button"
                        onClick={loadExtractions}
                        disabled={loading || confirming}
                    >
                        {loading ? (
                            <Loader2
                                size={17}
                                className="spin"
                            />
                        ) : (
                            <RefreshCw size={17} />
                        )}

                        Actualiser
                    </button>

                </div>
            </div>

            {/* =================================================
                CONSULTATION CONTEXT
            ================================================= */}

            {quote && (
                <div className="qd-context-card">

                    <FileText size={20} />

                    <div>
                        <strong>
                            {supplierDisplayName}
                        </strong>

                        <span>
                            Consultation :{" "}
                            {consultation?.consultation_number || "—"}
                        </span>
                    </div>

                </div>
            )}

            {/* =================================================
                ERROR
            ================================================= */}

            {error && (
                <div className="qd-alert error">

                    <AlertCircle size={19} />

                    <span>{error}</span>

                </div>
            )}

            {/* =================================================
                SUCCESS
            ================================================= */}

            {success && (
                <div className="qd-alert success">

                    <CheckCircle2 size={19} />

                    <span>{success}</span>

                </div>
            )}

            {/* =================================================
                LOADING / EMPTY / CONTENT
            ================================================= */}

            {loading ? (

                <div className="qd-loading">

                    <Loader2
                        className="spin"
                        size={35}
                    />

                    <p>
                        Chargement des extractions...
                    </p>

                </div>

            ) : extractions.length === 0 ? (

                <div className="qd-empty">

                    <FileText size={42} />

                    <h3>
                        Aucune extraction disponible
                    </h3>

                    <p>
                        Aucune donnée d'extraction n'est
                        disponible pour ce devis.
                    </p>

                    <button
                        type="button"
                        onClick={loadExtractions}
                    >
                        <RefreshCw size={16} />
                        Réessayer
                    </button>

                </div>

            ) : (

                <div className="qd-extraction-layout">

                    {/* =========================================
                        SIDEBAR
                    ========================================= */}

                    <aside className="qd-extraction-sidebar">

                        <h3>
                            Fichiers analysés
                        </h3>

                        {extractions.map((extraction, index) => {

                            const id =
                                extraction.extraction_id ??
                                extraction.id;

                            const active =
                                String(id) ===
                                String(selectedExtractionId);

                            return (
                                <button
                                    type="button"
                                    key={id}
                                    className={`qd-extraction-option ${
                                        active ? "active" : ""
                                    }`}
                                    onClick={() =>
                                        handleSelectExtraction(id)
                                    }
                                    disabled={confirming}
                                >
                                    <FileText size={19} />

                                    <div>

                                        <strong>
                                            {extraction.original_filename ||
                                                `Fichier ${index + 1}`}
                                        </strong>

                                        <span
                                            className={`qd-status ${getStatusClass(
                                                extraction.status
                                            )}`}
                                        >
                                            {getStatusLabel(
                                                extraction.status
                                            )}
                                        </span>

                                    </div>
                                </button>
                            );
                        })}

                    </aside>

                    {/* =========================================
                        MAIN CONTENT
                    ========================================= */}

                    <main className="qd-main-content">

                        {selectedExtraction && (
                            <>

                                {/* =================================
                                    GENERAL INFORMATION
                                ================================= */}

                                <section className="qd-section-card">

                                    <div className="qd-section-heading">

                                        <div>
                                            <h2>
                                                Informations du fournisseur
                                            </h2>

                                            <p>
                                                Vérifiez les informations
                                                générales du devis.
                                            </p>
                                        </div>

                                        <span
                                            className={`qd-status ${getStatusClass(
                                                selectedExtraction.status
                                            )}`}
                                        >
                                            {getStatusLabel(
                                                selectedExtraction.status
                                            )}
                                        </span>

                                    </div>

                                    {/* Extraction error */}

                                    {selectedExtraction.error_message && (
                                        <div className="qd-alert error">

                                            <AlertCircle size={18} />

                                            <span>
                                                {selectedExtraction.error_message}
                                            </span>

                                        </div>
                                    )}

                                    <div className="qd-form-grid">

                                        {/* Supplier */}

                                        <div className="qd-field">

                                            <label>
                                                Fournisseur de la consultation
                                            </label>

                                            <div className="qd-readonly-value">
                                                {supplierDisplayName}
                                            </div>

                                        </div>

                                        {/* Quote date */}

                                        <div className="qd-field">

                                            <label>
                                                Date du devis
                                            </label>

                                            <input
                                                type="date"
                                                value={quoteDate}
                                                onChange={(e) =>
                                                    setQuoteDate(
                                                        e.target.value
                                                    )
                                                }
                                                disabled={!canEdit}
                                            />

                                        </div>

                                    </div>

                                    {/* Metadata */}

                                    <div className="qd-metadata">

                                        <span>
                                            <Clock size={15} />

                                            Reçu le{" "}
                                            {formatDate(
                                                selectedExtraction.created_at
                                            )}
                                        </span>

                                        {selectedExtraction.model_name && (
                                            <span>
                                                IA :{" "}
                                                {selectedExtraction.model_name}
                                            </span>
                                        )}

                                    </div>

                                </section>

                                {/* =================================
                                    QUOTE ITEMS
                                ================================= */}

                                <section className="qd-section-card">

                                    <div className="qd-section-heading">

                                        <div>
                                            <h2>
                                                Articles du devis
                                            </h2>

                                            <p>
                                                Vérifiez et corrigez chaque
                                                article détecté.
                                            </p>
                                        </div>

                                        {canEdit && (
                                            <button
                                                type="button"
                                                className="qd-add-button"
                                                onClick={addItem}
                                            >
                                                <Plus size={16} />

                                                Ajouter un article
                                            </button>
                                        )}

                                    </div>

                                    {items.length === 0 ? (

                                        <div className="qd-no-items">
                                            Aucun article extrait.
                                        </div>

                                    ) : (

                                        <div className="qd-items-list">

                                            {items.map((item, index) => (

                                                <article
                                                    className="qd-item-card"
                                                    key={item.id}
                                                >

                                                    {/* Item header */}

                                                    <div className="qd-item-header">

                                                        <strong>
                                                            Article {index + 1}
                                                        </strong>

                                                        {canEdit && (
                                                            <button
                                                                type="button"
                                                                className="qd-delete-button"
                                                                onClick={() =>
                                                                    removeItem(index)
                                                                }
                                                                title="Supprimer cet article"
                                                                aria-label={`Supprimer l'article ${index + 1}`}
                                                            >
                                                                <Trash2 size={17} />
                                                            </button>
                                                        )}

                                                    </div>

                                                    {/* Item fields */}

                                                    <div className="qd-item-grid">

                                                        {/* Designation */}

                                                        <div className="qd-field qd-field-wide">

                                                            <label>
                                                                Désignation *
                                                            </label>

                                                            <input
                                                                type="text"
                                                                value={item.designation}
                                                                onChange={(e) =>
                                                                    updateItem(
                                                                        index,
                                                                        "designation",
                                                                        e.target.value
                                                                    )
                                                                }
                                                                disabled={!canEdit}
                                                                placeholder="Désignation de l'article"
                                                            />

                                                        </div>

                                                        {/* Reference */}

                                                        <div className="qd-field">

                                                            <label>
                                                                Référence
                                                            </label>

                                                            <input
                                                                type="text"
                                                                value={item.supplier_reference}
                                                                onChange={(e) =>
                                                                    updateItem(
                                                                        index,
                                                                        "supplier_reference",
                                                                        e.target.value
                                                                    )
                                                                }
                                                                disabled={!canEdit}
                                                                placeholder="Référence"
                                                            />

                                                        </div>

                                                        {/* Quantity */}

                                                        <div className="qd-field">

                                                            <label>
                                                                Quantité *
                                                            </label>

                                                            <input
                                                                type="number"
                                                                min="0.001"
                                                                step="any"
                                                                value={item.quantity}
                                                                onChange={(e) =>
                                                                    updateItem(
                                                                        index,
                                                                        "quantity",
                                                                        e.target.value
                                                                    )
                                                                }
                                                                disabled={!canEdit}
                                                            />

                                                        </div>

                                                        {/* Unit price HT */}

                                                        <div className="qd-field">

                                                            <label>
                                                                Prix unitaire HT
                                                            </label>

                                                            <input
                                                                type="number"
                                                                min="0"
                                                                step="any"
                                                                value={item.unit_price_ht}
                                                                onChange={(e) =>
                                                                    updateItem(
                                                                        index,
                                                                        "unit_price_ht",
                                                                        e.target.value
                                                                    )
                                                                }
                                                                disabled={!canEdit}
                                                            />

                                                        </div>

                                                        {/* Unit price TTC */}

                                                        <div className="qd-field">

                                                            <label>
                                                                Prix unitaire TTC *
                                                            </label>

                                                            <input
                                                                type="number"
                                                                min="0"
                                                                step="any"
                                                                value={item.unit_price_ttc}
                                                                onChange={(e) =>
                                                                    updateItem(
                                                                        index,
                                                                        "unit_price_ttc",
                                                                        e.target.value
                                                                    )
                                                                }
                                                                disabled={!canEdit}
                                                            />

                                                        </div>

                                                        {/* Tax rate */}

                                                        <div className="qd-field">

                                                            <label>
                                                                TVA (%)
                                                            </label>

                                                            <input
                                                                type="number"
                                                                min="0"
                                                                max="100"
                                                                step="any"
                                                                value={item.tax_rate}
                                                                onChange={(e) =>
                                                                    updateItem(
                                                                        index,
                                                                        "tax_rate",
                                                                        e.target.value
                                                                    )
                                                                }
                                                                disabled={!canEdit}
                                                            />

                                                        </div>

                                                        {/* Line total HT */}

                                                        <div className="qd-field">

                                                            <label>
                                                                Total ligne HT
                                                            </label>

                                                            <input
                                                                type="number"
                                                                min="0"
                                                                step="any"
                                                                value={item.line_total_ht}
                                                                onChange={(e) =>
                                                                    updateItem(
                                                                        index,
                                                                        "line_total_ht",
                                                                        e.target.value
                                                                    )
                                                                }
                                                                disabled={!canEdit}
                                                            />

                                                        </div>

                                                        {/* Automatic line total TTC */}

                                                        <div className="qd-field">

                                                            <label>
                                                                Total ligne TTC
                                                            </label>

                                                            <input
                                                                type="text"
                                                                value={formatMoney(
                                                                    getLineTotalTTC(item)
                                                                )}
                                                                disabled
                                                                readOnly
                                                            />

                                                        </div>

                                                    </div>

                                                </article>

                                            ))}

                                        </div>

                                    )}

                                </section>

                                {/* =================================
                                    TOTAL CALCULATION
                                ================================= */}

                                <section className="qd-section-card qd-total-card">

                                    <div className="qd-section-heading">

                                        <div>
                                            <h2>
                                                Vérification du montant total
                                            </h2>

                                            <p>
                                                Le montant est calculé
                                                automatiquement à partir
                                                des articles et du timbre fiscal.
                                            </p>
                                        </div>

                                        <Calculator size={24} />

                                    </div>

                                    <div className="qd-total-grid">

                                        {/* Articles total */}

                                        <div className="qd-total-calculated">

                                            <span>
                                                Total des articles TTC
                                            </span>

                                            <strong>
                                                {formatMoney(articlesTotal)}
                                            </strong>

                                        </div>

                                        {/* Fiscal stamp */}

                                        <div className="qd-field">

                                            <label>
                                                Timbre fiscal (TND)
                                            </label>

                                            <input
                                                type="number"
                                                min="0"
                                                step="0.001"
                                                value={fiscalStamp}
                                                onChange={(e) =>
                                                    setFiscalStamp(
                                                        e.target.value
                                                    )
                                                }
                                                disabled={!canEdit}
                                            />

                                        </div>

                                        {/* Final TTC */}

                                        <div className="qd-total-calculated qd-total-final">

                                            <span>
                                                Montant total TTC du devis
                                            </span>

                                            <strong>
                                                {formatMoney(calculatedTotal)}
                                            </strong>

                                        </div>

                                    </div>

                                    {/* Confirmed note */}

                                    {!canEdit &&
                                        selectedExtraction.status === "CONFIRMED" && (
                                            <div className="qd-confirmed-note">

                                                <ShieldCheck size={19} />

                                                Cette extraction est confirmée.

                                            </div>
                                        )}

                                </section>

                                {/* =================================
                                    ACTIONS
                                ================================= */}

                                {canEdit && (
                                    <div className="qd-actions">

                                        <button
                                            type="button"
                                            className="qd-confirm-button"
                                            onClick={handleConfirm}
                                            disabled={confirming || loading}
                                        >

                                            {confirming ? (

                                                <Loader2
                                                    size={18}
                                                    className="spin"
                                                />

                                            ) : (

                                                <ShieldCheck size={18} />

                                            )}

                                            {confirming
                                                ? "Enregistrement et confirmation..."
                                                : "Enregistrer et confirmer le devis"}

                                        </button>

                                    </div>
                                )}

                                {/* =================================
                                    FAILED EXTRACTION
                                ================================= */}

                                {selectedExtraction.status === "FAILED" && (
                                    <div className="qd-alert error">

                                        <AlertCircle size={19} />

                                        <span>
                                            L'extraction a échoué.
                                            Consultez le message d'erreur
                                            affiché dans les informations
                                            générales.
                                        </span>

                                    </div>
                                )}

                            </>
                        )}

                    </main>

                </div>

            )}

        </div>
    );
}

export default QuoteDetails;
