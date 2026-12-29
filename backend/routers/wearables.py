from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from datetime import datetime, date
from typing import Optional
import json
from database import get_db
import models
import schemas

router = APIRouter()

@router.get("/status/{user_id}")
def get_wearable_status(user_id: int, date_str: Optional[str] = Query(default=None), db: Session = Depends(get_db)):
    """Retrieve the Apple Watch connection and synced metrics for a specific date or today."""
    sync_record = db.query(models.WearableSync).filter(
        models.WearableSync.user_id == user_id
    ).first()

    today_str = date.today().isoformat()
    if date_str and date_str != today_str:
        # Return historical metrics for this user and requested date
        entries = db.query(models.WellnessEntry).filter(
            models.WellnessEntry.user_id == user_id,
            func.date(models.WellnessEntry.created_at) == date_str
        ).all()
        act_entry = next((e for e in entries if e.type == "activity"), None)
        sleep_entry = next((e for e in entries if e.type == "sleep"), None)
        
        steps = 0
        dist = 0.0
        hr = None
        if act_entry and act_entry.notes:
            try:
                n = json.loads(act_entry.notes)
                steps = n.get("steps", 0)
                dist = n.get("distance_km", 0.0)
                hr = n.get("hr", None)
            except Exception:
                pass

        return {
            "is_connected": bool(sync_record.is_connected) if sync_record else False,
            "device_name": sync_record.device_name if sync_record else "Apple Health",
            "device_model": sync_record.device_model if sync_record else "Apple Health",
            "is_apple_watch": bool(sync_record.is_apple_watch) if sync_record else False,
            "source": sync_record.source if sync_record else "apple_health",
            "last_synced": None,
            "metrics": {
                "steps": steps,
                "active_calories": round(act_entry.value, 1) if act_entry else 0.0,
                "resting_heart_rate": round(hr, 1) if hr else None,
                "current_heart_rate": round(hr, 1) if hr else None,
                "sleep_hours": round(sleep_entry.value, 1) if sleep_entry else None,
                "hrv_ms": None,
                "distance_km": round(dist, 2)
            }
        }

    if not sync_record or not sync_record.is_connected:
        return {
            "is_connected": False,
            "device_name": None,
            "device_model": None,
            "is_apple_watch": False,
            "source": "apple_health",
            "last_synced": None,
            "metrics": {
                "steps": 0,
                "active_calories": 0.0,
                "resting_heart_rate": None,
                "current_heart_rate": None,
                "sleep_hours": None,
                "hrv_ms": None,
                "distance_km": 0.0
            }
        }

    # A record from an earlier day still means connected, but its activity is not today's
    fresh = sync_record.synced_at is not None and sync_record.synced_at.date() == date.today()

    return {
        "is_connected": sync_record.is_connected,
        "device_name": sync_record.device_name or "Apple Health",
        "device_model": sync_record.device_model or "Apple Health",
        "is_apple_watch": bool(sync_record.is_apple_watch),
        "source": sync_record.source or "apple_health",
        "last_synced": sync_record.synced_at.isoformat() if sync_record.synced_at else None,
        "metrics": {
            "steps": sync_record.steps or 0 if fresh else 0,
            "active_calories": round(sync_record.active_calories or 0.0, 1) if fresh else 0,
            "resting_heart_rate": round(sync_record.resting_heart_rate, 1) if sync_record.resting_heart_rate else None,
            "current_heart_rate": round(sync_record.current_heart_rate, 1) if sync_record.current_heart_rate else None,
            "sleep_hours": round(sync_record.sleep_hours, 1) if sync_record.sleep_hours else None,
            "hrv_ms": round(sync_record.hrv_ms, 1) if sync_record.hrv_ms else None,
            "distance_km": round(sync_record.distance_km or 0.0, 2) if fresh else 0
        }
    }

@router.post("/sync", response_model=schemas.WearableSyncResponse)
def sync_wearable_data(payload: schemas.WearableSyncRequest, db: Session = Depends(get_db)):
    """Ingest activity telemetry from any watch or phone, via HealthKit, Health Connect or the phone's own sensors."""
    user = db.query(models.User).filter(models.User.id == payload.user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    target_date = datetime.now()
    if payload.date_str:
        try:
            target_date = datetime.strptime(payload.date_str, "%Y-%m-%d")
        except ValueError:
            target_date = datetime.now()

    today_str = date.today().isoformat()
    is_today_payload = (not payload.date_str) or (payload.date_str == today_str)

    sync_record = db.query(models.WearableSync).filter(
        models.WearableSync.user_id == payload.user_id
    ).first()

    if not sync_record:
        sync_record = models.WearableSync(user_id=payload.user_id)
        db.add(sync_record)

    # Phone-sensor steps never overwrite a real watch / Health sync that already reported today
    if (payload.source == "phone_pedometer" and is_today_payload and sync_record.source not in (None, "phone_pedometer")
            and (sync_record.steps or 0) > 0 and sync_record.synced_at is not None
            and sync_record.synced_at.date() == date.today()):
        return {"status": "success", "message": "Kept existing watch data", "data": {
            "device_name": sync_record.device_name, "steps": sync_record.steps, "active_calories": sync_record.active_calories,
            "resting_heart_rate": sync_record.resting_heart_rate, "sleep_hours": sync_record.sleep_hours,
            "synced_at": sync_record.synced_at.isoformat()}}

    sync_record.device_name = payload.device_name or sync_record.device_name or "Apple Health"
    sync_record.device_model = payload.device_model or sync_record.device_model or "Apple Health"
    sync_record.is_apple_watch = bool(payload.is_apple_watch)
    sync_record.source = payload.source or sync_record.source or "apple_health"
    sync_record.is_connected = True

    # Only update today's live wearable record if the payload is for today!
    if is_today_payload:
        sync_record.steps = payload.steps or 0
        sync_record.active_calories = payload.active_calories or 0.0
        sync_record.resting_heart_rate = payload.resting_heart_rate
        sync_record.current_heart_rate = payload.current_heart_rate
        sync_record.sleep_hours = payload.sleep_hours
        sync_record.hrv_ms = payload.hrv_ms
        sync_record.distance_km = payload.distance_km or 0.0
        sync_record.synced_at = datetime.now()

    # Clean existing wellness entries for target_date to avoid duplicate records
    db.query(models.WellnessEntry).filter(
        models.WellnessEntry.user_id == payload.user_id,
        models.WellnessEntry.type.in_(["activity", "sleep"]),
        func.date(models.WellnessEntry.created_at) == target_date.date()
    ).delete(synchronize_session=False)

    # Log into WellnessEntry for historical timeline & rhythm integration
    if payload.active_calories and payload.active_calories > 0:
        wellness_act = models.WellnessEntry(
            user_id=payload.user_id,
            type="activity",
            value=float(payload.active_calories),
            notes=json.dumps({
                "source": payload.source or "health",
                "steps": payload.steps,
                "distance_km": payload.distance_km,
                "hr": payload.resting_heart_rate or payload.current_heart_rate
            }),
            created_at=target_date
        )
        db.add(wellness_act)

    if payload.sleep_hours and payload.sleep_hours > 0:
        wellness_sleep = models.WellnessEntry(
            user_id=payload.user_id,
            type="sleep",
            value=float(payload.sleep_hours),
            notes=json.dumps({"source": "apple_watch", "hrv": payload.hrv_ms}),
            created_at=target_date
        )
        db.add(wellness_sleep)

    db.commit()
    db.refresh(sync_record)

    return {
        "status": "success",
        "message": f"Successfully synced biometric data from {sync_record.device_name} via Apple Health",
        "data": {
            "device_name": sync_record.device_name,
            "steps": sync_record.steps,
            "active_calories": sync_record.active_calories,
            "resting_heart_rate": sync_record.resting_heart_rate,
            "sleep_hours": sync_record.sleep_hours,
            "synced_at": sync_record.synced_at.isoformat()
        }
    }

@router.post("/simulate/{user_id}")
def simulate_apple_watch_sync(user_id: int, db: Session = Depends(get_db)):
    """Simulate realistic live Apple Watch sync telemetry for web & dev testing."""
    sample_payload = schemas.WearableSyncRequest(
        user_id=user_id,
        device_name="Apple Watch Ultra 2",
        source="apple_health",
        steps=8420,
        active_calories=540.0,
        resting_heart_rate=62.0,
        current_heart_rate=74.0,
        sleep_hours=7.8,
        hrv_ms=56.0,
        distance_km=5.8
    )
    return sync_wearable_data(sample_payload, db)

@router.post("/disconnect/{user_id}")
def disconnect_wearable(user_id: int, db: Session = Depends(get_db)):
    """Disconnect Apple Watch sync."""
    sync_record = db.query(models.WearableSync).filter(
        models.WearableSync.user_id == user_id
    ).first()
    if sync_record:
        sync_record.is_connected = False
        db.commit()
    return {"status": "success", "message": "Apple Watch disconnected"}

