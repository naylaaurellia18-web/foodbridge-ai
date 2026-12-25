# FoodBridge AI

**Sistem Redistribusi Surplus Makanan MBG Berbasis GIS & AI Matching**

Demo end-to-end: input surplus makanan dari dapur MBG → filter kelayakan → (LAYAK) AI matching ke panti asuhan terdekat/prioritas → (TIDAK LAYAK) otomatis diarahkan ke TPS terdekat → seluruh riwayat tercatat di `distribution_logs`.

## Stack
- **Backend:** Python FastAPI (`backend/`)
- **AI module:** `ai_module/` (`check_food_eligibility`, `match_food_to_recipient`, Haversine)
- **Database:** SQLite (file `backend/foodbridge.db`, auto-seed saat start)
- **Frontend:** React + Vite + Leaflet (`frontend/`)
- **GIS:** Haversine (backend) + Leaflet/OSM (peta marker MBG/Panti/TPS)

## Struktur Proyek
```text
foodbridge-ai/
  ai_module/
    eligibility.py      # check_food_eligibility()
    matching.py         # match_food_to_recipient() (top-3, weighted scoring)
    geo.py              # haversine_km(), nearest
  backend/
    main.py             # FastAPI app + CORS
    db.py               # SQLite schema + seed
    schemas.py          # Pydantic models
    routers/
      donors.py         # MBG donors
      recipients.py     # CRUD panti asuhan
      tps.py            # CRUD TPS + /tps/nearest
      surplus.py        # input surplus + orchestrator /process
      surplus_actions.py# /match, /approve, /dispose, update status
      logs.py           # distribution logs + /dashboard
  frontend/             # React + Leaflet dashboard
  tests/
    test_eligibility.py
    test_matching.py
  requirements.txt
  README.md
```

## Skema Database
Tabel: `users`, `mbg_donors`, `food_surplus`, `recipients`, `tps_locations`, `pending_matching`, `distribution_logs`.

Seed otomatis (saat DB kosong):
- 4 SPPG/dapur MBG (demo) di Jakarta Timur: Cakung, Rawamangun, Duren Sawit, Makasar
- 5 panti di Jakarta Timur (koordinat publik; kapasitas & kebutuhan contoh)
- 3 TPS contoh di Jakarta Timur: Cakung, Matraman, Duren Sawit

Jika DB lokal lama masih berisi seed Madiun, hapus `backend/foodbridge.db` lalu jalankan ulang backend agar seed terbaru dipakai.

## Cara Menjalankan

### 1) Backend (FastAPI) — tanpa Docker
```bash
cd D:\foodbridge-ai
python -m pip install -r requirements.txt
python -m uvicorn backend.main:app --reload --port 8000
```
Atau jalankan langsung:
- `run_backend_local.cmd` (CMD), atau
- `run_backend_local.ps1` (PowerShell)

Tidak memerlukan Docker / docker-compose. Backend memakai SQLite file `backend/foodbridge.db`.
- API: http://localhost:8000
- Swagger docs: http://localhost:8000/docs

### 2) Frontend (React)
```bash
cd D:\foodbridge-ai\frontend
npm install
npm run dev
```
- UI: http://localhost:5173 (proxy `/api` -> `localhost:8000`)

### 3) Demo statis + backend ringan di Vercel (tanpa Docker)
Demo statis ada di `website-statis/`. Jika di-deploy ke Vercel, folder `website-statis/api/` otomatis menjadi serverless functions Node.js:

- `GET /api/health` — pengecekan service
- `GET /api/state` — ambil state bersama (donor, panti, surplus, log, dsb.)
- `POST /api/state` — simpan state bersama

`app.js` memakai localStorage sebagai cache, lalu sinkron ke `/api/state` saat tersedia. Akun/login tetap disimpan per-browser (tidak ikut tersinkron).

Penyimpanan state (`website-statis/lib/state-store.js`):
- **Permanen (aktif):** project Vercel terhubung ke **Turso** (`database-copper-jacket`) lewat env `TURSO_DATABASE_URL` + `TURSO_AUTH_TOKEN`; tabel `fb_state` menyimpan satu baris JSON state. Cek status lewat `GET /api/health` (`storage.mode` = `turso`, `persistent: true`).
- **Opsional:** bila `KV_REST_API_URL` + `KV_REST_API_TOKEN` tersedia (Vercel KV), dipakai sebagai alternatif permanen.
- **Fallback lokal:** file `/tmp` (sementara per instance) bila tidak ada env database; data demo tetap bisa dipakai lewat localStorage browser masing-masing.

GitHub Pages tetap bisa memakai demo statis tanpa API; sinkronisasi dilewati bila endpoint `/api/state` tidak ada.

## Alur End-to-End
1. **Input MBG** — `POST /surplus` (donor, nama, porsi, waktu produksi, expiry, lat/lon opsional).
2. **Proses Redistribusi** — `POST /surplus/{id}/process` memanggil `check_food_eligibility()`.
   - **LAYAK** (porsi > 0 & belum expired): status `READY_TO_MATCH`, masuk `pending_matching`.
   - **TIDAK_LAYAK** (expired / expiry invalid / porsi <= 0): cari TPS terdekat (Haversine), buat record `distribution_logs` (`AWAITING_DISPOSAL`).
3. **AI Matching (LAYAK)** — `GET /surplus/{id}/match?top_n=3` memanggil `match_food_to_recipient()`.
4. **Setujui distribusi** — `POST /surplus/{id}/approve` (pilih panti) → log `IN_TRANSIT`, kurangi need/capacity panti.
5. **Selesaikan pengiriman** — `PATCH /surplus/logs/{log_id}/status` → `DELIVERED`.
6. **Tidak layak** — `POST /surplus/{id}/dispose` konfirmasi buang ke TPS → `DISPOSED_TO_TPS` (tercatat di log).

## AI Matching (Weighted Scoring)
`match_food_to_recipient(food_data, recipients, top_n=3)` menghitung skor total (0..1):

| Parameter | Bobot | Logika |
|---|---:|---|
| Urgensi expiry | 0.35 | makin dekat kedaluwarsa → skor lebih tinggi (prioritas) |
| Jarak (GIS/Haversine) | 0.25 | makin dekat → skor lebih tinggi |
| Kecocokan kebutuhan | 0.25 | porsi menutup kebutuhan panti dengan baik |
| Kapasitas distribusi | 0.15 | panti mampu menampung porsi |

Output: **top-3** rekomendasi + breakdown skor + jarak km.

## Aturan Kelayakan (`check_food_eligibility`)
- `LAYAK`: `portions > 0` dan `expiry_time` valid dan `expiry_time > now`.
- `TIDAK_LAYAK`: sudah kedaluwarsa / expiry kosong-invalid / porsi <= 0. (Alasan dikembalikan di response.)

## API Utama
| Method | Endpoint | Fungsi |
|---|---|---|
| GET/POST | `/donors` | list/tambah MBG donor |
| GET/POST/PATCH/DELETE | `/recipients` | CRUD panti (kapasitas, kebutuhan, lat/lon) |
| GET/POST/PATCH/DELETE | `/tps` | CRUD TPS |
| GET | `/tps/nearest?lat=&lon=` | TPS terdekat (Haversine) |
| POST | `/surplus` | input surplus MBG |
| GET | `/surplus` , `/surplus/pending` | list surplus / antrean layak |
| POST | `/surplus/{id}/process` | cek kelayakan + orchestrator |
| GET | `/surplus/{id}/match` | top-3 rekomendasi panti |
| POST | `/surplus/{id}/approve` | setujui distribusi ke panti |
| POST | `/surplus/{id}/dispose` | konfirmasi buang ke TPS |
| PATCH | `/surplus/logs/{log_id}/status` | update status (IN_TRANSIT/DELIVERED/DISPOSED_TO_TPS) |
| GET | `/logs` | riwayat distribution_logs |
| GET | `/logs/dashboard` | agregat dampak + titik peta |

Dokumentasi interaktif lengkap: `http://localhost:8000/docs`.

## Testing
```bash
cd D:\foodbridge-ai
python -m pytest -q
```
Mencakup unit test untuk `check_food_eligibility()` dan `match_food_to_recipient()` (skor, urutan top-3, expiry, jarak, kapasitas).

## Catatan
- Koordinat seed memakai area Kota Madiun (demo). Lokasi donor otomatis dipakai sebagai origin jika lat/lon surplus tidak diisi.
- Untuk produksi nyata: ganti SQLite -> PostgreSQL+PostGIS, pindah bobot ke config, tambah autentikasi & validasi foto/suhu.
