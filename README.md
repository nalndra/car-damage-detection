<div align="center">

<h1>CarScope AI</h1>

<p><strong>Inspeksi awal kerusakan eksterior kendaraan berbasis computer vision</strong></p>

<p>Next.js · FastAPI · YOLO11m ONNX · Estimasi biaya berbasis referensi publik</p>

<p>
  <a href="https://app.jatayu2211.workers.dev/"><strong>Live Demo</strong></a>
</p>

</div>

CarScope AI menganalisis foto kendaraan untuk mendeteksi kerusakan eksterior. Hasilnya mencakup kotak deteksi, confidence, tingkat keparahan indikatif, serta referensi kisaran biaya perbaikan yang sesuai dengan jenis kendaraan dan bengkel pilihan.

> Hasil deteksi bukan diagnosis teknisi. Estimasi biaya bersifat indikatif, bukan penawaran resmi, dan dapat berbeda dari harga aktual bengkel.

## Isi README

- [Ringkasan fitur](#ringkasan-fitur)
- [Arsitektur](#arsitektur-sistem)
- [Model dan evaluasi](#model-dan-evaluasi)
- [Alur analisis backend](#alur-analisis-backend)
- [Estimasi biaya](#dasar-estimasi-biaya-dan-sumber)
- [API](#api-backend)
- [Menjalankan secara lokal](#menjalankan-aplikasi-secara-lokal)
- [Pemeriksaan](#pemeriksaan)
- [Deployment](#deployment)
- [Struktur repository](#struktur-repository)
- [Batasan](#batasan-dan-penggunaan-yang-bertanggung-jawab)

## Ringkasan fitur

### Landing page

- Hero dengan video latar yang menghormati pengaturan `prefers-reduced-motion`.
- Tutorial lima langkah penggunaan aplikasi beserta tips pengambilan foto dan batasan inspeksi.
- Ringkasan enam kategori kerusakan yang didukung.

### Workspace inspeksi

- Panduan cepat pengambilan foto (_Quick Photo Guide_) yang muncul saat pertama kali membuka inspeksi, dilengkapi opsi _Don't show this again_ (`localStorage`) dan tombol untuk membuka ulang kapan saja.
- Unggah atau drag-and-drop hingga 8 foto JPG, PNG, atau WebP; maksimum 15 MB per foto.
- Pilih segmen kendaraan, jenis bengkel, dan confidence threshold.
- Tinjau bounding box, confidence, severity, dan detail tiap deteksi.
- Beralih antar foto, tampilkan/sembunyikan kotak, zoom, geser gambar, dan ubah lebar panel.
- Lihat estimasi biaya indikatif beserta cakupan dan sumber referensinya.
- Ekspor laporan PDF berisi ringkasan, rincian deteksi, estimasi, sumber, dan gambar beranotasi.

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

| Komponen      | Teknologi                                       | Tanggung jawab                                                     |
| ------------- | ----------------------------------------------- | ------------------------------------------------------------------ |
| Frontend      | Next.js, React, TypeScript, Tailwind CSS        | Antarmuka inspeksi, unggah foto, visualisasi hasil, dan ekspor PDF |
| Proxy API     | Next.js Route Handler                           | Meneruskan data gambar dari frontend ke backend                    |
| Backend       | Python, FastAPI                                 | Validasi input, inferensi model, post-processing, dan respons JSON |
| Model         | YOLO11m dalam format ONNX                       | Mendeteksi enam kelas kerusakan eksterior                          |
| Runtime model | Ultralytics dan ONNX Runtime                    | Memuat dan menjalankan model                                       |
| Aturan harga  | `backend/pricing.py` dan `backend/pricing.json` | Menghitung kisaran biaya indikatif berdasarkan aturan              |

## Model dan evaluasi

Model terpilih adalah YOLO11m dari eksperimen `exp06_aug_tuned`, dilatih pada dataset CarDD yang berisi 4.000 gambar dan 8.740 anotasi kerusakan dalam enam kelas. Ringkasan evaluasi:

| Split    | Gambar | Precision | Recall |  mAP50 | mAP50–95 |
| -------- | -----: | --------: | -----: | -----: | -------: |
| Validasi |    810 |         — |      — | 0,7403 |   0,5882 |
| Test     |    374 |    0,7475 | 0,6641 | 0,7228 |   0,5711 |

Model inferensi berada di `models/best.onnx`. Detail eksperimen, metrik per kelas, dan analisis kesalahan tersedia di [`EXPERIMENTS.md`](EXPERIMENTS.md) dan folder `report/`.

Backend memuat model saat layanan dimulai. Tidak ada database atau penyimpanan riwayat; gambar diproses sebagai bagian dari permintaan analisis.

## Alur analisis backend

1. Backend menerima satu atau beberapa file gambar beserta nilai `confidence`, `vehicle_segment`, dan `workshop`.
2. Backend memvalidasi format, ukuran, jumlah file, dan rentang confidence.
3. Gambar dibaca, diputar sesuai metadata orientasi EXIF, lalu diberikan ke YOLO11m dengan ukuran inferensi 640 dan IoU 0,45.
4. Untuk setiap deteksi, backend menghasilkan kelas, koordinat bounding box, confidence, dan rasio luas bounding box terhadap gambar.
5. Tingkat keparahan ditentukan secara indikatif dari rasio luas bounding box: `Small` di bawah 0,2%, `Medium` di bawah 1,5%, dan `Large` mulai 1,5%.
6. Modul aturan harga memilih kisaran indikatif berdasarkan kategori, segmen kendaraan, dan preferensi bengkel. Tingkat keparahan dari bounding box tidak digunakan untuk menaikkan atau menurunkan harga.
7. Backend mengembalikan hasil dalam JSON dan frontend menampilkannya.

**Batasan interpretasi:** luas bounding box pada foto bukan ukuran fisik kerusakan. Aplikasi menampilkan jumlah deteksi terpisah dari agregasi biaya. Untuk mencegah penghitungan berulang pada satu foto, biaya dibatasi maksimal satu estimasi per kategori per gambar, lalu dijumlahkan lintas gambar. Sistem tidak mengenali apakah foto dari sisi berbeda menunjukkan kerusakan fisik yang sama; totalnya tetap indikatif, bukan tagihan atau jumlah panel terverifikasi. Kategori tanpa harga sebanding ditampilkan sebagai “Belum tersedia”. Nilai `verified: false` berarti angka tersebut belum menjadi tarif resmi atau penawaran bengkel.

## Dasar estimasi biaya dan sumber

Angka berikut merangkum rentang indikatif yang tersedia di `backend/pricing.json`, dengan sumber diakses pada 19 Desember 2026. Nilai yang dipakai dipilih berdasarkan kategori, segmen kendaraan, dan bengkel. Artikel sumber adalah panduan publik, bukan daftar harga yang berlaku untuk semua bengkel; harga bergantung pada kota, model dan tahun kendaraan, ukuran panel, metode perbaikan, suku cadang, serta tingkat kerusakan.

| Kategori deteksi |                          Bengkel umum |                          Bengkel resmi | Batas penerapan                                                                                              |
| ---------------- | ------------------------------------: | -------------------------------------: | ------------------------------------------------------------------------------------------------------------ |
| Dent             |        Rp350.000–Rp800.000+ per panel |       Rp620.000–Rp1.900.000+ per panel | Rentang berubah menurut segmen kendaraan; bukan harga per kotak deteksi                                      |
| Scratch          |        Rp200.000–Rp800.000+ per panel |       Rp700.000–Rp1.900.000+ per panel | Rentang berubah menurut segmen dan kedalaman goresan                                                         |
| Crack            |                        Belum tersedia |                         Belum tersedia | Referensi yang ditemukan tidak memberi kisaran sebanding untuk retak bodi                                    |
| Glass shatter    | Rp550.000–Rp6.000.000 per penggantian | Rp500.000–Rp6.000.000+ per penggantian | Rentang lintas posisi kaca dan model; kaca OEM/kendaraan premium bisa melampaui batas                        |
| Lamp broken      |                        Belum tersedia |                         Belum tersedia | Biaya reparasi mika berbeda dari penggantian unit lampu; bukti harga yang ada belum cukup untuk kisaran umum |
| Tire flat        | Rp10.000–Rp275.000 per titik tambalan |                         Belum tersedia | Metode umum hingga press silikon; bengkel resmi tidak memiliki tarif tambal yang sebanding                   |

Daftar lengkap sumber, tanggal publikasi dan akses, serta catatan cakupan dipelihara di `backend/pricing.json`. Sebagian referensi pilihan:

| Penerbit dan tautan sumber                                                                                                                                                                                               | Harga yang dilaporkan sumber                                                                                                                                                                                             | Dipakai untuk                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| [Daihatsu Indonesia — biaya body repair di berbagai jenis bengkel](https://daihatsu.co.id/tips-and-event/tips-sahabat/detail-content/segini-kira-kira-biaya-body-repair-mobil-di-berbagai-jenis-bengkel/) (9 April 2025) | Bengkel umum: Rp350.000–Rp600.000 panel kecil dan Rp600.000–Rp800.000 panel besar. Bengkel resmi: Rp700.000–Rp1.500.000 per panel.                                                                                       | Sumber utama rentang penyok/goresan; membedakan umum dan resmi.                                                |
| [IDN Times — biaya servis bodi mobil lecet](https://www.idntimes.com/automotive/car/estimasi-berapa-biaya-servis-bodi-mobil-yang-lecet-q9t01-00-lp9v2-zlmdrb) (23 Oktober 2025)                                          | Bengkel umum: Rp200.000–Rp450.000 untuk lecet ringan dan Rp350.000–Rp800.000 untuk sedang/dalam. Bengkel resmi: Rp800.000–Rp1.000.000 untuk ringan/sedang; panel tertentu atau pengecatan ulang total dapat lebih mahal. | Pembanding rentang goresan dan tingkat kerusakan.                                                              |
| [IMJ Spesialis Kaca Mobil — biaya kaca dan jasa pasang](https://imj-spesialiskacamobil.com/blog/biaya-ganti-kaca-mobil-dan-jasa-pasang-ini-rinciannya/) (7 Maret 2025)                                                   | Contoh Daihatsu Xenia: kaca samping Rp250.000–Rp350.000, jasa pasang sekitar Rp300.000, lis mulai Rp85.000. Kaca depan beserta lem, lis, dan pemasangan sekitar Rp1.600.000.                                             | Contoh komponen dan ongkos pasang dari bengkel spesialis di Jakarta; bukan tarif nasional.                     |
| [Mashable Indonesia — panduan biaya ganti kaca](https://id.mashable.com/otomotif/16112/biaya-ganti-kaca-mobil-bikin-kaget-simak-panduan-lengkap-sebelum-ke-bengkel) (18 September 2025)                                  | Rangkuman panduan Suzuki: kaca depan Rp1.500.000 hingga lebih dari Rp6.000.000; belakang Rp1.000.000–Rp4.000.000; samping Rp500.000–Rp2.500.000 per panel. Jasa pasang Rp600.000–Rp1.500.000.                            | Pembanding lintas posisi kaca dan model; nilai total bergantung komponen dan jasa.                             |
| [Astra Credit Companies (ACC) — biaya tambal ban dan metode](https://www.acc.co.id/info-terkini/cek-info-biaya-tambal-ban-mobil-beserta-metodenya) (26 Maret 2025)                                                       | Tip-top Rp10.000; bakar Rp10.000–Rp30.000; payung Rp15.000–Rp35.000; cacing Rp25.000–Rp35.000; press mulai Rp100.000; press silikon dapat mencapai Rp275.000.                                                            | Referensi metode dan rentang harga tambal ban; harga bergantung lokasi bengkel.                                |
| [SEVA — harga tambal ban 2025](https://www.seva.id/blog/berapa-harga-tambal-ban-ini-biaya-jenis-tips-biar-nggak-kena-mahal-di-2025-ro) (1 Agustus 2025)                                                                  | Tambal cacing Rp20.000–Rp40.000; tip-top Rp40.000–Rp80.000; press/oven Rp70.000–Rp150.000.                                                                                                                               | Pembanding harga tambal per titik; artikel menyebut variasi menurut lokasi, kendaraan, dan kerusakan.          |
| [Auto2000 — biaya perbaikan di bengkel Body & Paint](https://auto2000.co.id/berita-dan-tips/biaya-perbaikan-di-bengkel-body-and-paint-auto2000) (26 Februari 2025)                                                       | Tidak mencantumkan tarif universal. Harga bergantung pada jenis mobil, area, tingkat kerusakan, material, dan proses pengerjaan.                                                                                         | Menjelaskan mengapa harga bengkel resmi tidak dapat diperkirakan sebagai satu angka tetap.                     |
| [Otomotifnet / GridOto — reparasi mika lampu pecah](https://otomotifnet.gridoto.com/read/233050781/solusi-murah-mika-lampu-mobil-pecah-biaya-perbaikannya-segini) (18 Desember 2021)                                     | Satu bengkel spesialis di Tangerang menyebut reparasi sekitar Rp300.000–Rp1.500.000, sesuai tingkat kerusakan.                                                                                                           | Dicantumkan sebagai konteks saja; satu bengkel dan artikel lama tidak cukup untuk mengisi estimasi umum lampu. |

Tabel di atas adalah ringkasan. Daftar sumber lengkap, tanggal akses, kisaran per segmen, dan catatan cakupan tersedia di `backend/pricing.json`; referensi terkait dikembalikan melalui API dan ditampilkan di aplikasi serta laporan PDF.

## API backend

| Metode dan path     | Fungsi                                           |
| ------------------- | ------------------------------------------------ |
| `GET /health`       | Memeriksa status layanan dan informasi model     |
| `GET /docs`         | Dokumentasi interaktif API FastAPI               |
| `POST /api/analyze` | Menerima gambar dan mengembalikan hasil analisis |

`POST /api/analyze` menerima `multipart/form-data`:

| Field             | Tipe           | Keterangan                                                                                                         |
| ----------------- | -------------- | ------------------------------------------------------------------------------------------------------------------ |
| `files`           | File, berulang | Foto JPG, PNG, atau WebP; maksimum 8 file dan 15 MB per file                                                       |
| `confidence`      | Angka          | Ambang deteksi antara 0,05–0,90; default 0,25                                                                      |
| `vehicle_segment` | Teks           | Segmen kendaraan (`compact`, `mpv_sedan`, `suv`, `premium`); default `compact`, dipakai untuk memilih aturan harga |
| `workshop`        | Teks           | `general` atau `authorized`; default `general`, estimasi tersedia jika ada referensi untuk kombinasinya            |

Respons berisi identitas model, parameter analisis, status dan versi referensi harga, disclaimer, serta hasil per gambar. Setiap deteksi mencakup kelas, confidence, koordinat bounding box, rasio luas, tingkat keparahan, dan estimasi beserta sumber jika tersedia.

## Struktur repository

```text
.
├── app/
│   ├── app/page.tsx        # Landing page dan tips pengambilan foto
│   ├── app/inspect/        # Workspace inspeksi, modal panduan foto, dan ekspor PDF
│   ├── app/api/infer/      # Proxy ke backend FastAPI
│   ├── public/             # Video, poster, tutorial, dan gambar demo
│   └── package.json        # Perintah dan dependensi frontend
├── backend/
│   ├── main.py             # Aplikasi FastAPI dan endpoint inferensi
│   ├── pricing.py          # Pemilihan estimasi biaya
│   ├── pricing.json        # Estimasi, segmen, bengkel, dan sumber
│   ├── requirements.txt    # Dependensi Python
│   └── Dockerfile          # Image deployment backend
├── models/
│   ├── best.onnx           # Model untuk inferensi
│   └── best.pt             # Model training
├── data/yolo/              # Konfigurasi dataset
├── report/                 # Evaluasi dan analisis model
├── runs/                   # Artefak eksperimen Ultralytics
├── docs/                   # Dokumentasi teknis
├── ipynb/                  # Notebook eksperimen
├── coded.ipynb             # Notebook pipeline proyek
├── EXPERIMENTS.md           # Ringkasan eksperimen
└── PRD.md                  # Latar belakang dan kebutuhan proyek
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

| Nama                | Digunakan oleh | Default / contoh                        | Fungsi                                                                     |
| ------------------- | -------------- | --------------------------------------- | -------------------------------------------------------------------------- |
| `INFERENCE_API_URL` | Frontend       | Contoh: `http://127.0.0.1:8000`         | Wajib diatur; URL dasar backend, route frontend menambahkan `/api/analyze` |
| `YOLO_MODEL_PATH`   | Backend        | `models/best.onnx` dari root repository | Opsional; mengganti lokasi file model jika diperlukan                      |

Jangan menambahkan `/api/analyze` ke nilai `INFERENCE_API_URL`; frontend menambahkan path tersebut secara otomatis. File `.env.local` bersifat lokal dan tidak perlu dimasukkan ke repository.

## Pemeriksaan

Jalankan pemeriksaan frontend dan unit test aturan harga dari direktori masing-masing:

```bash
cd app
npm run lint
npm run build

cd ../backend
python -m unittest
```

## Deployment

Aplikasi _live_ saat ini dapat diakses di <https://app.jatayu2211.workers.dev/>.

Frontend dapat dijalankan di Cloudflare Workers menggunakan adapter OpenNext. Backend tetap harus berjalan sebagai layanan Python terpisah. URL backend production diatur melalui `INFERENCE_API_URL` pada `app/wrangler.jsonc`; jangan arahkan konfigurasi Worker production ke `127.0.0.1`, karena alamat itu merujuk ke Worker sendiri, bukan komputer lokal atau Railway.

Cloudflare Quick Tunnel (`cloudflared tunnel --url http://localhost:8000`) dapat dipakai untuk demo sementara, tetapi bukan hosting backend permanen: URL dapat berubah, tidak ada jaminan uptime, dan komputer yang menjalankan backend harus tetap aktif. Untuk penggunaan yang stabil, deploy backend ke layanan yang mendukung Python/FastAPI.

### Deploy backend ke Railway

Repository menyediakan `backend/Dockerfile` untuk membangun image backend bersama model `models/best.onnx`.

1. Buat project Railway dan hubungkan repository GitHub ini.
2. Biarkan **Root Directory** kosong agar Railway menggunakan root repository dan file model ikut tersedia.
3. Tambahkan service variable `RAILWAY_DOCKERFILE_PATH` dengan nilai `/backend/Dockerfile`. Perintah build dan start sudah diatur di Dockerfile.
4. Deploy service, lalu buat public domain pada bagian **Settings → Networking**.
5. Uji `https://<domain-railway>/health`. Jika berhasil, atur nilai `INFERENCE_API_URL` di `app/wrangler.jsonc` ke `https://<domain-railway>`, lalu deploy frontend dari `app/` dengan `npm run deploy`.

Paket Railway Free saat ini mencantumkan batas 0,5 GB RAM dan 1 vCPU. Dependensi inferensi dan model dapat melampaui batas memori tersebut; jika service restart atau gagal memuat model, diperlukan resource lebih besar atau optimasi backend. Periksa [harga dan batas paket Railway](https://docs.railway.com/pricing/plans) sebelum deploy karena ketentuan dapat berubah.

## Batasan dan penggunaan yang bertanggung jawab

- Model hanya menganalisis kerusakan eksterior yang terlihat pada foto; kerusakan struktural atau internal tidak dapat disimpulkan.
- Kualitas hasil dipengaruhi sudut, pencahayaan, resolusi, dan kondisi foto.
- Confidence model bukan ukuran pasti kebenaran prediksi.
- Tingkat keparahan berbasis luas bounding box, bukan inspeksi fisik.
- Estimasi biaya belum divalidasi dengan data bengkel dan harus diperbarui sebelum dipakai untuk keputusan finansial.
- Hasil aplikasi sebaiknya dikonfirmasi melalui pemeriksaan langsung oleh teknisi atau bengkel.
