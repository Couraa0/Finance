# Rakha Finance — Mobile-First Personal Finance PWA

Aplikasi PWA (Progressive Web App) mobile-first untuk pencatatan keuangan pribadi, pemindaian foto struk belanja, manajemen sumber dana, target tabungan dengan pelacakan kekurangan dana, dan laporan bulanan terintegrasi Supabase (`finance.mrakha.my.id`).

## Fitur Utama
- **Keamanan Berlapis**: Autentikasi Supabase + **PIN 6-Digit** (hash SHA-256 + salt) saat membuka aplikasi, proteksi cooldown brute-force, Auto-Lock idle/background, dan menu **Ubah PIN** langsung di dalam aplikasi.
- **Sumber Dana & Transfer**: Kelola akun **Gaji**, **Tabungan**, **Bank**, **E-Wallet**, dan **Tunai** beserta mutasi & transfer antar sumber dana secara real-time.
- **Catat Transaksi Manual & Foto Struk**: Lampirkan foto struk dari kamera/galeri, kompresi gambar di browser, simpan privat ke bucket `finance-receipts`, dan ekstraksi nominal/merchant otomatis via Groq Vision API (`VITE_GROQ_API_KEY`, opsional).
- **Target Tabungan & Tracking Kekurangan**: Pantau progress tabungan, nominal kurang berapa lagi untuk tercapai, serta rekomendasi tabungan per hari/minggu/bulan sebelum deadline.
- **Laporan Bulanan & Budget**: Grafik pemasukan/pengeluaran (Recharts), donut breakdown kategori, tren 6 bulan, kontrol budget bulanan, dan export CSV / cetak PDF.
- **Integrasi Admin Portofolio**: SQL View `finance_monthly_summary` memungkinkan Admin Portofolio (`mrakha.my.id`) membaca ringkasan report keuangan dengan aman (`authenticated` RLS).

## Setup Database & User (Supabase)
1. Buka **Supabase SQL Editor** pada project yang sama dengan portofolio, lalu jalankan [`supabase/migrations/001_finance_schema.sql`](supabase/migrations/001_finance_schema.sql).
2. Buat akun user di **Supabase Dashboard > Authentication > Users > Add user** (isikan `email`, `password`, dan opsional metadata `full_name`).
3. Saat user login di aplikasi, profil (`finance_profiles`), kategori awal, dan pengaturan PIN pribadi otomatis terdeteksi dan diisolasi berdasarkan `auth.uid()`.

## Development & Deploy Cloudflare Pages (`finance.mrakha.my.id`)
```bash
npm install
npm run dev
```

Build & deploy terpisah ke Cloudflare Pages:
```bash
npm run build
npx wrangler pages deploy dist --project-name=rakha-finance
```
Di dashboard Cloudflare Pages > **Custom domains**, tambahkan **`finance.mrakha.my.id`** dan isi Environment Variables:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_GROQ_API_KEY` *(opsional untuk OCR foto struk otomatis)*
