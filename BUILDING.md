# Building Telegram MTProto Drive Apps

This project can be packaged into native applications for Windows, macOS, and Android.

## Prerequisites

### For All Platforms:
- Python 3.8+ installed
- Git installed
- GitHub CLI (optional, for release management)

### Windows App:
- **PyInstaller**: `pip install pyinstaller`
- Run: `pyinstaller --onefile --windowed telegram_login.py`
- Output: `dist/telegram_login.exe`
- Approx. size: 5-15 MB

### macOS App:
- **py2app** or **PyInstaller**: `pip install py2app pyinstaller`
- Run: `pyinstaller --windowed telegram_login.py`
- Output: `dist/TelegramDrive.app`
- Approx. size: 10-20 MB

### Android App:
- **Option 1: Kivy**
  - Install: `pip install kivy`
  - Build command: `python -m kivy.tools.distribute`
  - Requires Python-for-Android environment

- **Option 2: BeeWare (Toga)**
  - Install: `pip install toga-cocoa` (macOS) or `pip install toga-android`
  - Follow platform-specific setup

- **Option 3: Flet**
  - Install: `pip install flet`
  - Create Flet app wrapper
  - Build APK using Flet tools

## Optimization Tips

To minimize app size:

1. **Exclude unnecessary modules**:
   ```bash
   pyinstaller --onefile --windowed --exclude-module=sunxi \
       --exclude-module=pywin32 --exclude-module=crypto \
       telegram_login.py
   ```

2. **Use upx compression** (optional):
   ```bash
   upx --best --ultra-best dist/telegram_login.exe
   ```

3. **Remove debug symbols**:
   ```bash
   pyinstaller --onefile --windowed --strip telegram_login.py
   ```

## Expected Sizes After Optimization

| Platform | Typical Size | Optimized Size |
|----------|-------------|----------------|
| Windows (.exe) | 10-20 MB | 3-8 MB |
| macOS (.app) | 15-25 MB | 5-12 MB |
| Android (.apk) | 15-30 MB | 8-15 MB |

## Post-Build Steps

1. Test the executable: `dist/telegram_login.exe` or `dist/TelegramDrive.app`
2. The first run will prompt for Telegram verification code
3. Session file (`telegram_drive_session.session`) will be created in the same directory
4. Distribute the executable to users

## Distribution

- **Windows**: Copy `dist/telegram_login.exe` and the session file
- **macOS**: Bundle `TelegramDrive.app` and session file
- **Android**: Generate APK and distribute via Play Store or sideload

## Versioning

This project follows [Semantic Versioning](https://semver.org/):
- Major versions for breaking changes
- Minor versions for new features
- Patch versions for bug fixes

Current version: **1.0.0** (initial release)