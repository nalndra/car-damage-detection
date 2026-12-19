import json
from pathlib import Path
from typing import Any, Dict, List


PRICING_PATH = Path(__file__).with_name("pricing.json")
with PRICING_PATH.open("r", encoding="utf-8") as handle:
    PRICING: Dict[str, Any] = json.load(handle)

VALID_SEGMENTS = {item["id"]: item["label"] for item in PRICING["segments"]}
VALID_WORKSHOPS = {item["id"]: item["label"] for item in PRICING["workshops"]}


def normalize_workshop(workshop: str) -> str:
    value = (workshop or "").strip().lower()
    if value in VALID_WORKSHOPS:
        return value
    if "authorized" in value or "resmi" in value or "dealership" in value:
        return "authorized"
    return "general"


def normalize_segment(vehicle_segment: str) -> str:
    value = (vehicle_segment or "").strip().lower()
    if value in VALID_SEGMENTS:
        return value
    if any(token in value for token in ("premium", "mewah", "luxury", "eropa")):
        return "premium"
    if "suv" in value:
        return "suv"
    if any(token in value for token in ("mpv", "sedan")):
        return "mpv_sedan"
    if any(token in value for token in ("compact", "city", "hatchback", "lcgc")):
        return "compact"
    return "compact"


def get_segment_label(segment_id: str) -> str:
    return VALID_SEGMENTS.get(normalize_segment(segment_id), VALID_SEGMENTS["compact"])


def get_workshop_label(workshop_id: str) -> str:
    return VALID_WORKSHOPS.get(normalize_workshop(workshop_id), VALID_WORKSHOPS["general"])


def _resolve_sources(source_ids: List[str]) -> List[Dict[str, Any]]:
    resolved = []
    for source_id in source_ids:
        source = PRICING["sources"].get(source_id)
        if source:
            resolved.append({"id": source_id, **source})
    return resolved


def estimate_repair(
    category: str,
    workshop: str = "general",
    vehicle_segment: str = "compact",
) -> Dict[str, Any]:
    class_rule = PRICING["categories"].get(category)
    if not class_rule:
        return {
            "minimum": None,
            "maximum": None,
            "openEndedMax": False,
            "available": False,
            "method": "Tidak tersedia",
            "verified": False,
            "unit": None,
            "scopeNote": "Kategori kerusakan belum dikonfigurasi pada tabel tarif.",
            "reason": "Harga belum dikonfigurasi untuk kelas ini.",
            "sources": [],
        }

    workshop_id = normalize_workshop(workshop)
    segment_id = normalize_segment(vehicle_segment)

    workshop_rules = class_rule.get(workshop_id, {})
    rule = workshop_rules.get(segment_id) or workshop_rules.get("default")
    scope_note = class_rule.get("scopeNote", "")

    if not rule or not rule.get("available", False):
        source_ids = rule.get("sourceIds", []) if rule else []
        reason = (rule.get("reason") if rule else None) or scope_note or "Belum tersedia referensi harga publik yang sebanding."
        return {
            "minimum": None,
            "maximum": None,
            "openEndedMax": False,
            "available": False,
            "method": class_rule.get("method", "Perlu pemeriksaan teknisi"),
            "verified": False,
            "unit": None,
            "scopeNote": scope_note,
            "reason": reason,
            "sources": _resolve_sources(source_ids),
        }

    return {
        "minimum": rule["min"],
        "maximum": rule["max"],
        "openEndedMax": bool(rule.get("openEndedMax", False)),
        "available": True,
        "method": class_rule.get("method", "Perbaikan sesuai kategori"),
        "verified": False,
        "unit": class_rule.get("unit"),
        "scopeNote": scope_note,
        "reason": rule.get("reason") or scope_note,
        "sources": _resolve_sources(rule.get("sourceIds", [])),
    }
