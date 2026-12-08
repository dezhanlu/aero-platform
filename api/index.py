"""
Vercel entry point — imports the FastAPI app from backend/app/main.py
and serves the SPA index.html for all non-API routes.
"""
import sys
from pathlib import Path

# Make backend/ importable
ROOT_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT_DIR / "backend"))

from fastapi import Request                       # noqa: E402
from fastapi.responses import FileResponse        # noqa: E402
from app.main import app                          # noqa: E402

FRONTEND_DIR = ROOT_DIR / "frontend"


@app.get("/{full_path:path}")
async def spa_fallback(full_path: str, request: Request):
    """Return SPA index.html for any path not matched by API routes."""
    # Try to serve a real static file first
    candidate = FRONTEND_DIR / full_path
    if candidate.is_file():
        return FileResponse(str(candidate))
    # Fall back to SPA shell
    return FileResponse(str(FRONTEND_DIR / "index.html"))
