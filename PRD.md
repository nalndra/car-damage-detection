# PRD: Deteksi Kerusakan Body Mobil Multi-Sisi (CarDD + YOLO11)

Dokumen ini adalah panduan kerja untuk **2 orang (Muhammad Alvin Faa'iz & Nalendra Magi Jatayu)** yang mengerjakan secara terstruktur. Setiap perpindahan giliran dicatat di `HANDOFF.md` (template di bagian 11).

---

## 1. Ringkasan

| Item                | Isi                                                                                                                                                   |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Proyek              | Deteksi Kerusakan Body Mobil Multi-Sisi untuk Inspeksi Mobil Bekas                                                                                    |
| Tugas               | **Object detection** kerusakan body mobil (letak & jumlah kerusakan, bukan klasifikasi)                                                               |
| Dataset             | CarDD (Kaggle: `issamjebnouni/cardd`), 4.000 gambar, 8.740 instance, 6 kelas: `dent`, `scratch`, `crack`, `glass shatter`, `lamp broken`, `tire flat` |
| Model               | YOLO11 (Ultralytics), **fine-tuning dari pretrained COCO** (`yolo11n/s/m.pt`), pemenang: `exp06_aug_tuned` (`yolo11m`)                                |
| Lingkungan Training | Google Colab (GPU NVIDIA L4), penyimpanan di Google Drive (`MyDrive/TubesViskom/`)                                                                    |
| Output Akhir        | (1) model terbaik `best.pt` + ekspor `best.onnx`, (2) web app inspeksi multi-sisi dengan laporan ringkas, (3) tabel eksperimen dan laporan akhir      |

**Tujuan:** model yang valid, hasil eksperimen yang adil dan bisa dibandingkan, lalu diintegrasikan ke web app inspeksi mobil bekas dengan antarmuka yang menarik dan laporan ringkasan kondisi kendaraan yang transparan.

**Bukan tujuan:** training dari nol, segmentasi (mask), deployment cloud skala produksi penuh.

---

## 2. Gate 0: Verifikasi Dataset (SELESAI — LOLOS)

Masalah di notebook lama: `car.zip` hanya berisi `labels.csv` (label 0/1) tanpa anotasi bounding box, lalu membuat **box palsu** (`0.5 0.5 0.8 0.8`). Semua angka mAP lama tidak valid dan dibuang.

Checklist Gate 0 (Terverifikasi pada `issamjebnouni/cardd`):

- [x] Ada file anotasi **COCO `.json`** dengan `bbox` asli
- [x] Jumlah gambar **4.000** dan instance **8.740**
- [x] Ada 6 kelas sesuai CarDD: `['dent', 'scratch', 'crack', 'glass shatter', 'lamp broken', 'tire flat']`
- [x] Split asli tersedia: Train (2.816 gambar / 6.211 instance), Val (810 gambar / 1.744 instance), Test (374 gambar / 785 instance)
- [x] Visual check 5 sampel + box asli pas di area kerusakan (`report/gate0_visual_check.png`)

---

## 3. Struktur Folder (Google Drive)

```
MyDrive/TubesViskom/
├── PRD.md                  # dokumen ini
├── HANDOFF.md              # log serah-terima (entri terbaru di atas)
├── EXPERIMENTS.md          # tabel eksperimen, AP per kelas, dan analisis
├── coded.ipynb             # notebook pipeline Fase 0–6
├── data/
│   └── yolo/
│       └── data.yaml       # konfigurasi 6 kelas (dataset gambar di /content saat training)
├── runs/                   # output Ultralytics per eksperimen + evaluasi FINAL_TEST
├── models/                 # best.pt (38.63 MB) + best.onnx (76.72 MB) final
├── app/                    # source code web app (bebas tech stack) + README cara jalan
└── report/                 # grafik EDA, perbandingan exp, CF/PR test, error analysis, screenshot app
```

---

## 4. Aturan Kerja Tim

1. **Sinkronisasi via `HANDOFF.md`.** Setiap pergantian giliran dimulai dengan membaca entri terbaru dan diakhiri dengan menulis entri baru di atas.
2. **Jangan menimpa hasil lama.** Setiap eksperimen punya nama unik (`expXX_...`) dan `exist_ok=False`. Jangan hapus folder `runs/`.
3. **Satu perubahan per eksperimen.** Bandingkan dengan eksperimen acuan, ubah satu hal saja.
4. **Seed tetap** (`seed=0`) dan parameter (`imgsz`, `epochs`, `batch`) dicatat di `EXPERIMENTS.md`.
5. **Pilih model dengan `val`, laporkan akhir dengan `test` satu kali.** Split `test` tidak dipakai untuk memilih model atau threshold.
6. **Semua artefak penting disimpan di Drive** (`models/`, `runs/`, `report/`), bukan hanya di `/content`.
7. **Jangan ubah split data atau urutan kelas** setelah Fase 2 selesai.
8. Setiap fase punya **Definition of Done (DoD)**. Fase belum selesai sebelum DoD terpenuhi.

Pembagian tugas aktual (menyesuaikan ketersediaan GPU Colab Pro):

| Fase                | Status                    | Fokus Pengerjaan                                                                                                  |
| ------------------- | ------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| 0, 1, 2, 3, 4, 5, 6 | **Selesai**               | Verifikasi data, EDA, konversi, training & tuning `exp01`–`exp06` (NVIDIA L4), evaluasi final _test_, ekspor ONNX |
| 7                   | **Berjalan / Berikutnya** | Pembangunan Web App inspeksi multi-sisi + pengujian 3 foto baru                                                   |
| 8                   | **Berikutnya**            | Penyusunan laporan akhir dan kelengkapan dokumentasi di `report/`                                                 |

---

## 5. Pipeline per Fase

### Fase 0: Setup dan verifikasi dataset — [SELESAI]

- Mount Drive (`MyDrive/TubesViskom`), install `kagglehub`, `ultralytics`, `onnx`, `onnxslim`, `onnxruntime`.
- Gate 0 lolos penuh. Versi tercatat: Python 3.13.18, PyTorch 2.14.1+cu130, Ultralytics 8.4.240, NVIDIA L4.

### Fase 1: EDA — [SELESAI]

- Distribusi instance: `scratch` (3.595), `dent` (2.543), `crack` (898), `lamp broken` (704), `glass shatter` (681), `tire flat` (319).
- Rasio _class imbalance_: **11,27×** (`scratch` vs `tire flat`).
- Resolusi gambar bervariasi ~562–1000 px (lebar) × 333–1000 px (tinggi), rata-rata ~2,2 box per gambar (maks 13).
- Cek duplikat MD5 antar split: **0 gambar** _overlap_ (tidak ada kebocoran data).
- Distribusi ukuran box didominasi objek sangat kecil (area relatif < 1%). Grafik tersimpan di `report/eda_summary.png`.

### Fase 2: Konversi dan split — [SELESAI]

- Konversi COCO JSON ke format YOLO menggunakan split asli tanpa fallback box palsu.
- Jumlah file gambar == jumlah file label di semua split (Train 2.816, Val 810, Test 374).
- Visual check 6 sampel YOLO lolos; `data/yolo/data.yaml` tersimpan di Drive.

### Fase 3 & 4: Baseline, Eksplorasi, dan Tuning (`exp01`–`exp06`) — [SELESAI]

- Baseline `exp01` (`yolo11n`, 50 epoch, `imgsz=640`, `batch=16`) meraih Val mAP50 = 0,7084 dan mAP50-95 = 0,5622.
- Eksplorasi kapasitas model (`exp02` `yolo11s` -> 0,5850; `exp03` `yolo11m` -> 0,5875) memilih `yolo11m` sebagai model dasar.
- Tiga eksperimen tuning terkontrol dijalankan: `exp04` (`epochs=100` -> 0,5871), `exp05` (`imgsz=800, batch=8` -> 0,5819), dan `exp06` (tuning augmentasi `mosaic=1.0, copy_paste=0.1, hsv_v=0.4, scale=0.6` -> **0,5882**).
- **Model terbaik terpilih:** `exp06_aug_tuned` (`yolo11m`, `imgsz=640`). Detail lengkap dan analisis tertulis tersedia di `EXPERIMENTS.md` dan `report/exp_comparison.png`.

### Fase 5: Evaluasi final dan error analysis — [SELESAI]

- Evaluasi 1x pada **Test Set** (374 gambar): **Precision = 0,7475 | Recall = 0,6641 | mAP50 = 0,7228 | mAP50-95 = 0,5711**.
- AP50-95 Test per kelas: `glass shatter` (0,9088), `tire flat` (0,8247), `lamp broken` (0,7060), `dent` (0,3905), `scratch` (0,3469), `crack` (0,2496).
- _Error analysis_ (`conf=0.25`, `stream=True`): 4/374 gambar (1,1%) tanpa deteksi. Pola kegagalan utama berupa _false negative_ pada `scratch` (0,45) dan `dent` (0,30), goresan berdekatan yang sebagian terlewat, serta sedikit misklasifikasi antara `scratch` dan `dent`.
- Visualisasi tersimpan di `report/final_test_cf_pr.png` dan `report/error_analysis_samples.png`.

### Fase 6: Ekspor model — [SELESAI]

- Model terbaik diekspor ke `models/best.onnx` (76,72 MB) bersama `models/best.pt` (38,63 MB).
- Uji konsistensi inferensi 5 sampel test lolos (4/5 identik, 1 sampel selisih 1 box di ambang `conf=0.25` karena presisi FP16/FP32). Kecepatan inferensi CPU ONNX ~160–170 ms/gambar setelah _warmup_.

### Fase 7: Web App Inspeksi Mobil Bekas (`app/`) — [BERIKUTNYA]

**Kebebasan Tech Stack:**
Implementasi **tidak dibatasi** pada framework tertentu. Tim bebas memilih _stack_ yang menghasilkan tampilan antarmuka paling rapi, modern, responsif, dan enak digunakan (misalnya **Next.js/React + Tailwind CSS + FastAPI**, **FastAPI + HTML/Tailwind/JS**, **Vue + FastAPI**, atau **Streamlit/Gradio** dengan styling custom).

**Kontrak Inferensi Model:**

- File model: `models/best.onnx` (disarankan untuk deployment/CPU ringan) atau `models/best.pt`.
- Resolusi input: `imgsz=640`, default threshold: `conf=0.25`.
- Urutan 6 kelas (indeks 0–5): `['dent', 'scratch', 'crack', 'glass shatter', 'lamp broken', 'tire flat']`.

**Fitur Wajib (Sesuai Proposal):**

1. **Unggah Multi-Sisi:** Mendukung _upload_ beberapa foto mobil sekaligus (mis. depan, belakang, kiri, kanan, detail) dengan label/nama sisi opsional.
2. **Kontrol Threshold:** Pengaturan _confidence threshold_ interaktif (default `0.25`, rentang `0.05`–`0.90`).
3. **Visualisasi Deteksi:** Menampilkan tiap foto lengkap dengan _bounding box_, label kelas kerusakan, dan _confidence score_ yang jelas terbaca.
4. **Laporan Ringkasan Kondisi Kendaraan (Pembeda Utama):**
   - Ringkasan gabungan seluruh foto: total kerusakan terdeteksi, distribusi jumlah per jenis kerusakan (tabel + grafik/visual ringkas), dan rincian deteksi per foto/sisi.
   - Fitur **Ekspor / Unduh Laporan** (mis. cetak/PDF, CSV, atau ringkasan teks siap salin) agar penjual/pembeli dapat langsung melampirkannya pada iklan atau negosiasi harga.
5. **Penanganan Error Input Tidak Valid:** Validasi tipe file (hanya gambar JPG/JPEG/PNG/WebP), deteksi file rusak/korup atau kosong, serta menampilkan pesan peringatan yang informatif tanpa menyebabkan aplikasi _crash_.
6. **Performa & UX:** Model dimuat sekali saat startup/cache (bukan di-load ulang tiap unggah), dilengkapi indikator _loading_ saat proses inferensi berjalan.

**DoD:**

- Aplikasi berjalan lancar menggunakan model final Fase 6 (`best.onnx` / `best.pt`).
- Seluruh fitur wajib di atas (termasuk penanganan _error_ file tidak valid dan ekspor laporan) berfungsi.
- Diuji menggunakan minimal **3 foto mobil baru di luar dataset CarDD**, dan _screenshot_ alur utama + hasil laporan disimpan di `report/`.
- Tersedia panduan singkat cara menjalankan aplikasi (`app/README.md` atau `requirements.txt` / `package.json`).

### Fase 8: Dokumentasi dan Laporan — [BERIKUTNYA]

- Tabel eksperimen lengkap (`EXPERIMENTS.md`) + grafik perbandingan (`report/exp_comparison.png`).
- Penjelasan tiap eksperimen (apa yang diubah, hasil, dan dugaan penyebabnya).
- Hasil evaluasi _test set_ final, AP per kelas, confusion matrix, dan _error analysis_.
- Keterbatasan model (goresan/retak halus, _false negative_ pada `scratch`/`dent`, pengaruh pencahayaan/pantulan) serta saran pengembangan.
- _Screenshot_ web app pada 3 foto baru dan contoh laporan ringkasan kerusakan.

**DoD:** seluruh bahan di `report/` lengkap dan angkanya konsisten dengan `EXPERIMENTS.md` serta `HANDOFF.md`.

---

## 6. Metrik dan Kriteria Pemilihan Model

- **Metrik utama:** mAP50-95 pada `val` (juga laporkan mAP50, precision, recall).
- **Wajib dilihat:** AP per kelas (terutama kelas tersulit `crack`, `dent`, `scratch`).
- **Tie-breaker:** ukuran model dan kecepatan inferensi untuk kebutuhan web app.

---

## 7. Template `EXPERIMENTS.md`

| ID    | Tanggal | Model   | Perubahan vs acuan | epochs | imgsz | batch | mAP50 (val) | mAP50-95 (val) | AP terendah (kelas) | Catatan |
| ----- | ------- | ------- | ------------------ | ------ | ----- | ----- | ----------- | -------------- | ------------------- | ------- |
| exp01 |         | yolo11n | baseline           | 50     | 640   | 16    |             |                |                     |         |

---

## 8. Masalah di Notebook Lama (Jangan Diulang)

| Masalah                                                   | Perbaikan                                              |
| --------------------------------------------------------- | ------------------------------------------------------ |
| Tidak ada anotasi box, dibuat box palsu `0.5 0.5 0.8 0.8` | Fase 0 + 2: pakai COCO JSON asli, error jika tidak ada |
| Nama kelas dipasang ke label 0/1                          | Nama kelas dari `categories` di JSON                   |
| Split acak 80/10/10 buatan sendiri                        | Pakai split asli dataset                               |
| Evaluasi dan pemilihan threshold di test                  | Threshold dari val, test sekali di akhir               |
| OOM saat `predict` semua gambar test sekaligus            | `stream=True`, `batch=8`                               |
| Beberapa parameter diubah sekaligus                       | Satu perubahan per eksperimen                          |

---

## 9. Risiko & Mitigasi

| Risiko                                                               | Mitigasi                                                                                          |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Kelas permukaan halus (`crack`, `dent`, `scratch`) AP lebih rendah   | Dicatat transparan di laporan beserta _error analysis_ & saran peningkatan resolusi/data          |
| Perbedaan presisi tipis antara `.pt` dan `.onnx` di ambang threshold | Sudah diverifikasi lolos pada uji 5 sampel; pengguna bisa mengatur _slider confidence_ di web app |
| Input file tidak valid / rusak dari pengguna web app                 | Validasi ekstensi, ukuran file, dan blok `try-except` saat _decode_ gambar di Fase 7              |
| Kebocoran kredensial Kaggle di notebook                              | Hapus token Kaggle dari cell awal `coded.ipynb` sebelum pengumpulan                               |

---

## 10. Checklist Akhir

- [x] Gate 0 lolos, sumber dataset dicatat
- [x] EDA selesai dengan kesimpulan dan grafik (`report/eda_summary.png`)
- [x] Konversi YOLO benar, box tervisualisasi
- [x] Baseline + 2 ukuran model + 3 eksperimen tuning selesai (`EXPERIMENTS.md`)
- [x] Model terbaik (`exp06_aug_tuned`) dipilih berdasarkan `val`, diuji di `test` satu kali
- [x] Error analysis tertulis dan tervisualisasi (`report/error_analysis_samples.png`)
- [x] `best.pt` dan `best.onnx` di `models/`, uji ekspor lolos
- [ ] Web app berjalan dengan model final, fitur laporan ringkas & validasi error lengkap
- [ ] Laporan akhir dan _screenshot_ uji 3 foto baru lengkap

---

## 11. Log Serah Terima (Handoff)

## [2026-12-16] Giliran: Muhammad Alvin Faa'iz -> Berikutnya: Nalendra Magi Jatayu

**Fase dikerjakan:** Fase 0 s.d. Fase 6 (Verifikasi Dataset, EDA, Konversi YOLO, Baseline, Tuning exp01–exp06, Evaluasi Final Test Set, & Ekspor ONNX)

**Selesai:**

- Gate 0 lolos: dataset Kaggle `issamjebnouni/cardd` valid (4.000 gambar, 8.740 instance, 6 kelas, 0 duplikat MD5 antar split).
- EDA lengkap dan konversi COCO ke format YOLO selesai (`data/yolo/data.yaml` tersimpan di Drive).
- Menjalankan 6 eksperimen terkontrol di NVIDIA L4 GPU (`exp01` s.d. `exp06`) dan mendokumentasikannya di `EXPERIMENTS.md`.
- Evaluasi final _test set_ (1x) dan _error analysis_ pada model pemenang (`exp06_aug_tuned`) selesai.
- Ekspor model ke ONNX dan uji konsistensi inferensi (`best.pt` vs `best.onnx`) lolos.

**Hasil penting / angka:**

- Lingkungan training: Python 3.13.18, PyTorch 2.14.1+cu130, Ultralytics 8.4.240, GPU NVIDIA L4.
- Model terbaik (berdasarkan val): `exp06_aug_tuned` (`yolo11m`, `imgsz=640`, `batch=16`, `epochs=50`, augmentasi `mosaic=1.0, copy_paste=0.1, hsv_v=0.4, scale=0.6`) -> Val mAP50=0.7403, mAP50-95=0.5882.
- Hasil final TEST SET (374 gambar): Precision=0.7475, Recall=0.6641, mAP50=0.7228, mAP50-95=0.5711.
- AP50-95 Test per kelas: `glass shatter` (0.9088), `tire flat` (0.8247), `lamp broken` (0.7060), `dent` (0.3905), `scratch` (0.3469), `crack` (0.2496).
- Error analysis (`conf=0.25`): 4/374 gambar (1,1%) tanpa deteksi; kesalahan terbesar berupa _false negative_ pada `scratch` (0,45) dan `dent` (0,30), serta sedikit misklasifikasi antara `scratch` dan `dent`.
- Artefak final: `models/best.pt` (38,63 MB) dan `models/best.onnx` (76,72 MB, inferensi CPU ~160–170 ms/gambar setelah _warmup_).

**Masalah / keputusan:**

- Urutan kelas (indeks 0–5) dikunci: `['dent', 'scratch', 'crack', 'glass shatter', 'lamp broken', 'tire flat']`.
- Parameter inferensi default untuk aplikasi: `imgsz=640`, `conf=0.25`.
- Pada uji ONNX terdapat selisih 1 box `dent` pada 1 dari 5 sampel (`001256.jpg`) akibat perbedaan presisi FP16/FP32 di ambang `conf=0.25`; 4 sampel lainnya identik (uji lolos).
- _Tech stack_ Web App (Fase 7) dibebaskan (tidak wajib Streamlit)—bebas memakai Next.js/React + FastAPI, FastAPI + HTML/Tailwind, atau stack lain agar tampilan UI/UX modern dan profesional.
- Catatan sebelum kumpul repo/notebook: hapus baris token Kaggle pada cell paling atas `coded.ipynb`.

**File / path yang dibuat atau diubah (di `MyDrive/TubesViskom/`):**

- `coded.ipynb` (notebook pipeline Fase 0–6)
- `EXPERIMENTS.md` (tabel ringkasan, AP per kelas, dan analisis keputusan model)
- `models/best.pt` dan `models/best.onnx` (siap pakai untuk sistem/web app)
- `data/yolo/data.yaml`
- `runs/exp01_*` s.d. `runs/exp06_aug_tuned` dan `runs/exp06_aug_tuned_FINAL_TEST`
- `report/gate0_visual_check.png`, `report/eda_summary.png`, `report/exp_comparison.png`, `report/final_test_cf_pr.png`, `report/error_analysis_samples.png`

**TODO untuk giliran berikutnya (urut prioritas):**

1. **Fase 7 (Web App):** Bangun web app inspeksi mobil bekas multi-sisi memakai `models/best.onnx` (atau `best.pt`). Wajib mencakup:
   - Unggah beberapa foto sekaligus (multi-sisi mobil) dengan tampilan modern & rapi.
   - Pengaturan _confidence threshold_ (default `0.25`).
   - Visualisasi _bounding box_, label kerusakan, dan _confidence score_ per foto.
   - **Laporan ringkasan kondisi kendaraan gabungan** (total kerusakan, jumlah per jenis, rincian per sisi/foto, plus tombol ekspor/unduh laporan agar siap pakai untuk iklan/negosiasi).
   - **Penanganan error untuk input tidak valid** (file bukan gambar, gambar rusak/korup, ukuran kosong) dengan pesan jelas tanpa _crash_.
   - Uji aplikasi dengan minimal 3 foto mobil baru di luar dataset CarDD dan simpan _screenshot_ hasilnya ke `report/`.
2. **Fase 8 (Laporan):** Susun laporan akhir menggunakan `EXPERIMENTS.md`, hasil _test set_ final, seluruh grafik di `report/`, analisis keterbatasan model, serta _screenshot_ web app.

**Jangan diubah:** `models/best.pt`, `models/best.onnx`, seluruh isi `runs/`, split data, dan urutan kelas di `data/yolo/data.yaml`.
