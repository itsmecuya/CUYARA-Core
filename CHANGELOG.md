# Changelog — CUYARA Core (Rilis Resmi)

Catatan pembaruan resmi **CUYARA Core** (`com.cuyara.core`) untuk pengguna.

---

## [v1.1.0] — Release Candidate Pengamanan Android, Sinkronisasi Runtime & Privasi

- **Package:** `com.cuyara.core`
- **Version:** `1.1.0` (`versionCode: 2`)
- **Arsitektur:** Android `arm64-v8a` (API 26–36)

### Remote Control Terenkripsi Lintas Jaringan
- **Kontrol dari perangkat dan jaringan berbeda:** Memperluas remote control dari batas perangkat yang sama atau Wi-Fi/LAN lokal menjadi akses dari HP lain melalui jaringan internet yang berbeda dan lokasi berjauhan.
- **Server tetap lokal:** Mesin/backend utama CUYARA Core tetap dapat berjalan pada perangkat atau server lokal; kemampuan remote tidak mensyaratkan seluruh backend dipindahkan ke VPS/cloud.
- **Kanal remote aman:** Akses jarak jauh menggunakan koneksi terenkripsi dan mekanisme autentikasi untuk melindungi komunikasi serta membatasi akses ke kontrol aplikasi. Detail protokol, model relay/tunnel, dan verifikasi keamanan end-to-end tidak dinyatakan di changelog ini sebelum audit implementasi khusus dilakukan.

### Perbaikan Keamanan & Hardening Android Host
- **Rekonstruksi `BridgeShimInjector`:** Memulihkan kelas `com.cuyara.core.webview.BridgeShimInjector` dengan pembatasan origin tepercaya (`127.0.0.1`, `localhost`, `https://appassets.androidplatform.net`), penolakan userinfo `@`, pembersihan `dispose()` di `MainActivity.onDestroy()`, dan tanpa injeksi shim legacy.
- **Hardening `BotWebViewClient` & `MainActivity`:** Penegakan fail-closed pada `shouldOverrideUrlLoading`, `shouldInterceptRequest` (`403`/`404`), dan `onReceivedSslError` (`handler.cancel()`), pemblokiran skema berbahaya (`javascript:`, `data:`, `file:`, `intent:`, `content:`), pengalihan aman tautan eksternal `https://` ke browser sistem terpisah dari `@JavascriptInterface`, serta penonaktifan `onCreateWindow` dan pembatasan `onShowFileChooser` ke origin tepercaya.
- **Validasi URL Backend (`BackgroundReliabilityManager.setBackendUrl`):** Menolak userinfo (`@`), query/fragment, serta HTTP plaintext non-loopback dan non-LAN RFC1918.
- **Verifikasi Integritas OTA (`AppUpdateManager` & `UpdateAvailableModal`):** Mewajibkan digest SHA-256 64-heksadesimal valid dan kecocokan sertifikat rilis resmi sebelum mengunduh atau menjalankan installer APK.

### Perbaikan Build, Runtime & Privasi
- **Sinkronisasi Bundel Android & Guard Gradle:** Menambahkan validasi fail-fast di `android/app/build.gradle.kts` untuk memastikan `bot-runtime/server-bundle.cjs`, `bot-runtime/build-stamp.json`, dan `web/index.html` tersedia sebelum perakitan APK, menyelaraskan Gradle Wrapper `9.3.1` / AGP `9.1.1`, serta melengkapi aturan keep defensif di `proguard-rules.pro` (`isMinifyEnabled = false` dipertahankan sementara hingga verifikasi R8 pada APK/perangkat nyata selesai).
- **Privasi & Kontrol Konfigurasi:** Menghapus nomor telepon dari EXIF bawaan stiker publik (`server/stickerPlugin.ts`), mengganti tautan DM langsung di `AboutView.tsx` ke Developer Hub resmi, serta mengganti kontrol tidak efektif di `CoreSettingsPanel.tsx` dengan kontrol `additionalOwnerNumbers` dan ringkasan transparansi sesuai `SECURITY.md`.
- **Migrasi Konfigurasi Terenkripsi:** Kompatibel penuh dengan format ekspor/impor terenkripsi `CUYARA_CORE_CONFIG_MIGRATION_V1` (AES-256-GCM + PBKDF2, tanpa menyalin sesi akun WhatsApp).

### Catatan Upgrade (`v1.0.0` → `v1.1.0`)
- Pembaruan langsung di atas `v1.0.0` (`versionCode: 1`) ke `v1.1.0` (`versionCode: 2`) mempertahankan data aplikasi (`core_data/`) dan sesi WhatsApp (`auth_info_baileys/`) tanpa uninstall, selama APK ditandatangani dengan sertifikat rilis resmi `com.cuyara.core` (`SHA-256: 5C:60:50:9C:4D:B3:A5:2F:54:55:2B:06:E0:97:96:18:03:3A:05:DE:04:7D:6E:D2:E3:F4:16:37:7F:8C:52:DE`).
- Status verifikasi sebelum rilis publik: build web, bundler runtime, dan pengujian automated JS/TS diverifikasi; kompilasi APK via Gradle, verifikasi tanda tangan rilis, R8, dan pengujian perangkat fisik `arm64-v8a` masih wajib diselesaikan sebelum publikasi stabil.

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
