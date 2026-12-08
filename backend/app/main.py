from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

from app.db import USE_POSTGRES, init_database
from app.routers import auth, inquiries, products

ROOT_DIR = Path(__file__).resolve().parents[2]
FRONTEND_DIR = ROOT_DIR / "public"


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_database()
    yield


app = FastAPI(
    title="Aero 產品平台 API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(products.router)
app.include_router(inquiries.router)
app.include_router(auth.router)

# Mount static assets — conditional so startup doesn't crash when dirs are missing
for _subdir, _name in [("css", "css"), ("js", "js"), ("assets", "assets")]:
    _dir = FRONTEND_DIR / _subdir
    if _dir.is_dir():
        app.mount(f"/{_subdir}", StaticFiles(directory=str(_dir)), name=_name)


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "database_mode": "postgresql" if USE_POSTGRES else "memory_fallback",
    }


# Legacy MPA redirects → SPA hash routes
@app.get("/inquiry.html")
def legacy_inquiry():
    return RedirectResponse(url="/#/inquiry")


@app.get("/admin.html")
def legacy_admin():
    return RedirectResponse(url="/#/admin")


# SPA shell: serve index.html for all remaining routes
@app.get("/{full_path:path}")
def spa_shell(full_path: str):
    return FileResponse(str(FRONTEND_DIR / "index.html"))
