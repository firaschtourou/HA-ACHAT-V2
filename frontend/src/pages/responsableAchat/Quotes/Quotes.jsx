
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import responsableAchatService from "../../../services/api/responsableAchat/responsableAchatService";
import "./Quotes.css";

import {
    Search,
    RefreshCw,
    FileText,
    Upload,
    Eye,
    ChevronRight,
    Building2,
    CalendarDays,
    Users,
    CheckCircle2,
    Clock,
    AlertCircle,
    X,
    Loader2,
    FileUp,
    BrainCircuit,
    ArrowUpRight,
    Inbox,
} from "lucide-react";

const formatDate = (value) => {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "—";

    return new Intl.DateTimeFormat("fr-FR", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    }).format(date);
};

const formatNumber = (value) =>
    new Intl.NumberFormat("fr-FR", {
        maximumFractionDigits: 2,
    }).format(Number(value) || 0);

const getErrorMessage = (error) =>
    error?.response?.data?.message ||
    error?.message ||
    "Une erreur est survenue.";

const statusLabels = {
    EN_ATTENTE: "En attente",
    EN_COURS: "En cours",
    TERMINEE: "Terminée",
    ANNULEE: "Annulée",
    RECU: "Reçu",
    REÇU: "Reçu",
    EXTRACTED: "Extrait",
    NEEDS_REVIEW: "À vérifier",
    PROCESSING: "Traitement IA",
    FAILED: "Échec IA",
    CONFIRMED: "Confirmé",
};

const statusClasses = {
    EN_ATTENTE: "pending",
    EN_COURS: "progress",
    TERMINEE: "success",
    ANNULEE: "danger",
    RECU: "success",
    EXTRACTED: "success",
    NEEDS_REVIEW: "warning",
    PROCESSING: "processing",
    FAILED: "danger",
    CONFIRMED: "success",
};

const Quote = () => {
    const navigate = useNavigate();
    const fileInputRef = useRef(null);

    const [consultations, setConsultations] = useState([]);
    const [quotes, setQuotes] = useState([]);

    const [selectedConsultation, setSelectedConsultation] = useState(null);
    const [selectedSupplier, setSelectedSupplier] = useState(null);

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("TOUS");

    const [loading, setLoading] = useState(true);
    const [quotesLoading, setQuotesLoading] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [refreshing, setRefreshing] = useState(false);

    const [uploadFiles, setUploadFiles] = useState([]);
    const [uploadError, setUploadError] = useState("");
    const [uploadResult, setUploadResult] = useState(null);

    const [feedback, setFeedback] = useState({
        type: "",
        message: "",
    });

    // =========================================
    // CHARGEMENT DES CONSULTATIONS
    // =========================================

    const loadConsultations = useCallback(async (showRefresh = false) => {
        try {
            if (showRefresh) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            const response =
                await responsableAchatService.getConsultations();

            const data = Array.isArray(response?.data)
                ? response.data
                : Array.isArray(response)
                    ? response
                    : [];

            setConsultations(data);
        } catch (error) {
            setFeedback({
                type: "error",
                message: getErrorMessage(error),
            });
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        loadConsultations();
    }, [loadConsultations]);

    // =========================================
    // CONSULTATIONS FILTRÉES
    // =========================================

    const filteredConsultations = useMemo(() => {
        const normalizedSearch = search.trim().toLowerCase();

        return consultations.filter((consultation) => {
            const matchesSearch =
                !normalizedSearch ||
                [
                    consultation.consultation_number,
                    consultation.request_number,
                    consultation.request_title,
                ].some((value) =>
                    String(value || "")
                        .toLowerCase()
                        .includes(normalizedSearch)
                );

            const matchesStatus =
                statusFilter === "TOUS" ||
                consultation.status === statusFilter;

            return matchesSearch && matchesStatus;
        });
    }, [consultations, search, statusFilter]);

    // =========================================
    // OUVRIR UNE CONSULTATION
    // =========================================

    const openConsultation = async (consultation) => {
        setSelectedConsultation(consultation);
        setSelectedSupplier(null);
        setQuotes([]);
        setUploadResult(null);
        setUploadFiles([]);
        setUploadError("");
        setQuotesLoading(true);

        try {
            const [detailsResponse, quotesResponse] = await Promise.all([
                responsableAchatService.getConsultationDetails(
                    consultation.id
                ),
                responsableAchatService.getQuotes(
                    consultation.id
                ),
            ]);

            const details = detailsResponse?.data ?? detailsResponse;
            const quotesData = Array.isArray(quotesResponse?.data)
                ? quotesResponse.data
                : Array.isArray(quotesResponse)
                    ? quotesResponse
                    : [];

            setSelectedConsultation(details);
            setQuotes(quotesData);
        } catch (error) {
            setFeedback({
                type: "error",
                message: getErrorMessage(error),
            });
        } finally {
            setQuotesLoading(false);
        }
    };

    // =========================================
    // FOURNISSEURS SANS DEVIS
    // =========================================

    const getSupplierQuote = (supplier) => {
        return quotes.find(
            (quote) =>
                Number(quote.consultation_supplier_id) ===
                Number(supplier.consultation_supplier_id)
        );
    };

    // =========================================
    // SÉLECTION DES FICHIERS
    // =========================================

    const handleFilesChange = (event) => {
        const files = Array.from(event.target.files || []);

        setUploadError("");
        setUploadResult(null);

        if (files.length > 10) {
            setUploadError(
                "Vous pouvez sélectionner au maximum 10 fichiers."
            );
            setUploadFiles([]);
            event.target.value = "";
            return;
        }

        const allowedTypes = [
            "application/pdf",
            "image/jpeg",
            "image/png",
            "image/webp",
        ];

        const invalidFile = files.find(
            (file) => !allowedTypes.includes(file.type)
        );

        if (invalidFile) {
            setUploadError(
                `Le fichier "${invalidFile.name}" n'est pas accepté. Formats autorisés : PDF, JPG, PNG et WEBP.`
            );
            setUploadFiles([]);
            event.target.value = "";
            return;
        }

        setUploadFiles(files);
    };

    // =========================================
    // ENVOI DU DEVIS ET TRAITEMENT IA
    // =========================================

    const handleUpload = async () => {
        if (!selectedConsultation || !selectedSupplier) return;

        if (uploadFiles.length === 0) {
            setUploadError("Veuillez sélectionner au moins un fichier.");
            return;
        }

        try {
            setUploading(true);
            setUploadError("");
            setUploadResult(null);

            const response =
                await responsableAchatService.receiveSupplierQuote(
                    selectedConsultation.id,
                    selectedSupplier.consultation_supplier_id,
                    uploadFiles
                );

            const result = response?.data ?? response;

            setUploadResult(result);
            setUploadFiles([]);

            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }

            const quotesResponse =
                await responsableAchatService.getQuotes(
                    selectedConsultation.id
                );

            const quotesData = Array.isArray(quotesResponse?.data)
                ? quotesResponse.data
                : Array.isArray(quotesResponse)
                    ? quotesResponse
                    : [];

            setQuotes(quotesData);

            await loadConsultations(true);
        } catch (error) {
            setUploadError(getErrorMessage(error));
        } finally {
            setUploading(false);
        }
    };

    // =========================================
    // FERMETURE DES MODALES
    // =========================================

    const closeConsultation = () => {
        if (uploading) return;

        setSelectedConsultation(null);
        setSelectedSupplier(null);
        setQuotes([]);
        setUploadFiles([]);
        setUploadResult(null);
        setUploadError("");
    };

    const closeUpload = () => {
        if (uploading) return;

        setSelectedSupplier(null);
        setUploadFiles([]);
        setUploadResult(null);
        setUploadError("");
    };

    // =========================================
    // NAVIGATION VERS LES EXTRACTIONS
    // =========================================

    const openQuoteExtractions = (quote) => {
        navigate(
            `/purchase/quotes/${quote.id}/extractions`,
            {
                state: {
                    quote,
                    consultation: selectedConsultation,
                },
            }
        );
    };

    // =========================================
    // STATISTIQUES
    // =========================================

    const statistics = useMemo(() => {
        return {
            total: consultations.length,
            suppliers: consultations.reduce(
                (sum, item) => sum + Number(item.supplier_count || 0),
                0
            ),
            quotes: consultations.reduce(
                (sum, item) => sum + Number(item.quote_count || 0),
                0
            ),
            pending: consultations.filter(
                (item) => item.status === "EN_ATTENTE"
            ).length,
        };
    }, [consultations]);

    // =========================================
    // RENDU
    // =========================================

    return (
        <div className="quote-page">

            {/* HEADER */}
            <div className="quote-page-header">
                <div>
                    <span className="quote-eyebrow">
                        ESPACE RESPONSABLE ACHAT
                    </span>

                    <h1>Gestion des devis</h1>

                    <p>
                        Suivez les consultations, réceptionnez les devis
                        fournisseurs et vérifiez les extractions IA.
                    </p>
                </div>

                <button
                    type="button"
                    className="quote-refresh-button"
                    onClick={() => loadConsultations(true)}
                    disabled={refreshing || loading}
                >
                    <RefreshCw
                        size={17}
                        className={refreshing ? "is-spinning" : ""}
                    />
                    Actualiser
                </button>
            </div>

            {/* FEEDBACK */}
            {feedback.message && (
                <div className={`quote-feedback ${feedback.type}`}>
                    <AlertCircle size={18} />

                    <span>{feedback.message}</span>

                    <button
                        type="button"
                        onClick={() =>
                            setFeedback({ type: "", message: "" })
                        }
                    >
                        <X size={16} />
                    </button>
                </div>
            )}

            {/* STATISTIQUES */}
            <div className="quote-statistics">

                <div className="quote-stat-card">
                    <div className="quote-stat-icon orange">
                        <FileText size={21} />
                    </div>

                    <div>
                        <span>Consultations</span>
                        <strong>{statistics.total}</strong>
                    </div>
                </div>

                <div className="quote-stat-card">
                    <div className="quote-stat-icon blue">
                        <Users size={21} />
                    </div>

                    <div>
                        <span>Fournisseurs associés</span>
                        <strong>{statistics.suppliers}</strong>
                    </div>
                </div>

                <div className="quote-stat-card">
                    <div className="quote-stat-icon green">
                        <FileUp size={21} />
                    </div>

                    <div>
                        <span>Devis reçus</span>
                        <strong>{statistics.quotes}</strong>
                    </div>
                </div>

                <div className="quote-stat-card">
                    <div className="quote-stat-icon purple">
                        <Clock size={21} />
                    </div>

                    <div>
                        <span>En attente</span>
                        <strong>{statistics.pending}</strong>
                    </div>
                </div>

            </div>

            {/* LISTE DES CONSULTATIONS */}
            <section className="quote-content-card">

                <div className="quote-content-header">
                    <div>
                        <h2>Consultations fournisseurs</h2>
                        <p>
                            Sélectionnez une consultation pour gérer les devis reçus.
                        </p>
                    </div>

                    <span className="quote-count">
                        {filteredConsultations.length} consultation(s)
                    </span>
                </div>

                {/* FILTRES */}
                <div className="quote-toolbar">

                    <div className="quote-search">
                        <Search size={18} />

                        <input
                            type="text"
                            placeholder="Rechercher une consultation..."
                            value={search}
                            onChange={(event) =>
                                setSearch(event.target.value)
                            }
                        />
                    </div>

                    <select
                        value={statusFilter}
                        onChange={(event) =>
                            setStatusFilter(event.target.value)
                        }
                    >
                        <option value="TOUS">Tous les statuts</option>
                        <option value="EN_ATTENTE">En attente</option>
                        <option value="EN_COURS">En cours</option>
                        <option value="TERMINEE">Terminée</option>
                        <option value="ANNULEE">Annulée</option>
                    </select>

                </div>

                {/* CONTENU */}
                {loading ? (
                    <div className="quote-loading">
                        <Loader2 size={30} className="is-spinning" />
                        <span>Chargement des consultations...</span>
                    </div>
                ) : filteredConsultations.length === 0 ? (
                    <div className="quote-empty">
                        <div className="quote-empty-icon">
                            <Inbox size={32} />
                        </div>

                        <h3>Aucune consultation trouvée</h3>

                        <p>
                            Aucune consultation ne correspond à votre recherche.
                        </p>
                    </div>
                ) : (
                    <div className="quote-table-wrapper">
                        <table className="quote-table">
                            <thead>
                                <tr>
                                    <th>Consultation</th>
                                    <th>Demande associée</th>
                                    <th>Fournisseurs</th>
                                    <th>Devis reçus</th>
                                    <th>Date de création</th>
                                    <th>Statut</th>
                                    <th>Action</th>
                                </tr>
                            </thead>

                            <tbody>
                                {filteredConsultations.map((consultation) => (
                                    <tr key={consultation.id}>
                                        <td>
                                            <div className="quote-reference">
                                                <strong>
                                                    {consultation.consultation_number || `CONS-${consultation.id}`}
                                                </strong>

                                                <span>
                                                    ID #{consultation.id}
                                                </span>
                                            </div>
                                        </td>

                                        <td>
                                            <div className="quote-request-cell">
                                                <strong>
                                                    {consultation.request_number || "—"}
                                                </strong>

                                                <span>
                                                    {consultation.request_title || "Demande sans titre"}
                                                </span>
                                            </div>
                                        </td>

                                        <td>
                                            <span className="quote-table-number">
                                                <Users size={15} />
                                                {Number(consultation.supplier_count || 0)}
                                            </span>
                                        </td>

                                        <td>
                                            <span className="quote-table-number received">
                                                <FileText size={15} />
                                                {Number(consultation.quote_count || 0)}
                                            </span>
                                        </td>

                                        <td>
                                            <span className="quote-date">
                                                <CalendarDays size={15} />
                                                {formatDate(consultation.created_at)}
                                            </span>
                                        </td>

                                        <td>
                                            <span className={`quote-status ${statusClasses[consultation.status] || "neutral"}`}>
                                                {statusLabels[consultation.status] || consultation.status || "Inconnu"}
                                            </span>
                                        </td>

                                        <td>
                                            <button
                                                type="button"
                                                className="quote-action-button"
                                                onClick={() =>
                                                    openConsultation(consultation)
                                                }
                                            >
                                                Gérer
                                                <ChevronRight size={16} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

            </section>

            {/* MODALE DÉTAIL CONSULTATION */}
            {selectedConsultation && (
                <div
                    className="quote-modal-overlay"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            closeConsultation();
                        }
                    }}
                >
                    <div className="quote-modal quote-consultation-modal">

                        <div className="quote-modal-header">
                            <div>
                                <span className="quote-eyebrow">
                                    GESTION DES FOURNISSEURS
                                </span>

                                <h2>
                                    {selectedConsultation.consultation_number}
                                </h2>

                                <p>
                                    {selectedConsultation.request_title || "Consultation fournisseurs"}
                                </p>
                            </div>

                            <button
                                type="button"
                                className="quote-modal-close"
                                onClick={closeConsultation}
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <div className="quote-modal-body">

                            <div className="quote-consultation-summary">
                                <div>
                                    <Building2 size={18} />
                                    <span>
                                        Demande : <strong>{selectedConsultation.request_number || "—"}</strong>
                                    </span>
                                </div>

                                <div>
                                    <Users size={18} />
                                    <span>
                                        {selectedConsultation.suppliers?.length || 0} fournisseur(s)
                                    </span>
                                </div>

                                <div>
                                    <FileText size={18} />
                                    <span>
                                        {quotes.length} devis reçu(s)
                                    </span>
                                </div>
                            </div>

                            <div className="quote-section-heading">
                                <div>
                                    <h3>Fournisseurs consultés</h3>
                                    <p>
                                        Consultez les réponses et réceptionnez les documents.
                                    </p>
                                </div>
                            </div>

                            {quotesLoading ? (
                                <div className="quote-loading">
                                    <Loader2 size={26} className="is-spinning" />
                                    <span>Chargement des fournisseurs...</span>
                                </div>
                            ) : (
                                <div className="quote-supplier-list">
                                    {(selectedConsultation.suppliers || []).map((supplier) => {
                                        const supplierQuote = getSupplierQuote(supplier);

                                        return (
                                            <div
                                                className="quote-supplier-card"
                                                key={supplier.consultation_supplier_id}
                                            >
                                                <div className="quote-supplier-main">
                                                    <div className="quote-supplier-avatar">
                                                        <Building2 size={21} />
                                                    </div>

                                                    <div className="quote-supplier-info">
                                                        <strong>
                                                            {supplier.supplier_name || "Fournisseur"}
                                                        </strong>

                                                        <span>
                                                            {supplier.supplier_email || supplier.email_to || "Email non renseigné"}
                                                        </span>

                                                        <small>
                                                            Réponse : {statusLabels[supplier.response_status] || supplier.response_status || "En attente"}
                                                        </small>
                                                    </div>
                                                </div>

                                                <div className="quote-supplier-actions">
                                                    {supplierQuote ? (
                                                        <>
                                                            <span className="quote-status success">
                                                                <CheckCircle2 size={14} />
                                                                Devis reçu
                                                            </span>

                                                            <button
                                                                type="button"
                                                                className="quote-secondary-button"
                                                                onClick={() =>
                                                                    openQuoteExtractions(supplierQuote)
                                                                }
                                                            >
                                                                <Eye size={16} />
                                                                Examiner
                                                            </button>
                                                        </>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            className="quote-primary-button"
                                                            onClick={() => {
                                                                setSelectedSupplier(supplier);
                                                                setUploadFiles([]);
                                                                setUploadError("");
                                                                setUploadResult(null);
                                                            }}
                                                        >
                                                            <Upload size={16} />
                                                            Réceptionner un devis
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}

                                    {(selectedConsultation.suppliers || []).length === 0 && (
                                        <div className="quote-empty compact">
                                            Aucun fournisseur associé à cette consultation.
                                        </div>
                                    )}
                                </div>
                            )}

                        </div>
                    </div>
                </div>
            )}

            {/* MODALE RÉCEPTION DU DEVIS */}
            {selectedSupplier && (
                <div
                    className="quote-modal-overlay quote-upload-overlay"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            closeUpload();
                        }
                    }}
                >
                    <div className="quote-modal quote-upload-modal">

                        <div className="quote-modal-header">
                            <div>
                                <span className="quote-eyebrow">
                                    RÉCEPTION D'UN DEVIS
                                </span>

                                <h2>
                                    {selectedSupplier.supplier_name || "Fournisseur"}
                                </h2>

                                <p>
                                    {selectedSupplier.supplier_email || selectedSupplier.email_to}
                                </p>
                            </div>

                            <button
                                type="button"
                                className="quote-modal-close"
                                onClick={closeUpload}
                                disabled={uploading}
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <div className="quote-modal-body">

                            {!uploadResult ? (
                                <>
                                    <div className="quote-upload-information">
                                        <BrainCircuit size={20} />

                                        <div>
                                            <strong>Extraction automatique par IA</strong>
                                            <p>
                                                Après le dépôt, les documents seront analysés automatiquement.
                                                Les informations extraites devront être vérifiées avant confirmation.
                                            </p>
                                        </div>
                                    </div>

                                    <div
                                        className="quote-dropzone"
                                        onClick={() => fileInputRef.current?.click()}
                                        onDragOver={(event) => event.preventDefault()}
                                        onDrop={(event) => {
                                            event.preventDefault();

                                            const files = Array.from(
                                                event.dataTransfer.files || []
                                            );

                                            if (files.length > 10) {
                                                setUploadError(
                                                    "Vous pouvez sélectionner au maximum 10 fichiers."
                                                );
                                                return;
                                            }

                                            const allowedTypes = [
                                                "application/pdf",
                                                "image/jpeg",
                                                "image/png",
                                                "image/webp",
                                            ];

                                            if (files.some((file) => !allowedTypes.includes(file.type))) {
                                                setUploadError(
                                                    "Formats autorisés : PDF, JPG, PNG et WEBP."
                                                );
                                                return;
                                            }

                                            setUploadError("");
                                            setUploadFiles(files);
                                        }}
                                    >
                                        <div className="quote-dropzone-icon">
                                            <FileUp size={30} />
                                        </div>

                                        <strong>
                                            Glissez vos documents ici
                                        </strong>

                                        <span>
                                            ou cliquez pour parcourir vos fichiers
                                        </span>

                                        <small>
                                            PDF, JPG, PNG, WEBP — Maximum 10 fichiers
                                        </small>

                                        <input
                                            ref={fileInputRef}
                                            type="file"
                                            accept=".pdf,.jpg,.jpeg,.png,.webp"
                                            multiple
                                            hidden
                                            onChange={handleFilesChange}
                                        />
                                    </div>

                                    {uploadFiles.length > 0 && (
                                        <div className="quote-selected-files">
                                            <div className="quote-files-heading">
                                                <strong>
                                                    Fichiers sélectionnés
                                                </strong>

                                                <span>
                                                    {uploadFiles.length}/10
                                                </span>
                                            </div>

                                            {uploadFiles.map((file, index) => (
                                                <div
                                                    className="quote-file-row"
                                                    key={`${file.name}-${index}`}
                                                >
                                                    <FileText size={17} />

                                                    <div>
                                                        <strong>{file.name}</strong>
                                                        <small>
                                                            {formatNumber(file.size / 1024)} Ko
                                                        </small>
                                                    </div>

                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setUploadFiles((current) =>
                                                                current.filter((_, i) => i !== index)
                                                            )
                                                        }
                                                    >
                                                        <X size={16} />
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    {uploadError && (
                                        <div className="quote-upload-error">
                                            <AlertCircle size={17} />
                                            {uploadError}
                                        </div>
                                    )}

                                    <div className="quote-upload-footer">
                                        <button
                                            type="button"
                                            className="quote-secondary-button"
                                            onClick={closeUpload}
                                            disabled={uploading}
                                        >
                                            Annuler
                                        </button>

                                        <button
                                            type="button"
                                            className="quote-primary-button"
                                            onClick={handleUpload}
                                            disabled={uploading || uploadFiles.length === 0}
                                        >
                                            {uploading ? (
                                                <>
                                                    <Loader2 size={17} className="is-spinning" />
                                                    Traitement en cours...
                                                </>
                                            ) : (
                                                <>
                                                    <Upload size={17} />
                                                    Envoyer et analyser
                                                </>
                                            )}
                                        </button>
                                    </div>
                                </>
                            ) : (
                                <div className="quote-upload-result">

                                    <div className="quote-result-success">
                                        <CheckCircle2 size={32} />
                                        <h3>Documents réceptionnés</h3>
                                        <p>
                                            Les fichiers ont été enregistrés.
                                            Voici le résultat du traitement IA.
                                        </p>
                                    </div>

                                    {uploadResult.aiSummary && (
                                        <div className="quote-ai-summary">
                                            <div>
                                                <strong>
                                                    {uploadResult.aiSummary.total}
                                                </strong>
                                                <span>Documents analysés</span>
                                            </div>

                                            <div>
                                                <strong>
                                                    {uploadResult.aiSummary.extracted}
                                                </strong>
                                                <span>Extractions disponibles</span>
                                            </div>

                                            <div>
                                                <strong>
                                                    {uploadResult.aiSummary.requiresReview}
                                                </strong>
                                                <span>À vérifier</span>
                                            </div>

                                            <div>
                                                <strong>
                                                    {uploadResult.aiSummary.failed}
                                                </strong>
                                                <span>Échecs IA</span>
                                            </div>
                                        </div>
                                    )}

                                    <div className="quote-ai-results">
                                        {(uploadResult.aiExtractions || []).map((item, index) => (
                                            <div
                                                className="quote-ai-result-row"
                                                key={item.extractionId || index}
                                            >
                                                <div>
                                                    <BrainCircuit size={18} />

                                                    <div>
                                                        <strong>
                                                            Document {index + 1}
                                                        </strong>

                                                        <small>
                                                            {item.itemsCount || 0} article(s) extrait(s)
                                                        </small>
                                                    </div>
                                                </div>

                                                <span className={`quote-status ${statusClasses[item.status] || "neutral"}`}>
                                                    {statusLabels[item.status] || item.status}
                                                </span>
                                            </div>
                                        ))}
                                    </div>

                                    <div className="quote-upload-footer">
                                        <button
                                            type="button"
                                            className="quote-secondary-button"
                                            onClick={() => {
                                                setUploadResult(null);
                                                setSelectedSupplier(null);
                                            }}
                                        >
                                            Fermer
                                        </button>

                                        <button
                                            type="button"
                                            className="quote-primary-button"
                                            onClick={() => {
                                                const quote = uploadResult.quote;

                                                if (quote?.id) {
                                                    openQuoteExtractions(quote);
                                                } else {
                                                    setUploadResult(null);
                                                    setSelectedSupplier(null);
                                                }
                                            }}
                                        >
                                            Examiner les extractions
                                            <ArrowUpRight size={16} />
                                        </button>
                                    </div>

                                </div>
                            )}

                        </div>
                    </div>
                </div>
            )}

        </div>
    );
};

export default Quote;
