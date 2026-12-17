# Log Eksperimen Deteksi Kerusakan Body Mobil (CarDD + YOLO11)

- **Dataset:** CarDD (`issamjebnouni/cardd`), 4.000 gambar (Train: 2.816, Val: 810, Test: 374), 6 kelas.
- **Seed tetap:** `seed=0`
- **Lingkungan:** Google Colab (NVIDIA L4 GPU), PyTorch 2.14.1+cu130, Ultralytics 8.4.240.
- **Catatan metrik:** Nilai `mAP50-95 (val)` dan `AP per kelas` diambil dari evaluasi `best.pt` pada split `val` agar konsisten antar eksperimen.

## 1. Tabel Ringkasan Eksperimen (Validation Set)

| ID | Tanggal | Model | Perubahan vs acuan | epochs | imgsz | batch | mAP50 (val) | mAP50-95 (val) | AP terendah (kelas) | Catatan |
|---|---|---|---|---|---|---|---|---|---|---|
| exp01 | 2026-12-16 | yolo11n | baseline (default) | 50 | 640 | 16 | 0.7084 | 0.5622 | 0.1657 (crack) | Best epoch 48; kelas minoritas sudah tinggi (>0.90), bottleneck di crack/dent/scratch |
| exp02 | 2026-12-16 | yolo11s | naikkan ukuran model ke small (vs exp01) | 50 | 640 | 16 | 0.7400 | 0.5850 | 0.2181 (crack) | Kenaikan terbesar (+0.0228 mAP50-95); AP crack melonjak +0.0524 |
| exp03 | 2026-12-16 | yolo11m | naikkan ukuran model ke medium (vs exp02) | 50 | 640 | 16 | 0.7383 | 0.5875 | 0.2300 (crack) | Naik tipis (+0.0025 vs exp02); terpilih sebagai model dasar (BEST_BASE) |
| exp04 | 2026-12-16 | yolo11m | epochs=100, patience=20 (vs exp03) | 100 | 640 | 16 | 0.7338 | 0.5871 | 0.2314 (crack) | Best epoch 76; performa setara exp03, model sudah konvergen di ~50 epoch |
| exp05 | 2026-12-16 | yolo11m | imgsz=800, batch=8 (vs exp03) | 50 | 800 | 8 | 0.7360 | 0.5819 | 0.2259 (crack) | Turun -0.0056 vs exp03; diduga efek penurunan batch size ke 8 pada 50 epoch |
| exp06 | 2026-12-16 | yolo11m | augmentasi (mosaic=1.0, copy_paste=0.1, hsv_v=0.4, scale=0.6) vs exp03 | 50 | 640 | 16 | 0.7403 | 0.5882 | 0.2357 (crack) | **Model terbaik (terpilih)**. Menaikkan seluruh kelas tersulit (dent, scratch, crack) |

## 2. Rincian AP50-95 per Kelas (Validation Set)

| ID | Model | mAP50-95 | dent | scratch | crack | glass shatter | lamp broken | tire flat |
|---|---|---|---|---|---|---|---|---|
| exp01 | yolo11n | 0.5622 | 0.3146 | 0.3189 | 0.1657 | 0.9444 | 0.7274 | 0.9022 |
| exp02 | yolo11s | 0.5850 | 0.3300 | 0.3250 | 0.2181 | 0.9577 | 0.7737 | 0.9057 |
| exp03 | yolo11m | 0.5875 | 0.3342 | 0.3378 | 0.2300 | 0.9460 | 0.7879 | 0.9108 |
| exp04 | yolo11m | 0.5871 | 0.3174 | 0.3276 | 0.2314 | 0.9477 | 0.7879 | 0.9108 |
| exp05 | yolo11m | 0.5819 | 0.3349 | 0.3396 | 0.2259 | 0.9348 | 0.7544 | 0.9111 |
| exp06 | yolo11m | 0.5882 | 0.3416 | 0.3439 | 0.2357 | 0.9446 | 0.7553 | 0.9083 |

## 3. Analisis & Kesimpulan Pemilihan Model

1. **Kapasitas model (`exp01` → `exp02` → `exp03`):** Menaikkan model dari `yolo11n` ke `yolo11s` memberikan lonjakan terbesar (+0.0228 mAP50-95) karena kapasitas ekstraksi fitur lebih memadai untuk kerusakan halus seperti `crack` dan `dent`. Kenaikan ke `yolo11m` tetap positif (+0.0025) namun mulai melandai, menandakan kapasitas model mendekati titik jenuh pada jumlah data latih ini.
2. **Penambahan epoch (`exp04`):** Memperpanjang training ke `epochs=100` (berhenti dengan *best epoch* 76) tidak menaikkan mAP50-95 dibanding `exp03` (0.5871 vs 0.5875), sehingga `yolo11m` dinilai sudah cukup konvergen di kisaran 50 epoch.
3. **Kenaikan resolusi (`exp05`):** Menaikkan `imgsz` ke 800 menurunkan mAP50-95 sebesar 0.0056 poin dibanding `exp03`. Dugaan penyebabnya adalah penurunan `batch` dari 16 ke 8 demi menjaga VRAM membuat estimasi statistik *BatchNorm* lebih fluktuatif dalam batas 50 epoch.
4. **Tuning augmentasi (`exp06`):** Menambahkan variasi pencahayaan (`hsv_v=0.4`), skala (`scale=0.6`), serta `copy_paste=0.1` menghasilkan mAP50 (0.7403) dan mAP50-95 (0.5882) tertinggi. Augmentasi ini meningkatkan ketiga kelas tersulit sekaligus: `dent` (0.3416), `scratch` (0.3439), dan `crack` (0.2357).
5. **Keputusan model terbaik:** **`exp06_aug_tuned`** (`yolo11m`, `imgsz=640`) dipilih sebagai model final karena mencatat mAP50-95 tertinggi pada *validation set* dan meraih AP terbaik pada seluruh kelas kerusakan permukaan yang menjadi *bottleneck* utama dataset CarDD.
