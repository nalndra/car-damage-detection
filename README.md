# Car Damage Detection

CarScope is a vehicle exterior damage inspection app. The Next.js frontend sends images to a FastAPI service, which runs the YOLO model from `models/best.onnx`.

## Requirements

- Node.js 20.9 or newer
- Python 3.10 or newer

## Run the backend

From the repository root:

```bash
python3 -m venv backend/.venv
source backend/.venv/bin/activate
python3 -m pip install -r backend/requirements.txt
python3 -m uvicorn main:app --app-dir backend --reload --host 127.0.0.1 --port 8000
```

The backend uses `models/best.onnx` by default. Set `YOLO_MODEL_PATH` to use a different model file.

## Run the frontend

In another terminal, from the repository root:

```bash
cd app
npm ci
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The example environment file points the frontend to the local backend at `http://127.0.0.1:8000`.

## Deployment

Deploy the FastAPI backend to a Python-capable service and the Next.js app to a frontend host. Set `INFERENCE_API_URL` in the frontend deployment environment to the backend's public base URL. GitHub stores this source code but does not run either service.

Keep local `.env.local` files and credentials out of Git. The model file is included; training datasets, checkpoints, and experiment outputs are excluded.
