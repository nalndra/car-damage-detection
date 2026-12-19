import json
from pathlib import Path


PRICING_PATH = Path(__file__).with_name("pricing.json")
with PRICING_PATH.open("r", encoding="utf-8") as handle:
    PRICING = json.load(handle)


def estimate_repair(category: str, workshop: str):
    class_rule = PRICING["classes"].get(category)
    if not class_rule:
        return {
            "minimum": None,
            "maximum": None,
            "available": False,
            "method": "Tidak tersedia",
            "verified": False,
            "unit": None,
            "sources": [],
            "reason": "Harga belum dikonfigurasi untuk kelas ini.",
        }

    workshop_key = "authorized" if "Authorized" in workshop else "general"
    workshop_rule = class_rule.get("workshops", {}).get(workshop_key)
    source_ids = (
        workshop_rule["sourceIds"]
        if workshop_rule
        else class_rule.get("sourceIds", [])
    )
    sources = [PRICING["sources"][source_id] for source_id in source_ids]

    if not workshop_rule:
        return {
            "minimum": None,
            "maximum": None,
            "available": False,
            "method": class_rule["method"],
            "verified": False,
            "unit": None,
            "sources": sources,
            "reason": class_rule["reason"],
        }

    return {
        "minimum": workshop_rule["minimum"],
        "maximum": workshop_rule["maximum"],
        "available": True,
        "method": class_rule["method"],
        "verified": False,
        "unit": workshop_rule["unit"],
        "sources": sources,
        "reason": class_rule["reason"],
    }
