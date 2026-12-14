
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import managerRequestsService from "../../../services/api/manager/managerRequestsService";
import "./QuoteDetails.css";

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
        year: "numeric",
    });
};

const formatAmount = (value, currency = "TND") => {
    const amount = Number(value);

    if (!Number.isFinite(amount)) return "—";

    return new Intl.NumberFormat("fr-FR", {
        style: "currency",
        currency: currency || "TND",
        maximumFractionDigits: 3,
    }).format(amount);
};

const formatFileSize = (bytes) => {
    const size = Number(bytes);

    if (!Number.isFinite(size) || size <= 0) return "Taille inconnue";
    if (size < 1024) return `${size} octets`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} Ko`;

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
        TERMINE: "Terminé",
    };

    return statuses[String(status || "").toUpperCase()] || status || "Non défini";
};

const getStatusClass = (status) => {
    const normalized = String(status || "").toUpperCase();

    if (["ACCEPTE", "ACCEPTEE", "TERMINE"].includes(normalized)) {
        return "success";
    }

    if (["REFUSE", "REFUSEE", "ANNULE", "ANNULEE"].includes(normalized)) {
        return "danger";
    }

    if (["RECUE", "RECU", "EN_COURS"].includes(normalized)) {
        return "info";
    }

    return "warning";
};

const isItemLocked = (item) => {
    const lockStatus = String(item.lock_status || "").toUpperCase();

    return (
        item.is_locked === true ||
        item.is_temporarily_locked === true ||
        item.is_handling_locked === true ||
        ["LOCKED", "TEMPORARILY_LOCKED", "CONFIRMED"].includes(lockStatus)
    );
};

const isItemSelected = (item) =>
    item.selected_by_manager === true ||
    item.is_selected === true ||
    item.selected === true;

const QuoteDetails = () => {
    const { quoteId } = useParams();
    const navigate = useNavigate();

    const [quote, setQuote] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [downloadingId, setDownloadingId] = useState(null);

    const [selectedItems, setSelectedItems] = useState({});
    const [error, setError] = useState("");
    const [successMessage, setSuccessMessage] = useState("");

    const loadQuote = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const data = await managerRequestsService.getQuoteById(quoteId);

            if (!data) {
                throw new Error("Les informations du devis sont introuvables.");
            }

            setQuote(data);

            const extractedItems = Array.isArray(data.extractedItems)
                ? data.extractedItems
                : [];

            const initialSelection = {};

            extractedItems.forEach((item) => {
                if (isItemSelected(item)) {
                    initialSelection[item.extracted_item_id] = {
                        selected: true,
                        quantity: Number(
                            item.selected_quantity || item.quantity || 1
                        ),
                    };
                }
            });

            setSelectedItems(initialSelection);
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setLoading(false);
        }
    }, [quoteId]);

    useEffect(() => {
        loadQuote();
    }, [loadQuote]);

    const extractedItems = useMemo(
        () => (Array.isArray(quote?.extractedItems) ? quote.extractedItems : []),
        [quote]
    );

    const officialItems = useMemo(
        () => (Array.isArray(quote?.items) ? quote.items : []),
        [quote]
    );

    const attachments = useMemo(
        () => (Array.isArray(quote?.attachments) ? quote.attachments : []),
        [quote]
    );

    const selectedCount = useMemo(
        () =>
            Object.values(selectedItems).filter((item) => item.selected).length,
        [selectedItems]
    );

    const selectedTotal = useMemo(() => {
        return extractedItems.reduce((total, item) => {
            const selection = selectedItems[item.extracted_item_id];

            if (!selection?.selected) return total;

            const unitPrice = Number(
                item.unit_price_ttc ?? item.unit_price_ht ?? 0
            );

            return total + unitPrice * Number(selection.quantity || 0);
        }, 0);
    }, [extractedItems, selectedItems]);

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
                        selected: false,
                    },
                };
            }

            return {
                ...previous,
                [id]: {
                    selected: true,
                    quantity: Number(
                        item.selected_quantity || item.quantity || 1
                    ),
                },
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
                quantity: Number.isFinite(quantity) ? quantity : 1,
            },
        }));
    };

    const handleSaveSelection = async () => {
        setError("");
        setSuccessMessage("");

        const items = extractedItems
            .filter((item) => selectedItems[item.extracted_item_id]?.selected)
            .map((item) => ({
                extracted_item_id: Number(item.extracted_item_id),
                quantity: Number(
                    selectedItems[item.extracted_item_id].quantity
                ),
            }));

        if (items.length > 50) {
            setError("Vous ne pouvez pas sélectionner plus de 50 articles.");
            return;
        }

        const invalidItem = items.find(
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

            await managerRequestsService.saveQuoteSelection(
                quoteId,
                items
            );

            setSuccessMessage("La sélection des articles a été enregistrée.");

            await loadQuote();
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setSaving(false);
        }
    };

    const handleDownloadAttachment = async (attachment) => {
        try {
            setDownloadingId(attachment.id);
            setError("");

            const blob =
                await managerRequestsService.getQuoteAttachment(attachment.id);

            const fileBlob =
                blob instanceof Blob
                    ? blob
                    : new Blob([blob], {
                        type: attachment.mime_type || "application/octet-stream",
                    });

            const url = window.URL.createObjectURL(fileBlob);
            const link = document.createElement("a");

            link.href = url;
            link.download = attachment.original_filename || "document";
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

    if (loading) {
        return (
            <div className="manager-quote-details-page">
                <div className="mqd-loading">
                    <div className="mqd-spinner"></div>
                    <p>Chargement des informations du devis...</p>
                </div>
            </div>
        );
    }

    if (!quote) {
        return (
            <div className="manager-quote-details-page">
                <div className="mqd-error-page">
                    <div className="mqd-error-icon">!</div>
                    <h2>Devis introuvable</h2>
                    <p>{error || "Impossible de récupérer ce devis."}</p>

                    <button
                        type="button"
                        className="mqd-btn mqd-btn-primary"
                        onClick={() => navigate("/manager/quotes")}
                    >
                        Retour aux devis
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="manager-quote-details-page">

            {/* Header */}
            <div className="mqd-page-header">
                <div className="mqd-header-left">
                    <button
                        type="button"
                        className="mqd-back-button"
                        onClick={() => navigate("/manager/quotes")}
                    >
                        <span>←</span>
                        Retour aux devis
                    </button>

                    <div className="mqd-title-group">
                        <div className="mqd-title-icon">📄</div>

                        <div>
                            <h1>Détails du devis</h1>
                            <p>
                                Consultation et gestion des informations du devis
                            </p>
                        </div>
                    </div>
                </div>

                <span
                    className={`mqd-status-badge ${getStatusClass(
                        quote.quote_status
                    )}`}
                >
                    {getStatusLabel(quote.quote_status)}
                </span>
            </div>

            {/* Messages */}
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

            {/* Statistics */}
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
                    <div className="mqd-stat-icon blue">📎</div>
                    <div>
                        <span>Pièces jointes</span>
                        <strong>{attachments.length}</strong>
                    </div>
                </div>

                <div className="mqd-stat-card">
                    <div className="mqd-stat-icon purple">💰</div>
                    <div>
                        <span>Montant du devis</span>
                        <strong>
                            {formatAmount(
                                quote.total_amount,
                                quote.currency
                            )}
                        </strong>
                    </div>
                </div>
            </div>

            {/* Main information */}
            <div className="mqd-main-grid">

                <section className="mqd-card">
                    <div className="mqd-card-header">
                        <div>
                            <span className="mqd-section-icon">📋</span>
                            <h2>Informations du devis</h2>
                        </div>
                    </div>

                    <div className="mqd-information-grid">
                        <div className="mqd-info-item">
                            <span>Référence du devis</span>
                            <strong>
                                {quote.quote_number || `DEV-${quote.quote_id}`}
                            </strong>
                        </div>

                        <div className="mqd-info-item">
                            <span>Date du devis</span>
                            <strong>{formatDate(quote.quote_date)}</strong>
                        </div>

                        <div className="mqd-info-item">
                            <span>Date de réception</span>
                            <strong>{formatDate(quote.received_at)}</strong>
                        </div>

                        <div className="mqd-info-item">
                            <span>Date de validité</span>
                            <strong>{formatDate(quote.valid_until)}</strong>
                        </div>

                        <div className="mqd-info-item">
                            <span>Montant total</span>
                            <strong className="mqd-highlight">
                                {formatAmount(
                                    quote.total_amount,
                                    quote.currency
                                )}
                            </strong>
                        </div>

                        <div className="mqd-info-item">
                            <span>Devise</span>
                            <strong>{quote.currency || "TND"}</strong>
                        </div>
                    </div>

                    {quote.quote_notes && (
                        <div className="mqd-notes">
                            <span>Notes du fournisseur</span>
                            <p>{quote.quote_notes}</p>
                        </div>
                    )}
                </section>

                <section className="mqd-card">
                    <div className="mqd-card-header">
                        <div>
                            <span className="mqd-section-icon">🏢</span>
                            <h2>Informations fournisseur</h2>
                        </div>
                    </div>

                    <div className="mqd-supplier-profile">
                        <div className="mqd-supplier-avatar">
                            {(quote.supplier_name || "F").charAt(0).toUpperCase()}
                        </div>

                        <div>
                            <h3>{quote.supplier_name || "Fournisseur inconnu"}</h3>
                            <span>Fournisseur</span>
                        </div>
                    </div>

                    <div className="mqd-info-item mqd-supplier-email">
                        <span>Adresse e-mail</span>
                        <strong>
                            {quote.supplier_email || "Non renseignée"}
                        </strong>
                    </div>

                    <div className="mqd-info-item">
                        <span>Statut de réponse</span>
                        <strong>
                            {getStatusLabel(quote.response_status)}
                        </strong>
                    </div>
                </section>
            </div>

            {/* Request information */}
            <section className="mqd-card mqd-request-card">
                <div className="mqd-card-header">
                    <div>
                        <span className="mqd-section-icon">📝</span>
                        <h2>Demande associée</h2>
                    </div>
                </div>

                <div className="mqd-information-grid">
                    <div className="mqd-info-item">
                        <span>Référence de la demande</span>
                        <strong>{quote.request_number || "—"}</strong>
                    </div>

                    <div className="mqd-info-item">
                        <span>Intitulé</span>
                        <strong>{quote.request_title || "—"}</strong>
                    </div>

                    <div className="mqd-info-item">
                        <span>Statut de la demande</span>
                        <strong>
                            {getStatusLabel(quote.request_status)}
                        </strong>
                    </div>

                    <div className="mqd-info-item">
                        <span>Référence consultation</span>
                        <strong>{quote.consultation_number || "—"}</strong>
                    </div>

                    <div className="mqd-info-item">
                        <span>Statut consultation</span>
                        <strong>
                            {getStatusLabel(quote.consultation_status)}
                        </strong>
                    </div>
                </div>
            </section>

            {/* Extracted items */}
            <section className="mqd-card">
                <div className="mqd-card-header mqd-items-header">
                    <div>
                        <span className="mqd-section-icon">📦</span>
                        <div>
                            <h2>Articles extraits du devis</h2>
                            <p>
                                Sélectionnez les articles à retenir et indiquez
                                les quantités souhaitées.
                            </p>
                        </div>
                    </div>

                    <span className="mqd-selection-counter">
                        {selectedCount} sélectionné(s)
                    </span>
                </div>

                {extractedItems.length === 0 ? (
                    <div className="mqd-empty-state">
                        <span>📦</span>
                        <h3>Aucun article extrait</h3>
                        <p>
                            Aucun article extrait n'est disponible pour ce devis.
                        </p>
                    </div>
                ) : (
                    <>
                        <div className="mqd-table-wrapper">
                            <table className="mqd-table">
                                <thead>
                                    <tr>
                                        <th>Sélection</th>
                                        <th>Article / Désignation</th>
                                        <th>Référence fournisseur</th>
                                        <th>Quantité proposée</th>
                                        <th>Prix unitaire TTC</th>
                                        <th>Total TTC</th>
                                        <th>État</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {extractedItems.map((item) => {
                                        const id = item.extracted_item_id;
                                        const selection = selectedItems[id];
                                        const selected = Boolean(selection?.selected);
                                        const locked = isItemLocked(item);

                                        const unitPrice = Number(
                                            item.unit_price_ttc ??
                                            item.unit_price_ht ??
                                            0
                                        );

                                        const quantity = Number(
                                            item.quantity || 0
                                        );

                                        return (
                                            <tr
                                                key={id}
                                                className={selected ? "selected-row" : ""}
                                            >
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

                                                <td>
                                                    <div className="mqd-item-name">
                                                        <strong>
                                                            {item.designation || "Article sans désignation"}
                                                        </strong>

                                                        {item.request_item_id && (
                                                            <small>
                                                                Article lié à la demande
                                                            </small>
                                                        )}
                                                    </div>
                                                </td>

                                                <td>
                                                    {item.supplier_reference || "—"}
                                                </td>

                                                <td>
                                                    {quantity || "—"}
                                                </td>

                                                <td>
                                                    {formatAmount(
                                                        unitPrice,
                                                        quote.currency
                                                    )}
                                                </td>

                                                <td className="mqd-price-cell">
                                                    {formatAmount(
                                                        item.line_total_ttc ??
                                                        item.line_total_ht ??
                                                        unitPrice * quantity,
                                                        quote.currency
                                                    )}
                                                </td>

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
                                                                value={selection.quantity}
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

                        <div className="mqd-selection-summary">
                            <div>
                                <span>Articles sélectionnés</span>
                                <strong>{selectedCount}</strong>
                            </div>

                            <div>
                                <span>Estimation de la sélection</span>
                                <strong>
                                    {formatAmount(
                                        selectedTotal,
                                        quote.currency
                                    )}
                                </strong>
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

            {/* Official quote items */}
            {officialItems.length > 0 && (
                <section className="mqd-card">
                    <div className="mqd-card-header">
                        <div>
                            <span className="mqd-section-icon">📑</span>
                            <div>
                                <h2>Articles enregistrés du devis</h2>
                                <p>
                                    Détail des lignes officielles enregistrées.
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="mqd-table-wrapper">
                        <table className="mqd-table">
                            <thead>
                                <tr>
                                    <th>Désignation</th>
                                    <th>Catégorie / Ressource</th>
                                    <th>Quantité demandée</th>
                                    <th>Quantité proposée</th>
                                    <th>Prix unitaire</th>
                                    <th>Total</th>
                                </tr>
                            </thead>

                            <tbody>
                                {officialItems.map((item) => (
                                    <tr key={item.quote_item_id}>
                                        <td>
                                            <strong>
                                                {item.resource_name ||
                                                    item.designation ||
                                                    "Article"}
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
                                                quote.currency
                                            )}
                                        </td>

                                        <td className="mqd-price-cell">
                                            {formatAmount(
                                                item.total_price,
                                                quote.currency
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>
            )}

            {/* Attachments */}
            <section className="mqd-card">
                <div className="mqd-card-header">
                    <div>
                        <span className="mqd-section-icon">📎</span>
                        <div>
                            <h2>Pièces jointes</h2>
                            <p>
                                Documents associés au devis et fichiers originaux.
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
                        <p>Aucun document n'est associé à ce devis.</p>
                    </div>
                ) : (
                    <div className="mqd-attachments-list">
                        {attachments.map((attachment) => (
                            <div
                                className="mqd-attachment-item"
                                key={attachment.id}
                            >
                                <div className="mqd-file-icon">PDF</div>

                                <div className="mqd-file-information">
                                    <strong>
                                        {attachment.original_filename ||
                                            "Document sans nom"}
                                    </strong>

                                    <span>
                                        {formatFileSize(attachment.size_bytes)}
                                        {" · "}
                                        {formatDate(attachment.created_at)}
                                    </span>
                                </div>

                                <button
                                    type="button"
                                    className="mqd-download-button"
                                    onClick={() =>
                                        handleDownloadAttachment(attachment)
                                    }
                                    disabled={downloadingId === attachment.id}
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

            {/* Footer */}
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
