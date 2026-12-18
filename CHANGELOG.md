# Changelog — CUYARA Core (Rilis Resmi)

Catatan pembaruan resmi **CUYARA Core** (`com.cuyara.core`) untuk pengguna.

---

## [v1.1.0] — Rilis Stabil Keamanan Android, Migrasi Penuh Sesi & Sinkronisasi Runtime

- **Package:** `com.cuyara.core`
- **Version:** `1.1.0` (`versionCode: 2`)
- **Arsitektur:** Android `arm64-v8a` (API 26–36)
- **APK Resmi:** `CUYARA.Core.v1.1.0.2.apk`
- **APK SHA-256:** `8c8594aa06b4dfe39e210813da5f38cc23c52a3c5650cbcb0bd802617011b48c`

### Fitur Baru
- **Native WhatsApp Polls:** Mode interaksi polling native WhatsApp untuk `#menu poll` dan `#fitur poll` (maksimal 12 opsi per polling, validasi identitas pengirim PN/LID, pencegahan replay/duplikat, serta fallback menu teks bernomor saat pengiriman gagal).
- **Mandatory Location Gate & On-Demand Location:** Kebijakan izin lokasi wajib (`locationRequired: true`) sebelum memasuki dashboard utama, penanganan GPS mati/izin dicabut, serta penyertaan wilayah dan koordinat on-demand pada push notifikasi developer tanpa pelacakan latar belakang.
- **Remote Control Internet — Encrypted Cross-Network Reverse Tunnel:** Akses dashboard lintas jaringan (Wi-Fi/data seluler) melalui reverse WebSocket tunnel (Cloudflare Workers + Durable Objects atau self-hosted relay hub), pairing QR/kode sekali pakai, keypair ECDSA P-256 pada Android Keystore, token HMAC berumur pendek, RBAC (`VIEW_ONLY`, `OPERATOR`, `REMOTE_ADMIN`), dan validasi URL/SSRF.
- **QR Maker — Auto-Detection & Image Hosting:** Deteksi magic bytes, validasi ukuran/MIME, unggah opsional ke `https://cdn.zass.in/`, deduplikasi SHA-256, dan proteksi SSRF.

### Peningkatan WhatsApp & Bot Runtime
- **Story Downloader Non-Prioritas Realtime:** Penghapusan hambatan jeda 24 jam agar status dari kontak non-prioritas yang diizinkan akun diproses dan diteruskan secara realtime setara kontak prioritas, tetap menjaga deduplikasi dan pengaturan privasi.
- **WhatsApp Forwarding & `#forward`:** Pemisahan identitas pengirim dan penerima, resolusi JID/LID, normalisasi nomor Indonesia, serta fallback aman tanpa menebak dari `pushName`.
- **Runtime & Multi-Bot:** Klasifikasi error sementara/permanen, retry pengiriman, akurasi metrik memori Linux/V8, isolasi workspace sementara per bot, dan auto-resume akun.

### Migrasi & Pemulihan Sesi
- **Full Migration V2 (`CUYARA_CORE_FULL_MIGRATION_V2`):** Ekspor dan impor terenkripsi dalam satu arsip `.cuyara.full.enc` untuk konfigurasi global (`global-config.json`), registri multi-bot (`bots.json`), pengaturan fitur per bot, serta seluruh sesi multi-device Baileys (`creds.json` dan kunci Signal/app-state/LID-PN), dengan pengecualian cache, log, dan Keystore master key.
- **Enkripsi & Integritas:** `AES-256-GCM` + `scrypt` (salt 16 byte unik, IV 12 byte unik, AAD, `authTag`, kompresi gzip, dan checksum `payloadSha256`) serta verifikasi 10 tahap atomik dengan rollback penuh ke snapshot sebelumnya jika terjadi kegagalan.
- **Kompatibilitas Migrasi Konfigurasi:** Tetap kompatibel penuh dengan format migrasi konfigurasi `CUYARA_CORE_CONFIG_MIGRATION_V1` dan arsip Lite `CUYARA_ENC_BACKUP_V1`.

### Keamanan & Privasi
- **Hardening Android Host:** Rekonstruksi `BridgeShimInjector` dengan pembatasan origin tepercaya, hardening `BotWebViewClient` & `MainActivity` (fail-closed SSL/URL scheme), validasi URL backend (`BackgroundReliabilityManager`), serta verifikasi digest SHA-256 dan sertifikat rilis pada `AppUpdateManager` OTA.
- **Hardening Server, LAN & Privasi:** Pencegahan loopback/proxy spoofing, validasi Origin WebSocket (anti-CSWSH), auth fail-closed, DNS pinning printer LAN, sanitasi log (tanpa passphrase/kredensial/isi sesi), serta penghapusan nomor telepon dari EXIF bawaan stiker publik.
- **Verifikasi Build & Rilis:** Seluruh 466 unit/runtime tests lulus, `tsc --noEmit` lulus, build Release terpisah (`release-build.yml`) terverifikasi signature APK v2/v3, sertifikat SHA-256 resmi, `com.cuyara.core`, `arm64-v8a`, dan alignment ELF 16 KB pada 11 native libraries.

### Android Integration & WebView
- **Integrasi Android SAF:** Pemilih file Android (`OpenDocument` / `CreateDocument`) dengan pengiriman chunked untuk arsip migrasi berukuran besar (>64 KB / >96 KB hingga 16 MB).
- **Sinkronisasi Runtime & Bridge:** Sinkronisasi port Node–WebView saat restart dari UI, pembatasan CORS header `x-business-role`, permission handling Bluetooth, dan validasi fail-fast bundel aset (`server-bundle.cjs`, `build-stamp.json`, `web/index.html`) di Gradle `9.3.1` / AGP `9.1.1`.

### Performa & Stabilitas
- **Optimasi Restore Sesi Besar:** Penulisan file kunci sesi ke staging secara batch asinkron (64 file per batch + `setImmediate` yield) dan swap direktori atomik O(1) `rename()`, mencegah pemblokiran event loop dan `watchdog_health_timeout_3x` saat memulihkan belasan ribu file kunci Baileys.

### Perbaikan Bug
- Perbaikan validasi `nativeInteractivePolicyVersion` pada `MultiBotManager.updateGlobalConfig()` yang sebelumnya menolak pemulihan/rollback `globalConfig`.
- Perbaikan timeout `/api/system/migration/full/import` pada perangkat Android saat memulihkan sesi dengan 14.700+ file kunci.
- Perbaikan timeout registri plugin saat pairing pertama dan penyejajaran regression test pemisahan workflow Release/Debug.

### Kompatibilitas & Persyaratan Sistem
- **Sistem Operasi:** Android 8.0 Oreo ke atas (API 26–36), arsitektur `arm64-v8a`, Baileys `7.0.2`.
- **Catatan Upgrade (`v1.0.0` → `v1.1.0`):** Pembaruan langsung di atas `v1.0.0` (`versionCode: 1`) ke `v1.1.0` (`versionCode: 2`) mempertahankan data aplikasi (`core_data/`) dan sesi WhatsApp (`auth_info_baileys/`) tanpa uninstall, selama APK ditandatangani dengan sertifikat rilis resmi `com.cuyara.core` (`SHA-256: 5C:60:50:9C:4D:B3:A5:2F:54:55:2B:06:E0:97:96:18:03:3A:05:DE:04:7D:6E:D2:E3:F4:16:37:7F:8C:52:DE`).

---

## [v1.0.0] — Rilis Awal CUYARA Core

- **Package:** `com.cuyara.core` · **Version:** `1.0.0` (`versionCode: 1`)

### Pengalaman Pengguna & Tampilan
- Menghadirkan antarmuka **Obsidian Emerald Core** yang responsif dengan pilihan **Mode Pemula** (panduan bertahap) dan **Mode Teknis** (ringkasan sistem lebih detail).
- Pemisahan penuh dari **CUYARA Lite**: dapat dipasang berdampingan dengan penyimpanan dan sesi WhatsApp sendiri.

### Otomasi WhatsApp & Produktivitas
- Penautan akun WhatsApp melalui **QR Code** maupun **Pairing Code 8-digit**.
- Dukungan **Multi-Bot**, **Auto-Read & Auto-Like Story**, **Unduh Media & View-Once**, **Anti-Delete**, **Anti-Edit**, **Blacklist & Whitelist**, dan **Post Story**.
- **Visual Automation Studio** (`IF` / `ELSE-IF` / `ELSE`), balasan kata kunci otomatis, mode **AFK**, jam operasional toko, **Message Scheduler**, **Reminder & To-Do**, **Personal Vault**, dan **34 Fitur Smart Grup**.
- Ekspor dan impor aturan konfigurasi terenkripsi via menu **Migrasi** menggunakan format `CUYARA_CORE_CONFIG_MIGRATION_V1` (tanpa menyalin sesi akun WhatsApp).
- Dukungan opsional **AI Gemini** menggunakan API Key pribadi pengguna.

### All-in-One Business Center & Printer
- **POS Kasir** dengan shift kasir, scan barcode/SKU, harga grosir otomatis, diskon/promo, pembayaran campuran (Tunai, QRIS, Transfer, E-Wallet, Split, Kredit), serta **Mode Antrean Offline**.
- **Produk, HPP & Multi-Toko:** Manajemen banyak cabang toko, transfer stok antar toko, impor/ekspor katalog CSV, dan catatan pembelian supplier.
- **WhatsApp Commerce:** Pelanggan dapat menelusuri katalog dan membuat pesanan langsung lewat chat WhatsApp (`#katalog`, `#keranjang`, `#checkout`, `#cekorder`), disertai ringkasan cepat untuk Owner (`#bisnis`, `#omzet`, `#laporanstok`).
- **Keuangan, CRM & Kontrol Peran:** Laporan Laba Rugi (Omzet, HPP, Laba Kotor, Biaya Operasional, Laba Bersih) + ekspor CSV, CRM pelanggan, reseller, kontrol 7 peran staf, serta Backup & Restore data usaha format JSON.
- **Printer Thermal & Invoice A4:** Dukungan format struk `58mm`, `80mm`, dan custom, QR Order di struk, `[REPRINT]`, serta Invoice PDF A4. *(Dukungan langsung printer fisik Bluetooth/LAN Android dan pemulihan koneksi otomatis pasca-HP restart saat ini masih dalam tahap uji perangkat nyata.)*
