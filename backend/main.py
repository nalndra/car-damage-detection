import os
from pathlib import Path
from typing import List

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, ImageOps
from ultralytics import YOLO

from pricing import estimate_repair


PROJECT_ROOT = Path(__file__).resolve().parent.parent
MODEL_PATH = Path(os.getenv("YOLO_MODEL_PATH", PROJECT_ROOT / "models" / "best.onnx"))
CLASS_NAMES = [
    "dent",
    "scratch",
    "crack",
    "glass shatter",
    "lamp broken",
    "tire flat",
]
MAX_FILE_BYTES = 15 * 1024 * 1024
ALLOWED_TYPES = {"image/jpeg", "image/png", "image/webp"}

app = FastAPI(title="CarScope Inference API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def load_model() -> None:
    if not MODEL_PATH.exists():
        raise RuntimeError(f"YOLO model not found at {MODEL_PATH}")
    app.state.model = YOLO(str(MODEL_PATH), task="detect")


@app.get("/health")
def health():
    return {
        "status": "ok",
        "model": str(MODEL_PATH),
        "classes": CLASS_NAMES,
        "imgsz": 640,
        "default_conf": 0.25,
    }


@app.post("/api/analyze")
async def analyze(
    files: List[UploadFile] = File(...),
    confidence: float = Form(0.25),
    vehicle_segment: str = Form("Compact & City Car"),
    workshop: str = Form("General Body Repair Workshop"),
):
    if not 0.05 <= confidence <= 0.90:
        raise HTTPException(status_code=422, detail="Confidence must be between 0.05 and 0.90.")
    if len(files) > 8:
        raise HTTPException(status_code=422, detail="A maximum of 8 images is supported.")

    results = []
    for index, upload in enumerate(files):
        if upload.content_type not in ALLOWED_TYPES:
            raise HTTPException(status_code=422, detail=f"{upload.filename}: unsupported image type.")

        data = await upload.read()
        if not data:
            raise HTTPException(status_code=422, detail=f"{upload.filename}: image is empty.")
        if len(data) > MAX_FILE_BYTES:
            raise HTTPException(status_code=422, detail=f"{upload.filename}: image exceeds 15 MB.")

        try:
            image = Image.open(__import__("io").BytesIO(data)).convert("RGB")
            image = ImageOps.exif_transpose(image)
        except Exception as exc:
            raise HTTPException(status_code=422, detail=f"{upload.filename}: corrupt or unreadable image.") from exc

        width, height = image.size
        prediction = app.state.model.predict(
            image,
            conf=float(confidence),
            imgsz=640,
            iou=0.45,
            verbose=False,
        )[0]

        detections = []
        boxes = prediction.boxes
        if boxes is not None:
            for box_index, box in enumerate(boxes):
                xyxy = box.xyxy[0].tolist()
                cls_id = int(box.cls[0].item())
                score = float(box.conf[0].item())
                x1, y1, x2, y2 = [float(value) for value in xyxy]
                box_width = max(0.0, x2 - x1)
                box_height = max(0.0, y2 - y1)
                area_ratio = (box_width * box_height) / max(1.0, width * height)
                area_threshold = 0.01
                if area_ratio < 0.002:
                    severity = "Small"
                elif area_ratio < 0.015:
                    severity = "Medium"
                else:
                    severity = "Large"

                category = CLASS_NAMES[cls_id] if 0 <= cls_id < len(CLASS_NAMES) else str(cls_id)
                detections.append(
                    {
                        "id": f"{index}-{box_index}",
                        "className": category,
                        "confidence": round(score, 4),
                        "box": [round(x1, 1), round(y1, 1), round(x2, 1), round(y2, 1)],
                        "areaRatio": round(area_ratio, 6),
                        "areaPercent": round(area_ratio * 100, 3),
                        "severity": severity,
                        "severityNote": "Indikatif; bounding box bukan ukuran kerusakan fisik yang akurat.",
                        "repair": estimate_repair(category, workshop),
                    }
                )

        results.append(
            {
                "id": f"image-{index}",
                "name": upload.filename or f"Image {index + 1}",
                "width": width,
                "height": height,
                "detections": detections,
            }
        )

    return {
        "model": "YOLO11m",
        "modelFile": MODEL_PATH.name,
        "confidence": confidence,
        "vehicleSegment": vehicle_segment,
        "workshop": workshop,
        "images": results,
        "pricingStatus": "indicative",
        "disclaimer": (
            "Kisaran biaya hanya tersedia untuk kategori dan preferensi bengkel yang didukung "
            "referensi harga publik. Angka body repair berlaku per panel, bukan per deteksi; "
            "harga kaca mencakup beberapa posisi/model, dan tambal ban hanya untuk kerusakan "
            "yang masih layak diperbaiki. Bounding box bukan ukuran fisik kerusakan. Harga aktual "
            "bergantung pada inspeksi, model/tahun kendaraan, lokasi, suku cadang, dan kebijakan "
            "bengkel. Hasil ini bukan diagnosis atau penawaran resmi."
        ),
    }
