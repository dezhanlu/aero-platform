"""
Vercel serverless entry point.
Handles /api/* routes only. Static files are served by Vercel CDN from public/.
"""
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT_DIR / "backend"))

from app.main import app  # noqa: F401
