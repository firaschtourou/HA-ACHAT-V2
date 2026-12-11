
from app.evaluation.field_metrics import evaluate_fields

expected = {
    "supplier_name": "ABC Informatique",
    "designation": "Ordinateur HP ProBook",
    "quantity": "5",
    "unit_price_ttc": "2400.000",
    "vat": "19",
    "total_ttc": "12000"
}

extracted = {
    "supplier_name": "ABC Informatique",
    "designation": "Ordinateur HP ProBook",
    "quantity": "5",
    "unit_price_ttc": "2400",
    "total_ttc": "12000"
}

field_types = {
    "quantity": "number",
    "unit_price_ttc": "number",
    "vat": "number",
    "total_ttc": "number"
}

result = evaluate_fields(
    expected,
    extracted,
    field_types
)

print("Accuracy:", result["accuracy"], "%")
print("Missing:", result["fields_missing"])
print("Incorrect:", result["fields_incorrect"])

for field in result["field_results"]:
    print(field)
