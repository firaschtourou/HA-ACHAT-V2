
"""
Extraction robuste des devis fournisseurs avec Docling.

Fonctionnalités :
- Extraction des tableaux structurés Docling et du Markdown.
- Reconnaissance des en-têtes français et anglais.
- Détection stricte des colonnes quantité et prix.
- Normalisation des nombres français et internationaux.
- Gestion des montants TND, HT, TTC et TVA.
- Calculs financiers avec Decimal.
- Arrondi supérieur au dinar entier pour les TTC calculés.
- Conservation des TTC réellement extraits du devis.
- Gestion prudente des remises.
- Détection des lignes de continuation.
- Fusion des résultats sans supprimer les doublons commerciaux.
- Extraction des informations générales et des totaux.
- Vérification des incohérences arithmétiques.
- Conservation des données brutes pour audit.
- Logs de performance.

Important :
L'extraction automatique ne constitue pas une validation comptable.
Les valeurs calculées ou déduites doivent être vérifiées.
"""

from __future__ import annotations

import logging
import re
import threading
import time
import unicodedata

from collections import Counter
from datetime import datetime
from decimal import (
    Decimal,
    InvalidOperation,
    ROUND_CEILING,
    ROUND_HALF_UP,
)
from pathlib import Path
from typing import Any, Optional

from docling.document_converter import DocumentConverter

from .schemas import (
    QuoteExtractionResponse,
    QuoteItem,
    QuoteTotals,
)


logger = logging.getLogger(__name__)


# ============================================================================
# 1. CONFIGURATION
# ============================================================================

MODEL_NAME = "docling-2.140.0"

VALID_EXTENSIONS = {
    ".pdf",
    ".png",
    ".jpg",
    ".jpeg",
    ".webp",
}

MONEY_PRECISION = Decimal("0.001")
RATE_PRECISION = Decimal("0.01")
HUNDRED = Decimal("100")
MONEY_TOLERANCE = Decimal("0.020")

# Arrondi supérieur au dinar entier.
# Exemple : 17.3502 -> 18.000
TND_INTEGER_PRECISION = Decimal("1")

converter = DocumentConverter()
_converter_lock = threading.Lock()


# ============================================================================
# 2. NETTOYAGE ET NORMALISATION
# ============================================================================

def clean_cell(value: Any) -> str:
    if value is None:
        return ""

    text = str(value)

    text = text.replace("\\|", "|")
    text = text.replace("\u00a0", " ")
    text = text.replace("\u202f", " ")

    text = re.sub(
        r"!\[([^\]]*)\]\([^)]*\)",
        r"\1",
        text,
    )

    text = re.sub(
        r"<br\s*/?>",
        " ",
        text,
        flags=re.IGNORECASE,
    )

    text = re.sub(r"\s+", " ", text)

    return text.strip().strip("`").strip()


def normalize_label(value: Any) -> str:
    text = clean_cell(value).lower()

    text = unicodedata.normalize("NFKD", text)

    text = "".join(
        char
        for char in text
        if not unicodedata.combining(char)
    )

    text = text.replace("€", " eur ")

    text = re.sub(
        r"\b(?:dinars?\s+tunisiens?|tnd|dnt|dt)\b",
        " tnd ",
        text,
    )

    text = re.sub(
        r"[^a-z0-9%]+",
        " ",
        text,
    )

    return re.sub(r"\s+", " ", text).strip()


# ============================================================================
# 3. CONVERSION NUMÉRIQUE
# ============================================================================

def to_decimal(value: Any) -> Optional[Decimal]:
    if value is None or isinstance(value, bool):
        return None

    try:
        number = (
            value
            if isinstance(value, Decimal)
            else Decimal(str(value))
        )

        if not number.is_finite():
            return None

        return number

    except (
        InvalidOperation,
        ValueError,
        TypeError,
    ):
        return None


def decimal_money(value: Any) -> Optional[Decimal]:
    number = to_decimal(value)

    if number is None:
        return None

    return number.quantize(
        MONEY_PRECISION,
        rounding=ROUND_HALF_UP,
    )


def round_money(value: Any) -> Optional[float]:
    number = decimal_money(value)

    return float(number) if number is not None else None


def round_ttc_up_to_whole_tnd(value: Any) -> Optional[Decimal]:
    """
    Arrondit un TTC calculé au dinar entier supérieur.

    Exemples :
        17.3502 -> 18.000
        17.9990 -> 18.000
        18.0000 -> 18.000
        18.1000 -> 19.000

    Cet arrondi est appliqué uniquement aux TTC calculés.
    Les montants TTC extraits directement du devis sont conservés.
    """

    number = to_decimal(value)

    if number is None or number < 0:
        return None

    rounded = number.quantize(
        TND_INTEGER_PRECISION,
        rounding=ROUND_CEILING,
    )

    return rounded.quantize(MONEY_PRECISION)


def parse_number(value: Any) -> Optional[float]:
    """
    Formats supportés :

    352,941       -> 352.941
    1 234,56      -> 1234.56
    1.234,560     -> 1234.560
    1,234.560     -> 1234.560
    (125,000)     -> -125.000
    19 %          -> 19
    """

    if value is None or isinstance(value, bool):
        return None

    if isinstance(value, (int, float, Decimal)):
        number = to_decimal(value)

        return float(number) if number is not None else None

    text = clean_cell(value)

    if not text:
        return None

    negative_parentheses = (
        text.startswith("(")
        and text.endswith(")")
    )

    text = text.replace("\u2212", "-")
    text = text.replace("\u2013", "-")
    text = text.replace("\u2014", "-")

    text = re.sub(
        r"(?i)\b(?:TND|DNT|DT|EUR|EURO|USD|HT|TTC)\b",
        "",
        text,
    )

    text = text.replace("\u00a0", "")
    text = text.replace("\u202f", "")
    text = text.replace(" ", "")
    text = text.replace("'", "")
    text = text.replace("’", "")
    text = text.replace("%", "")

    text = re.sub(
        r"[^0-9,.+\-]",
        "",
        text,
    )

    if not text:
        return None

    if text in {
        "-", "+", ".", ",", "-.", "-,", "+.", "+,"
    }:
        return None

    sign = ""

    if text[0] in "+-":
        sign = text[0]
        text = text[1:]

    if not text or "+" in text or "-" in text:
        return None

    if "," in text and "." in text:

        if text.rfind(",") > text.rfind("."):
            text = text.replace(".", "")
            text = text.replace(",", ".")
        else:
            text = text.replace(",", "")

    elif "," in text:

        parts = text.split(",")

        if len(parts) > 2:
            text = (
                "".join(parts[:-1])
                + "."
                + parts[-1]
            )
        else:
            text = text.replace(",", ".")

    elif "." in text:

        parts = text.split(".")

        if len(parts) > 2:
            text = (
                "".join(parts[:-1])
                + "."
                + parts[-1]
            )

    if not re.fullmatch(r"\d+(?:\.\d+)?", text):
        return None

    number = to_decimal(sign + text)

    if number is None:
        return None

    if negative_parentheses:
        number = -abs(number)

    return float(number)


def normalize_tax_rate(value: Any) -> Optional[float]:
    rate = to_decimal(parse_number(value))

    if rate is None:
        return None

    if not Decimal("0") <= rate <= HUNDRED:
        return None

    return float(rate)


# ============================================================================
# 4. CALCULS FINANCIERS
# ============================================================================

def calculate_ttc_from_ht(
    amount_ht: Any,
    tax_rate: Any,
) -> Optional[Decimal]:
    """
    Calcule le TTC depuis le HT et applique l'arrondi supérieur au dinar.

    Exemple :
        HT = 14.580
        TVA = 19 %
        TTC théorique = 17.3502
        TTC final = 18.000
    """

    ht = to_decimal(amount_ht)
    rate = to_decimal(tax_rate)

    if ht is None or rate is None:
        return None

    if ht < 0 or not Decimal("0") <= rate <= HUNDRED:
        return None

    calculated = ht * (
        Decimal("1") + rate / HUNDRED
    )

    return round_ttc_up_to_whole_tnd(calculated)

def calculate_discounted_ttc_from_ht(
    amount_ht: Any,
    tax_rate: Any,
    discounts: list[float],
) -> Optional[tuple[Decimal, Decimal]]:
    """
    Calcule le TTC depuis le HT, applique les remises successives,
    puis effectue l'arrondi supérieur au dinar entier.

    Ordre obligatoire :
        1. HT + TVA
        2. Application des remises
        3. Arrondi supérieur au dinar entier

    Exemple :
        HT = 100
        TVA = 19 %
        Remise = 10 %

        TTC avant remise = 119
        TTC après remise = 107.1
        TTC final = 108

    Retour :
        (montant_ttc_apres_remise_avant_arrondi, montant_ttc_final)

    Aucun arrondi intermédiaire n'est effectué.
    """

    ht = to_decimal(amount_ht)
    rate = to_decimal(tax_rate)

    if ht is None or rate is None:
        return None

    if ht < 0 or not Decimal("0") <= rate <= HUNDRED:
        return None

    # Étape 1 : calcul du TTC avant remise.
    ttc = ht * (
        Decimal("1") + rate / HUNDRED
    )

    # Étape 2 : application successive des remises.
    for discount in discounts:

        discount_rate = to_decimal(discount)

        if discount_rate is None:
            continue

        if not Decimal("0") <= discount_rate <= HUNDRED:
            continue

        ttc *= (
            Decimal("1") - discount_rate / HUNDRED
        )

    # Conservation du TTC après remise, avant arrondi.
    ttc_after_discount = ttc

    # Étape 3 : arrondi supérieur au dinar entier.
    final_ttc = round_ttc_up_to_whole_tnd(
        ttc_after_discount
    )

    if final_ttc is None:
        return None

    return (
        ttc_after_discount,
        final_ttc,
    )

def calculate_ht_from_ttc(
    amount_ttc: Any,
    tax_rate: Any,
) -> Optional[Decimal]:

    ttc = to_decimal(amount_ttc)
    rate = to_decimal(tax_rate)

    if ttc is None or rate is None:
        return None

    if ttc < 0 or not Decimal("0") <= rate <= HUNDRED:
        return None

    divisor = Decimal("1") + rate / HUNDRED

    return decimal_money(ttc / divisor)


def calculate_unit_price(
    total: Any,
    quantity: Any,
) -> Optional[Decimal]:

    amount = to_decimal(total)
    qty = to_decimal(quantity)

    if amount is None or qty is None or qty <= 0:
        return None

    return decimal_money(amount / qty)


def calculate_line_total(
    unit_price: Any,
    quantity: Any,
) -> Optional[Decimal]:

    unit = to_decimal(unit_price)
    qty = to_decimal(quantity)

    if unit is None or qty is None or qty <= 0:
        return None

    return decimal_money(unit * qty)


def apply_discount(
    amount: Any,
    discounts: list[float],
) -> Optional[Decimal]:

    result = to_decimal(amount)

    if result is None:
        return None

    for discount in discounts:

        rate = to_decimal(discount)

        if rate is None:
            continue

        if not Decimal("0") <= rate <= HUNDRED:
            continue

        result *= (
            Decimal("1") - rate / HUNDRED
        )

    return decimal_money(result)


# ============================================================================
# 5. ALIAS DES COLONNES
# ============================================================================

COLUMN_ALIASES = {

    "reference": {
        "reference",
        "ref",
        "reference article",
        "ref article",
        "code",
        "code article",
        "article code",
        "item code",
        "product code",
        "sku",
        "barcode",
        "code barre",
    },

    "designation": {
        "designation",
        "libelle",
        "description",
        "article",
        "produit",
        "nom article",
        "intitule",
        "detail",
        "item description",
        "description article",
        "product",
        "product description",
        "item",
        "nature",
    },

    "quantity": {
        "quantite",
        "quantite commandee",
        "quantite demandee",
        "qtite",
        "qte",
        "qty",
        "quantity",
        "quant",
        "nombre",
        "nb",
        "units",
        "unite",
        "q",
    },

    "unit_price_ht": {
        "pu ht",
        "prix ht",
        "prix unitaire ht",
        "prix unitaire hors taxe",
        "p u ht",
        "pu hors taxe",
        "unit price ht",
        "unit price excl tax",
        "price ht",
        "prix unitaire h t",
        "puht",
    },

    "unit_price_ttc": {
        "pu ttc",
        "prix ttc",
        "prix unitaire ttc",
        "prix unitaire toutes taxes comprises",
        "unit price ttc",
        "unit price incl tax",
        "price ttc",
        "puttc",
    },

    "line_total_ht": {
        "montant ht",
        "total ht",
        "montant hors taxe",
        "total hors taxe",
        "total ligne ht",
        "sous total ht",
        "amount ht",
        "line total ht",
        "net ht",
        "total net ht",
        "montant ligne ht",
        "prix total ht",
        "mnt ht",
    },

    "line_total_ttc": {
        "montant ttc",
        "total ttc",
        "montant toutes taxes comprises",
        "total ligne ttc",
        "amount ttc",
        "line total ttc",
        "net ttc",
        "montant net ttc",
        "montant a payer",
        "montant ttc ligne",
        "prix total ttc",
        "montant ligne ttc",
    },

    "tax_rate": {
        "tva",
        "tva %",
        "taux tva",
        "taux de tva",
        "tax",
        "tax rate",
        "vat",
        "vat rate",
        "taxe %",
        "taux",
        "pourcentage tva",
    },
}


# ============================================================================
# 6. DÉTECTION STRICTE DES COLONNES
# ============================================================================

def is_valid_quantity_header(header: str) -> bool:
    """
    Vérifie qu'un en-tête correspond réellement à une quantité.

    Un en-tête contenant un prix, un montant, un total ou une TVA
    ne peut jamais être considéré comme une colonne quantité.
    """

    normalized = normalize_label(header)

    forbidden = (
        "prix",
        "price",
        "montant",
        "amount",
        "total",
        "ht",
        "ttc",
        "tva",
        "tax",
        "vat",
    )

    if any(word in normalized.split() for word in forbidden):
        return False

    quantity_tokens = {
        "quantite",
        "qtite",
        "qte",
        "qty",
        "quantity",
        "quant",
        "nombre",
        "nb",
        "units",
        "unite",
        "q",
    }

    tokens = set(normalized.split())

    return bool(tokens & quantity_tokens)


def find_column_index(
    headers: list[str],
    field: str,
    used_indexes: Optional[set[int]] = None,
) -> Optional[int]:

    used_indexes = used_indexes or set()

    normalized_headers = [
        normalize_label(header)
        for header in headers
    ]

    aliases = {
        normalize_label(alias)
        for alias in COLUMN_ALIASES[field]
    }

    # La quantité dispose d'une validation dédiée.
    if field == "quantity":

        for index, header in enumerate(headers):

            if index in used_indexes:
                continue

            if (
                is_valid_quantity_header(header)
                and normalized_headers[index] in aliases
            ):
                return index

        return None

    # Correspondance exacte prioritaire.
    for index, header in enumerate(normalized_headers):

        if index in used_indexes:
            continue

        if header in aliases:
            return index

    # Correspondance partielle pour les autres champs.
    for index, header in enumerate(normalized_headers):

        if index in used_indexes:
            continue

        for alias in aliases:

            if len(alias) >= 5 and alias in header:
                return index

    return None

def repair_merged_headers(cells: list[str]) -> list[str]:
    """
    Répare les en-têtes fusionnés détectés par Docling.

    Exemple :

        Avant :
        ['Référence', 'Désignation', 'Re%', '',
         'Quantité Prix HT', 'Montant HT', 'TVA', 'PU TTC']

        Après :
        ['Référence', 'Désignation', 'Re%', 'Quantité',
         'Prix HT', 'Montant HT', 'TVA', 'PU TTC']

    La réparation utilise la colonne vide précédente pour
    restituer la séparation réelle des données.
    """

    headers = [
        clean_cell(cell)
        for cell in cells
    ]

    for index, header in enumerate(headers):

        normalized = normalize_label(header)
        tokens = set(normalized.split())

        has_quantity = bool(
            tokens & {
                "quantite",
                "qtite",
                "qte",
                "qty",
                "quantity",
                "quant",
            }
        )

        has_price = bool(
            tokens & {
                "prix",
                "price",
                "pu",
            }
        )

        if not (has_quantity and has_price):
            continue

        # Le cas du devis Tunisianet :
        # la colonne précédente est vide et correspond à la quantité.
        if index > 0 and not headers[index - 1]:

            headers[index - 1] = "Quantité"

            # Déterminer la nature du prix.
            if "ttc" in tokens:
                headers[index] = "Prix TTC"
            else:
                headers[index] = "Prix HT"

            logger.info(
                "RÉPARATION EN-TÊTE | "
                "Colonne %s : Quantité | "
                "Colonne %s : %s",
                index,
                index + 1,
                headers[index],
            )

    return headers

def detect_header(
    cells: list[str],
) -> Optional[dict[str, Any]]:

    if not cells:
        return None

    # 1. Réparer les éventuels en-têtes fusionnés.
    cells = repair_merged_headers(cells)

    columns: dict[str, Any] = {}
    used_indexes: set[int] = set()

    # 2. Identifier les colonnes dans un ordre contrôlé.
    field_order = (
        "designation",
        "quantity",
        "reference",
        "unit_price_ht",
        "unit_price_ttc",
        "line_total_ht",
        "line_total_ttc",
        "tax_rate",
    )

    for field in field_order:

        index = find_column_index(
            cells,
            field,
            used_indexes,
        )

        columns[field] = index

        if index is not None:
            used_indexes.add(index)

    # 3. Vérifier les champs obligatoires.
    if columns.get("designation") is None:
        return None

    if columns.get("quantity") is None:
        return None

    # 4. Vérifier que quantité et prix ne partagent pas une colonne.
    quantity_index = columns["quantity"]

    price_fields = (
        "unit_price_ht",
        "unit_price_ttc",
        "line_total_ht",
        "line_total_ttc",
    )

    for field in price_fields:

        if columns.get(field) == quantity_index:

            logger.warning(
                "EN-TÊTE REJETÉ | "
                "Confusion entre quantité et prix : %s",
                field,
            )

            return None

    # 5. Au moins une colonne de prix doit être présente.
    if not any(
        columns.get(field) is not None
        for field in price_fields
    ):
        return None

    # 6. Détecter les colonnes de remise.
        # 6. Détecter les colonnes de remise.
    discount_indexes = []

    for index, header in enumerate(cells):

        if is_discount_header(header):
            discount_indexes.append(index)

    # 7. Conserver les en-têtes réparés.
    columns["_headers"] = [
        clean_cell(header)
        for header in cells
    ]

    columns["_discount_indexes"] = discount_indexes

    logger.info(
        "EN-TÊTES RECONNUS | %s",
        {
            field: (
                cells[index]
                if isinstance(index, int)
                else None
            )
            for field, index in columns.items()
            if not field.startswith("_")
        },
    )

    return columns

# ============================================================================
# 7. OUTILS DES LIGNES
# ============================================================================

def get_cell(
    cells: list[str],
    index: Optional[int],
) -> Optional[str]:

    if index is None or index < 0 or index >= len(cells):
        return None

    value = clean_cell(cells[index])

    return value or None


def is_markdown_separator(cells: list[str]) -> bool:

    return bool(cells) and all(
        re.fullmatch(r":?-{3,}:?", clean_cell(cell))
        is not None
        for cell in cells
    )


def looks_like_total_row(text: str) -> bool:

    normalized = normalize_label(text)

    labels = (
        "total ht",
        "total ttc",
        "total general",
        "total a payer",
        "net a payer",
        "sous total",
        "montant total",
        "total hors taxe",
        "total toutes taxes comprises",
        "timbre fiscal",
        "total taxe",
        "total tva",
    )

    return any(
        label in normalized
        for label in labels
    )


def clone_model(model: Any, update: dict[str, Any]) -> Any:

    if hasattr(model, "model_copy"):
        return model.model_copy(update=update)

    return model.copy(update=update)


# ============================================================================
# 8. EXTRACTION DES REMISES
# ============================================================================


def is_discount_header(header: str) -> bool:
    """
    Reconnaît les différentes appellations possibles d'une remise.

    Français :
      Remise, Rem., Rem%, Re%, R%, Rabais, Ristourne,
      Escompte, Réduction, Déduction, Promo,
      Remise commerciale, Taux de remise...

    Anglais :
      Discount, Disc., Discount %, Rebate,
      Allowance, Reduction, Markdown...

    Les notations courtes sont reconnues uniquement lorsqu'elles
    sont suffisamment explicites pour éviter les faux positifs.
    """

    normalized = normalize_label(header)
    compact = re.sub(r"[^a-z0-9%]", "", normalized)

    exact_aliases = {
        "re",
        "re%",
        "Re%",
        "r%",
        "rem",
        "rem%",
        "remise",
        "remises",
        "remise%",
        "remises%",
        "rabais",
        "rabais%",
        "ristourne",
        "ristournes",
        "escompte",
        "escompte%",
        "reduction",
        "reduction%",
        "reduc",
        "reduc%",
        "discount",
        "discount%",
        "discounts",
        "disc",
        "disc%",
        "rebate",
        "rebate%",
        "allowance",
        "allowance%",
        "markdown",
        "markdown%",
        "promo",
        "promo%",
        "promotion",
        "promotion%",
        "deduction",
        "deduction%",
    }

    if compact in exact_aliases:
        return True

    # Expressions plus longues.
    phrases = (
        "taux remise",
        "taux de remise",
        "taux rabais",
        "taux de rabais",
        "taux ristourne",
        "remise commerciale",
        "remise exceptionnelle",
        "remise supplementaire",
        "remise accordee",
        "remise client",
        "remise fournisseur",
        "pourcentage remise",
        "pourcentage de remise",
        "pourcentage rabais",
        "reduction commerciale",
        "reduction accordee",
        "montant remise",
        "montant de la remise",
        "commercial discount",
        "special discount",
        "discount rate",
        "discount amount",
        "rebate rate",
    )

    if any(phrase in normalized for phrase in phrases):
        return True

    return False


def is_explicit_percentage_header(header: str) -> bool:
    """
    Vérifie que la remise est explicitement exprimée en pourcentage.
    """

    normalized = normalize_label(header)
    compact = re.sub(r"\s+", "", normalized)

    percentage_indicators = (
        "%",
        "pourcent",
        "percentage",
        "percent",
        "taux",
        "rate",
    )

    return any(
        indicator in compact
        for indicator in percentage_indicators
    )


def is_pre_discount_header(header: str) -> bool:

    normalized = normalize_label(header)

    indicators = (
        "brut",
        "avant remise",
        "avant rabais",
        "before discount",
        "gross price",
        "prix initial",
    )

    return any(
        indicator in normalized
        for indicator in indicators
    )



def extract_discount_rates(
    cells: list[str],
    columns: dict[str, Any],
) -> tuple[list[float], list[str]]:

    discounts = []
    warnings = []

    headers = columns.get("_headers", [])

    for index in columns.get("_discount_indexes", []):

        value = get_cell(cells, index)

        if value is None:
            continue

        header = (
            headers[index]
            if index < len(headers)
            else "Remise"
        )

        normalized_value = clean_cell(value)

        # Une cellule vide ou une remise égale à zéro
        # ne nécessite aucune application.
        rate = parse_number(normalized_value)

        if rate is None:
            warnings.append(
                f"Valeur de remise illisible dans "
                f"« {header} » : {value}."
            )
            continue

        if rate == 0:
            continue

        if not 0 < rate <= 100:
            warnings.append(
                f"Remise hors limites dans "
                f"« {header} » : {value}."
            )
            continue

        # Pourcentage explicite dans l'en-tête
        # ou dans la valeur : 15 %, 15,00 %, etc.
        percentage_is_explicit = (
            is_explicit_percentage_header(header)
            or "%" in normalized_value
        )

        if not percentage_is_explicit:
            warnings.append(
                f"Remise détectée dans « {header} », "
                f"mais son unité est ambiguë : {value}. "
                f"Elle ne sera pas appliquée automatiquement."
            )
            continue

        discounts.append(float(rate))

        logger.info(
            "REMISE DÉTECTÉE | "
            "Colonne=%s | Valeur=%s | Taux=%s%%",
            header,
            value,
            rate,
        )

    return discounts, warnings



def v(
    unit_price_ht: Any,
    line_total_ht: Any,
    unit_price_ttc: Any,
    line_total_ttc: Any,
    quantity: Any,
    tax_rate: Any,
) -> bool:
    """
    Vérifie si le TTC fourni correspond au TTC brut,
    avant application de la remise.

    On compare les montants TTC fournis avec les montants
    théoriques HT + TVA.

    Cela permet de distinguer un TTC brut d'un TTC déjà net.
    """

    rate = to_decimal(tax_rate)

    if rate is None:
        return False

    if not Decimal("0") <= rate <= HUNDRED:
        return False

    factor = Decimal("1") + rate / HUNDRED

    tolerance = MONEY_TOLERANCE

    ht_unit = to_decimal(unit_price_ht)
    ttc_unit = to_decimal(unit_price_ttc)

    if ht_unit is not None and ttc_unit is not None:

        expected = ht_unit * factor

        if abs(expected - ttc_unit) <= tolerance:
            return True

    ht_total = to_decimal(line_total_ht)
    ttc_total = to_decimal(line_total_ttc)

    if ht_total is not None and ttc_total is not None:

        expected = ht_total * factor

        if abs(expected - ttc_total) <= tolerance:
            return True

    return False


# ============================================================================
# 9. CONVERSION D'UNE LIGNE EN ARTICLE
# ============================================================================

def row_to_item(
    cells: list[str],
    columns: dict[str, Any],
    line_number: int,
    warnings: list[str],
) -> Optional[QuoteItem]:

    designation = get_cell(
        cells,
        columns.get("designation"),
    )

    if not designation or looks_like_total_row(designation):
        return None

    # IMPORTANT :
    # La quantité est lue exclusivement dans sa colonne.
    # Aucune valeur de prix ne peut servir de quantité.

    quantity_index = columns.get("quantity")

    if quantity_index is None:
        warnings.append(
            f"Quantité absente pour la ligne {line_number}."
        )
        return None

    quantity_header = columns.get("_headers", [])[quantity_index]

    if not is_valid_quantity_header(quantity_header):
        warnings.append(
            f"Colonne quantité ambiguë pour la ligne {line_number}."
        )
        return None

    quantity_text = get_cell(
        cells,
        quantity_index,
    )

    quantity = parse_number(quantity_text)

    if quantity is None or quantity <= 0:
        warnings.append(
            f"Quantité invalide pour « {designation[:80]} »."
        )
        return None

    # Extraction indépendante des prix.
    unit_price_ht = parse_number(
        get_cell(cells, columns.get("unit_price_ht"))
    )

    unit_price_ttc = parse_number(
        get_cell(cells, columns.get("unit_price_ttc"))
    )

    line_total_ht = parse_number(
        get_cell(cells, columns.get("line_total_ht"))
    )

    line_total_ttc = parse_number(
        get_cell(cells, columns.get("line_total_ttc"))
    )

    tax_rate = normalize_tax_rate(
        get_cell(cells, columns.get("tax_rate"))
    )

    # Remises.
    discounts, discount_warnings = extract_discount_rates(
        cells,
        columns,
    )

    for message in discount_warnings:
        warnings.append(
            f"Ligne {line_number} : {message}"
        )

    headers = columns.get("_headers", [])

    ht_index = columns.get("unit_price_ht")

    ht_header = (
        headers[ht_index]
        if isinstance(ht_index, int)
        and ht_index < len(headers)
        else ""
    )

    # Données brutes pour audit.
    raw_data = {
        f"column_{index + 1}": clean_cell(value)
        for index, value in enumerate(cells)
    }

    raw_data["source_columns"] = {
        field: index
        for field, index in columns.items()
        if isinstance(index, int)
    }

    raw_data["original_values"] = {
        "quantity": quantity_text,
        "unit_price_ht": get_cell(
            cells,
            columns.get("unit_price_ht"),
        ),
        "unit_price_ttc": get_cell(
            cells,
            columns.get("unit_price_ttc"),
        ),
        "line_total_ht": get_cell(
            cells,
            columns.get("line_total_ht"),
        ),
        "line_total_ttc": get_cell(
            cells,
            columns.get("line_total_ttc"),
        ),
        "tax_rate": get_cell(
            cells,
            columns.get("tax_rate"),
        ),
    }

    raw_data.update({
        "discount_rates_detected": discounts,
        "discount_applied": False,
        "discount_not_applied_reason": None,
        "line_total_ht_calculated": False,
        "line_total_ttc_calculated": False,
        "unit_price_ht_calculated": False,
        "unit_price_ttc_calculated": False,
        "quantity_source_column": quantity_header,
    })

    # ------------------------------------------------------------------
    # ETAPE 1 : récupérer les prix unitaires depuis les totaux.
    # ------------------------------------------------------------------

    if line_total_ht is not None and unit_price_ht is None:

        calculated = calculate_unit_price(
            line_total_ht,
            quantity,
        )

        if calculated is not None:
            unit_price_ht = float(calculated)
            raw_data["unit_price_ht_calculated"] = True

    if line_total_ttc is not None and unit_price_ttc is None:

        # Ici, le TTC est déjà fourni par le devis.
        # On calcule simplement le prix unitaire correspondant.
        calculated = calculate_unit_price(
            line_total_ttc,
            quantity,
        )

        if calculated is not None:
            unit_price_ttc = float(calculated)
            raw_data["unit_price_ttc_calculated"] = True

   
    # ------------------------------------------------------------------
    # ETAPE 2 : ANALYSE DES REMISES.
    # ------------------------------------------------------------------

    if discounts:

        # Cas 1 : TTC déjà fourni.
        if unit_price_ttc is not None or line_total_ttc is not None:

            ttc_is_gross = is_ttc_equal_to_gross_price(
                unit_price_ht=unit_price_ht,
                line_total_ht=line_total_ht,
                unit_price_ttc=unit_price_ttc,
                line_total_ttc=line_total_ttc,
                quantity=quantity,
                tax_rate=tax_rate,
            )

            if ttc_is_gross:

                raw_data["discount_pending_on_ttc"] = True
                raw_data["discount_not_applied_reason"] = None
                raw_data["discount_ttc_detected_as_gross"] = True

            else:

                raw_data["discount_pending_on_ttc"] = False
                raw_data["discount_not_applied_reason"] = (
                    "Le TTC fourni ne correspond pas au TTC brut "
                    "calculé depuis le HT et la TVA. Il est conservé "
                    "pour éviter une double déduction."
                )

        # Cas 2 : TTC absent, mais HT et TVA disponibles.
        elif unit_price_ht is not None and tax_rate is not None:

            raw_data["discount_pending_on_ttc"] = True
            raw_data["discount_not_applied_reason"] = None

        elif unit_price_ht is None:

            raw_data["discount_not_applied_reason"] = (
                "Prix HT absent. Impossible de vérifier "
                "le montant TTC avant remise."
            )

        elif tax_rate is None:

            raw_data["discount_not_applied_reason"] = (
                "Taux de TVA absent. Impossible de vérifier "
                "le TTC avant remise."
            )

    # ------------------------------------------------------------------
    # ETAPE 3 : calcul du montant HT.
    # ------------------------------------------------------------------

    if line_total_ht is None and unit_price_ht is not None:

        calculated = calculate_line_total(
            unit_price_ht,
            quantity,
        )

        if calculated is not None:

            line_total_ht = float(calculated)

            raw_data["line_total_ht_calculated"] = True

    # ------------------------------------------------------------------
    # ETAPE 4 : calcul du prix unitaire TTC.
    # ------------------------------------------------------------------
    if (
        unit_price_ttc is None
        and unit_price_ht is not None
        and tax_rate is not None
    ):

        if discounts:

            # Cas particulier :
            # HT présent + TVA présente + remise présente + TTC absent.
            #
            # Calcul :
            # HT -> TTC avant remise -> remise -> arrondi supérieur.

            result = calculate_discounted_ttc_from_ht(
                unit_price_ht,
                tax_rate,
                discounts,
            )

            if result is not None:

                ttc_before_rounding, calculated = result

                unit_price_ttc = float(calculated)

                raw_data["unit_price_ttc_calculated"] = True

                raw_data["unit_price_ttc_rounding"] = (
                    "ARRONDI_SUPERIEUR_DINAR_APRES_REMISE"
                )

                raw_data["unit_price_ttc_before_rounding"] = float(
                    ttc_before_rounding
                )

                raw_data["unit_price_ttc_before_discount"] = float(
                    to_decimal(unit_price_ht)
                    * (
                        Decimal("1")
                        + Decimal(str(tax_rate)) / HUNDRED
                    )
                )

                raw_data["discount_applied"] = True

                raw_data["discount_pending_on_ttc"] = False

                raw_data["discount_applied_to"] = "TTC"

                raw_data["discount_rates_applied"] = discounts

                raw_data["discount_not_applied_reason"] = None

                logger.info(
                    "REMISE APPLIQUÉE SUR TTC | "
                    "Ligne=%s | HT=%s | TVA=%s | "
                    "Remises=%s | TTC avant remise=%s | "
                    "TTC après remise=%s | TTC final=%s",
                    line_number,
                    unit_price_ht,
                    tax_rate,
                    discounts,
                    raw_data["unit_price_ttc_before_discount"],
                    float(ttc_before_rounding),
                    unit_price_ttc,
                )

            else:

                raw_data["discount_not_applied_reason"] = (
                    "Impossible de calculer le TTC après remise."
                )

        else:

            # Aucun rabais : conserver le calcul TTC habituel.
            calculated = calculate_ttc_from_ht(
                unit_price_ht,
                tax_rate,
            )

            if calculated is not None:

                unit_price_ttc = float(calculated)

                raw_data["unit_price_ttc_calculated"] = True

                raw_data["unit_price_ttc_rounding"] = (
                    "ARRONDI_SUPERIEUR_DINAR"
                )

                raw_data["unit_price_ttc_before_rounding"] = float(
                    to_decimal(unit_price_ht)
                    * (
                        Decimal("1")
                        + Decimal(str(tax_rate)) / HUNDRED
                    )
                )
    # ------------------------------------------------------------------
    # ETAPE 5 : calcul du total TTC.
    # ------------------------------------------------------------------
    if line_total_ttc is None:

        if unit_price_ttc is not None:

            calculated = calculate_line_total(
                unit_price_ttc,
                quantity,
            )

            if calculated is not None:

                line_total_ttc = float(calculated)

                raw_data["line_total_ttc_calculated"] = True

        elif line_total_ht is not None and tax_rate is not None:

            calculated = calculate_ttc_from_ht(
                line_total_ht,
                tax_rate,
            )

            if calculated is not None:

                line_total_ttc = float(calculated)

                raw_data["line_total_ttc_calculated"] = True

                raw_data["line_total_ttc_rounding"] = (
                    "ARRONDI_SUPERIEUR_DINAR"
                )
    
    # ------------------------------------------------------------------
    # ETAPE 6 : déduction indicative de la TVA.
    # ------------------------------------------------------------------

    if (
        tax_rate is None
        and line_total_ht is not None
        and line_total_ttc is not None
    ):

        ht = to_decimal(line_total_ht)
        ttc = to_decimal(line_total_ttc)

        if (
            ht is not None
            and ttc is not None
            and ht > 0
            and ttc >= ht
        ):

            inferred_rate = (
                (ttc / ht) - Decimal("1")
            ) * HUNDRED

            if Decimal("0") <= inferred_rate <= HUNDRED:

                tax_rate = float(
                    inferred_rate.quantize(
                        RATE_PRECISION,
                        rounding=ROUND_HALF_UP,
                    )
                )

                raw_data["tax_rate_inferred"] = True

    # ------------------------------------------------------------------
    # ETAPE 7 : contrôles de cohérence.
    # ------------------------------------------------------------------

    for kind, unit, total in (
        ("ht", unit_price_ht, line_total_ht),
        ("ttc", unit_price_ttc, line_total_ttc),
    ):

        if unit is None or total is None:
            continue

        expected = calculate_line_total(
            unit,
            quantity,
        )

        actual = to_decimal(total)

        if (
            expected is not None
            and actual is not None
            and abs(expected - actual) > MONEY_TOLERANCE
        ):

            raw_data[f"{kind}_amount_mismatch"] = True

            warnings.append(
                f"Incohérence possible ligne {line_number} : "
                f"quantité × PU {kind.upper()} différent "
                f"du montant {kind.upper()} fourni."
            )

    if (
        discounts
        and not raw_data["discount_applied"]
        and not raw_data["discount_not_applied_reason"]
    ):

        raw_data["discount_not_applied_reason"] = (
            "La remise ne peut pas être appliquée sans risque "
            "de double déduction."
        )

    # ------------------------------------------------------------------
    # ETAPE 8 : création de l'article.
    # ------------------------------------------------------------------

    return QuoteItem(
        line_number=line_number,

        supplier_reference=get_cell(
            cells,
            columns.get("reference"),
        ),

        designation=designation,

        quantity=quantity,

        unit_price_ht=unit_price_ht,

        unit_price_ttc=unit_price_ttc,

        tax_rate=tax_rate,

        line_total_ht=line_total_ht,

        line_total_ttc=line_total_ttc,

        raw_data=raw_data,
    )


# ============================================================================
# 10. LIGNES DE CONTINUATION
# ============================================================================

def append_continuation_to_last_item(
    items: list[QuoteItem],
    cells: list[str],
    columns: dict[str, Any],
) -> bool:

    designation = get_cell(
        cells,
        columns.get("designation"),
    )

    if not designation or not items:
        return False

    if get_cell(
        cells,
        columns.get("reference"),
    ):
        return False

    numeric_fields = (
        "quantity",
        "unit_price_ht",
        "unit_price_ttc",
        "line_total_ht",
        "line_total_ttc",
        "tax_rate",
    )

    for field in numeric_fields:

        value = get_cell(
            cells,
            columns.get(field),
        )

        if parse_number(value) is not None:
            return False

    for index in columns.get("_discount_indexes", []):

        value = get_cell(cells, index)

        if parse_number(value) is not None:
            return False

    previous = items[-1]

    combined = clean_cell(
        f"{previous.designation} {designation}"
    )

    if combined == previous.designation:
        return False

    items[-1] = clone_model(
        previous,
        {"designation": combined},
    )

    return True


# ============================================================================
# 11. EXTRACTION DES TABLEAUX STRUCTURÉS DOCLING
# ============================================================================

def extract_rows_from_dataframe(
    table: Any,
    document: Any,
) -> list[list[str]]:

    try:

        dataframe = table.export_to_dataframe(
            doc=document,
        )

        if dataframe is None or dataframe.empty:
            return []

        rows = [
            [
                clean_cell(column)
                for column in dataframe.columns
            ]
        ]

        for row in dataframe.itertuples(
            index=False,
            name=None,
        ):

            rows.append([
                clean_cell(value)
                for value in row
            ])

        return rows

    except Exception as error:

        logger.debug(
            "Export dataframe Docling impossible : %s",
            error,
        )

        return []


def extract_items_from_structured_tables(
    document: Any,
    warnings: list[str],
) -> list[QuoteItem]:

    extracted = []

    tables = getattr(document, "tables", None) or []

    logger.info(
        "DOCLING DIAGNOSTIC | Nombre de tableaux structurés : %s",
        len(tables),
    )

    if not tables:
        warnings.append(
            "Docling n'a détecté aucun tableau structuré."
        )

    for table_number, table in enumerate(tables, start=1):

        rows = extract_rows_from_dataframe(
            table,
            document,
        )

        logger.info(
            "TABLEAU %s | Nombre de lignes exportées : %s",
            table_number,
            len(rows),
        )

        if not rows:
            warnings.append(
                f"Tableau {table_number} : export DataFrame vide ou impossible."
            )
            continue

        # Afficher les premières lignes réellement exportées.
        for row_index, row in enumerate(rows[:8]):

            logger.info(
                "TABLEAU %s | LIGNE BRUTE %s : %s",
                table_number,
                row_index + 1,
                repr(row)[:2000],
            )

        header_index = None
        columns = None

        for index, row in enumerate(rows[:8]):

            detected = detect_header(row)

            logger.info(
                "TABLEAU %s | TEST EN-TÊTE ligne %s | "
                "Reconnu : %s | Valeurs : %s",
                table_number,
                index + 1,
                detected is not None,
                row,
            )

            if detected is not None:
                header_index = index
                columns = detected
                break

        if header_index is None or columns is None:

            warnings.append(
                f"Tableau {table_number} : aucun en-tête reconnu "
                "dans les 8 premières lignes."
            )

            continue

        logger.info(
            "TABLEAU %s | EN-TÊTES RECONNUS : %s",
            table_number,
            columns,
        )

        before = len(extracted)

        for row_index, row in enumerate(
            rows[header_index + 1:],
            start=header_index + 2,
        ):

            if not row or is_markdown_separator(row):
                continue

            if append_continuation_to_last_item(
                extracted,
                row,
                columns,
            ):
                continue

            warning_count_before = len(warnings)

            item = row_to_item(
                row,
                columns,
                len(extracted) + 1,
                warnings,
            )

            if item is not None:

                extracted.append(item)

                logger.info(
                    "TABLEAU %s | ARTICLE ACCEPTÉ | ligne=%s | "
                    "désignation=%s | quantité=%s",
                    table_number,
                    row_index,
                    item.designation,
                    item.quantity,
                )

            else:

                logger.warning(
                    "TABLEAU %s | LIGNE REJETÉE | ligne=%s | "
                    "contenu=%s",
                    table_number,
                    row_index,
                    repr(row)[:1500],
                )

                if len(warnings) == warning_count_before:
                    warnings.append(
                        f"Tableau {table_number}, ligne {row_index} : "
                        "ligne ignorée sans motif détaillé."
                    )

        logger.info(
            "TABLEAU %s | Articles extraits : %s",
            table_number,
            len(extracted) - before,
        )

    return extracted
# ============================================================================
# 12. EXTRACTION MARKDOWN
# ============================================================================

def split_markdown_row(line: str) -> list[str]:

    line = line.strip()

    if line.startswith("|"):
        line = line[1:]

    if line.endswith("|"):
        line = line[:-1]

    cells = re.split(
        r"(?<!\\)\|",
        line,
    )

    return [
        clean_cell(cell.replace(r"\|", "|"))
        for cell in cells
    ]


def extract_items_from_markdown(
    markdown: str,
    warnings: list[str],
) -> list[QuoteItem]:

    lines = markdown.splitlines()

    extracted = []
    index = 0

    while index < len(lines):

        if "|" not in lines[index]:
            index += 1
            continue

        columns = detect_header(
            split_markdown_row(lines[index])
        )

        if columns is None:
            index += 1
            continue

        table_items = []
        row_index = index + 1

        if (
            row_index < len(lines)
            and "|" in lines[row_index]
            and is_markdown_separator(
                split_markdown_row(lines[row_index])
            )
        ):
            row_index += 1

        while row_index < len(lines):

            line = lines[row_index].strip()

            if not line or "|" not in line:
                break

            cells = split_markdown_row(line)

            if not is_markdown_separator(cells):

                if not append_continuation_to_last_item(
                    table_items,
                    cells,
                    columns,
                ):

                    item = row_to_item(
                        cells,
                        columns,
                        len(extracted) + len(table_items) + 1,
                        warnings,
                    )

                    if item is not None:
                        table_items.append(item)

            row_index += 1

        extracted.extend(table_items)

        index = max(
            row_index,
            index + 1,
        )

    return extracted


# ============================================================================
# 13. FUSION DES EXTRACTIONS
# ============================================================================

def item_signature(item: QuoteItem) -> tuple:

    def normalized_number(value: Any) -> Optional[str]:

        number = to_decimal(value)

        return (
            str(number.normalize())
            if number is not None
            else None
        )

    return (
        normalize_label(item.supplier_reference or ""),
        normalize_label(item.designation),
        normalized_number(item.quantity),
        normalized_number(item.unit_price_ht),
        normalized_number(item.unit_price_ttc),
        normalized_number(item.line_total_ht),
        normalized_number(item.line_total_ttc),
    )


def merge_extracted_items(
    structured_items: list[QuoteItem],
    markdown_items: list[QuoteItem],
) -> list[QuoteItem]:

    result = list(structured_items)

    # Compteur pour conserver les articles identiques légitimes.
    signatures = Counter(
        item_signature(item)
        for item in structured_items
    )

    markdown_counts = Counter()

    for item in markdown_items:
        markdown_counts[item_signature(item)] += 1

    # On ne conserve depuis Markdown que les occurrences
    # qui ne sont pas déjà représentées dans Docling.
    remaining = Counter(signatures)

    for item in markdown_items:

        signature = item_signature(item)

        if remaining[signature] > 0:
            remaining[signature] -= 1
            continue

        result.append(item)

    normalized = []

    for index, item in enumerate(result, start=1):

        normalized.append(
            clone_model(
                item,
                {"line_number": index},
            )
        )

    return normalized


# ============================================================================
# 14. EXTRACTION DES INFORMATIONS GÉNÉRALES
# ============================================================================

def find_amount_before_label(
    text: str,
    label_pattern: str,
) -> Optional[float]:

    number_pattern = (
        r"([-+]?\(?\d[\d\s\u00a0\u202f.,]*\d|\d)\)?"
    )

    patterns = (
        number_pattern
        + r"\s*"
        + label_pattern,

        label_pattern
        + r"\s*[:\-]?\s*"
        + number_pattern,
    )

    for pattern in patterns:

        match = re.search(
            pattern,
            text,
            flags=re.IGNORECASE,
        )

        if not match:
            continue

        parsed = parse_number(match.group(1))

        if parsed is not None:
            return parsed

    return None


def extract_header_data(
    text: str,
) -> dict[str, Optional[str]]:

    quote_number = None
    quote_date = None
    supplier_name = None

    number_patterns = (

        r"\b(?:DEVIS|QUOTE|PROFORMA|FACTURE)\s*"
        r"(?:N[°ºo]\s*)?"
        r"[:#\-]?\s*"
        r"([A-Z0-9][A-Z0-9/_\-]{2,})",

        r"\b(?:N[°ºo]|NUMERO|NO)\s*"
        r"(?:DEVIS)?\s*[:#\-]?\s*"
        r"([A-Z0-9][A-Z0-9/_\-]{2,})",
    )

    for pattern in number_patterns:

        match = re.search(
            pattern,
            text,
            flags=re.IGNORECASE,
        )

        if match:
            quote_number = match.group(1).strip()
            break

    date_patterns = (
        r"\b(\d{1,2}[/-]\d{1,2}[/-]\d{4})\b",
        r"\b(\d{4}-\d{2}-\d{2})\b",
    )

    for pattern in date_patterns:

        match = re.search(pattern, text)

        if not match:
            continue

        raw_date = match.group(1)

        try:

            if re.fullmatch(r"\d{4}-\d{2}-\d{2}", raw_date):

                parsed_date = datetime.strptime(
                    raw_date,
                    "%Y-%m-%d",
                )

            else:

                date_format = (
                    "%d/%m/%Y"
                    if "/" in raw_date
                    else "%d-%m-%Y"
                )

                parsed_date = datetime.strptime(
                    raw_date,
                    date_format,
                )

            quote_date = parsed_date.strftime("%d/%m/%Y")
            break

        except ValueError:
            continue

    supplier_markers = (
        "sarl",
        "suarl",
        "societe",
        "company",
        "fournisseur",
        "industrie",
    )

    for line in text.splitlines()[:40]:

        candidate = clean_cell(
            re.sub(r"^#{1,6}\s*", "", line)
        )

        if (
            not candidate
            or len(candidate) > 120
            or "|" in candidate
        ):
            continue

        normalized = normalize_label(candidate)

        if any(
            normalize_label(marker) in normalized
            for marker in supplier_markers
        ):

            supplier_name = candidate
            break

    return {
        "quote_number": quote_number,
        "quote_date": quote_date,
        "supplier_name": supplier_name,
    }


# ============================================================================
# 15. EXTRACTION DES TOTAUX
# ============================================================================

def extract_totals(text: str) -> QuoteTotals:

    total_ht_patterns = (
        r"total\s*(?:h\s*\.?\s*t|hors\s*taxe)",
        r"net\s*ht",
        r"sous\s*total\s*ht",
    )

    tax_patterns = (
        r"t\s*\.?\s*v\s*\.?\s*a\s*\.?",
        r"total\s*taxe",
        r"montant\s*de\s*la\s*tva",
        r"vat\s*amount",
    )

    stamp_patterns = (
        r"timbre\s*fiscal",
        r"droit\s*de\s*timbre",
        r"fiscal\s*stamp",
    )

    total_ttc_patterns = (
        r"total\s*(?:t\s*\.?\s*t\s*\.?\s*c|toutes\s*taxes\s*comprises)",
        r"net\s*a\s*payer",
        r"montant\s*a\s*payer",
        r"total\s*general",
        r"total\s*due",
    )

    def first_match(
        patterns: tuple[str, ...],
    ) -> Optional[float]:

        for pattern in patterns:

            amount = find_amount_before_label(
                text,
                pattern,
            )

            if amount is not None:
                return amount

        return None

    return QuoteTotals(
        total_ht=first_match(total_ht_patterns),
        total_tax=first_match(tax_patterns),
        fiscal_stamp=first_match(stamp_patterns),
        total_ttc=first_match(total_ttc_patterns),
    )


# ============================================================================
# 16. VALIDATION DES ARTICLES
# ============================================================================

def validate_item_calculations(
    items: list[QuoteItem],
    warnings: list[str],
) -> None:

    for item in items:

        if (
            item.unit_price_ht is None
            and item.unit_price_ttc is None
        ):

            warnings.append(
                f"Prix unitaire absent pour la ligne "
                f"{item.line_number} ({item.designation[:80]})."
            )

        calculation_labels = (
            ("line_total_ht_calculated", "montant HT"),
            ("line_total_ttc_calculated", "montant TTC"),
            ("unit_price_ht_calculated", "prix unitaire HT"),
            ("unit_price_ttc_calculated", "prix unitaire TTC"),
        )

        for key, label in calculation_labels:

            if item.raw_data.get(key):

                warnings.append(
                    f"Le {label} de la ligne "
                    f"{item.line_number} a été calculé ou déduit."
                )

        reason = item.raw_data.get(
            "discount_not_applied_reason"
        )

        if (
            item.raw_data.get("discount_rates_detected")
            and reason
        ):

            warnings.append(
                f"Remise non appliquée à la ligne "
                f"{item.line_number} : {reason}"
            )


# ============================================================================
# 17. VALIDATION DES TOTAUX
# ============================================================================

def validate_quote_totals(
    totals: QuoteTotals,
    warnings: list[str],
) -> None:

    ht = to_decimal(totals.total_ht)
    tax = to_decimal(totals.total_tax)
    stamp = to_decimal(totals.fiscal_stamp)
    ttc = to_decimal(totals.total_ttc)

    if ht is None or ttc is None:
        return

    calculated = (
        ht
        + (tax or Decimal("0"))
        + (stamp or Decimal("0"))
    )

    if abs(calculated - ttc) > MONEY_TOLERANCE:

        warnings.append(
            "Les totaux HT, TVA, timbre fiscal et TTC "
            "ne concordent pas. Vérification manuelle nécessaire."
        )


# ============================================================================
# 18. FONCTION PRINCIPALE
# ============================================================================

def extract_quote(
    file_path: Path,
) -> QuoteExtractionResponse:

    extraction_start = time.perf_counter()

    file_path = Path(file_path)

    if not file_path.is_file():
        raise FileNotFoundError(
            f"Document introuvable : {file_path}"
        )

    if file_path.suffix.lower() not in VALID_EXTENSIONS:
        raise ValueError(
            f"Format non pris en charge : {file_path.suffix}"
        )

    warnings: list[str] = []

    logger.info(
        "Début de l'extraction du devis : %s",
        file_path.name,
    )

    # ------------------------------------------------------------------
    # PHASE 1 : CONVERSION DOCLING
    # ------------------------------------------------------------------

    phase_start = time.perf_counter()

    try:

        with _converter_lock:
            result = converter.convert(str(file_path))

    except Exception:

        logger.exception(
            "Erreur pendant la conversion Docling : %s",
            file_path.name,
        )

        raise

    document = result.document

    docling_duration = time.perf_counter() - phase_start

    logger.info(
        "PERFORMANCE | Docling : %.2f s",
        docling_duration,
    )

    # ------------------------------------------------------------------
    # PHASE 2 : EXPORT MARKDOWN
    # ------------------------------------------------------------------
    # ------------------------------------------------------------------
    # PHASE 2 : EXPORT MARKDOWN
    # ------------------------------------------------------------------

    phase_start = time.perf_counter()

    try:
        markdown = document.export_to_markdown() or ""

    except Exception as error:
        logger.exception(
            "Erreur pendant l'export Markdown : %s",
            error,
        )
        markdown = ""

    markdown_lines = markdown.splitlines()

    logger.info(
        "DOCLING DIAGNOSTIC | Markdown : %s caractères | %s lignes",
        len(markdown),
        len(markdown_lines),
    )

    # Diagnostic limité aux 100 premières lignes.
    for index, line in enumerate(markdown_lines[:100], start=1):
        logger.info(
            "MARKDOWN BRUT | ligne %s : %s",
            index,
            repr(line[:1500]),
        )

    markdown_table_lines = [
        line
        for line in markdown_lines
        if "|" in line
    ]

    logger.info(
        "DOCLING DIAGNOSTIC | Lignes Markdown contenant | : %s",
        len(markdown_table_lines),
    )

    logger.info(
        "PERFORMANCE | Markdown : %.2f s",
        time.perf_counter() - phase_start,
    )

    if (
        not markdown.strip()
        and not (getattr(document, "tables", None) or [])
    ):
        raise ValueError(
            "Docling n'a retourné aucun contenu exploitable."
        )

    # ------------------------------------------------------------------
    # PHASE 3 : INFORMATIONS GÉNÉRALES
    # ------------------------------------------------------------------

    header = extract_header_data(markdown)
    totals = extract_totals(markdown)

    # ------------------------------------------------------------------
    # PHASE 4 : TABLEAUX STRUCTURÉS
    # ------------------------------------------------------------------

    phase_start = time.perf_counter()

    structured_items = extract_items_from_structured_tables(
        document,
        warnings,
    )

    logger.info(
        "PERFORMANCE | Tableaux structurés : %.2f s | %s article(s)",
        time.perf_counter() - phase_start,
        len(structured_items),
    )

    # ------------------------------------------------------------------
    # PHASE 5 : MARKDOWN
    # ------------------------------------------------------------------

    phase_start = time.perf_counter()

    markdown_items = extract_items_from_markdown(
        markdown,
        warnings,
    )

    logger.info(
        "PERFORMANCE | Extraction Markdown : %.2f s | %s article(s)",
        time.perf_counter() - phase_start,
        len(markdown_items),
    )

    # ------------------------------------------------------------------
    # PHASE 6 : FUSION
    # ------------------------------------------------------------------

    items = merge_extracted_items(
        structured_items,
        markdown_items,
    )

    logger.info(
        "PERFORMANCE | Fusion : %s article(s)",
        len(items),
    )

    # ------------------------------------------------------------------
    # PHASE 7 : CONTRÔLES DE COMPLÉTUDE
    # ------------------------------------------------------------------

    if not header["quote_number"]:
        warnings.append("Numéro du devis non détecté.")

    if not header["quote_date"]:
        warnings.append("Date du devis non détectée.")

    if not header["supplier_name"]:
        warnings.append(
            "Nom du fournisseur non identifié avec certitude."
        )

    if not items:
        warnings.append(
            "Aucun article exploitable détecté. "
            "Vérifiez le document, l'OCR et la structure du tableau."
        )

    if totals.total_ht is None:
        warnings.append("Total HT non détecté.")

    if totals.total_tax is None:
        warnings.append("Montant total de TVA non détecté.")

    if totals.total_ttc is None:
        warnings.append("Total TTC non détecté.")

       # ------------------------------------------------------------------
    # PHASE 8 : VALIDATION
    # ------------------------------------------------------------------

    validate_item_calculations(
        items,
        warnings,
    )

    validate_quote_totals(
        totals,
        warnings,
    )

    # Suppression des avertissements strictement identiques.
    warnings = list(dict.fromkeys(warnings))

    # Enregistrement des avertissements dans les logs Docker.
    for warning in warnings:
        logger.warning(
            "EXTRACTION AVERTISSEMENT | %s",
            warning,
        )
    # ------------------------------------------------------------------
    # PHASE 9 : LOGS
    # ------------------------------------------------------------------

    total_duration = time.perf_counter() - extraction_start

    logger.info(
        "PERFORMANCE | TOTAL : %.2f s | Docling : %.2f s | "
        "Articles : %s | Avertissements : %s",
        total_duration,
        docling_duration,
        len(items),
        len(warnings),
    )

    for item in items:
        logger.info(
            "ARTICLE | ligne=%s | ref=%s | qte=%s | "
            "PU_HT=%s | PU_TTC=%s | TOTAL_HT=%s | TOTAL_TTC=%s",
            item.line_number,
            item.supplier_reference,
            item.quantity,
            item.unit_price_ht,
            item.unit_price_ttc,
            item.line_total_ht,
            item.line_total_ttc,
        )

    # ------------------------------------------------------------------
    # PHASE 10 : RÉPONSE
    # ------------------------------------------------------------------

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