
import re
import unicodedata
from decimal import Decimal, InvalidOperation
from typing import Any


def normalize_text(value: Any) -> str:
    """
    Normalisation destinée à comparer les champs textuels.
    Ne modifie jamais la valeur originale stockée.
    """
    if value is None:
        return ""

    text = str(value).strip().lower()

    text = unicodedata.normalize("NFKD", text)
    text = "".join(
        char for char in text
        if not unicodedata.combining(char)
    )

    text = re.sub(r"\s+", " ", text)
    text = re.sub(r"[^\w\s.-]", "", text)

    return text.strip()


def normalize_number(value: Any):
    """
    Normalise les nombres simples.
    Les formats monétaires et séparateurs locaux devront
    être traités par une normalisation métier dédiée.
    """
    if value is None:
        return None

    text = str(value).strip()
    text = text.replace(" ", "").replace(",", ".")

    try:
        return Decimal(text)
    except InvalidOperation:
        return None


def compare_values(
    expected: Any,
    extracted: Any,
    field_type: str = "text",
    tolerance: Decimal = Decimal("0.01")
) -> bool:

    if expected is None or extracted is None:
        return expected is None and extracted is None

    if field_type == "number":
        expected_number = normalize_number(expected)
        extracted_number = normalize_number(extracted)

        if expected_number is None or extracted_number is None:
            return False

        return abs(expected_number - extracted_number) <= tolerance

    return normalize_text(expected) == normalize_text(extracted)


def evaluate_fields(
    expected_data: dict,
    extracted_data: dict,
    field_types: dict | None = None
) -> dict:

    field_types = field_types or {}

    fields = set(expected_data.keys()) | set(extracted_data.keys())

    results = []

    correct = 0
    missing = 0
    incorrect = 0
    unexpected = 0

    for field in sorted(fields):
        expected = expected_data.get(field)
        extracted = extracted_data.get(field)

        expected_present = expected is not None and str(expected).strip() != ""
        extracted_present = extracted is not None and str(extracted).strip() != ""

        if expected_present and not extracted_present:
            status = "MISSING"
            missing += 1

        elif not expected_present and extracted_present:
            status = "UNEXPECTED"
            unexpected += 1

        elif not expected_present and not extracted_present:
            status = "NOT_APPLICABLE"

        elif compare_values(
            expected,
            extracted,
            field_type=field_types.get(field, "text")
        ):
            status = "CORRECT"
            correct += 1

        else:
            status = "INCORRECT"
            incorrect += 1

        results.append({
            "field_name": field,
            "expected_value": expected,
            "extracted_value": extracted,
            "status": status,
            "is_correct": status == "CORRECT"
        })

    evaluated = correct + missing + incorrect + unexpected

    accuracy = (
        correct / evaluated * 100
        if evaluated else 0
    )

    return {
        "accuracy": round(accuracy, 2),
        "fields_evaluated": evaluated,
        "fields_correct": correct,
        "fields_missing": missing,
        "fields_incorrect": incorrect,
        "fields_unexpected": unexpected,
        "field_results": results
    }
