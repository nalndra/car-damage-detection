# CarScope backend

Python FastAPI inference service using the existing YOLO11 ONNX model.

```bash
cd backend
python3 -m pip install -r requirements.txt
python3 -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

Optional environment variables:

- `YOLO_MODEL_PATH`: defaults to `models/best.onnx` at the repository root.
