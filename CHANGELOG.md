# Changelog

## 1.0.0 (2026-12-24)
- Initial release of TGDrive MTProto Personal Cloud Drive.
- Real Telegram MTProto Client API integration via GramJS (`telegram`).
- Automatic detection/creation of dedicated private supergroup (`[TGDrive-Storage-v1]`) with Forum Topics as folders.
- Multi-part 512 KiB upload engine with 2 GB (Free) / 4 GB (Premium) limit enforcement, parallel workers, pause/resume/cancel, and automatic FloodWait retry handling.
- Bilingual Bangla (default) + English responsive UI for Web, Android (Capacitor), Windows x64, macOS Intel (`x86_64`), and macOS Apple Silicon (`arm64`).
- GitHub Actions multi-platform build workflow and Vitest unit test suite.
