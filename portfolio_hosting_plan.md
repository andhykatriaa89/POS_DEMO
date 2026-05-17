# 🚀 Rencana Hosting Portofolio PK POS (VPS + Vercel)

Dokumen ini berisi panduan teknis dan diagram alur lengkap untuk mendeploy sistem **PK POS (Pempek Kapten)** sebagai portofolio publik secara **100% GRATIS** menggunakan VPS yang sudah Anda miliki (terisolasi penuh dari sistem klien) dan **Vercel** untuk frontend.

---

## 🏗️ Diagram Arsur & Isolasi Jaringan (Mermaid)

Berikut adalah visualisasi bagaimana dua lingkungan (Aplikasi Klien vs Aplikasi Portofolio) berjalan secara aman dan terisolasi penuh pada satu VPS yang sama:

```mermaid
flowchart TD
    %% Node Penulisan & Repo
    LocalCode["💻 Komputer Lokal (CachyOS)"] -->|git push| GitHub["🐙 Repository GitHub (Public/Private)"]

    %% Lingkungan VPS Terisolasi
    subgraph VPS ["🖥️ VPS Server (202.10.37.50)"]
        
        %% Aplikasi Klien (LIVE)
        subgraph LiveEnv ["🟢 Lingkungan Live (Milik Klien)"]
            LiveGo["Fiber API Server (Port 8080)"]
            LiveDB[("Postgres DB: jpos_db\n(Data Riil Bisnis)")]
            LiveGo --->|Koneksi| LiveDB
        end

        %% Aplikasi Portofolio (DEMO)
        subgraph DemoEnv ["🔵 Lingkungan Demo (Portofolio)"]
            DemoGo["Fiber API Server (Port 8081)"]
            DemoDB[("Postgres DB: jpos_demo\n(Data Dummy/Uji Coba)")]
            DemoGo --->|Koneksi| DemoDB
        end

    end

    %% Cabang Frontend Vercel (Gratis)
    subgraph VercelReact ["🎨 Static Hosting (Vercel)"]
        ReactApp["Vite + React (TypeScript)"]
        VercelBuild["Root Directory: /frontend\nBuild: npm run build"]
        ReactApp -.->|Membaca Env| EnvApi["Env: VITE_API_URL\nhttp://202.10.37.50:8081/api"]
    end

    %% Hubungan Alur Deployment
    GitHub -->|1. Deploy Frontend| VercelBuild --> ReactApp
    GitHub -->|2. Upload Binary Baru| VPS

    %% Pengguna Akhir (Rekruter)
    subgraph Pengunjung ["👥 Pengguna Akhir"]
        Recruiter["👤 Rekruter / Pengunjung Web"]
    end

    Recruiter -->|1. Akses Browser| ReactApp
    ReactApp -->|2. HTTP Request ke Port 8081| DemoGo
    DemoGo -->|3. Manipulasi Data Uji Coba| DemoDB
```

---

## 📋 Langkah Demi Langkah Integrasi & Konfigurasi

### Langkah 1: Buat Database Demo Baru di VPS Anda
Hubungkan ke VPS Anda menggunakan SSH, lalu buat database PostgreSQL kosong baru khusus untuk menampung data demo:

```bash
# 1. Masuk ke VPS menggunakan SSH
ssh user@202.10.37.50

# 2. Masuk ke console psql PostgreSQL
sudo -u postgres psql

# 3. Buat database baru bernama jpos_demo
CREATE DATABASE jpos_demo;

# 4. Keluar dari PostgreSQL
\q
```

---

### Langkah 2: Kompilasi & Upload Binary Go Terbaru
Karena kita telah memperbarui kode di `cmd/api/main.go` agar mendukung port dinamis melalui *environment variable*, Anda perlu melakukan build ulang di komputer lokal (CachyOS) dan mengupload hasilnya ke VPS:

```bash
# 1. Jalankan compile target Linux di dalam folder root project POS
GOOS=linux GOARCH=amd64 go build -o pkpos-api-linux ./cmd/api/main.go

# 2. Upload file binary baru ke folder pos-demo di VPS Anda
scp pkpos-api-linux user@202.10.37.50:/home/user/apps/pos-demo/
```

---

### Langkah 3: Jalankan Backend Demo di Port `8081` (VPS)
Jalankan binary kedua di latar belakang VPS Anda dengan menyuntikkan konfigurasi `PORT` dan `DB_NAME` khusus demo:

```bash
# 1. Masuk ke direktori aplikasi demo di VPS
cd /home/user/apps/pos-demo/

# 2. Jalankan aplikasi demo pada port 8081 terhubung ke database jpos_demo
PORT=8081 DB_NAME=jpos_demo ./pkpos-api-linux > demo.log 2>&1 &
```
* **Keterangan**: Perintah `&` di akhir akan membuat aplikasi terus berjalan di latar belakang (*background process*) meskipun terminal SSH Anda ditutup. Laporan aktivitas server demo akan tercatat di file `demo.log`.

---

### Langkah 4: Deploy Frontend React ke Vercel (100% Gratis)
Vercel sangat stabil dan 100% gratis selamanya untuk proyek portofolio:
1. Hubungkan akun GitHub Anda ke [Vercel.com](https://vercel.com).
2. Impor repository proyek POS Anda.
3. Di halaman konfigurasi Vercel:
   * **Root Directory**: Ubah menjadi **`frontend`** (sangat penting karena kode React berada di subfolder `frontend`).
   * **Framework Preset**: Pilih **Vite**.
4. Di bagian **Environment Variables**, tambahkan variabel berikut agar React menembak ke port demo `8081` VPS Anda:
   * **Key**: `VITE_API_URL`
   * **Value**: `http://202.10.37.50:8081/api`
5. Klik **Deploy**! Vercel akan menyajikan web portofolio Anda secara online dengan sertifikat SSL gratis.
