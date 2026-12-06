"""Process configuration with project-local defaults."""
import logging
import os

from dotenv import load_dotenv

from backend.data.common import ROOT

load_dotenv(ROOT / ".env")

ORIGINS = [item.strip() for item in os.getenv(
    "ECOMIND_CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if item.strip()]
logging.basicConfig(level=os.getenv("ECOMIND_LOG_LEVEL", "INFO").upper())
