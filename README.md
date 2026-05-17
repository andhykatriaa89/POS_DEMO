# 🏪 PK POS System

> **Pempek Kapten — Professional Point of Sale System**
>
> Sistem kasir all-in-one berbasis desktop untuk mengelola penjualan, inventaris, karyawan, keuangan,
> dan operasional toko secara real-time. Dibangun dengan arsitektur hybrid: **Go (Wails)** sebagai
> backend desktop + **React (TypeScript)** sebagai frontend modern, terhubung ke database
> **PostgreSQL** di VPS cloud.

---

## 📋 Daftar Isi

- [Arsitektur Sistem](#-arsitektur-sistem)
- [Tech Stack](#-tech-stack)
- [Struktur Project](#-struktur-project)
- [Fitur Utama](#-fitur-utama)
- [Database Schema](#-database-schema)
- [Layanan Backend (Services)](#-layanan-backend-services)
- [Komponen Frontend](#-komponen-frontend)
- [Sistem Auto-Update (OTA)](#-sistem-auto-update-ota)
- [API Server (VPS)](#-api-server-vps)
- [CI/CD Pipeline](#-cicd-pipeline)
- [Development](#-development)
- [Build & Distribusi](#-build--distribusi)
- [Konfigurasi Environment](#-konfigurasi-environment)

---

## 🏗 Arsitektur Sistem

```
┌─────────────────────────────────────────────────────┐
│                   PC TOKO (Windows)                  │
│                                                     │
│  ┌──────────────┐     Wails Bridge     ┌──────────┐ │
│  │   Frontend    │◄──────────────────►│  Backend  │ │
│  │   React/TS    │   (Auto-generated)  │  Go Lang  │ │
│  │   Vite Build  │                     │  Services │ │
│  └──────────────┘                     └────┬─────┘ │
│         │                                   │       │
│     localhost:3000 (dev)                     │       │
└─────────┼───────────────────────────────────┼───────┘
          │                                   │
          │ HTTP REST API                     │ PostgreSQL (port 5432)
          ▼                                   ▼
┌─────────────────────────────────────────────────────┐
│                 VPS (your-vps-ip)                   │
│                                                     │
│  ┌──────────────┐              ┌──────────────────┐ │
│  │  Fiber API    │              │   PostgreSQL DB   │ │
│  │  Server       │◄────────────►│   (jpos_db)       │ │
│  │  :8080        │              │   :5432           │ │
│  └──────────────┘              └──────────────────┘ │
└─────────────────────────────────────────────────────┘
```

**Dual Communication Path:**
- **Wails Bridge** — Frontend memanggil fungsi Go secara langsung (desktop native, tanpa HTTP).
- **REST API** — Frontend juga berkomunikasi via HTTP ke Fiber API Server yang berjalan di VPS untuk operasi CRUD utama.

---

## 🛠 Tech Stack

| Layer | Teknologi | Versi |
|-------|-----------|-------|
| **Desktop Framework** | [Wails](https://wails.io) | v2.12.0 |
| **Backend Language** | Go | 1.25 |
| **Frontend Framework** | React + TypeScript | Vite 6.x |
| **UI Animation** | [Motion (Framer Motion)](https://motion.dev) | Latest |
| **Icons** | [Lucide React](https://lucide.dev) | Latest |
| **Database** | PostgreSQL | 15+ |
| **API Framework** | [Fiber](https://gofiber.io) | v2.52 |
| **Auto-Update** | [minio/selfupdate](https://github.com/minio/selfupdate) | v0.6.0 |
| **CI/CD** | GitHub Actions | — |
| **Export** | [Excelize](https://github.com/xuri/excelize) | v2.10 |

---

## 📁 Struktur Project

```
pos-desktop/
├── .github/
│   └── workflows/
│       └── wails-build.yml        # CI/CD: Auto-build & release via GitHub Actions
│
├── cmd/
│   ├── api/
│   │   └── main.go                # Fiber REST API server (berjalan di VPS)
│   └── clear-db/                  # Utility untuk membersihkan database
│
├── database/
│   ├── database.go                # Koneksi PostgreSQL, migrasi, & inisialisasi tabel
│   └── models.go                  # Definisi struct/model seluruh entitas
│
├── services/
│   ├── product_service.go         # CRUD produk & pencarian
│   ├── transaction_service.go     # Checkout, laporan, saldo bank, pending orders
│   ├── attendance_service.go      # Clock-in/out karyawan, deteksi keterlambatan
│   ├── staff_service.go           # Manajemen karyawan, autentikasi (PIN/Password)
│   ├── expense_service.go         # Pencatatan pengeluaran operasional
│   ├── salary_service.go          # Penggajian karyawan
│   ├── settings_service.go        # Pengaturan toko (pajak, nama toko, struk)
│   ├── role_service.go            # Role-Based Access Control (RBAC)
│   ├── raw_material_service.go    # Manajemen bahan baku
│   ├── export_service.go          # Export laporan ke Excel & Google Sheets
│   ├── log_service.go             # System audit log
│   ├── updater_service.go         # OTA auto-update via GitHub Releases
│   └── utils.go                   # Utility helpers
│
├── frontend/
│   └── src/
│       ├── App.tsx                # Root component, routing, sidebar, auth
│       ├── apiClient.ts           # HTTP REST API client ke VPS
│       ├── types.ts               # TypeScript type definitions
│       ├── UIContext.tsx           # Global UI context (toast, confirm dialog, logger)
│       ├── components/
│       │   ├── POSView.tsx             # 🛒 Halaman kasir utama (POS)
│       │   ├── InventoryView.tsx       # 📦 Manajemen stok & produk
│       │   ├── AnalyticsView.tsx       # 📊 Dashboard analitik & laporan
│       │   ├── FinanceView.tsx         # 💰 Dashboard keuangan & saldo bank/e-wallet
│       │   ├── AttendanceView.tsx      # ⏰ Absensi & shift karyawan
│       │   ├── StaffManagementView.tsx # 👥 Manajemen karyawan lengkap
│       │   ├── ExpenseView.tsx         # 💸 Pencatatan pengeluaran
│       │   ├── PayrollView.tsx         # 💵 Penggajian
│       │   ├── SettingsView.tsx        # ⚙️ Pengaturan sistem + OTA update
│       │   ├── SystemLogView.tsx       # 📝 Audit log aktivitas sistem
│       │   ├── LoginScreen.tsx         # 🔐 Halaman login (PIN/Password)
│       │   ├── ReceiptPrint.tsx        # 🧾 Template struk thermal printer
│       │   ├── ImageCarousel.tsx       # 🎠 Banner promo carousel
│       │   └── CurrencyInput.tsx       # 💱 Input format Rupiah
│       └── hooks/
│           ├── useAutoLogout.ts        # Auto-logout setelah idle
│           └── useIsMobile.ts          # Deteksi responsive (mobile/tablet)
│
├── app.go            # Wails App struct & semua binding frontend↔backend
├── main.go           # Entry point Wails desktop application
├── wails.json        # Konfigurasi project Wails
├── go.mod            # Go module dependencies
└── README.md         # 📄 Dokumentasi ini
```

---

## ✨ Fitur Utama

### 🛒 Point of Sale (Kasir)
- Grid produk dengan gambar, pencarian real-time, dan kategori filter
- Keranjang belanja dengan kalkulasi otomatis (pajak, biaya layanan)
- Multi metode pembayaran: **Tunai, BCA, Mandiri, BNI, BRI, DANA, ShopeePay, GoPay, OVO, QRIS, Grab**
- Cetak struk thermal printer (58mm / 80mm)
- **Pesanan Tertunda (Pending Orders):** Simpan pesanan online (Gojek/Grab) dan validasi harga akhir dari platform
- Badge "Best Seller" yang dapat di-toggle per produk
- Notifikasi checkout silent (tanpa pop-up struk)

### 📦 Inventaris
- CRUD produk lengkap dengan gambar, SKU, kategori, dan stok minimum
- Peringatan **LOW STOCK** dan **SOLD OUT** otomatis
- Manajemen bahan baku terpisah (unit: Kg, Liter, dll)
- Otomatis catat pengeluaran saat pembelian bahan baku

### 💰 Keuangan
- Dashboard keuangan real-time dengan kartu saldo per bank & e-wallet
- Warna dan logo brand resmi per institusi (BCA biru, Mandiri navy, DANA biru cerah, dll)
- **Transfer antar rekening** internal (pindah saldo BCA → Mandiri, GoPay → Tunai, dll)
- **Reset saldo** dengan alasan tercatat
- Tracking pemasukan (Masuk) dan pengeluaran (Keluar) per rekening

### 📊 Analitik & Laporan
- Grafik pendapatan harian/mingguan/bulanan
- Rekap transaksi dengan detail item
- Export ke **Excel (.xlsx)** dan **Google Sheets**
- Ringkasan laba/rugi otomatis

### 👥 Manajemen Karyawan
- CRUD karyawan dengan PIN, password, dan avatar
- **Role-Based Access Control (RBAC):**
  - Super Admin (akses penuh)
  - Admin, Kasir, Karyawan (permission granular)
- Manajemen shift dan jadwal kerja
- Generator jadwal libur acak

### ⏰ Absensi
- Clock-in/out via PIN karyawan
- Deteksi keterlambatan otomatis (WIB-based)
- Riwayat absensi per tanggal

### 💸 Pengeluaran & Penggajian
- Pencatatan pengeluaran operasional (terhubung ke saldo bank)
- Sistem penggajian manual dengan tracking per karyawan
- Histori gaji dengan filter tanggal

### 📝 System Audit Log
- Pencatatan otomatis seluruh aktivitas sistem
- Filter per modul dan rentang tanggal
- Ghost Mode untuk Super Admin (aktivitas tidak tercatat)

### ⚙️ Pengaturan
- Konfigurasi nama toko, alamat, dan lebar struk
- Toggle pajak (PPN) dengan rate kustom
- Manajemen banner promo (carousel)
- **Factory Reset** (khusus Super Admin)

---

## 🗄 Database Schema

Database menggunakan **PostgreSQL** yang di-hosting di VPS (`jpos_db`).

### Tabel Utama

| Tabel | Deskripsi |
|-------|-----------|
| `products` | Katalog produk (nama, SKU, harga, stok, kategori, gambar) |
| `transactions` | Transaksi penjualan (total, ongkir, metode bayar) |
| `transaction_items` | Detail item per transaksi |
| `pending_orders` | Pesanan online yang belum divalidasi |
| `expenses` | Pengeluaran operasional + transfer antar bank |
| `salaries` | Pencatatan penggajian karyawan |
| `raw_materials` | Inventaris bahan baku |
| `employees` | Data karyawan (nama, PIN, password, role) |
| `roles` | Definisi role & permissions |
| `shifts` | Definisi shift kerja |
| `schedules` | Jadwal kerja karyawan |
| `attendances` | Log absensi (clock-in/out, keterlambatan) |
| `settings` | Key-value store pengaturan sistem |
| `system_logs` | Audit trail aktivitas pengguna |

---

## ⚙ Layanan Backend (Services)

Setiap service bertanggung jawab atas domain spesifik dan diakses melalui Wails binding di `app.go`:

### `transaction_service.go`
- `Checkout()` — Proses pembayaran, kurangi stok, buat record transaksi
- `GetBankBalances()` — Hitung saldo real-time per bank/e-wallet (BCA, Mandiri, BNI, BRI, DANA, ShopeePay, GoPay, OVO, QRIS, Grab)
- `TransferBalance()` — Pindah saldo antar rekening
- `ResetBankBalance()` — Reset saldo ke 0 dengan log alasan
- `SavePendingOrder()` / `GetPendingOrders()` / `DeletePendingOrder()` — Manajemen pesanan tertunda

### `updater_service.go`
- `CheckForUpdate()` — Cek GitHub Releases API untuk versi terbaru
- `ApplyUpdate()` — Download & hot-swap binary `.exe` via `minio/selfupdate`
- `RestartApp()` — Restart otomatis setelah update

### `staff_service.go`
- `LoginByPassword()` / `LoginByPin()` — Dual authentication
- `CreateEmployee()` / `UpdateEmployee()` — Dengan validasi unik staff_id
- Manajemen shift dan jadwal kerja

### `export_service.go`
- `ExportToExcel()` — Generate file `.xlsx` lengkap
- `ExportDailyRecap()` — Push rekap harian ke Google Sheets

---

## 🎨 Komponen Frontend

### Design System
- **Theme:** Dark mode (neutral-900/950) dengan aksen brand amber/orange
- **Radius:** Rounded corners besar (2rem - 2.5rem) untuk kesan premium
- **Animasi:** Motion/Framer Motion untuk transisi halus
- **Responsive:** Dukungan penuh untuk desktop, tablet, dan layout compact
- **Tipografi:** Font system dengan weight hierarchy (font-black, font-bold, font-medium)

### State Management
- React `useState` + `useEffect` untuk state lokal per komponen
- `UIContext` untuk state global (toast notifications, confirm dialogs, system logger)
- `localStorage` untuk preferensi lokal (best sellers, theme)

---

## 🚀 Sistem Auto-Update (OTA)

Sistem Over-The-Air update memungkinkan pelanggan memperbarui aplikasi tanpa download manual.

### Alur Kerja

```
Developer                          GitHub                         Client (Toko)
   │                                 │                                │
   │  git push + git tag v1.0.1      │                                │
   ├────────────────────────────────►│                                │
   │                                 │  GitHub Actions:               │
   │                                 │  1. wails build                │
   │                                 │  2. Upload .exe ke Releases    │
   │                                 │◄───────── (otomatis ~5min)     │
   │                                 │                                │
   │                                 │       Klik "Cek Pembaruan"     │
   │                                 │◄───────────────────────────────┤
   │                                 │                                │
   │                                 │  Kirim info versi terbaru      │
   │                                 ├───────────────────────────────►│
   │                                 │                                │
   │                                 │       Klik "Update Sekarang"   │
   │                                 │◄───────────────────────────────┤
   │                                 │                                │
   │                                 │  Download .exe baru            │
   │                                 ├───────────────────────────────►│
   │                                 │                                │
   │                                 │        selfupdate.Apply()      │
   │                                 │        → Hot-swap binary       │
   │                                 │        → Restart otomatis      │
   │                                 │                                ├──► v1.0.1 ✅
```

### Komponen Terkait

| File | Peran |
|------|-------|
| `services/updater_service.go` | Core logic: cek versi, download, hot-swap, restart |
| `app.go` (Updater Bindings) | Bridge: ekspos fungsi Go ke frontend |
| `SettingsView.tsx` | UI: panel "Pembaruan Aplikasi" |
| `.github/workflows/wails-build.yml` | CI/CD: auto-build saat tag di-push |

### Keamanan
- Token GitHub PAT (read-only) untuk akses repo private
- Rollback otomatis jika proses update gagal
- Versi `v0.0.0-dev` (mode development) diproteksi agar tidak bisa men-trigger update

---

## 🌐 API Server (VPS)

API server Fiber berjalan di VPS (`your-vps-ip:8080`) dan menyediakan REST endpoint untuk operasi CRUD.

### Base URL
```
http://your-vps-ip:8080/api
```

### Endpoint Utama

| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| `GET` | `/products` | Daftar semua produk |
| `POST` | `/products` | Buat produk baru |
| `PUT` | `/products/:id` | Update produk |
| `DELETE` | `/products/:id` | Hapus produk |
| `POST` | `/checkout` | Proses transaksi |
| `GET` | `/transactions` | Daftar transaksi (filter tanggal) |
| `GET` | `/bank-balances` | Saldo semua bank & e-wallet |
| `POST` | `/transfer-balance` | Pindah saldo antar rekening |
| `GET` | `/employees` | Daftar karyawan |
| `POST` | `/login` | Autentikasi karyawan |
| `GET` | `/attendances` | Log absensi |
| `GET` | `/expenses` | Daftar pengeluaran |
| `GET` | `/settings` | Pengaturan sistem |
| `GET` | `/logs` | System audit log |

---

## 🔄 CI/CD Pipeline

File: `.github/workflows/wails-build.yml`

### Trigger
```bash
git tag v1.0.1
git push origin v1.0.1
```

### Pipeline Steps
1. **Checkout** — Clone kode sumber
2. **Setup Go 1.25** — Install Go compiler
3. **Setup Node.js 20** — Install Node untuk frontend build
4. **Install Wails CLI** — `go install wails`
5. **Install Dependencies** — `npm ci`
6. **Build** — `wails build -ldflags "-X pos-desktop/services.Version=v1.0.1"`
7. **Rename** — Output menjadi `PK-POS-v1.0.1.exe`
8. **Release** — Upload `.exe` ke GitHub Releases otomatis

### Catatan Penting
- Hanya `git push` **tag** (`v*`) yang men-trigger build
- `git push` biasa ke `main` **tidak** men-trigger build
- Versi di-inject saat build via `-ldflags` sehingga aplikasi tahu versinya sendiri

---

## 💻 Development

### Prasyarat
- **Go** ≥ 1.25
- **Node.js** ≥ 20
- **Wails CLI** — `go install github.com/wailsapp/wails/v2/cmd/wails@latest`
- **PostgreSQL** (accessible di VPS atau lokal)

### Menjalankan Mode Development
```bash
wails dev
```
Ini akan menjalankan:
- Vite dev server di `http://localhost:3000` (Hot Module Replacement)
- Go backend dengan live-reload otomatis
- Wails binding auto-generation

### Environment Variables (Opsional)
```bash
DB_HOST=127.0.0.1        # Default (localhost)
DB_USER=postgres         # Default (localhost)
DB_PASS=password
DB_NAME=jpos_db
```

---

## 📦 Build & Distribusi

### Build Manual (Lokal)
```bash
wails build -ldflags "-X pos-desktop/services.Version=v1.0.0"
```
Output: `build/bin/PK-POS.exe`

### Build Otomatis (Rekomendasi)
```bash
git add .
git commit -m "feat: deskripsi perubahan"
git push origin main

git tag v1.0.1
git push origin v1.0.1
# → GitHub Actions otomatis build & buat Release
```

### Distribusi ke Pelanggan
1. **Pertama kali:** Download `PK-POS-vX.X.X.exe` dari [GitHub Releases](https://github.com/andhykatriaa89/PK-POS/releases) → kirim ke pelanggan
2. **Update selanjutnya:** Pelanggan klik **Pengaturan → Cek Pembaruan → Update Sekarang** dari dalam aplikasi

---

## ⚙ Konfigurasi Environment

| Variable | Default | Deskripsi |
|----------|---------|-----------|
| `DB_HOST` | `127.0.0.1` | Host PostgreSQL (Default Localhost) |
| `DB_USER` | `postgres` | Username database |
| `DB_PASS` | `password` | Password database |
| `DB_NAME` | `jpos_db` | Nama database |

---

## 📄 Lisensi

Copyright © 2026 Pempek Kapten. All rights reserved.

**Author:** Andhykatri ([andhykatri89@gmail.com](mailto:andhykatri89@gmail.com))
