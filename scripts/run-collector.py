"""Supervise local DWI collection on Windows. Credentials stay in process memory."""
import logging
from logging.handlers import RotatingFileHandler
import os
from pathlib import Path
import socket
import subprocess
import sys
import time

ROOT = Path(__file__).resolve().parents[1]
DOCKER = sys.argv[1]
PYTHON = sys.argv[2]
FLAGS = subprocess.CREATE_NO_WINDOW
LOG_DIR = Path(os.environ["LOCALAPPDATA"]) / "DWI" / "logs"
LOG_DIR.mkdir(parents=True, exist_ok=True)
logging.basicConfig(level=logging.INFO, handlers=[RotatingFileHandler(
    LOG_DIR / "collector.log", maxBytes=1_000_000, backupCount=2, encoding="utf-8"
)], format="%(asctime)s %(levelname)s %(message)s")


def port_in_use() -> bool:
    try:
        with socket.create_connection(("127.0.0.1", 8000), timeout=1):
            return True
    except OSError:
        return False


def main() -> None:
    while True:
        if port_in_use():
            logging.warning("Port 8000 occupied; waiting.")
            time.sleep(30)
            continue
        try:
            result = subprocess.run([DOCKER, "exec", "dakar_weather_db", "printenv", "POSTGRES_PASSWORD"],
                                    capture_output=True, timeout=20, creationflags=FLAGS)
            password = result.stdout.decode().rstrip("\r\n")
            if result.returncode or not password:
                raise RuntimeError("Database container unavailable")
            env = os.environ.copy()
            env.update(DB_HOST="127.0.0.1", DB_PORT="5433", DB_NAME="dakar_weather",
                       DB_USER="database_engineer", DB_PASSWORD=password, DWI_INGEST_ENABLED="true", APP_DEBUG="false")
            logging.info("Starting FastAPI collector.")
            subprocess.run([PYTHON, "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000"],
                           cwd=ROOT, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                           creationflags=FLAGS, check=False)
            logging.warning("FastAPI stopped; retrying.")
        except (OSError, subprocess.SubprocessError, RuntimeError, UnicodeError):
            logging.warning("Docker or database container unavailable; retrying.")
        time.sleep(15)


if __name__ == "__main__":
    main()