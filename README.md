<div align="center">

# CUYARA Core

**Standalone Android WhatsApp Automation Host, Visual Workflow Studio & Offline-Ready Business POS**

[![Package ID](https://img.shields.io/badge/Package-com.cuyara.core-8B5CF6?style=for-the-badge&logo=android&logoColor=white)](https://github.com/itsmecuya/CUYARA-Core/releases)
[![Version](https://img.shields.io/badge/Version-1.2.0%20%28Build%203%29-6D28D9?style=for-the-badge)](CHANGELOG.md)
[![Platform](https://img.shields.io/badge/Android-8.0%2B%20%7C%20arm64--v8a-065F46?style=for-the-badge)](https://github.com/itsmecuya/CUYARA-Core)
[![Runtime](https://img.shields.io/badge/Node.js-22%20%7C%20Baileys%207.0.2-111827?style=for-the-badge)](#9-whatsapp-runtime--bot-management)

[Overview](#1-project-overview) ·
[Features](#3-feature-overview) ·
[Design System](#4-uiux-design-system) ·
[Visual Showcase](#17-screenshots--visual-showcase) ·
[Architecture](#11-android-architecture--native-integration) ·
[Setup](#13-installation--setup) ·
[Development](#15-development-guide) ·
[Testing & Build](#16-testing--build-instructions)

</div>

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Current Release & Application Metadata](#2-current-release--application-metadata)
3. [Feature Overview](#3-feature-overview)
4. [UI/UX Design System](#4-uiux-design-system)
5. [Theme System & Material You](#5-theme-system--material-you)
6. [Light Mode & Dark Mode](#6-light-mode--dark-mode)
7. [AMOLED Black + Purple Liquid Glass](#7-amoled-black--purple-liquid-glass)
8. [Accessibility](#8-accessibility)
9. [WhatsApp Runtime & Bot Management](#9-whatsapp-runtime--bot-management)
10. [Remote Control Architecture](#10-remote-control-architecture)
11. [Android Architecture & Native Integration](#11-android-architecture--native-integration)
12. [Security & Privacy](#12-security--privacy)
13. [Installation & Setup](#13-installation--setup)
14. [Configuration](#14-configuration)
15. [Development Guide](#15-development-guide)
16. [Testing & Build Instructions](#16-testing--build-instructions)
17. [Screenshots & Visual Showcase](#17-screenshots--visual-showcase)
18. [Project Structure](#18-project-structure)
19. [Credits & License](#19-credits--license)

---

## 1. Project Overview

**CUYARA Core** (`com.cuyara.core`) is a standalone Android application that bundles a **WhatsApp multi-device automation host**, **Visual Workflow Studio**, **All-in-One Business Center (POS, inventory, COGS/HPP, WhatsApp Commerce, profit & loss)**, and **ESC/POS thermal receipt / A4 PDF invoicing** directly on an Android device — with no Termux dependency and no mandatory cloud VPS.

CUYARA Core is completely isolated from **CUYARA Lite** (`com.cuyara.lite`). Both apps maintain separate package IDs, local storage directories, and WhatsApp session folders so they can run side by side without conflict.

---

## 2. Current Release & Application Metadata

| Field | Value |
| :--- | :--- |
| **Application Name** | CUYARA Core |
| **Package ID** | `com.cuyara.core` |
| **Version Name** | `1.2.0` |
| **Version Code** | `3` |
| **Platform** | Android 8.0 Oreo (`minSdk 26`) to Android 16 (`targetSdk 36`), `arm64-v8a` |
| **Frontend Stack** | React 19, TypeScript, Vite 8, Tailwind CSS 4 |
| **Backend & Embedded Runtime** | Express + Node.js `22.22.0` via Javet `6.0.4`, Baileys `7.0.2` |
| **Developer** | SURYA ALFARIZKY (`@ITSME.CUYA`) |
| **Distribution Repository** | [`itsmecuya/CUYARA-Core`](https://github.com/itsmecuya/CUYARA-Core) |
| **Changelog** | [CHANGELOG.md](CHANGELOG.md) |

---

## 3. Feature Overview

| Category | Capabilities |
| :--- | :--- |
| **WhatsApp Automation** | QR and 8-digit Pairing Code linking, Auto-Read & Auto-Like Story, Media & View-Once saver, Anti-Delete / Anti-Edit capture, Anti-Call, Post Story (`#poststory`), Native WhatsApp Polls, PN/LID-normalized forwarding (`#forward` / `#tujuan`), and Blacklist / Whitelist filtering. |
| **Multi-Bot & Lifecycle** | Isolated multi-account bot profiles (`MultiBotManager`), per-bot temporary workspaces, Start / Stop / Reconnect controls, battery/thermal governor (`BATTERY_SAVER`, `BALANCED`, `PERFORMANCE`), and automatic session recovery. |
| **Automation Studio & Group Tools** | Visual `IF` / `ELSE-IF` / `ELSE` workflow builder with anti-loop guards, keyword auto-replies, AFK mode, business hours, 34 Smart Group moderation tools, Message Scheduler (`#jadwal`), Reminder & To-Do (`#ingat` / `#todo`), and local Personal Vault (`#save` / `#vault`). |
| **Plugin Ecosystem & Utilities** | Trust-scoped plugin loader (`OpenPluginHost`, bundled ESM verification via SHA-256, Owner approval gate for third-party plugins), QR Maker with optional HTTPS image hosting, PDF/DOCX conversion, and optional Gemini AI integration using the user's own API key. |
| **Business Center & POS** | Multi-store management, POS cashier with shifts, barcode/SKU lookup, wholesale pricing, split/cash/QRIS/transfer/credit payments, offline queue with stock conflict detection, HPP/COGS inventory + CSV import/export, WhatsApp Commerce (`#katalog`, `#keranjang`, `#checkout`, `#cekorder`), CRM & resellers, P&L reports, 7-role RBAC, and JSON backup/restore. |
| **Printing & Invoicing** | ESC/POS thermal receipt generator (`58mm`, `80mm`, custom), order QR codes, `[REPRINT]` audit marking, A4 PDF invoice export, Bluetooth SPP and LAN (`9100`) printing bridges. |
| **Encrypted Migration** | Full Migration V2 (`CUYARA_CORE_FULL_MIGRATION_V2`, `.cuyara.full.enc`) using `AES-256-GCM` + `scrypt` with atomic 10-stage restore/rollback, backward-compatible with `CUYARA_CORE_CONFIG_MIGRATION_V1`. |

> **Honest Hardware Note:** Automated unit, integration, and browser-preview checks pass in this workspace. Physical Android WebView smoke testing (gesture insets, keyboard resize, hardware back-button dismissal, backdrop-filter performance) and physical Bluetooth/LAN printer verification are **NOT VERIFIED** inside the cloud environment and must be tested on real devices after building the Release APK.

---

## 4. UI/UX Design System

CUYARA Core `1.2.0` introduces a unified design token architecture centered in `src/core/designTokens.ts` and `src/index.css`:

- **Dual-Mode Experience:** Switch between **Pemula (Beginner)** guided mode and **Teknis (Advanced)** inspector mode directly from the header or Control Center Settings.
- **Responsive Navigation:** Desktop collapsible grouped sidebar (`CUYARA Core`, `Personal Tools`, `Studio & Ecosystem`, `System & Docs`) with menu search; mobile header with concise bot status badge, Quick Actions trigger, icon-only Start/Stop/Reconnect bar, and floating bottom navigation (`Home`, `Bots`, `Pair`, `Log`, `Menu`).
- **Centralized Semantic Tokens:** Status, warning, error, and info foregrounds resolve per active theme via `LIQUID_GLASS_MATERIAL_YOU_TOKENS.semanticByTheme` and CSS variables (`--lg-success-text`, `--lg-warning-text`, `--lg-error-text`, `--lg-info-text`).
- **Safety Guardrails:** Destructive actions across 11 management views require confirmation through `ConfirmActionModal`.

---

## 5. Theme System & Material You

Users can switch between **5 Material You dynamic tonal seed palettes** live via `MaterialYouPalettePicker` (desktop header) or `MobileQuickActionsSheet` (mobile):

1. **Iris Glass** (`lavender` — default)
2. **Nordic Sky** (`ocean`)
3. **Mineral Moss** (`sage`)
4. **Warm Pearl** (`terracotta`)
5. **Studio Silver** (`slate`)

Theme preferences are managed by `src/core/corePreferences.ts` and applied instantaneously via `applyThemePreferencesToDocument()`:

- Synchronizes `html.dark` / `html.light`, CSS `color-scheme`, `data-m3-seed`, `--lg-blur-scale`, `--md-ambient-scale`, and `<meta name="theme-color">`.
- Persists preferences across reloads without interrupting active sessions.
- Preserves saved Dark Mode preferences for upgrading users.
- Recovers safely to defaults if persisted JSON is invalid or corrupted.

---

## 6. Light Mode & Dark Mode

- **Light Mode (New Install Default):** Soft tinted tonal surfaces per Material You seed (`#EFEDF8`–`#ECEEF2` containers) paired with deep high-contrast semantic text tokens:
  - Success: `#065F46`
  - Warning: `#92400E`
  - Error: `#9F1239`
  - Info: `#6D28D9`
- **Dark Mode:** High-contrast OLED-friendly surfaces paired with vibrant semantic foreground tokens:
  - Success: `#34D399`
  - Warning: `#FBBF24`
  - Error: `#FDA4AF` (and `#FB7185` paired variants)
  - Info: `#D8B4FE`

---

## 7. AMOLED Black + Purple Liquid Glass

Dark Mode preserves CUYARA Core's signature **AMOLED Black + Purple Liquid Glass** identity while harmonizing with Material You seeds:

- True deep dark foundations minimize glare and OLED power draw.
- Translucent glass cards, tonal borders, and subtle blur scaling (`--lg-blur-scale`) create layered depth without hurting text contrast.
- Legacy `Obsidian Emerald` token exports remain available for backward compatibility while active views follow Material You + Purple Liquid Glass.

---

## 8. Accessibility

- **WCAG AA Contrast Compliance:** Automated regression tests mathematically verify `>= 4.5:1` contrast across all 5 Material You seed palettes, container surfaces, tinted badge overlays (`/10`, `/15`, `/20`), and `--md-on-surface-muted` text in both Light and Dark Modes.
- **Keyboard & Focus Management:** `MaterialYouPalettePicker` and `GlassDropdown` restore focus to their trigger button on Escape or selection, call `event.stopPropagation()` on Escape, and dismiss cleanly on outside `pointerdown`.
- **Semantic Controls:** `MobileQuickActionsSheet` exposes `aria-pressed` states on mode and language toggles and consistent `focus-visible` ring indicators.
- **Dual-Theme Hover Safety:** Zero un-themed dark-only semantic text or hover hex classes remain in `src/` components (enforced by automated regression tests).

---

## 9. WhatsApp Runtime & Bot Management

- **Engine:** `@whiskeysockets/baileys` `7.0.2` running inside an embedded Node.js `22.22.0` process (Javet `6.0.4` on Android, standalone Node.js in development).
- **Pairing:** Supports both QR Code and 8-digit Pairing Code (recommended when WhatsApp and CUYARA Core run on the same phone).
- **Session Persistence:** Credentials (`creds.json`, Signal keys, app-state sync, LID/PN maps) stay isolated in local runtime storage (`data/auth_info_baileys/` / per-bot dirs). **Stop Bot** pauses the socket without deleting session credentials; **Delete Session** explicitly clears pairing data.
- **Safe Recovery:** Batched asynchronous restore writes avoid blocking the event loop on large multi-device key sets.

---

## 10. Remote Control Architecture

CUYARA Core supports controlling the dashboard from another phone or PC across different networks while keeping the backend, WhatsApp sessions, and store data local on the host device:

1. Host opens an outbound **TLS/WSS reverse WebSocket tunnel** (`RELAY_TUNNEL`) to either a **Cloudflare Workers + Durable Objects** relay or a **self-hosted relay hub** — no static IP or port-forwarding required.
2. One-time pairing QR/code binds the remote controller with host **ECDSA P-256** cryptographic identity, proof-of-possession, short-lived HMAC session tokens, and key rotation.
3. Access is enforced through RBAC controller scopes (**`VIEW_ONLY`**, **`OPERATOR`**, **`REMOTE_ADMIN`**), account authentication, Owner PIN checks, rate limits, and instant revocation.
4. Relay endpoints act strictly as transport intermediaries and are not intended to store WhatsApp credentials, Owner PINs, or Gemini API keys. *(Note: TLS encrypts transport to the relay; this is not described as end-to-end encryption between controller devices.)*

---

## 11. Android Architecture & Native Integration

- **Gradle / SDK:** `compileSdk = 36`, `targetSdk = 36`, `minSdk = 26`, `abiFilters = ["arm64-v8a"]`, Java/Kotlin + Javet `6.0.4`, FFmpegKit `8.1.9`.
- **Bundled Web & Runtime Assets:**
  - `android/app/src/main/assets/web/` — exact SHA-256 mirror of Vite `dist/`.
  - `android/app/src/main/assets/bot-runtime/server-bundle.cjs` — standalone non-minified CJS server bundle for Javet.
  - `android/app/src/main/assets/bot-runtime/build-stamp.json` — auto-generated stamp matching `android/app/build.gradle.kts` (`appPackageId`, `appVersionName`, `appVersionCode`, `bundleSizeBytes`, `bundleSha256`).
  - `android/app/src/main/assets/project.zip` — packaged source, server, plugins, `docs/*.md`, and `dist/` reference archive (verified secret-free; documentation PNG screenshots are intentionally excluded to avoid bloating the APK).
- **Native Bridges:** Android SAF document pickers (chunked migration archives), Bluetooth permissions & SPP printing, `AppUpdateManager` OTA SHA-256/certificate verification, `BridgeShimInjector` trusted-origin scoping, and background reliability guidance (Autostart, Notifications, Unrestricted Battery).

---

## 12. Security & Privacy

- **Local-First Data:** WhatsApp sessions, contacts, saved media, catalogs, POS transactions, and reports remain stored locally on the host device.
- **No Trackers or Ads:** Zero third-party advertising trackers; optional Gemini AI remains inactive unless the user supplies their own key.
- **Server & WebView Hardening:** Fail-closed SSL/URL scheme checks, WebSocket Origin validation (anti-CSWSH), loopback/proxy spoofing defenses, SSRF validation, LAN printer DNS pinning, and sanitized logs.
- **Fail-Closed Asset Packaging:** `scripts/bundle-project-zip.mjs` enforces `FORBIDDEN_ASSET_PATTERNS` blocking `.jks`, `.keystore`, `.p12`, `.pfx`, `.pem`, `.key`, `.pk8`, `keystore.properties`, `local.properties`, `.env`, and session directories from bundled Android assets.
- **Upgrade Safety:** In-place APK upgrades (`1.1.0` -> `1.2.0`) preserve local app data and WhatsApp sessions without uninstalling, provided the APK is signed with the official `com.cuyara.core` release key (`SHA-256: 5C:60:50:9C:4D:B3:A5:2F:54:55:2B:06:E0:97:96:18:03:3A:05:DE:04:7D:6E:D2:E3:F4:16:37:7F:8C:52:DE`).

---

## 13. Installation & Setup

### End-User Android Installation
1. Download the official release APK (`CUYARA.Core.vX.Y.Z.<build>.apk`) and matching `.apk.sha256` from [GitHub Releases](https://github.com/itsmecuya/CUYARA-Core/releases/latest).
2. Verify the APK SHA-256 digest before installing.
3. Enable *Install unknown apps* if prompted by Android.
4. On first launch, complete the **Background Optimization** checklist:
   - **Autostart** (for Xiaomi/HyperOS, OPPO, Realme, Vivo devices)
   - **Notifications** (keeps the foreground bot service visible)
   - **Unrestricted Battery** (prevents OEM sleep modes from closing the runtime)
5. Open **Pairing & Sesi** to link WhatsApp via **QR Code** (different phone) or **8-digit Pairing Code** (same phone).

### Local Web / Node.js Setup
```bash
npm install
cp .env.example .env
npm run dev
```
The server starts on `http://127.0.0.1:3000` (port controlled by `PORT` in `.env`).

---

## 14. Configuration

All runtime environment variables are documented without secrets in [`.env.example`](.env.example). Key variables include:

| Variable | Purpose |
| :--- | :--- |
| `PORT` | HTTP server port (defaults to `3000` in dev scripts) |
| `HOST` | Network bind address |
| `BOT_STORAGE_DIR` | Local storage directory for runtime data and sessions |
| `CUYARA_REQUIRE_AUTH` | Enforce account authentication for dashboard access |
| `CUYARA_ADMIN_USERNAME` / `CUYARA_ADMIN_PASSWORD` | Initial admin credentials when auth is enabled |
| `CUYARA_REMOTE_RELAY_HUB` / `CUYARA_REMOTE_PUBLIC_ORIGIN` | Optional Remote Control relay endpoint configuration |
| `GEMINI_API_KEY` | Optional server-side API key for Gemini AI features |
| `TZ` | Timezone for schedulers and logs (e.g., `Asia/Jakarta`) |

---

## 15. Development Guide

```bash
# Start full-stack dev server (Express + Vite middleware on port 3000)
npm run dev

# Start production Node.js server directly
npm start

# Type-check without emitting build artifacts
npm run lint

# Build frontend production bundle into dist/
npm run build
```

When bumping the app version, update the canonical source (`android/app/build.gradle.kts`) together with `src/core/releaseNotifier.ts`, `package.json`, `cuyara-welcome.json` copies, `docs/distribution/developer-hub/product.json`, `AppUpdateManager.kt` fallback, `server/pluginTrust.ts`, `server/messageFormatter.ts`, and `server/multiBotManager.ts`. **Do not** manually edit `android/app/src/main/assets/bot-runtime/build-stamp.json` — let `npm run bundle:android-assets` regenerate it.

---

## 16. Testing & Build Instructions

```bash
# Frontend & theme/UI regression tests
npx tsx --test $(find src -name '*.test.ts' | sort)

# Server runtime, security, signing, and bundle contract tests
npx tsx --test $(find server -name '*.test.ts' | sort)

# Type check + production frontend build + Android embedded assets sync
npm run lint
npm run build
npm run bundle:android-assets
```

Note: Several server tests (`embeddedRuntime.test.ts`, `fix007RuntimeAndSigning.test.ts`, `nonIcuRegexCompat.test.ts`) verify the generated `server-bundle.cjs` artifact; run `npm run bundle:android-assets` after `npm run build` before running those checks.

---

## 17. Screenshots & Visual Showcase

All `v1.2.0 (Build 3)` **After** screenshots were captured directly from the live running application on `http://127.0.0.1:3000/` using headless Chromium (`playwright-cli`) in a clean demo state with **zero active QR codes, phone numbers, credentials, tokens, or API keys**. All **Before** baselines are authentic `v1.1.0 (Build 2)` PNG captures preserved from `docs/distribution/assets/screenshots/`.

### Before (`v1.1.0`) vs After (`v1.2.0`)

| Comparison | Highlights |
| :--- | :--- |
| ![Dashboard Dark Before vs After](docs/assets/screenshots/comparisons/dashboard-dark-before-after.png) | **Obsidian Emerald (`v1.1.0`) → AMOLED Black + Purple Liquid Glass (`v1.2.0`):** Added Material You palette picker, theme switcher, refined glass depth, sidebar search, and consistent status metadata `Bot Utama (DISCONNECTED)`. |
| ![Dashboard Light Before vs After](docs/assets/screenshots/comparisons/dashboard-light-before-after.png) | **Dark-Only Default (`v1.1.0`) → Accessible Light Mode Default (`v1.2.0`):** Clean Iris Glass tonal light surfaces with WCAG AA (`>= 4.5:1`) semantic foreground tokens across success, warning, error, info, and muted copy. |
| ![Mobile Dashboard Before vs After](docs/assets/screenshots/comparisons/mobile-before-after.png) | **Mobile Responsive (`390×844`):** Replaced the cramped `Da...` 6-icon header with a clean title bar, `OFF` status badge, Quick Actions button, compact icon controls, and floating bottom navigation (`Home`, `Bots`, `Pair`, `Log`, `Menu`). |

### Desktop Showcase (`v1.2.0 Build 3`)

| Light Mode (Default · Iris Glass) | AMOLED Dark Mode (Purple Liquid Glass) |
| :---: | :---: |
| ![Dashboard Light Mode](docs/assets/screenshots/after/dashboard-light.png) | ![Dashboard Dark Mode](docs/assets/screenshots/after/dashboard-dark.png) |

| Material You 5-Seed Palette Picker | Dynamic Palette Switching (Nordic Sky) |
| :---: | :---: |
| ![Material You Palette Picker](docs/assets/screenshots/after/dashboard-theme-picker.png) | ![Dashboard Nordic Sky](docs/assets/screenshots/after/dashboard-material-you-ocean.png) |

<details>
<summary><strong>Open More v1.2.0 Views (Bot Management, Features, Pairing, Automation, Business Center, Settings, Runtime Monitor & Mobile)</strong></summary>

| Multi-Bot Management (Dark) | Bot Features & Commands (Light) |
| :---: | :---: |
| ![Multi-Bot Management](docs/assets/screenshots/after/bot-management.png) | ![Bot Features](docs/assets/screenshots/after/bot-features.png) |

| Pairing & Session (Safe Empty State) | Automation Studio (Dark) |
| :---: | :---: |
| ![Pairing & Session](docs/assets/screenshots/after/pairing-session.png) | ![Automation Studio](docs/assets/screenshots/after/automation-studio.png) |

| Business Center (Light) | Control Center Settings (Light) |
| :---: | :---: |
| ![Business Center](docs/assets/screenshots/after/business-center.png) | ![Control Center Settings](docs/assets/screenshots/after/system-settings.png) |

| System Monitor & Runtime (Dark) | Background Optimization Modal |
| :---: | :---: |
| ![System Monitor & Runtime](docs/assets/screenshots/after/system-monitor-runtime.png) | ![Background Optimization Modal](docs/assets/screenshots/after/background-optimization.png) |

| Mobile Light (`390×844`) | Mobile Dark (`390×844`) | Mobile Navigation Drawer |
| :---: | :---: | :---: |
| ![Mobile Dashboard Light](docs/assets/screenshots/after/mobile-dashboard-light.png) | ![Mobile Dashboard Dark](docs/assets/screenshots/after/mobile-dashboard-dark.png) | ![Mobile Navigation Drawer](docs/assets/screenshots/after/mobile-navigation.png) |

</details>

> **Known Minor Mobile Polish Note:** On the `390×844` mobile viewport, the `Langkah 1 · Tautkan Akun` onboarding card displays the `Buka Pairing Sekarang` button beside the text block, narrowing the paragraph column. Documented transparently from live capture review.

---

## 18. Project Structure

```text
CUYARA-Core/
├── android/
│   └── app/
│       ├── build.gradle.kts                 # Canonical package ID, versionName, versionCode
│       └── src/main/
│           ├── java/com/cuyara/core/        # Kotlin host, WebView, bridges, AppUpdateManager
│           └── assets/
│               ├── bot-runtime/             # server-bundle.cjs, build-stamp.json, welcome config
│               ├── web/                     # Synced mirror of Vite dist/
│               └── project.zip              # Secret-free bundled source/docs/dist archive
├── docs/
│   ├── assets/screenshots/
│   │   ├── before/                          # Authentic v1.1.0 (Build 2) baseline PNGs
│   │   ├── after/                           # Live v1.2.0 (Build 3) captured PNGs
│   │   └── comparisons/                     # Side-by-side Before vs After composite PNGs
│   └── distribution/                        # Developer Hub manifest, welcome config, changelog copy
├── plugins/                                 # Bundled official plugins & template
├── scripts/
│   └── bundle-project-zip.mjs               # Builds server-bundle.cjs, build-stamp.json, project.zip
├── server/                                  # Express API, Baileys runtime, business, security & tests
├── src/
│   ├── components/                          # React views, Liquid Glass & Material You UI components
│   ├── core/                                # designTokens, corePreferences, releaseNotifier & tests
│   ├── App.tsx                              # App shell, navigation & theme effect sync
│   └── index.css                            # Tailwind v4 & Material You / Liquid Glass CSS tokens
├── server.ts                                # Unified Express + Vite dev / static production entry
├── package.json
├── CHANGELOG.md
└── README.md
```

---

## 19. Credits & License

**CUYARA Core** is developed and maintained by **SURYA ALFARIZKY (`@ITSME.CUYA`)**.

- **License:** See [`LICENSE`](LICENSE) and [`NOTICE`](NOTICE) in the repository root.
- **Security Policy:** See [`SECURITY.md`](SECURITY.md).
- **Support the Developer:**
  - [Trakteer (`itsme.cuya`)](https://trakteer.com/itsme.cuya)
  - [Saweria (`halocuya`)](https://saweria.co/halocuya)
- **Official Releases:** [github.com/itsmecuya/CUYARA-Core/releases](https://github.com/itsmecuya/CUYARA-Core/releases)
