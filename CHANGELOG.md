# Changelog — CUYARA Core (Rilis Resmi)

Catatan pembaruan resmi **CUYARA Core** (`com.cuyara.core`) untuk pengguna.

---

## [v1.1.0] — Release Candidate Pengamanan Android, Sinkronisasi Runtime & Privasi

- **Package:** `com.cuyara.core`
- **Version:** `1.1.0` (`versionCode: 2`)
- **Arsitektur:** Android `arm64-v8a` (API 26–36)

### Remote Control Internet — Encrypted Cross-Network Reverse Tunnel
- **Kontrol lintas perangkat dan lintas jaringan:** Dashboard dapat diakses dari HP/PC lain meskipun host dan perangkat pengendali berada pada jaringan berbeda (misalnya host melalui Wi-Fi rumah dan pengendali melalui data seluler), tidak lagi terbatas pada perangkat atau Wi-Fi/LAN yang sama.
- **Backend tetap lokal:** Mesin bot, sesi WhatsApp, dan data utama tetap berjalan serta tersimpan di HP/server host lokal. Relay hanya menjadi jalur penghubung; tidak mengharuskan backend utama dipindahkan ke VPS/cloud dan tidak memerlukan IP publik statis atau port-forwarding.
- **Reverse WebSocket Tunnel:** Host membuat koneksi keluar (outbound) melalui RemoteTunnelClient ke relay, sehingga host di balik NAT/CGNAT tetap dapat dijangkau dari luar jaringan. Tersedia Cloudflare Workers + Durable Objects relay dan opsi built-in self-hosted relay hub.
- **Pairing & autentikasi host:** Provisioning otomatis menggunakan keypair ECDSA P-256 yang disimpan terenkripsi melalui Android Keystore, proof-of-possession bertanda tangan, token sesi HMAC berumur pendek, serta rotasi kunci yang mencabut token lama. Perangkat pengendali dipasangkan melalui QR/kode sekali pakai; token perangkat cyr_..., PIN Owner, dan autentikasi akun menjadi lapisan kontrol akses.
- **Transport & pembatasan akses:** Komunikasi relay menggunakan HTTPS/WSS dengan TLS; scope RBAC remote (VIEW_ONLY, OPERATOR, REMOTE_ADMIN), pembatasan aksi sensitif ke host, validasi URL/SSRF, rate limit, pencabutan token, dan pengusiran WebSocket saat sesi dicabut.
- **Batas keamanan yang dijelaskan secara transparan:** TLS melindungi transport ke endpoint relay, tetapi ini bukan klaim enkripsi end-to-end antara dua HP. Relay merupakan perantara jaringan; kredensial WhatsApp, PIN Owner, dan Gemini API Key tidak disimpan sebagai data relay.
- **Verifikasi implementasi:** server/remoteControl.test.ts mencakup 3 skenario termasuk pairing, penyimpanan kredensial terenkripsi, autentikasi multi-user/RBAC, rotasi token, dan uji reverse tunnel HTTP/WebSocket dua-node pada proses lokal. Uji live Cloudflare Worker dan perangkat fisik lintas jaringan dicatat terpisah dari hasil uji otomatis.

### Fitur Baru, Perbaikan & Penyempurnaan Fungsional
- **QR Maker — Auto-Detection & Image Hosting:** Deteksi tipe media berbasis magic bytes, menolak file rusak/terlalu besar atau MIME palsu, lalu mengunggah gambar/PNG ke layanan hosting yang dikonfigurasi (https://cdn.zass.in/) dan menghasilkan URL HTTPS. API upload diverifikasi dengan respons HTTP 200; pengujian mencakup deduplikasi SHA-256, kegagalan jaringan/timeout, penyimpanan kunci AES-256-GCM, dan perlindungan SSRF.
- **WhatsApp Forwarding & #forward:** Format forward menyertakan identitas pengirim dan penerima secara terpisah, resolusi JID/LID, normalisasi nomor Indonesia, serta fallback yang aman ketika nomor tidak tersedia. Data penerima tidak ditebak dari pushName.
- **Runtime & Multi-Bot:** Peningkatan klasifikasi error sementara/permanen, retry pengiriman, akurasi metrik memori Linux/V8, isolasi workspace sementara per bot, pemulihan akun dan auto-resume, serta pembersihan resource saat server gagal atau berhenti.
- **Plugin & Pairing Reliability:** Perbaikan timeout registri plugin saat pairing pertama, penguatan trust/permission routing, timeout eksekusi plugin, rollback konfigurasi, dan pemisahan event/telemetri berdasarkan bot serta peran.
- **Android Bridge & Konfigurasi:** Peningkatan permission handling Bluetooth, JSON escaping pada JavaScript bridge, endpoint pengelolaan permission/aset, konfigurasi port dinamis, dan template environment NODE_ENV.

### Perbaikan Keamanan & Hardening Android Host
- **Rekonstruksi `BridgeShimInjector`:** Memulihkan kelas `com.cuyara.core.webview.BridgeShimInjector` dengan pembatasan origin tepercaya (`127.0.0.1`, `localhost`, `https://appassets.androidplatform.net`), penolakan userinfo `@`, pembersihan `dispose()` di `MainActivity.onDestroy()`, dan tanpa injeksi shim legacy.
- **Hardening `BotWebViewClient` & `MainActivity`:** Penegakan fail-closed pada `shouldOverrideUrlLoading`, `shouldInterceptRequest` (`403`/`404`), dan `onReceivedSslError` (`handler.cancel()`), pemblokiran skema berbahaya (`javascript:`, `data:`, `file:`, `intent:`, `content:`), pengalihan aman tautan eksternal `https://` ke browser sistem terpisah dari `@JavascriptInterface`, serta penonaktifan `onCreateWindow` dan pembatasan `onShowFileChooser` ke origin tepercaya.
- **Validasi URL Backend (`BackgroundReliabilityManager.setBackendUrl`):** Menolak userinfo (`@`), query/fragment, serta HTTP plaintext non-loopback dan non-LAN RFC1918.
- **Verifikasi Integritas OTA (`AppUpdateManager` & `UpdateAvailableModal`):** Mewajibkan digest SHA-256 64-heksadesimal valid dan kecocokan sertifikat rilis resmi sebelum mengunduh atau menjalankan installer APK.

### Hardening Keamanan Server, LAN & Privasi
- **P0 server security:** Perbaikan proxy/loopback spoofing, validasi Origin WebSocket untuk mencegah CSWSH, pencabutan sesi/tiket saat logout, guard tenant webhook, SSRF redirect handling, aksi #save khusus Owner, validasi storeId staf, dan pemindaian helper plugin rekursif.
- **P1 access control:** Autentikasi fail-closed ketika users.json rusak, pembatasan scope token LAN, pemisahan data per botId, pencabutan sesi WebSocket aktif, proteksi Owner PIN, validasi alamat IPv4/IPv6 dan blokir metadata cloud, serta DNS pinning untuk tujuan printer LAN.
- **Privasi:** Penghapusan hak istimewa owner hardcoded; notifikasi teknis developer dan izin lokasi opt-in tetap mengikuti keputusan pemilik proyek yang tercatat pada koreksi historis CORE-FINALIZATION-01. Tidak ada klaim bahwa notifikasi opt-in tersebut dihapus.
- **Plugin & diagnostik:** Least-privilege permission checks, sanitasi log/incident trace, pembatasan waktu eksekusi, dan pencegahan kebocoran token/secret pada log maupun frame remote.

### Perbaikan Build, Runtime & Privasi
- **Sinkronisasi Bundel Android & Guard Gradle:** Menambahkan validasi fail-fast di `android/app/build.gradle.kts` untuk memastikan `bot-runtime/server-bundle.cjs`, `bot-runtime/build-stamp.json`, dan `web/index.html` tersedia sebelum perakitan APK, menyelaraskan Gradle Wrapper `9.3.1` / AGP `9.1.1`, serta melengkapi aturan keep defensif di `proguard-rules.pro` (`isMinifyEnabled = false` dipertahankan sementara hingga verifikasi R8 pada APK/perangkat nyata selesai).
- **Privasi & Kontrol Konfigurasi:** Menghapus nomor telepon dari EXIF bawaan stiker publik (`server/stickerPlugin.ts`), mengganti tautan DM langsung di `AboutView.tsx` ke Developer Hub resmi, serta mengganti kontrol tidak efektif di `CoreSettingsPanel.tsx` dengan kontrol `additionalOwnerNumbers` dan ringkasan transparansi sesuai `SECURITY.md`.
- **Migrasi Konfigurasi Terenkripsi:** Kompatibel penuh dengan format ekspor/impor terenkripsi `CUYARA_CORE_CONFIG_MIGRATION_V1` (AES-256-GCM + PBKDF2, tanpa menyalin sesi akun WhatsApp).

### Status Verifikasi Kandidat (bukan pernyataan rilis stabil)
- Ketersediaan Remote Control lintas HP dan lintas jaringan telah dikonfirmasi oleh pemilik proyek pada penggunaan saat ini. Tes integrasi dua-node HTTP/WebSocket (server/remoteControl.test.ts, 3/3 skenario) juga mencakup alur reverse tunnel pada lingkungan uji. Matriks QA APK final lintas perangkat/operator tetap menjadi pemeriksaan rilis tersendiri.
- **Status saat ini: NOT RELEASE READY / v1.1.0 masih kandidat.** Laporan audit sumber terbaru mencatat lint tanpa error dan build web berhasil; sebagian tes Android runtime masih bergantung pada bundel aset Android yang harus dibangun ulang. Kompilasi Gradle/Kotlin, R8, verifikasi APK bertanda tangan, dan QA fisik kandidat tetap menjadi gerbang terpisah sebelum rilis stabil.
- Angka hasil tes pada laporan lama dipertahankan sebagai catatan historis sesuai workstream dan tanggalnya; angka dari tahap berbeda tidak dijumlahkan atau dianggap satu hasil tes terkini.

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
