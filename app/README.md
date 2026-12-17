# CarScope Next.js app

The frontend is the inspection workspace for the existing YOLO11 project.

```bash
cd app
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. The app expects the FastAPI backend at `http://127.0.0.1:8000`.

Environment variables:

```bash
INFERENCE_API_URL=http://127.0.0.1:8000
```
