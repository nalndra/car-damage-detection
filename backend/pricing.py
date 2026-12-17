import json
from pathlib import Path


PRICING_PATH = Path(__file__).with_name("pricing.json")
with PRICING_PATH.open("r", encoding="utf-8") as handle:
    PRICING = json.load(handle)


SEVERITY_MULTIPLIER = {"Small": 0.75, "Medium": 1.0, "Large": 1.45}


def estimate_repair(category: str, vehicle_segment: str, workshop: str, severity: str):
    class_rule = PRICING["classes"].get(category)
    if not class_rule:
        return {
            "minimum": 0,
            "maximum": 0,
            "method": "Tidak tersedia",
            "verified": False,
            "reason": "Harga belum dikonfigurasi untuk kelas ini.",
        }

    workshop_key = "authorized" if "Authorized" in workshop else "general"
    segment_key = "lcgc" if "LCGC" in vehicle_segment or "Compact & City Car" in vehicle_segment else (
        "premium" if "Premium" in vehicle_segment else "standard"
    )
    segment_multiplier = PRICING["segments"][segment_key]
    workshop_multiplier = PRICING["workshops"][workshop_key]
    severity_multiplier = SEVERITY_MULTIPLIER.get(severity, 1.0)

    minimum = round(class_rule["minimum"] * segment_multiplier * workshop_multiplier * severity_multiplier / 1000) * 1000
    maximum = round(class_rule["maximum"] * segment_multiplier * workshop_multiplier * severity_multiplier / 1000) * 1000

    return {
        "minimum": minimum,
        "maximum": maximum,
        "method": class_rule["method"],
        "verified": False,
        "source": class_rule["source"],
        "sourceUrl": class_rule["sourceUrl"],
        "lastVerified": class_rule["lastVerified"],
        "reason": "Data harga bersifat placeholder dan belum diverifikasi.",
    }
