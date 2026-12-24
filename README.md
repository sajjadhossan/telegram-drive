# Telegram MTProto Drive

A Python-based Telegram drive solution using MTProto protocol. This project provides:

## Features

- 🔐 Secure Telegram authentication via MTProto
- 📁 File organization by chat/channels
- 📥 Automatic media download
- 🌐 Cross-platform support (Windows, Mac, Linux)
- 🔄 Session management for persistent connections

## Prerequisites

1. **Telegram API Credentials**
   - Go to [my.telegram.org](https://my.telegram.org)
   - Sign in with your Telegram account
   - Go to "API Development" section
   - Create a new application
   - Note down `api_id` and `api_hash`

2. **Python 3.8+** installed

## Installation

```bash
# 1. Clone or download this repository
git clone <your-repo-url> telegram-drive
cd telegram-drive

# 2. Install dependencies
pip install -r requirements.txt

# 3. Configure API credentials
# Copy the .env template and fill in your credentials
cp .env.example .env  # or edit .env manually

# Edit the .env file with your credentials:
# - API_ID: Your Telegram API ID (integer)
# - API_HASH: Your Telegram API Hash (string)
# - PHONE: Your phone number with country code (e.g., +8801234567890)
```

## Usage

### First-time Login

```bash
python telegram_login.py
```

This will:
- Connect to Telegram
- Request verification code (sent to your phone via SMS)
- Save session for future use
- List your recent chats

### Subsequent Runs

After the first successful login, the session is saved automatically. You can run the script again without re-entering the verification code:

```bash
python telegram_login.py
```

### Full Drive Functionality

To run the complete drive sync functionality:

```bash
python telegram_drive.py
```

(See `telegram_drive_sync.py` for the full implementation)

## Project Structure

```
TelegramDrive/
├── .env                  # API credentials (do not commit!)
├── requirements.txt      # Python dependencies
├── telegram_login.py     # Login and session management
├── telegram_drive_sync.py # Full drive synchronization
├── TelegramDrive/        # Downloaded files folder (gitignored)
│   ├── Mobile/           # Mobile device files
│   ├── Computer/         # Computer files
│   └── MacBook/          # MacBook files
└── README.md            # This file
```

## Notes

- The session file (`telegram_drive_session.session`) is created automatically after first login
- Keep your `.env` file secure - it contains your API credentials
- Files are organized under `TelegramDrive/` folder by chat/channel name
- Media files are downloaded with their original filenames from Telegram

## License

This project is licensed under the MIT License - see the LICENSE file for details.