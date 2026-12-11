
from typing import Any


def quote_response_to_evaluation_data(response: Any) -> dict:
    """
    Convertit QuoteExtractionResponse en données normalisées
    pour le moteur d'évaluation.
    """

    data = {
        "quote_number": response.quote_number,
        "quote_date": response.quote_date,
        "supplier_name": response.supplier_name,

        # Totaux financiers
        "total_ht": response.totals.total_ht,
        "total_tax": response.totals.total_tax,
        "fiscal_stamp": response.totals.fiscal_stamp,
        "total_ttc": response.totals.total_ttc,

        # Les articles sont évalués séparément.
        "items": []
    }

    for item in response.items:
        data["items"].append({
            "line_number": item.line_number,
            "supplier_reference": item.supplier_reference,
            "designation": item.designation,
            "quantity": item.quantity,
            "unit_price_ht": item.unit_price_ht,
            "unit_price_ttc": item.unit_price_ttc,
            "tax_rate": item.tax_rate,
            "line_total_ht": item.line_total_ht,
            "line_total_ttc": item.line_total_ttc,
        })

    return data
