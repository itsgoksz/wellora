from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pathlib import Path
from database import engine, Base
import database
import models
from routers import chat, dashboard, users, water, meals, wearables

# Create DB tables
models.Base.metadata.create_all(bind=engine)

# Create any new indexes on already-existing tables (create_all skips those)
for _table in models.Base.metadata.tables.values():
    for _idx in _table.indexes:
        try:
            _idx.create(bind=engine, checkfirst=True)
        except Exception as _e:
            print(f"[DB] index {_idx.name} skipped: {_e}")

# Ensure is_alcohol exists in meal_entries for sqlite database migration
from sqlalchemy import text
try:
    with engine.connect() as conn:
        conn.execute(text("ALTER TABLE meal_entries ADD COLUMN is_alcohol BOOLEAN DEFAULT 0"))
        conn.commit()
except Exception:
    pass

app = FastAPI(
    title="Wellora API",
    description="AI Companion for Wellness and Lifestyle — Voice-Enabled",
    version="2.0.0",
)


@app.on_event("startup")
async def startup():
    # Seed default user
    db = next(database.get_db())
    if not db.query(models.User).filter(models.User.id == 1).first():
        user = models.User(id=1, email="test@wellora.app", name="User")
        db.add(user)
        db.commit()

    # Create audio cache directory
    audio_dir = Path(__file__).parent / "audio_cache"
    audio_dir.mkdir(exist_ok=True)

    # Cleanup old audio files on startup
    from agents.voicebox_service import cleanup_old_audio

    cleanup_old_audio(max_age_hours=24)


# CORS setup. This server is a single-user DEV/LAN companion, not the production backend
# (production uses Supabase). Only the app's own origins and private-network dev hosts
# are allowed; extra origins can be added via WELLORA_CORS_ORIGINS (comma-separated).
import os
_extra = [o.strip() for o in os.environ.get("WELLORA_CORS_ORIGINS", "").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "capacitor://localhost", "ionic://localhost",
        "http://localhost", "https://localhost",
        "http://localhost:5173", "http://127.0.0.1:5173",
        *_extra,
    ],
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$",
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount static audio directory for serving generated speech files
audio_dir = Path(__file__).parent / "audio_cache"
audio_dir.mkdir(exist_ok=True)
app.mount("/audio", StaticFiles(directory=str(audio_dir)), name="audio")

# Include routers
app.include_router(chat.router, prefix="/api/chat", tags=["chat"])
app.include_router(dashboard.router, prefix="/api/dashboard", tags=["dashboard"])
app.include_router(users.router, prefix="/api/users", tags=["users"])
app.include_router(water.router, prefix="/api/water", tags=["water"])
app.include_router(meals.router, prefix="/api/meals", tags=["meals"])
app.include_router(wearables.router, prefix="/api/wearables", tags=["wearables"])


@app.get("/")
def read_root():
    return {"message": "Welcome to Wellora API v2 — Voice-Enabled"}


@app.get("/api/voice/health")
async def voicebox_health():
    """Check if the Voicebox TTS server is reachable."""
    from agents.voicebox_service import health_check

    return await health_check()


@app.get("/api/voice/recent")
async def recent_audio():
    """Get the most recently generated audio files (for debugging)."""
    from agents.voicebox_service import get_latest_audio

    return {"audio_files": get_latest_audio(5)}
