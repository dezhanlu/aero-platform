"""
Vercel serverless entry point.
All routes handled by FastAPI. public/ is bundled via includeFiles.
"""
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT_DIR / "backend"))

from app.main import app  # noqa: F401
