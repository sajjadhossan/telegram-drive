"""Setup script for Telegram MTProto Drive packaging.

This script uses PyInstaller to create standalone executables for
Windows, macOS, and Android (via Python-for-Android).
"""

from setuptools import setup

# Utility function to read the README file.
def readme():
    with open("README.md", "r", encoding="utf-8") as f:
        return f.read()

setup(
    name="telegram-drive",
    version="1.0.0",
    description="Telegram MTProto Drive - Login and file synchronization",
    long_description=readme(),
    long_description_content_type="text/markdown",
    author="Sazzad Hossain",
    author_email="sazzad@example.com",
    url="https://github.com/sajjadhossan/telegram-drive",
    packages=[],
    scripts=["telegram_login.py"],
    install_requires=[
        "telethon>=1.46.0",
        "python-dotenv>=1.0.0",
    ],
    python_requires=">=3.8",
    entry_points={
        "console_scripts": [
            "telegram-drive=telegram_login:main",
        ],
    },
    classifiers=[
        "Development Status :: 4 - Beta",
        "Programming Language :: Python :: 3",
        "License :: OSI Approved :: MIT License",
        "Operating System :: Microsoft :: Windows",
        "Operating System :: MacOS :: MacOS X",
        "Operating System :: POSIX :: Linux",
    ],
)