
from typing import Optional

from pydantic import BaseModel, Field


class QuoteItem(BaseModel):
    line_number: int
    supplier_reference: Optional[str] = None
    designation: str
    quantity: Optional[float] = None
    unit_price_ht: Optional[float] = None
    unit_price_ttc: Optional[float] = None
    tax_rate: Optional[float] = None
    line_total_ht: Optional[float] = None
    line_total_ttc: Optional[float] = None
    raw_data: dict = Field(default_factory=dict)


class QuoteTotals(BaseModel):
    total_ht: Optional[float] = None
    total_tax: Optional[float] = None
    fiscal_stamp: Optional[float] = None
    total_ttc: Optional[float] = None


class QuoteExtractionResponse(BaseModel):
    success: bool
    filename: str
    quote_number: Optional[str] = None
    quote_date: Optional[str] = None
    supplier_name: Optional[str] = None
    currency: str = "TND"
    items: list[QuoteItem] = Field(default_factory=list)
    totals: QuoteTotals = Field(default_factory=QuoteTotals)
    raw_text: str = ""
    warnings: list[str] = Field(default_factory=list)
    model_name: str = "docling-2.140.0"
