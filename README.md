# ResearchOS

[![Live Demo](https://img.shields.io/badge/Live%20Demo-researchos--demo--ivory.vercel.app-0f766e?style=for-the-badge)](https://researchos-demo-ivory.vercel.app)
[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Frizqira11%2Fresearchos-app&env=AUTH_SECRET,OWNER_PASSWORD_HASH&envDescription=Buat%20AUTH_SECRET%20dan%20OWNER_PASSWORD_HASH%20dengan%20node%20scripts%2Fowner-password.mjs&project-name=researchos&repository-name=researchos)

Ruang kerja riset pribadi (self-host) untuk dosen dan peneliti: kelola proyek riset, naskah, pelacak submission, pencocok jurnal (Scopus/OpenAlex/DOAJ/SINTA), radar tren riset, peta pengetahuan, dan Lab Riset AI dalam satu aplikasi web. Mendukung Bahasa Indonesia dan Inggris, mode terang dan gelap.

> **Personal self-hosted research workspace** for lecturers and researchers: manage research projects, manuscripts, submission tracking, journal matching, trend radar, knowledge graph, and an AI Research Lab in one local-first web app (Indonesian & English, light & dark themes).
>
> **Coba langsung tanpa instalasi:** [researchos-demo-ivory.vercel.app](https://researchos-demo-ivory.vercel.app) (mode demo publik berisi data contoh fiktif, tanpa biaya API).

![Ringkasan ResearchOS](docs/screenshots/overview.png)

## Fitur Utama / Key Features

- **Ringkasan & Peta Pengetahuan:** pantau proyek aktif, naskah, tenggat revisi, dan hubungan antar proyek, dataset, serta publikasi.
- **Pencari & Pencocok Jurnal:** cari jurnal dari OpenAlex, DOAJ, dan Scopus (opsional), lalu hitung skor kecocokan editorial (`/100`) terhadap draf naskah Anda.
- **Radar Tren & Radar Literatur:** pindai sinyal publik dari GitHub dan Hacker News, lalu cocokkan dengan publikasi OpenAlex dan arXiv.
- **Pelacak Submission & Studio Naskah:** catat riwayat review, komentar reviewer, daftar periksa, dan draf naskah.
- **Pemantau Indeksasi & Analitik:** pantau sitasi, profil indeksasi (OpenAlex/Crossref gratis; Scopus/SerpApi/SINTA opsional), dan progres peta jalan.
- **Lab Riset AI:** asisten riset yang terhubung ke catatan ruang kerja Anda. Berjalan dengan mesin lokal bawaan tanpa biaya API, atau sambungkan `OPENAI_API_KEY` milik Anda sendiri.

| Pencocok Jurnal | Radar Tren | Lab Riset AI |
|---|---|---|
| ![Pencocok Jurnal](docs/screenshots/journals-hasil.png) | ![Radar Tren](docs/screenshots/trend-radar-hasil.png) | ![Lab Riset AI](docs/screenshots/ai-lab.png) |

---

## Arsitektur & Batasan Self-Host

- **Satu pemilik per instalasi (single-owner):** dirancang untuk dipasang sendiri oleh masing-masing peneliti, dilindungi satu kata sandi pemilik (`OWNER_PASSWORD_HASH`) dan cookie sesi bertanda tangan (`AUTH_SECRET`).
- **Penyimpanan lokal (SQLite):** memakai `node:sqlite` bawaan Node.js 24 di folder `.data/researchos.sqlite`. Tidak perlu database eksternal untuk pemakaian lokal atau Docker.
- **Privasi data:** seluruh draf naskah dan catatan tersimpan di server Anda sendiri. Jika `OPENAI_API_KEY` tidak diisi, tidak ada data naskah yang dikirim ke OpenAI.

---

## Cara Pasang Lokal (Node.js 24 + pnpm)

### 1. Prasyarat
- **Node.js 24.x** (wajib karena memakai modul bawaan `node:sqlite`)
- **pnpm 12+** (`corepack enable`)

### 2. Instalasi
```bash
git clone https://github.com/rizqira11/researchos-app.git
cd researchos-app
pnpm install --frozen-lockfile
```

### 3. Buat Kata Sandi Pemilik & `.env.local`
Salin contoh konfigurasi lalu buat `AUTH_SECRET` dan `OWNER_PASSWORD_HASH` (minimal 12 karakter):

```bash
cp .env.example .env.local
printf '%s\n' 'GantiDenganSandiKuatMin12Karakter' | node scripts/owner-password.mjs .env.owner
cat .env.owner >> .env.local
rm .env.owner
```

> Hapus baris kosong `AUTH_SECRET=` dan `OWNER_PASSWORD_HASH=` yang duplikat di bagian atas `.env.local` jika perlu, atau langsung isi nilai dari `.env.owner`.

### 4. Jalankan Aplikasi
```bash
pnpm build
pnpm start --hostname 127.0.0.1 --port 3000
```

Buka `http://127.0.0.1:3000` dan masuk dengan kata sandi pemilik yang Anda buat.

---

## Cara Pasang dengan Docker

```bash
# 1. Siapkan .env.local berisi AUTH_SECRET dan OWNER_PASSWORD_HASH (lihat langkah di atas)
mkdir -p data

# 2. Build dan jalankan
docker compose up -d --build
```

Aplikasi berjalan di `http://127.0.0.1:3000` dan database SQLite tersimpan permanen di folder `./data`.

Untuk menghentikan:
```bash
docker compose down
```

---

## Cara Deploy ke Vercel (Opsional)

1. Fork atau impor repositori ini ke akun Vercel Anda.
2. Pastikan **Node.js Version** di pengaturan proyek Vercel diset ke **24.x**.
3. Tambahkan **Vercel Blob** (akses *Private*) ke proyek, lalu salin `BLOB_READ_WRITE_TOKEN` ke Environment Variables.
   - **Penting:** sistem berkas serverless Vercel bersifat sementara (`/tmp`). Tanpa `BLOB_READ_WRITE_TOKEN`, data SQLite dapat hilang saat instance dimuat ulang.
4. Isi `AUTH_SECRET` dan `OWNER_PASSWORD_HASH` di Environment Variables (buat di lokal memakai `node scripts/owner-password.mjs`).
5. Deploy.

---

## Integrasi Opsional (`.env.local`)

Semua kunci di bawah **tidak wajib**; aplikasi tetap jalan penuh secara lokal tanpanya:

| Variabel | Fungsi |
|---|---|
| `OPENAI_API_KEY`, `OPENAI_MODEL` | Mengaktifkan GPT di Lab Riset AI & Studio Naskah (bawaan: `gpt-4o-mini`). |
| `BLOB_READ_WRITE_TOKEN` | Sinkronisasi snapshot SQLite privat saat deploy di Vercel. |
| `SCOPUS_API_KEY`, `SCOPUS_INST_TOKEN` | Pencarian jurnal & metrik Scopus resmi. |
| `SERPAPI_API_KEY` | Pembaruan otomatis profil Google Scholar. |
| `SINTA_API_URL`, `SINTA_API_TOKEN` | Integrasi profil SINTA (jika memiliki akses endpoint). |
| `ZOTERO_API_KEY`, `ZOTERO_USER_ID` | Sinkronisasi referensi dari Zotero Web API v3. |
| `RESEND_API_KEY` | Pengingat tenggat lewat email. |

---

## Lisensi / License

Dirilis di bawah lisensi [MIT](LICENSE).  
Copyright © 2026 Rizqi Ramadhan.
