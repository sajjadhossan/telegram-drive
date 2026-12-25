# TGDrive MTProto — Personal Cloud Drive

A cross-platform **Telegram MTProto Personal Cloud Drive** built with React, TypeScript, Vite, Electron, Capacitor, and GramJS (`telegram`).

> Uses the **Telegram MTProto Client API** directly (no Bot API). Files are **never** stored in *Saved Messages* — the app automatically detects or creates a dedicated **private supergroup** (`[TGDrive-Storage-v1]`) with **Forum Topics**, mapping every Drive folder to a separate topic.

---

## Features (বাংলা ও ইংরেজি)

- **MTProto Client API Auth:** Phone OTP + optional 2FA password, persisted locally as an MTProto `StringSession`.
- **Auto Private Storage Supergroup:** On login, scans dialogs for an existing private supergroup tagged with `[TGDrive-Storage-v1]` (explicitly ignores *Saved Messages* and public channels). If missing, automatically calls `channels.CreateChannel` (`megagroup: true, forum: true`) and creates starter folder topics (`Documents`, `Photos`, `Videos`, `Audio`, `Archives`).
- **Forum Topics as Folders:** Every Drive folder maps directly to a Telegram Forum Topic (`channels.GetForumTopics`, `channels.CreateForumTopic`).
- **Multi-Part Large File Engine:**
  - Enforces Telegram's limits: **2,000 MiB (~2 GB)** for Free accounts and **4,000 MiB (~4 GB)** for Premium accounts.
  - Uses **512 KiB** parts with `upload.SaveBigFilePart` (>10 MiB) and `upload.SaveFilePart` (≤10 MiB).
  - Bounded parallel workers (1–4 configurable), live speed/part progress, Pause / Resume / Cancel.
- **FloodWait & Transient Retry:** Automatically parses `FLOOD_WAIT_X`, `FLOOD_PREMIUM_WAIT_X`, and `SLOWMODE_WAIT_X`, displays live countdown status, waits `X + 1s`, and retries with bounded exponential backoff on transient errors.
- **Soft Delete / Trash:** Files move to local Trash first; restore anytime or permanently delete from the Telegram supergroup with confirmation.
- **Bangla (default) + English UI**, Light/Dark/System themes, mobile bottom nav (5 menus) & desktop sidebar.

---

## Setup & Local Commands

```bash
npm install
npm run typecheck
npm test
npm run build
npm run dev
```

Obtain your own `API_ID` and `API_HASH` from [https://my.telegram.org](https://my.telegram.org). Enter them on the login screen or put them in `.env` (see `.env.example`). Never commit `.env` or session files.

---

## Multi-Platform Builds (GitHub Actions)

Trigger `.github/workflows/build-all.yml` manually (`workflow_dispatch`) or push a `v*` tag:

| Platform | Target | Output Artifact |
| --- | --- | --- |
| Web | Vite static bundle | `tgdrive-web-dist` |
| Android | Capacitor APK (Java 21) | `tgdrive-v<version>-build<code>-android.apk` |
| Windows PC | Electron NSIS + ZIP (`x64`) | `tgdrive-windows-x64` |
| macOS Intel | Electron DMG + ZIP (`x86_64`) | `tgdrive-macos-x64-unsigned` |
| macOS Apple Silicon | Electron DMG + ZIP (`arm64`) | `tgdrive-macos-arm64-unsigned` |

> **macOS unsigned note:** Without Apple Developer signing/notarization secrets, builds are marked unsigned. Run `xattr -cr "/Applications/TGDrive MTProto.app"` on macOS if Gatekeeper blocks first launch.
