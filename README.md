# CarScope AI

**CarScope AI** adalah aplikasi web untuk membantu inspeksi awal kerusakan eksterior kendaraan dari foto. Aplikasi menggunakan model deteksi objek YOLO11m untuk menemukan beberapa jenis kerusakan yang terlihat, kemudian menampilkan kotak deteksi, tingkat keyakinan model, tingkat keparahan indikatif, dan kisaran biaya perbaikan.

> **Catatan akademik:** Hasil deteksi dan estimasi biaya adalah informasi awal, bukan diagnosis bengkel atau penawaran resmi. Sistem hanya menilai kerusakan eksterior yang tampak pada gambar. Nilai harga pada implementasi ini masih berupa placeholder dan belum diverifikasi.

## Fitur aplikasi

- Mengunggah hingga 8 foto kendaraan dalam format JPG, PNG, atau WebP (maksimum 15 MB per foto).
- Memilih jenis kendaraan, preferensi bengkel, dan ambang confidence model.
- Menampilkan kategori kerusakan, bounding box, confidence, dan tingkat keparahan indikatif.
- Menyajikan kisaran biaya perbaikan serta mengekspor laporan inspeksi ke PDF.

Kategori yang dikenali model:

- Dent (penyok)
- Scratch (goresan)
- Crack (retak)
- Glass shatter (kaca pecah)
- Lamp broken (lampu rusak)
- Tire flat (ban kempis)

## Arsitektur sistem

```text
Pengguna
  │ mengunggah foto dan memilih parameter inspeksi
  ▼
Frontend Next.js
  │ POST /api/infer (multipart/form-data)
  ▼
Next.js API route
  │ meneruskan permintaan ke FastAPI
  ▼
Backend FastAPI
  │ memuat dan menjalankan model ONNX
  ├── YOLO11m: deteksi kelas dan bounding box
  ├── Post-processing: confidence dan tingkat keparahan indikatif
  └── pricing.py + pricing.json: kisaran biaya berbasis aturan
  │
  ▼
JSON hasil analisis → ditampilkan di frontend
```

Frontend dan backend merupakan dua layanan terpisah. Frontend meneruskan permintaan analisis melalui route `/api/infer`, sedangkan backend FastAPI menyediakan endpoint `/api/analyze`. Dengan cara ini, browser tidak memanggil layanan model secara langsung.

### Komponen utama

| Komponen | Teknologi | Tanggung jawab |
|---|---|---|
| Frontend | Next.js, React, TypeScript, Tailwind CSS | Antarmuka inspeksi, unggah foto, visualisasi hasil, dan ekspor PDF |
| Proxy API | Next.js Route Handler | Meneruskan data gambar dari frontend ke backend |
| Backend | Python, FastAPI | Validasi input, inferensi model, post-processing, dan respons JSON |
| Model | YOLO11m dalam format ONNX | Mendeteksi enam kelas kerusakan eksterior |
| Runtime model | Ultralytics dan ONNX Runtime | Memuat dan menjalankan model |
| Aturan harga | `backend/pricing.py` dan `backend/pricing.json` | Menghitung kisaran biaya indikatif berdasarkan aturan |

Model disimpan di `models/best.onnx`. Backend memuat model saat layanan dimulai. Tidak ada database atau fitur penyimpanan riwayat pada implementasi ini; gambar diproses sebagai bagian dari permintaan analisis.

## Alur analisis backend

1. Backend menerima satu atau beberapa file gambar beserta nilai `confidence`, `vehicle_segment`, dan `workshop`.
2. Backend memvalidasi format, ukuran, jumlah file, dan rentang confidence.
3. Gambar dibaca, diputar sesuai metadata orientasi EXIF, lalu diberikan ke YOLO11m dengan ukuran inferensi 640 dan IoU 0,45.
4. Untuk setiap deteksi, backend menghasilkan kelas, koordinat bounding box, confidence, dan rasio luas bounding box terhadap gambar.
5. Tingkat keparahan ditentukan secara indikatif dari rasio luas bounding box: `Small` di bawah 0,2%, `Medium` di bawah 1,5%, dan `Large` mulai 1,5%.
6. Modul aturan harga mengambil kisaran dasar menurut kategori dan menyesuaikannya dengan segmen kendaraan, preferensi bengkel, serta tingkat keparahan.
7. Backend mengembalikan hasil dalam JSON dan frontend menampilkannya.

**Batasan interpretasi:** luas bounding box pada foto bukan ukuran fisik kerusakan. Tingkat keparahan bukan hasil pengukuran teknis kendaraan. Kisaran biaya pada `pricing.json` berstatus placeholder (`verified: false`) dan tidak boleh dianggap sebagai harga pasar yang telah divalidasi.

## API backend

| Metode dan path | Fungsi |
|---|---|
| `GET /health` | Memeriksa status layanan dan informasi model |
| `GET /docs` | Dokumentasi interaktif API FastAPI |
| `POST /api/analyze` | Menerima gambar dan mengembalikan hasil analisis |

`POST /api/analyze` menerima `multipart/form-data`:

| Field | Tipe | Keterangan |
|---|---|---|
| `files` | File, berulang | Foto JPG, PNG, atau WebP; maksimum 8 file dan 15 MB per file |
| `confidence` | Angka | Ambang deteksi antara 0,05–0,90; default 0,25 |
| `vehicle_segment` | Teks | Segmen kendaraan untuk aturan estimasi biaya |
| `workshop` | Teks | Preferensi bengkel untuk aturan estimasi biaya |

Respons berisi informasi model, parameter analisis, dan daftar hasil per gambar. Setiap deteksi mencakup kelas, confidence, koordinat bounding box, rasio luas, tingkat keparahan, serta kisaran biaya indikatif.

## Struktur repository

```text
.
├── app/                    # Frontend Next.js dan route proxy /api/infer
├── backend/
│   ├── main.py             # Aplikasi FastAPI dan endpoint inferensi
│   ├── pricing.py          # Perhitungan kisaran biaya
│   ├── pricing.json        # Aturan kategori, segmen, dan bengkel
│   └── requirements.txt    # Dependensi Python backend
└── models/
    └── best.onnx           # Model YOLO11m untuk inferensi
```

## Menjalankan aplikasi secara lokal

Semua perintah di bawah ini dijalankan dari **root repository**.

### 1. Jalankan backend

Buka terminal pertama:

```bash
python3 -m venv backend/.venv
source backend/.venv/bin/activate
python3 -m pip install -r backend/requirements.txt
python3 -m uvicorn main:app --app-dir backend --reload --host 127.0.0.1 --port 8000
```

Pastikan model tersedia di `models/best.onnx`. Setelah backend aktif:

- Health check: <http://127.0.0.1:8000/health>
- Dokumentasi API: <http://127.0.0.1:8000/docs>

### 2. Jalankan frontend

Buka terminal kedua:

```bash
cd app
npm ci
cp .env.example .env.local
npm run dev
```

Frontend tersedia di <http://localhost:3000>. File `app/.env.example` mengarahkan proxy ke backend lokal di `http://127.0.0.1:8000`.

### Environment variable

| Nama | Digunakan oleh | Default / contoh | Fungsi |
|---|---|---|---|
| `INFERENCE_API_URL` | Frontend | `http://127.0.0.1:8000` | URL dasar backend; route frontend menambahkan `/api/analyze` |
| `YOLO_MODEL_PATH` | Backend | `models/best.onnx` dari root repository | Mengganti lokasi file model jika diperlukan |

Jangan menambahkan `/api/analyze` ke nilai `INFERENCE_API_URL`; frontend menambahkan path tersebut secara otomatis. File `.env.local` bersifat lokal dan tidak perlu dimasukkan ke repository.

## Deployment

Frontend dapat dijalankan di Cloudflare Workers menggunakan adapter OpenNext. Backend tetap harus berjalan sebagai layanan Python terpisah. Atur `INFERENCE_API_URL` pada konfigurasi environment Worker ke URL dasar backend yang dapat diakses publik.

Cloudflare Quick Tunnel (`cloudflared tunnel --url http://localhost:8000`) dapat dipakai untuk demo sementara, tetapi bukan hosting backend permanen: URL dapat berubah, tidak ada jaminan uptime, dan komputer yang menjalankan backend harus tetap aktif. Untuk penggunaan yang stabil, deploy backend ke layanan yang mendukung Python/FastAPI.

### Deploy backend ke Railway

Repository menyediakan `backend/Dockerfile` untuk membangun image backend bersama model `models/best.onnx`.

1. Buat project Railway dan hubungkan repository GitHub ini.
2. Biarkan **Root Directory** kosong agar Railway menggunakan root repository dan file model ikut tersedia.
3. Tambahkan service variable `RAILWAY_DOCKERFILE_PATH` dengan nilai `/backend/Dockerfile`. Perintah build dan start sudah diatur di Dockerfile.
4. Deploy service, lalu buat public domain pada bagian **Settings → Networking**.
5. Uji `https://<domain-railway>/health`. Jika berhasil, atur `INFERENCE_API_URL` di Cloudflare Worker ke `https://<domain-railway>` dan deploy ulang frontend.

Paket Railway Free saat ini mencantumkan batas 0,5 GB RAM dan 1 vCPU. Dependensi inferensi dan model dapat melampaui batas memori tersebut; jika service restart atau gagal memuat model, diperlukan resource lebih besar atau optimasi backend. Periksa [harga dan batas paket Railway](https://docs.railway.com/pricing/plans) sebelum deploy karena ketentuan dapat berubah.

## Batasan dan penggunaan yang bertanggung jawab

- Model hanya menganalisis kerusakan eksterior yang terlihat pada foto; kerusakan struktural atau internal tidak dapat disimpulkan.
- Kualitas hasil dipengaruhi sudut, pencahayaan, resolusi, dan kondisi foto.
- Confidence model bukan ukuran pasti kebenaran prediksi.
- Tingkat keparahan berbasis luas bounding box, bukan inspeksi fisik.
- Estimasi biaya belum divalidasi dengan data bengkel dan harus diperbarui sebelum dipakai untuk keputusan finansial.
- Hasil aplikasi sebaiknya dikonfirmasi melalui pemeriksaan langsung oleh teknisi atau bengkel.
