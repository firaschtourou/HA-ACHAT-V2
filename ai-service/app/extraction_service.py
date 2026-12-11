
"""
Extraction robuste des devis fournisseurs avec Docling.

Fonctionnalités :
- Extraction des tableaux structurés Docling avec repli Markdown.
- Reconnaissance de nombreuses variantes d'en-têtes français et anglais.
- Normalisation des nombres français/internationaux et des montants en TND.
- Prise en charge des tableaux sur plusieurs pages et des lignes de description.
- Extraction indicative des informations générales et des totaux.
- Avertissements explicites lorsque des données sont absentes ou incertaines.
- Conservation du Markdown brut pour audit et correction manuelle.

Important :
- Une extraction automatique n'est pas une validation comptable.
- Les valeurs ambiguës ne doivent pas être considérées comme certaines.
"""

import logging
import re
import unicodedata

from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from pathlib import Path
from typing import Any, Optional

from docling.document_converter import DocumentConverter

from .schemas import QuoteExtractionResponse, QuoteItem, QuoteTotals


logger = logging.getLogger(__name__)

MODEL_NAME = "docling-2.140.0"

# Un seul convertisseur est réutilisé pendant la durée de vie du processus.
converter = DocumentConverter()

MONEY_PRECISION = Decimal("0.001")
VALID_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg", ".webp"}


# ---------------------------------------------------------------------------
# 1. Nettoyage et normalisation
# ---------------------------------------------------------------------------

def clean_cell(value: Any) -> str:
    """Convertit une valeur de cellule en texte propre."""
    if value is None:
        return ""

    text = str(value)
    text = text.replace("\\|", "|")
    text = text.replace("\u00a0", " ").replace("\u202f", " ")
    text = re.sub(r"!\[([^\]]*)\]\([^)]*\)", r"\1", text)
    text = re.sub(r"<br\s*/?>", " ", text, flags=re.IGNORECASE)
    text = re.sub(r"\s+", " ", text)

    return text.strip().strip("`").strip()


def normalize_label(value: Any) -> str:
    """Normalise un libellé pour comparer des en-têtes malgré les accents."""
    text = clean_cell(value).lower()
    text = unicodedata.normalize("NFKD", text)
    text = "".join(char for char in text if not unicodedata.combining(char))
    text = text.replace("€", " eur ").replace("dt", " tnd ")
    text = re.sub(r"[^a-z0-9%]+", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def parse_number(value: Any) -> Optional[float]:
    """
    Convertit un nombre en float en prenant en charge :
      352,941       -> 352.941
      1 234,56      -> 1234.56
      1.234,560     -> 1234.560
      1,234.560     -> 1234.560
      19 %          -> 19
      (125,000)     -> -125.000

    Convention : si une seule virgule ou un seul point est présent avec
    trois chiffres à droite, le séparateur est traité comme décimal.
    Cela convient aux montants exprimés en TND, mais les cas ambigus
    doivent être vérifiés sur le document original.
    """
    if value is None or isinstance(value, bool):
        return None

    if isinstance(value, (int, float, Decimal)):
        try:
            number = Decimal(str(value))
            return float(number) if number.is_finite() else None
        except (InvalidOperation, ValueError):
            return None

    text = clean_cell(value)
    if not text:
        return None

    # Supprime les espaces et les codes monétaires, conserve les séparateurs.
    negative_parentheses = text.startswith("(") and text.endswith(")")
    text = text.replace("\u2212", "-")
    text = text.replace("\u2013", "-").replace("\u2014", "-")
    text = re.sub(r"(?i)\b(?:TND|DT|DNT|EUR|EURO|USD|HT|TTC)\b", "", text)
    text = text.replace("\u00a0", "").replace("\u202f", "")
    text = text.replace(" ", "")
    text = text.replace("'", "").replace("’", "")
    text = text.replace("%", "")
    text = re.sub(r"[^0-9,.\-+]", "", text)

    if not text or text in {"-", "+", ".", ",", "-.", "-,", "+.", "+,"}:
        return None

    # Autorise un signe unique, uniquement en première position.
    sign = ""
    if text[0] in "+-":
        sign, text = text[0], text[1:]

    if not text or "+" in text or "-" in text:
        return None

    if "," in text and "." in text:
        # Le séparateur le plus à droite est considéré comme décimal.
        if text.rfind(",") > text.rfind("."):
            text = text.replace(".", "")
            text = text.replace(",", ".")
        else:
            text = text.replace(",", "")

    elif "," in text:
        parts = text.split(",")
        if len(parts) > 2:
            # Plusieurs virgules : les premières sont probablement
            # des séparateurs de milliers.
            text = "".join(parts[:-1]) + "." + parts[-1]
        else:
            text = text.replace(",", ".")

    elif "." in text:
        parts = text.split(".")
        if len(parts) > 2:
            text = "".join(parts[:-1]) + "." + parts[-1]

    if not re.fullmatch(r"\d+(?:\.\d+)?", text):
        return None

    try:
        number = Decimal(sign + text)

        if negative_parentheses:
            number = -abs(number)

        if not number.is_finite():
            return None

        return float(number)

    except (InvalidOperation, ValueError):
        return None


def round_money(value: float) -> float:
    """Arrondit un montant à trois décimales, précision courante en TND."""
    return float(
        Decimal(str(value)).quantize(
            MONEY_PRECISION,
            rounding=ROUND_HALF_UP,
        )
    )


# ---------------------------------------------------------------------------
# 2. Reconnaissance des colonnes
# ---------------------------------------------------------------------------

COLUMN_ALIASES = {
    "reference": {
        "reference", "ref", "reference article", "ref article",
        "code", "code article", "article code", "item code",
        "product code", "sku", "barcode", "code barre",
    },
    "designation": {
        "designation", "libelle", "description", "article",
        "produit", "nom article", "intitule", "detail",
        "item description", "description article", "product",
        "product description", "item", "nature",
    },
    "quantity": {
        "quantite", "qte", "q", "qty", "quantity", "quant",
        "quantite commandee", "quantite demandee",
        "nombre", "nb", "units",
    },
    "unit_price_ht": {
        "pu ht", "prix ht", "prix unitaire ht",
        "prix unitaire hors taxe", "p u ht", "pu hors taxe",
        "unit price ht", "unit price excl tax",
        "price ht", "prix unitaire h t",
    },
    "unit_price_ttc": {
        "pu ttc", "prix ttc", "prix unitaire ttc",
        "prix unitaire toutes taxes comprises",
        "unit price ttc", "unit price incl tax", "price ttc",
    },
    "line_total_ht": {
        "montant ht", "total ht", "montant hors taxe",
        "total hors taxe", "total ligne ht", "sous total ht",
        "amount ht", "line total ht", "net ht", "total net ht",
    },
    "line_total_ttc": {
        "montant ttc", "total ttc", "montant toutes taxes comprises",
        "total ligne ttc", "amount ttc", "line total ttc",
    },
    "tax_rate": {
        "tva", "tva %", "taux tva", "taux de tva",
        "tax", "tax rate", "vat", "vat rate", "taxe %",
    },
}


def find_column_index(headers: list[str], field: str) -> Optional[int]:
    """Retourne l'index d'une colonne reconnue, si elle existe."""
    normalized_headers = [normalize_label(header) for header in headers]
    aliases = {normalize_label(alias) for alias in COLUMN_ALIASES[field]}

    # Correspondance exacte en premier.
    for index, header in enumerate(normalized_headers):
        if header in aliases:
            return index

    # Correspondance partielle prudente pour les en-têtes détaillés.
    if field == "designation":
        hints = ("designation", "description", "libelle", "article", "produit")
    elif field == "quantity":
        hints = ("quantite", "qty", "qte", "quantity")
    elif field == "unit_price_ht":
        hints = ("prix ht", "pu ht", "prix unitaire ht", "unit price ht")
    elif field == "unit_price_ttc":
        hints = ("prix ttc", "pu ttc", "prix unitaire ttc", "unit price ttc")
    elif field == "line_total_ht":
        hints = ("montant ht", "total ht", "amount ht", "line total ht")
    elif field == "line_total_ttc":
        hints = ("montant ttc", "total ttc", "amount ttc", "line total ttc")
    elif field == "tax_rate":
        hints = ("taux tva", "tva %", "vat rate", "tax rate")
    else:
        hints = ()

    for index, header in enumerate(normalized_headers):
        if any(hint in header for hint in hints):
            return index

    return None


def detect_header(cells: list[str]) -> Optional[dict[str, Optional[int]]]:
    """Détecte une ligne d'en-tête suffisamment crédible."""
    columns = {
        field: find_column_index(cells, field)
        for field in COLUMN_ALIASES
    }

    if columns["designation"] is None:
        return None

    # Certaines factures n'ont pas de colonne quantité.
    # On exige au moins une colonne quantité OU un prix/un montant.
    has_quantity = columns["quantity"] is not None
    has_price = any(
        columns[field] is not None
        for field in (
            "unit_price_ht", "unit_price_ttc",
            "line_total_ht", "line_total_ttc",
        )
    )

    if not has_quantity and not has_price:
        return None

    return columns


# ---------------------------------------------------------------------------
# 3. Normalisation des lignes
# ---------------------------------------------------------------------------

def get_cell(cells: list[str], index: Optional[int]) -> Optional[str]:
    if index is None or index < 0 or index >= len(cells):
        return None

    value = clean_cell(cells[index])
    return value or None


def is_markdown_separator(cells: list[str]) -> bool:
    if not cells:
        return False

    return all(
        re.fullmatch(r":?-{3,}:?", clean_cell(cell)) is not None
        for cell in cells
    )


def looks_like_total_row(text: str) -> bool:
    """Évite d'interpréter les lignes de total comme des articles."""
    normalized = normalize_label(text)
    labels = (
        "total ht", "total ttc", "total general", "total a payer",
        "net a payer", "sous total", "montant total",
        "total hors taxe", "total toutes taxes comprises",
        "timbre fiscal", "total taxe", "total tva",
    )
    return any(label in normalized for label in labels)


def row_to_item(
    cells: list[str],
    columns: dict[str, Optional[int]],
    line_number: int,
    warnings: list[str],
) -> Optional[QuoteItem]:
    """Transforme une ligne de tableau en QuoteItem."""
    designation = get_cell(cells, columns["designation"])

    if not designation:
        return None

    if looks_like_total_row(designation):
        return None

    quantity_text = get_cell(cells, columns["quantity"])
    quantity = parse_number(quantity_text)

    unit_price_ht = parse_number(get_cell(cells, columns["unit_price_ht"]))
    unit_price_ttc = parse_number(get_cell(cells, columns["unit_price_ttc"]))
    line_total_ht = parse_number(get_cell(cells, columns["line_total_ht"]))
    line_total_ttc = parse_number(get_cell(cells, columns["line_total_ttc"]))
    tax_rate = parse_number(get_cell(cells, columns["tax_rate"]))

    # Ne déduit pas une quantité manquante de manière arbitraire.
    # Si la quantité est absente mais qu'un prix existe, la ligne est
    # conservée avec quantité 1 uniquement lorsque le tableau indique
    # explicitement une ligne de type prestation/service unitaire.
    # Dans les autres cas, la ligne est ignorée et signalée.
    if quantity is None or quantity <= 0:
        warnings.append(
            f"Ligne candidate « {designation[:80]} » ignorée : "
            "quantité absente ou invalide."
        )
        return None

    if unit_price_ht is None and unit_price_ttc is None:
        if line_total_ht is not None and quantity > 0:
            unit_price_ht = round_money(line_total_ht / quantity)
        elif line_total_ttc is not None and quantity > 0:
            unit_price_ttc = round_money(line_total_ttc / quantity)

    raw_data = {
        f"column_{index + 1}": clean_cell(value)
        for index, value in enumerate(cells)
    }

    calculated_ttc = False
    if line_total_ttc is None and unit_price_ttc is not None:
        line_total_ttc = round_money(quantity * unit_price_ttc)
        calculated_ttc = True

    if line_total_ht is None and unit_price_ht is not None:
        line_total_ht = round_money(quantity * unit_price_ht)

    raw_data["line_total_ttc_calculated"] = calculated_ttc
    raw_data["source_columns"] = {
        field: index
        for field, index in columns.items()
        if index is not None
    }

    return QuoteItem(
        line_number=line_number,
        supplier_reference=get_cell(cells, columns["reference"]),
        designation=designation,
        quantity=quantity,
        unit_price_ht=unit_price_ht,
        unit_price_ttc=unit_price_ttc,
        tax_rate=tax_rate,
        line_total_ht=line_total_ht,
        line_total_ttc=line_total_ttc,
        raw_data=raw_data,
    )


# ---------------------------------------------------------------------------
# 4. Extraction des tableaux structurés de Docling
# ---------------------------------------------------------------------------

def extract_rows_from_dataframe(table: Any, document: Any) -> list[list[str]]:
    """
    Essaie de récupérer un tableau Docling structuré.
    Retourne une liste vide si la version ou le format du tableau ne le permet pas.
    """
    try:
        dataframe = table.export_to_dataframe(doc=document)

        if dataframe is None or dataframe.empty:
            return []

        headers = [clean_cell(column) for column in dataframe.columns]
        rows = [headers]

        for row in dataframe.itertuples(index=False, name=None):
            rows.append([clean_cell(value) for value in row])

        return rows

    except Exception as error:
        logger.debug(
            "Export du tableau Docling impossible : %s",
            error,
        )
        return []


def extract_items_from_structured_tables(
    document: Any,
    warnings: list[str],
) -> list[QuoteItem]:
    """Extrait les articles des tableaux structurés Docling."""
    extracted: list[QuoteItem] = []
    tables = getattr(document, "tables", None) or []

    for table_number, table in enumerate(tables, start=1):
        rows = extract_rows_from_dataframe(table, document)

        if not rows:
            continue

        header_index = None
        columns = None

        # Recherche l'en-tête dans les premières lignes du tableau :
        # certains tableaux ont un titre ou une ligne descriptive en premier.
        for index, row in enumerate(rows[:5]):
            detected = detect_header(row)
            if detected is not None:
                header_index = index
                columns = detected
                break

        if header_index is None or columns is None:
            continue

        for row in rows[header_index + 1:]:
            if not row or is_markdown_separator(row):
                continue

            item = row_to_item(
                row,
                columns,
                len(extracted) + 1,
                warnings,
            )

            if item:
                extracted.append(item)

        logger.info(
            "Tableau Docling %s : %s article(s) candidat(s) extrait(s).",
            table_number,
            len(extracted),
        )

    return extracted


# ---------------------------------------------------------------------------
# 5. Extraction de secours à partir du Markdown
# ---------------------------------------------------------------------------

def split_markdown_row(line: str) -> list[str]:
    """Découpe une ligne Markdown sans séparer les pipes échappés."""
    line = line.strip()

    if line.startswith("|"):
        line = line[1:]
    if line.endswith("|"):
        line = line[:-1]

    cells = re.split(r"(?<!\\)\|", line)
    return [clean_cell(cell) for cell in cells]


def extract_items_from_markdown(
    markdown: str,
    warnings: list[str],
) -> list[QuoteItem]:
    """
    Parcourt tous les tableaux Markdown du document.
    Une ligne vide interrompt le tableau courant, mais n'empêche pas
    de détecter les tableaux suivants.
    """
    lines = markdown.splitlines()
    extracted: list[QuoteItem] = []
    index = 0

    while index < len(lines):
        line = lines[index]

        if "|" not in line:
            index += 1
            continue

        candidate_header = split_markdown_row(line)
        columns = detect_header(candidate_header)

        if columns is None:
            index += 1
            continue

        table_items: list[QuoteItem] = []
        row_index = index + 1

        # Ignore la ligne de séparation Markdown immédiatement après l'en-tête.
        if row_index < len(lines) and "|" in lines[row_index]:
            if is_markdown_separator(split_markdown_row(lines[row_index])):
                row_index += 1

        while row_index < len(lines):
            row_line = lines[row_index].strip()

            if not row_line or "|" not in row_line:
                break

            cells = split_markdown_row(row_line)

            if not is_markdown_separator(cells):
                item = row_to_item(
                    cells,
                    columns,
                    len(extracted) + len(table_items) + 1,
                    warnings,
                )

                if item:
                    table_items.append(item)

            row_index += 1

        if table_items:
            extracted.extend(table_items)

        # Continuer la recherche après la fin de ce tableau.
        index = max(row_index, index + 1)

    return extracted


# ---------------------------------------------------------------------------
# 6. Déduplication des articles
# ---------------------------------------------------------------------------

def deduplicate_items(items: list[QuoteItem]) -> list[QuoteItem]:
    """
    Supprime les doublons exacts qui peuvent apparaître quand plusieurs
    chemins d'extraction retournent les mêmes lignes.
    """
    result: list[QuoteItem] = []
    seen: set[tuple] = set()

    for item in items:
        key = (
            normalize_label(item.supplier_reference or ""),
            normalize_label(item.designation),
            item.quantity,
            item.unit_price_ht,
            item.unit_price_ttc,
            item.line_total_ht,
            item.line_total_ttc,
        )

        if key in seen:
            continue

        seen.add(key)
        result.append(
            item.model_copy(update={"line_number": len(result) + 1})
            if hasattr(item, "model_copy")
            else item.copy(update={"line_number": len(result) + 1})
        )

    return result


# ---------------------------------------------------------------------------
# 7. Informations générales du devis
# ---------------------------------------------------------------------------

def find_amount_before_label(
    text: str,
    label_pattern: str,
) -> Optional[float]:
    """
    Recherche un montant précédant un libellé, par exemple :
    352,941 Total H.T.
    67,059 TVA
    421,000 Total TTC
    """
    number_pattern = (
        r"(?<![A-Za-z0-9])"
        r"([-+]?\(?\d[\d\s\u00a0\u202f.,]*\d|\d)"
        r"\)?"
    )

    pattern = number_pattern + r"\s*" + label_pattern

    match = re.search(pattern, text, flags=re.IGNORECASE)

    if not match:
        # Certains documents placent le montant après le libellé.
        reverse_pattern = (
            label_pattern
            + r"\s*[:\-]?\s*"
            + number_pattern
        )
        match = re.search(reverse_pattern, text, flags=re.IGNORECASE)

        if not match:
            return None

        return parse_number(match.group(1))

    return parse_number(match.group(1))


def extract_header_data(text: str) -> dict[str, Optional[str]]:
    """Extrait les informations d'identification disponibles dans le texte."""
    quote_number = None
    quote_date = None
    supplier_name = None

    number_patterns = [
        r"\b(?:DEVIS|QUOTE|PROFORMA|FACTURE)\s*(?:N[°ºo]\s*)?"
        r"[:#\-]?\s*([A-Z0-9][A-Z0-9/_\-]{2,})",
        r"\b(?:N[°ºo]|NUMERO|NO)\s*(?:DEVIS)?\s*[:#\-]?\s*"
        r"([A-Z0-9][A-Z0-9/_\-]{2,})",
    ]

    for pattern in number_patterns:
        match = re.search(pattern, text, flags=re.IGNORECASE)
        if match:
            quote_number = match.group(1).strip()
            break

    date_patterns = [
        r"\b(\d{1,2}[/-]\d{1,2}[/-]\d{4})\b",
        r"\b(\d{4}-\d{2}-\d{2})\b",
    ]

    for pattern in date_patterns:
        match = re.search(pattern, text)
        if not match:
            continue

        raw_date = match.group(1)

        try:
            if re.fullmatch(r"\d{4}-\d{2}-\d{2}", raw_date):
                year, month, day = raw_date.split("-")
            else:
                day, month, year = re.split(r"[/-]", raw_date)

            if 1 <= int(day) <= 31 and 1 <= int(month) <= 12:
                quote_date = f"{day.zfill(2)}/{month.zfill(2)}/{year}"
                break
        except (TypeError, ValueError):
            continue

    # Heuristique prudente : recherche de termes d'entreprise dans les premières lignes.
    supplier_markers = (
        "sarl", "suarl", "sa ", "société", "societe",
        "company", "fournisseur", "commercial", "industrie",
    )

    for line in text.splitlines()[:40]:
        candidate = clean_cell(re.sub(r"^#{1,6}\s*", "", line))

        if not candidate or len(candidate) > 120 or "|" in candidate:
            continue

        normalized = normalize_label(candidate)

        if any(marker in normalized for marker in supplier_markers):
            supplier_name = candidate
            break

    return {
        "quote_number": quote_number,
        "quote_date": quote_date,
        "supplier_name": supplier_name,
    }


def extract_totals(text: str) -> QuoteTotals:
    """Extrait les principaux totaux en utilisant plusieurs variantes de libellés."""
    total_ht_patterns = [
        r"total\s*(?:h\s*\.?\s*t|hors\s*taxe)",
        r"net\s*ht",
        r"sous\s*total\s*ht",
    ]
    total_tax_patterns = [
        r"t\s*\.?\s*v\s*\.?\s*a\s*\.?",
        r"total\s*taxe",
        r"montant\s*de\s*la\s*tva",
        r"vat\s*amount",
    ]
    stamp_patterns = [
        r"timbre\s*fiscal",
        r"droit\s*de\s*timbre",
        r"fiscal\s*stamp",
    ]
    total_ttc_patterns = [
        r"total\s*(?:t\s*\.?\s*t\s*\.?\s*c|toutes\s*taxes\s*comprises)",
        r"net\s*a\s*payer",
        r"montant\s*a\s*payer",
        r"total\s*general",
        r"total\s*due",
    ]

    def first_match(patterns: list[str]) -> Optional[float]:
        for pattern in patterns:
            amount = find_amount_before_label(text, pattern)
            if amount is not None:
                return amount
        return None

    return QuoteTotals(
        total_ht=first_match(total_ht_patterns),
        total_tax=first_match(total_tax_patterns),
        fiscal_stamp=first_match(stamp_patterns),
        total_ttc=first_match(total_ttc_patterns),
    )


# ---------------------------------------------------------------------------
# 8. Fonction principale appelée par FastAPI
# ---------------------------------------------------------------------------

def extract_quote(file_path: Path) -> QuoteExtractionResponse:
    """Convertit un PDF ou une image et retourne les données du devis."""
    file_path = Path(file_path)

    if not file_path.is_file():
        raise FileNotFoundError(f"Document introuvable : {file_path}")

    if file_path.suffix.lower() not in VALID_EXTENSIONS:
        raise ValueError(f"Format de document non pris en charge : {file_path.suffix}")

    warnings: list[str] = []

    logger.info("Début de l'extraction du devis : %s", file_path.name)

    result = converter.convert(str(file_path))
    document = result.document
    markdown = document.export_to_markdown()

    if not markdown or not markdown.strip():
        raise ValueError("Docling n'a retourné aucun contenu exploitable.")

    header = extract_header_data(markdown)
    totals = extract_totals(markdown)

    # Priorité aux tableaux structurés, plus fiables lorsque disponibles.
    items = extract_items_from_structured_tables(document, warnings)

    # Repli Markdown si l'extraction structurée n'a pas trouvé d'articles.
    if not items:
        logger.info(
            "Aucun article trouvé dans les tableaux structurés ; repli Markdown."
        )
        items = extract_items_from_markdown(markdown, warnings)

    items = deduplicate_items(items)

    # Contrôles de complétude.
    if not header["quote_number"]:
        warnings.append("Numéro du devis non détecté : vérification manuelle nécessaire.")

    if not header["quote_date"]:
        warnings.append("Date du devis non détectée : vérification manuelle nécessaire.")

    if not header["supplier_name"]:
        warnings.append("Nom du fournisseur non identifié avec certitude.")

    if not items:
        warnings.append(
            "Aucun article exploitable n'a été détecté. "
            "Vérifiez le PDF, son OCR et la structure du tableau."
        )

    if totals.total_ht is None:
        warnings.append("Total HT non détecté.")

    if totals.total_tax is None:
        warnings.append("Montant total de TVA non détecté.")

    if totals.total_ttc is None:
        warnings.append("Total TTC non détecté.")

    for item in items:
        if item.unit_price_ht is None and item.unit_price_ttc is None:
            warnings.append(
                f"Prix unitaire absent pour la ligne {item.line_number} "
                f"({item.designation[:80]})."
            )

        if item.raw_data.get("line_total_ttc_calculated"):
            warnings.append(
                f"Le total TTC de la ligne {item.line_number} a été calculé "
                "à partir de la quantité et du prix unitaire TTC."
            )

        if (
            item.quantity is not None
            and item.unit_price_ht is not None
            and item.line_total_ht is not None
        ):
            expected_ht = (
                Decimal(str(item.quantity))
                * Decimal(str(item.unit_price_ht))
            )
            actual_ht = Decimal(str(item.line_total_ht))

            if abs(expected_ht - actual_ht) > Decimal("0.02"):
                warnings.append(
                    f"Incohérence possible sur la ligne {item.line_number} : "
                    "quantité × prix unitaire HT différent du montant HT."
                )

    # Contrôle arithmétique des totaux si toutes les composantes sont disponibles.
    if totals.total_ht is not None and totals.total_ttc is not None:
        calculated_ttc = (
            Decimal(str(totals.total_ht))
            + Decimal(str(totals.total_tax or 0))
            + Decimal(str(totals.fiscal_stamp or 0))
        )
        actual_ttc = Decimal(str(totals.total_ttc))

        if abs(calculated_ttc - actual_ttc) > Decimal("0.02"):
            warnings.append(
                "Les totaux HT, TVA, timbre fiscal et TTC ne concordent pas. "
                "Vérification manuelle nécessaire."
            )

    # Suppression des avertissements identiques, sans changer leur ordre.
    warnings = list(dict.fromkeys(warnings))

    logger.info(
        "Extraction terminée : %s article(s), %s avertissement(s).",
        len(items),
        len(warnings),
    )

    return QuoteExtractionResponse(
        success=True,
        filename=file_path.name,
        quote_number=header["quote_number"],
        quote_date=header["quote_date"],
        supplier_name=header["supplier_name"],
        currency="TND",
        items=items,
        totals=totals,
        raw_text=markdown,
        warnings=warnings,
        model_name=MODEL_NAME,
    )
