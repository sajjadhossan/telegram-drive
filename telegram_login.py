"""Telegram MTProto Drive - Login Module

This script handles the initial login to Telegram using MTProto protocol.
Run this script first to establish a session and get authorized.
"""

from telethon import TelegramClient
import os
from dotenv import load_dotenv
import asyncio

# Load environment variables from .env file
load_dotenv()

# Get credentials from environment
api_id = os.getenv("API_ID")
api_hash = os.getenv("API_HASH")
phone = os.getenv("PHONE")

if not all([api_id, api_hash, phone]):
    print("❌ Error: Missing Telegram API credentials in .env file")
    print("Please fill in API_ID, API_HASH, and PHONE in the .env file")
    exit(1)

# Convert API ID to integer
try:
    api_id = int(api_id)
except ValueError:
    print(f"❌ Error: API_ID must be an integer, got: {api_id}")
    exit(1)

# Create Telegram client
# The session file will be created automatically on first run
client = TelegramClient("telegram_drive_session", api_id, api_hash)


async def main():
    print("🔄 Connecting to Telegram...")
    print(f"📱 Phone: {phone}")
    print(f"🔑 API ID: {api_id}")

    try:
        # Start the client - this will prompt for code if needed
        await client.start(phone=phone)
        print("✅ Successfully logged in to Telegram!")

        # Get user info
        me = await client.get_me()
        print(f"👋 Welcome, {me.first_name} (ID: {me.id})")

        # Print contact info
        if me.phone:
            print(f"📞 Phone number: {me.phone}")

        # List recent dialogs/chats
        print("\n📋 Recent chats:")
        async for dialog in client.iter_dialogs():
            print(f"  - {dialog.name} (ID: {dialog.id})")

    except Exception as e:
        print(f"❌ Error during login: {e}")
        print("\nPossible issues:")
        print("1. API_ID or API_HASH is incorrect")
        print("2. Phone number format is wrong")
        print("3. You need to verify your phone number with Telegram")
        print("4. Check internet connection")
        return False

    return True


if __name__ == "__main__":
    print("=" * 50)
    print("Telegram MTProto Drive - Login Script")
    print("=" * 50)
    print()

    # Run the async main function
    success = asyncio.run(main())

    if success:
        print("\n" + "=" * 50)
        print("✅ Login successful! Session saved.")
        print("📁 Session file: telegram_drive_session.session")
        print("=" * 50)
    else:
        print("\n" + "=" * 50)
        print("❌ Login failed")
        print("=" * 50)