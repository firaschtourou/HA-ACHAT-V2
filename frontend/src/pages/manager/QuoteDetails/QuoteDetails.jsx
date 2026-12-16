import React, {
    useCallback,
    useEffect,
    useMemo,
    useState
} from "react";

import { useNavigate, useParams } from "react-router-dom";

import managerRequestsService from "../../../services/api/manager/managerRequestsService";
import "./QuoteDetails.css";

/* =========================================================
   HELPERS
========================================================= */

const getErrorMessage = (error) =>
    error?.response?.data?.message ||
    error?.message ||
    "Une erreur est survenue.";

const formatDate = (value) => {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleDateString("fr-FR", {
        day: "2-digit",
        month: "long",
        year: "numeric"
    });
};

const formatAmount = (value, currency = "TND") => {
    const amount = Number(value);

    if (!Number.isFinite(amount)) return "—";

    try {
        return new Intl.NumberFormat("fr-FR", {
            style: "currency",
            currency: currency || "TND",
            maximumFractionDigits: 3
        }).format(amount);
    } catch {
        return `${amount.toFixed(3)} ${currency || "TND"}`;
    }
};

const formatFileSize = (bytes) => {
    const size = Number(bytes);

    if (!Number.isFinite(size) || size <= 0) {
        return "Taille inconnue";
    }

    if (size < 1024) return `${size} octets`;

    if (size < 1024 * 1024) {
        return `${(size / 1024).toFixed(1)} Ko`;
    }

    return `${(size / (1024 * 1024)).toFixed(2)} Mo`;
};

const getStatusLabel = (status) => {
    const statuses = {
        EN_ATTENTE: "En attente",
        RECUE: "Reçu",
        RECU: "Reçu",
        ACCEPTE: "Accepté",
        ACCEPTEE: "Accepté",
        REFUSE: "Refusé",
        REFUSEE: "Refusé",
        ANNULE: "Annulé",
        ANNULEE: "Annulé",
        EN_COURS: "En cours",
        TERMINE: "Terminé"
    };

    return (
        statuses[String(status || "").toUpperCase()] ||
        status ||
        "Non défini"
    );
};

const getStatusClass = (status) => {
    const normalized = String(status || "").toUpperCase();

    if (
        ["ACCEPTE", "ACCEPTEE", "TERMINE"].includes(normalized)
    ) {
        return "success";
    }

    if (
        ["REFUSE", "REFUSEE", "ANNULE", "ANNULEE"].includes(normalized)
    ) {
        return "danger";
    }

    if (
        ["RECUE", "RECU", "EN_COURS"].includes(normalized)
    ) {
        return "info";
    }

    return "warning";
};

const isItemLocked = (item) => {
    const lockStatus = String(
        item.lock_status || ""
    ).toUpperCase();

    return (
        item.is_locked === true ||
        item.is_temporarily_locked === true ||
        item.is_handling_locked === true ||
        [
            "LOCKED",
            "TEMPORARILY_LOCKED",
            "CONFIRMED"
        ].includes(lockStatus)
    );
};

const isItemSelected = (item) =>
    item.selected_by_manager === true ||
    item.is_selected === true ||
    item.selected === true;

const getDesignation = (item) =>
    String(
        item.designation ||
        item.resource_name ||
        "Article sans désignation"
    ).trim();

const getSupplierName = (item) =>
    item.supplier_name ||
    item.supplier?.name ||
    "Fournisseur inconnu";

const getItemUnitPrice = (item) =>
    Number(
        item.unit_price_ttc ??
        item.unit_price_ht ??
        item.unit_price ??
        0
    );

const getItemLineTotal = (item) => {
    const explicitTotal =
        item.line_total_ttc ??
        item.line_total_ht ??
        item.total_price;

    if (explicitTotal !== null && explicitTotal !== undefined) {
        return Number(explicitTotal) || 0;
    }

    return getItemUnitPrice(item) * Number(item.quantity || 0);
};

/* =========================================================
   COMPONENT
========================================================= */

const QuoteDetails = () => {
    // La route existante /manager/quotes/:quoteId
    // reçoit désormais l'identifiant de la demande.
    const { quoteId: requestId } = useParams();

    const navigate = useNavigate();

    const [request, setRequest] = useState(null);
    const [quotes, setQuotes] = useState([]);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [downloadingId, setDownloadingId] = useState(null);

    const [selectedItems, setSelectedItems] = useState({});

    const [error, setError] = useState("");
    const [successMessage, setSuccessMessage] = useState("");

    /* =====================================================
       LOAD ALL QUOTES OF REQUEST
    ===================================================== */

    const loadQuotes = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const data =
                await managerRequestsService.getQuotesByRequestId(
                    requestId
                );

            if (!data) {
                throw new Error(
                    "Les informations de cette demande sont introuvables."
                );
            }

            const requestData = data.request || data.data?.request || null;

            const quotesData = Array.isArray(data)
                ? data
                : Array.isArray(data.quotes)
                    ? data.quotes
                    : Array.isArray(data.data?.quotes)
                        ? data.data.quotes
                        : [];

            if (quotesData.length === 0) {
                setRequest(requestData);
                setQuotes([]);
                setSelectedItems({});
                return;
            }

            setRequest(requestData);
            setQuotes(quotesData);

            // Initialisation des sélections de tous les devis.
            const initialSelection = {};

            quotesData.forEach((quote) => {
                const extractedItems = Array.isArray(
                    quote.extractedItems
                )
                    ? quote.extractedItems
                    : [];

                extractedItems.forEach((item) => {
                    const id = item.extracted_item_id;

                    if (!id) return;

                    if (isItemSelected(item)) {
                        initialSelection[id] = {
                            selected: true,
                            quantity: Number(
                                item.selected_quantity ||
                                item.quantity ||
                                1
                            )
                        };
                    }
                });
            });

            setSelectedItems(initialSelection);

        } catch (err) {
            setError(getErrorMessage(err));
            setQuotes([]);
        } finally {
            setLoading(false);
        }
    }, [requestId]);

    useEffect(() => {
        loadQuotes();
    }, [loadQuotes]);

    /* =====================================================
       NORMALIZED DATA
    ===================================================== */

    // Tous les articles extraits, avec les informations
    // du devis et du fournisseur correspondant.
    const extractedItems = useMemo(() => {
        return quotes.flatMap((quote) => {
            const items = Array.isArray(quote.extractedItems)
                ? quote.extractedItems
                : [];

            return items.map((item) => ({
                ...item,
                quote_id: quote.quote_id,
                supplier_name:
                    item.supplier_name ||
                    quote.supplier_name ||
                    "Fournisseur inconnu",
                supplier_email: quote.supplier_email,
                currency: quote.currency || "TND",
                quote_number: quote.quote_number
            }));
        });
    }, [quotes]);

    // Tri alphabétique de la désignation.
    const sortedItems = useMemo(() => {
        return [...extractedItems].sort((a, b) => {
            return getDesignation(a).localeCompare(
                getDesignation(b),
                "fr",
                {
                    sensitivity: "base",
                    ignorePunctuation: true
                }
            );
        });
    }, [extractedItems]);

    // Articles officiels de tous les devis.
    const officialItems = useMemo(() => {
        return quotes.flatMap((quote) => {
            const items = Array.isArray(quote.items)
                ? quote.items
                : [];

            return items.map((item) => ({
                ...item,
                quote_id: quote.quote_id,
                supplier_name:
                    item.supplier_name ||
                    quote.supplier_name ||
                    "Fournisseur inconnu",
                currency: quote.currency || "TND"
            }));
        });
    }, [quotes]);

    // Pièces jointes de tous les devis.
    const attachments = useMemo(() => {
        return quotes.flatMap((quote) => {
            const files = Array.isArray(quote.attachments)
                ? quote.attachments
                : [];

            return files.map((attachment) => ({
                ...attachment,
                supplier_name:
                    quote.supplier_name ||
                    "Fournisseur inconnu",
                quote_number: quote.quote_number,
                quote_id: quote.quote_id
            }));
        });
    }, [quotes]);

    /* =====================================================
       STATISTICS
    ===================================================== */

    const supplierCount = useMemo(() => {
        return new Set(
            quotes.map((quote) => quote.supplier_id)
                .filter(Boolean)
        ).size;
    }, [quotes]);

    const selectedCount = useMemo(() => {
        return Object.values(selectedItems).filter(
            (item) => item.selected
        ).length;
    }, [selectedItems]);

    // Le total est séparé par devise pour éviter
    // d'additionner des montants de devises différentes.
    const selectedTotals = useMemo(() => {
        const totals = {};

        extractedItems.forEach((item) => {
            const selection =
                selectedItems[item.extracted_item_id];

            if (!selection?.selected) return;

            const currency = item.currency || "TND";

            const unitPrice = getItemUnitPrice(item);
            const quantity = Number(selection.quantity || 0);

            totals[currency] =
                (totals[currency] || 0) +
                unitPrice * quantity;
        });

        return totals;
    }, [extractedItems, selectedItems]);

    const quoteTotals = useMemo(() => {
        const totals = {};

        quotes.forEach((quote) => {
            const currency = quote.currency || "TND";
            const amount = Number(quote.total_amount || 0);

            totals[currency] =
                (totals[currency] || 0) + amount;
        });

        return totals;
    }, [quotes]);

    /* =====================================================
       SELECTION
    ===================================================== */

    const handleToggleItem = (item) => {
        const id = item.extracted_item_id;

        if (!id || isItemLocked(item)) return;

        setSelectedItems((previous) => {
            const current = previous[id];

            if (current?.selected) {
                return {
                    ...previous,
                    [id]: {
                        ...current,
                        selected: false
                    }
                };
            }

            return {
                ...previous,
                [id]: {
                    selected: true,
                    quantity: Number(
                        item.selected_quantity ||
                        item.quantity ||
                        1
                    )
                }
            };
        });
    };

    const handleQuantityChange = (item, value) => {
        const id = item.extracted_item_id;

        if (!id || isItemLocked(item)) return;

        const quantity = Number(value);

        setSelectedItems((previous) => ({
            ...previous,
            [id]: {
                selected: true,
                quantity: Number.isFinite(quantity)
                    ? quantity
                    : 1
            }
        }));
    };

    /* =====================================================
       SAVE SELECTIONS BY QUOTE
    ===================================================== */

    const handleSaveSelection = async () => {
        setError("");
        setSuccessMessage("");

        const selected = extractedItems.filter(
            (item) =>
                selectedItems[item.extracted_item_id]?.selected
        );

        if (selected.length > 50) {
            setError(
                "Vous ne pouvez pas sélectionner plus de 50 articles."
            );
            return;
        }

        const itemsToSave = selected.map((item) => ({
            extracted_item_id: Number(item.extracted_item_id),
            quantity: Number(
                selectedItems[item.extracted_item_id].quantity
            )
        }));

        const invalidItem = itemsToSave.find(
            (item) =>
                !Number.isSafeInteger(item.extracted_item_id) ||
                item.extracted_item_id <= 0 ||
                !Number.isInteger(item.quantity) ||
                item.quantity < 1 ||
                item.quantity > 10000
        );

        if (invalidItem) {
            setError(
                "Vérifiez les quantités sélectionnées. Elles doivent être comprises entre 1 et 10 000."
            );
            return;
        }

        try {
            setSaving(true);

            // Chaque article est enregistré avec le quote_id
            // de son fournisseur.
            //
            // On envoie également les tableaux vides pour les devis
            // sans sélection afin de synchroniser les anciennes sélections.
            await Promise.all(
                quotes.map((quote) => {
                    const quoteItems = itemsToSave.filter(
                        (item) => {
                            const extractedItem =
                                extractedItems.find(
                                    (entry) =>
                                        Number(entry.extracted_item_id) ===
                                        item.extracted_item_id
                                );

                            return (
                                Number(extractedItem?.quote_id) ===
                                Number(quote.quote_id)
                            );
                        }
                    );

                    return managerRequestsService.saveQuoteSelection(
                        quote.quote_id,
                        quoteItems
                    );
                })
            );

            setSuccessMessage(
                "Les sélections des articles ont été enregistrées avec succès."
            );

            await loadQuotes();

        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setSaving(false);
        }
    };

    /* =====================================================
       DOWNLOAD ATTACHMENT
    ===================================================== */

    const handleDownloadAttachment = async (attachment) => {
        try {
            setDownloadingId(attachment.id);
            setError("");

            const blob =
                await managerRequestsService.getQuoteAttachment(
                    attachment.id
                );

            const fileBlob = blob instanceof Blob
                ? blob
                : new Blob([blob], {
                    type:
                        attachment.mime_type ||
                        "application/octet-stream"
                });

            const url = window.URL.createObjectURL(fileBlob);
            const link = document.createElement("a");

            link.href = url;
            link.download =
                attachment.original_filename || "document";

            document.body.appendChild(link);
            link.click();
            link.remove();

            window.URL.revokeObjectURL(url);

        } catch (err) {
            setError(
                "Impossible de télécharger cette pièce jointe. " +
                getErrorMessage(err)
            );
        } finally {
            setDownloadingId(null);
        }
    };

    /* =====================================================
       REQUEST INFORMATION
    ===================================================== */

    const firstQuote = quotes[0] || {};

    const requestInfo = request || firstQuote;

    const requestNumber =
        requestInfo.request_number ||
        firstQuote.request_number ||
        `DEM-${requestId}`;

    const requestTitle =
        requestInfo.request_title ||
        firstQuote.request_title ||
        requestInfo.title ||
        "Demande d'achat";

    const requestStatus =
        requestInfo.request_status ||
        firstQuote.request_status;

    const consultationNumber =
        requestInfo.consultation_number ||
        firstQuote.consultation_number;

    const consultationStatus =
        requestInfo.consultation_status ||
        firstQuote.consultation_status;

    /* =====================================================
       LOADING
    ===================================================== */

    if (loading) {
        return (
            <div className="manager-quote-details-page">
                <div className="mqd-loading">
                    <div className="mqd-spinner"></div>
                    <p>Chargement des devis et des articles...</p>
                </div>
            </div>
        );
    }

    /* =====================================================
       EMPTY / ERROR PAGE
    ===================================================== */

    if (quotes.length === 0) {
        return (
            <div className="manager-quote-details-page">
                <div className="mqd-error-page">
                    <div className="mqd-error-icon">!</div>

                    <h2>
                        {error ? "Impossible de charger les devis" : "Aucun devis trouvé"}
                    </h2>

                    <p>
                        {error ||
                            "Aucun devis fournisseur n'est disponible pour cette demande."}
                    </p>

                    <button
                        type="button"
                        className="mqd-btn mqd-btn-primary"
                        onClick={() => navigate("/manager/quotes")}
                    >
                        Retour aux demandes
                    </button>
                </div>
            </div>
        );
    }

    /* =====================================================
       RENDER
    ===================================================== */

    return (
        <div className="manager-quote-details-page">

            {/* HEADER */}
            <div className="mqd-page-header">
                <div className="mqd-header-left">

                    <button
                        type="button"
                        className="mqd-back-button"
                        onClick={() => navigate("/manager/quotes")}
                    >
                        <span>←</span>
                        Retour aux demandes
                    </button>

                    <div className="mqd-title-group">
                        <div className="mqd-title-icon">📊</div>

                        <div>
                            <h1>Comparaison des devis fournisseurs</h1>
                            <p>
                                Tous les articles reçus pour la demande{" "}
                                <strong>{requestNumber}</strong>
                            </p>
                        </div>
                    </div>
                </div>

                <span className="mqd-status-badge info">
                    {quotes.length} devis reçus
                </span>
            </div>

            {/* ALERTS */}
            {error && (
                <div className="mqd-alert mqd-alert-error">
                    <span>⚠</span>
                    <p>{error}</p>

                    <button
                        type="button"
                        onClick={() => setError("")}
                        aria-label="Fermer"
                    >
                        ×
                    </button>
                </div>
            )}

            {successMessage && (
                <div className="mqd-alert mqd-alert-success">
                    <span>✓</span>
                    <p>{successMessage}</p>

                    <button
                        type="button"
                        onClick={() => setSuccessMessage("")}
                        aria-label="Fermer"
                    >
                        ×
                    </button>
                </div>
            )}

            {/* STATISTICS */}
            <div className="mqd-statistics">

                <div className="mqd-stat-card">
                    <div className="mqd-stat-icon orange">📦</div>

                    <div>
                        <span>Articles extraits</span>
                        <strong>{extractedItems.length}</strong>
                    </div>
                </div>

                <div className="mqd-stat-card">
                    <div className="mqd-stat-icon green">✓</div>

                    <div>
                        <span>Articles sélectionnés</span>
                        <strong>{selectedCount}</strong>
                    </div>
                </div>

                <div className="mqd-stat-card">
                    <div className="mqd-stat-icon blue">🏢</div>

                    <div>
                        <span>Fournisseurs</span>
                        <strong>{supplierCount}</strong>
                    </div>
                </div>

                <div className="mqd-stat-card">
                    <div className="mqd-stat-icon purple">📎</div>

                    <div>
                        <span>Pièces jointes</span>
                        <strong>{attachments.length}</strong>
                    </div>
                </div>
            </div>

            {/* REQUEST INFORMATION */}
            <section className="mqd-card mqd-request-card">
                <div className="mqd-card-header">
                    <div>
                        <span className="mqd-section-icon">📝</span>
                        <h2>Informations de la demande</h2>
                    </div>
                </div>

                <div className="mqd-information-grid">

                    <div className="mqd-info-item">
                        <span>Référence de la demande</span>
                        <strong>{requestNumber}</strong>
                    </div>

                    <div className="mqd-info-item">
                        <span>Intitulé</span>
                        <strong>{requestTitle}</strong>
                    </div>

                    <div className="mqd-info-item">
                        <span>Statut de la demande</span>
                        <strong>
                            {getStatusLabel(requestStatus)}
                        </strong>
                    </div>

                    <div className="mqd-info-item">
                        <span>Référence consultation</span>
                        <strong>{consultationNumber || "—"}</strong>
                    </div>

                    <div className="mqd-info-item">
                        <span>Statut consultation</span>
                        <strong>
                            {getStatusLabel(consultationStatus)}
                        </strong>
                    </div>

                    <div className="mqd-info-item">
                        <span>Nombre de devis</span>
                        <strong>{quotes.length}</strong>
                    </div>
                </div>
            </section>

            {/* SUPPLIER QUOTES SUMMARY */}
            <section className="mqd-card">
                <div className="mqd-card-header">
                    <div>
                        <span className="mqd-section-icon">🏢</span>

                        <div>
                            <h2>Fournisseurs participants</h2>
                            <p>
                                Récapitulatif des devis reçus pour cette demande.
                            </p>
                        </div>
                    </div>
                </div>

                <div className="mqd-suppliers-grid">
                    {quotes.map((quote) => (
                        <div
                            className="mqd-supplier-quote-card"
                            key={quote.quote_id}
                        >
                            <div className="mqd-supplier-profile">
                                <div className="mqd-supplier-avatar">
                                    {(quote.supplier_name || "F")
                                        .charAt(0)
                                        .toUpperCase()}
                                </div>

                                <div>
                                    <h3>
                                        {quote.supplier_name ||
                                            "Fournisseur inconnu"}
                                    </h3>

                                    <span>
                                        {quote.supplier_email ||
                                            "E-mail non renseigné"}
                                    </span>
                                </div>
                            </div>

                            <div className="mqd-supplier-quote-info">
                                <div>
                                    <span>Référence devis</span>
                                    <strong>
                                        {quote.quote_number ||
                                            `DEV-${quote.quote_id}`}
                                    </strong>
                                </div>

                                <div>
                                    <span>Montant total</span>
                                    <strong className="mqd-highlight">
                                        {formatAmount(
                                            quote.total_amount,
                                            quote.currency
                                        )}
                                    </strong>
                                </div>

                                <div>
                                    <span>Statut</span>
                                    <strong>
                                        {getStatusLabel(
                                            quote.quote_status
                                        )}
                                    </strong>
                                </div>

                                <div>
                                    <span>Date de réception</span>
                                    <strong>
                                        {formatDate(quote.received_at)}
                                    </strong>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </section>

            {/* ALL EXTRACTED ITEMS */}
            <section className="mqd-card">

                <div className="mqd-card-header mqd-items-header">
                    <div>
                        <span className="mqd-section-icon">📦</span>

                        <div>
                            <h2>Comparaison des articles fournisseurs</h2>

                            <p>
                                Les articles de tous les fournisseurs sont
                                regroupés dans un seul tableau et triés par
                                ordre alphabétique.
                            </p>
                        </div>
                    </div>

                    <span className="mqd-selection-counter">
                        {selectedCount} sélectionné(s)
                    </span>
                </div>

                {sortedItems.length === 0 ? (
                    <div className="mqd-empty-state">
                        <span>📦</span>
                        <h3>Aucun article extrait</h3>

                        <p>
                            Aucun article extrait n'est disponible dans les devis reçus.
                        </p>
                    </div>
                ) : (
                    <>
                        <div className="mqd-table-wrapper">
                            <table className="mqd-table mqd-comparison-table">

                                <thead>
                                    <tr>
                                        <th>Sélection</th>
                                        <th>Fournisseur</th>
                                        <th>Désignation</th>
                                        <th>Référence fournisseur</th>
                                        <th>Quantité proposée</th>
                                        <th>Prix unitaire TTC</th>
                                        <th>Total TTC</th>
                                        <th>État</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {sortedItems.map((item) => {
                                        const id = item.extracted_item_id;

                                        const selection =
                                            selectedItems[id];

                                        const selected =
                                            Boolean(selection?.selected);

                                        const locked =
                                            isItemLocked(item);

                                        const quantity = Number(
                                            item.quantity || 0
                                        );

                                        const supplierName =
                                            getSupplierName(item);

                                        return (
                                            <tr
                                                key={`${item.quote_id}-${id}`}
                                                className={
                                                    selected
                                                        ? "selected-row"
                                                        : ""
                                                }
                                            >
                                                {/* CHECKBOX */}
                                                <td>
                                                    <label className="mqd-checkbox">
                                                        <input
                                                            type="checkbox"
                                                            checked={selected}
                                                            disabled={locked}
                                                            onChange={() =>
                                                                handleToggleItem(item)
                                                            }
                                                        />

                                                        <span></span>
                                                    </label>
                                                </td>

                                                {/* SUPPLIER */}
                                                <td>
                                                    <div className="mqd-supplier-cell">
                                                        <span className="mqd-supplier-avatar">
                                                            {supplierName
                                                                .charAt(0)
                                                                .toUpperCase()}
                                                        </span>

                                                        <div>
                                                            <strong>
                                                                {supplierName}
                                                            </strong>

                                                            <small>
                                                                {item.quote_number ||
                                                                    `DEV-${item.quote_id}`}
                                                            </small>
                                                        </div>
                                                    </div>
                                                </td>

                                                {/* DESIGNATION */}
                                                <td>
                                                    <div className="mqd-item-name">
                                                        <strong>
                                                            {getDesignation(item).toLocaleUpperCase("fr")}
                                                        </strong>

                                                        {item.request_item_id && (
                                                            <small>
                                                                Article lié à la demande
                                                            </small>
                                                        )}
                                                    </div>
                                                </td>

                                                {/* SUPPLIER REFERENCE */}
                                                <td>
                                                    {item.supplier_reference || "—"}
                                                </td>

                                                {/* PROPOSED QUANTITY */}
                                                <td>
                                                    {quantity || "—"}
                                                </td>

                                                {/* UNIT PRICE */}
                                                <td>
                                                    {formatAmount(
                                                        getItemUnitPrice(item),
                                                        item.currency
                                                    )}
                                                </td>

                                                {/* LINE TOTAL */}
                                                <td className="mqd-price-cell">
                                                    {formatAmount(
                                                        getItemLineTotal(item),
                                                        item.currency
                                                    )}
                                                </td>

                                                {/* STATE + SELECTED QUANTITY */}
                                                <td>
                                                    {locked ? (
                                                        <span className="mqd-lock-badge">
                                                            🔒 Verrouillé
                                                        </span>
                                                    ) : (
                                                        <span className="mqd-available-badge">
                                                            Modifiable
                                                        </span>
                                                    )}

                                                    {selected && (
                                                        <div className="mqd-quantity-control">
                                                            <label>
                                                                Quantité retenue
                                                            </label>

                                                            <input
                                                                type="number"
                                                                min="1"
                                                                max="10000"
                                                                step="1"
                                                                value={
                                                                    selection.quantity
                                                                }
                                                                disabled={locked}
                                                                onChange={(event) =>
                                                                    handleQuantityChange(
                                                                        item,
                                                                        event.target.value
                                                                    )
                                                                }
                                                            />
                                                        </div>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {/* SELECTION SUMMARY */}
                        <div className="mqd-selection-summary">

                            <div>
                                <span>Articles sélectionnés</span>
                                <strong>{selectedCount}</strong>
                            </div>

                            <div className="mqd-total-by-currency">
                                <span>Estimation de la sélection</span>

                                {Object.keys(selectedTotals).length === 0 ? (
                                    <strong>0,000</strong>
                                ) : (
                                    Object.entries(selectedTotals).map(
                                        ([currency, amount]) => (
                                            <strong key={currency}>
                                                {formatAmount(amount, currency)}
                                            </strong>
                                        )
                                    )
                                )}
                            </div>

                            <button
                                type="button"
                                className="mqd-btn mqd-btn-primary"
                                onClick={handleSaveSelection}
                                disabled={saving}
                            >
                                {saving ? (
                                    <>
                                        <span className="mqd-button-spinner"></span>
                                        Enregistrement...
                                    </>
                                ) : (
                                    <>
                                        <span>✓</span>
                                        Enregistrer la sélection
                                    </>
                                )}
                            </button>
                        </div>
                    </>
                )}
            </section>

            {/* OFFICIAL ITEMS */}
            {officialItems.length > 0 && (
                <section className="mqd-card">
                    <div className="mqd-card-header">
                        <div>
                            <span className="mqd-section-icon">📑</span>

                            <div>
                                <h2>Articles enregistrés des devis</h2>

                                <p>
                                    Détail des lignes officielles enregistrées
                                    par fournisseur.
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="mqd-table-wrapper">
                        <table className="mqd-table">
                            <thead>
                                <tr>
                                    <th>Fournisseur</th>
                                    <th>Désignation</th>
                                    <th>Catégorie / Ressource</th>
                                    <th>Quantité demandée</th>
                                    <th>Quantité proposée</th>
                                    <th>Prix unitaire</th>
                                    <th>Total</th>
                                </tr>
                            </thead>

                            <tbody>
                                {officialItems.map((item, index) => (
                                    <tr
                                        key={
                                            item.quote_item_id ||
                                            `${item.quote_id}-${index}`
                                        }
                                    >
                                        <td>
                                            <strong>
                                                {item.supplier_name}
                                            </strong>
                                        </td>

                                        <td>
                                            <strong>
                                                {getDesignation(item).toLocaleUpperCase("fr")}
                                            </strong>
                                        </td>

                                        <td>
                                            {item.category_name || "—"}
                                        </td>

                                        <td>
                                            {item.requested_quantity ?? "—"}
                                        </td>

                                        <td>
                                            {item.quoted_quantity ?? "—"}
                                        </td>

                                        <td>
                                            {formatAmount(
                                                item.unit_price,
                                                item.currency
                                            )}
                                        </td>

                                        <td className="mqd-price-cell">
                                            {formatAmount(
                                                item.total_price,
                                                item.currency
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>
            )}

            {/* TOTAL QUOTES */}
            <section className="mqd-card mqd-total-quotes-card">
                <div className="mqd-card-header">
                    <div>
                        <span className="mqd-section-icon">💰</span>
                        <h2>Montant total des devis reçus</h2>
                    </div>
                </div>

                <div className="mqd-total-quotes-values">
                    {Object.entries(quoteTotals).map(
                        ([currency, amount]) => (
                            <div key={currency}>
                                <span>Total des devis en {currency}</span>
                                <strong>
                                    {formatAmount(amount, currency)}
                                </strong>
                            </div>
                        )
                    )}
                </div>
            </section>

            {/* ATTACHMENTS */}
            <section className="mqd-card">

                <div className="mqd-card-header">
                    <div>
                        <span className="mqd-section-icon">📎</span>

                        <div>
                            <h2>Pièces jointes</h2>

                            <p>
                                Documents originaux associés aux devis
                                des différents fournisseurs.
                            </p>
                        </div>
                    </div>

                    <span className="mqd-attachment-count">
                        {attachments.length} fichier(s)
                    </span>
                </div>

                {attachments.length === 0 ? (
                    <div className="mqd-empty-state">
                        <span>📎</span>
                        <h3>Aucune pièce jointe</h3>
                        <p>
                            Aucun document n'est associé aux devis.
                        </p>
                    </div>
                ) : (
                    <div className="mqd-attachments-list">
                        {attachments.map((attachment) => (
                            <div
                                className="mqd-attachment-item"
                                key={`${attachment.quote_id}-${attachment.id}`}
                            >
                                <div className="mqd-file-icon">
                                    PDF
                                </div>

                                <div className="mqd-file-information">
                                    <strong>
                                        {attachment.original_filename ||
                                            "Document sans nom"}
                                    </strong>

                                    <span>
                                        {attachment.supplier_name}
                                        {" · "}
                                        {formatFileSize(
                                            attachment.size_bytes
                                        )}
                                        {" · "}
                                        {formatDate(
                                            attachment.created_at
                                        )}
                                    </span>
                                </div>

                                <button
                                    type="button"
                                    className="mqd-download-button"
                                    onClick={() =>
                                        handleDownloadAttachment(attachment)
                                    }
                                    disabled={
                                        downloadingId === attachment.id
                                    }
                                >
                                    {downloadingId === attachment.id
                                        ? "Téléchargement..."
                                        : "↓ Télécharger"}
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </section>

            {/* FOOTER */}
            <div className="mqd-page-footer">
                <button
                    type="button"
                    className="mqd-btn mqd-btn-secondary"
                    onClick={() => navigate("/manager/quotes")}
                >
                    Retour à la liste
                </button>
            </div>
        </div>
    );
};

export default QuoteDetails;