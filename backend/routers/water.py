from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from datetime import datetime, date, timedelta
from pydantic import BaseModel, Field
from typing import Optional, List
import json

from database import get_db
import models

router = APIRouter()

# Waterllama-style beverage hydration coefficients
BEVERAGE_PROPERTIES = {
    "water": {
        "name": "Water",
        "multiplier": 1.0,
        "icon": "💧",
        "color": "#06b6d4",
        "description": "Pure cellular hydration"
    },
    "coconut_water": {
        "name": "Coconut Water",
        "multiplier": 1.0,
        "icon": "🥥",
        "color": "#2dd4bf",
        "description": "Rich in natural potassium & electrolytes"
    },
    "electrolytes": {
        "name": "Electrolytes",
        "multiplier": 1.0,
        "icon": "⚡",
        "color": "#38bdf8",
        "description": "Rapid mineral balance restoration"
    },
    "herbal_tea": {
        "name": "Herbal / Green Tea",
        "multiplier": 0.95,
        "icon": "🍵",
        "color": "#10b981",
        "description": "Caffeine-free soothing hydration"
    },
    "coffee": {
        "name": "Coffee",
        "multiplier": 0.85,
        "icon": "☕",
        "color": "#d97706",
        "description": "Mild diuretic effect offset by water content"
    },
    "milk": {
        "name": "Milk / Plant Milk",
        "multiplier": 0.90,
        "icon": "🥛",
        "color": "#94a3b8",
        "description": "Sustained fluid retention with electrolytes"
    },
    "juice": {
        "name": "Fresh Juice",
        "multiplier": 0.85,
        "icon": "🥤",
        "color": "#f97316",
        "description": "Hydration with natural fruit sugars"
    },
    "soda": {
        "name": "Soda / Sparkling",
        "multiplier": 0.70,
        "icon": "🫧",
        "color": "#ec4899",
        "description": "Carbonation and sugar slow fluid uptake"
    },
    "alcohol": {
        "name": "Alcohol",
        "multiplier": -0.5,
        "icon": "🍺",
        "color": "#ef4444",
        "description": "Diuretic effect causes net fluid loss"
    }
}

class WaterLogRequest(BaseModel):
    user_id: int
    volume_ml: float = Field(..., gt=0, description="Volume logged in milliliters")
    beverage_type: str = Field(default="water", description="Type of beverage")
    notes: Optional[str] = None
    date_str: Optional[str] = None

class GoalUpdateRequest(BaseModel):
    goal_ml: int = Field(..., gt=500, le=10000)


def _parse_entry_beverage(entry: models.WellnessEntry):
    """Safely extracts beverage details, handling both modern JSON and legacy plain-text notes."""
    beverage_type = "water"
    gross_ml = entry.value or 0.0
    multiplier = 1.0
    
    if entry.notes:
        try:
            if entry.notes.startswith("{") and entry.notes.endswith("}"):
                data = json.loads(entry.notes)
                beverage_type = data.get("beverage", "water")
                gross_ml = float(data.get("gross_ml", entry.value or 0))
                multiplier = float(data.get("multiplier", 1.0))
            elif "|" in entry.notes:
                parts = entry.notes.split("|")
                beverage_type = parts[0]
                if len(parts) > 1:
                    gross_ml = float(parts[1])
            elif "coffee" in entry.notes.lower():
                beverage_type = "coffee"
            elif "tea" in entry.notes.lower():
                beverage_type = "herbal_tea"
            elif "coconut" in entry.notes.lower():
                beverage_type = "coconut_water"
        except Exception:
            pass

    prop = BEVERAGE_PROPERTIES.get(beverage_type, BEVERAGE_PROPERTIES["water"])
    time_label = entry.created_at.strftime("%-I:%M %p").lower() if entry.created_at else ""

    return {
        "id": entry.id,
        "beverage_type": beverage_type,
        "beverage_name": prop["name"],
        "icon": prop["icon"],
        "color": prop["color"],
        "gross_ml": round(gross_ml, 1),
        "net_ml": round(entry.value or 0.0, 1),
        "multiplier": multiplier,
        "time": time_label,
        "created_at": entry.created_at.isoformat() if entry.created_at else None
    }


@router.get("/config")
def get_beverage_config():
    """Return all available beverage types, icons, colors, and hydration factors."""
    return {"beverages": BEVERAGE_PROPERTIES}


@router.get("/today/{user_id}")
def get_today_hydration(user_id: int, date_str: Optional[str] = None, db: Session = Depends(get_db)):
    """Fetch complete hydration summary, breakdown, progress, and logs for a user on a given date."""
    target_date = date.today()
    if date_str:
        try:
            target_date = datetime.strptime(date_str, "%Y-%m-%d").date()
        except ValueError:
            target_date = date.today()

    # User preferences for water goal
    prefs = db.query(models.UserPreferences).filter(models.UserPreferences.user_id == user_id).first()
    goal_ml = prefs.water_goal_ml if prefs and prefs.water_goal_ml else 2500

    # Fetch all water entries for target date
    entries = db.query(models.WellnessEntry).filter(
        models.WellnessEntry.user_id == user_id,
        func.date(models.WellnessEntry.created_at) == target_date,
        models.WellnessEntry.type == "water"
    ).order_by(models.WellnessEntry.created_at.desc()).all()

    parsed_logs = [_parse_entry_beverage(e) for e in entries]

    net_total_ml = sum(log["net_ml"] for log in parsed_logs)
    gross_total_ml = sum(log["gross_ml"] for log in parsed_logs)

    # Breakdown by beverage
    beverage_breakdown = {}
    for log in parsed_logs:
        b = log["beverage_type"]
        beverage_breakdown[b] = beverage_breakdown.get(b, 0.0) + log["gross_ml"]

    percentage = round(min(150.0, max(0.0, (net_total_ml / goal_ml) * 100)), 1) if goal_ml > 0 else 0

    # Hydration status message
    if net_total_ml >= goal_ml:
        status_message = "Daily hydration goal conquered! ✨"
        status_level = "optimal"
    elif net_total_ml >= goal_ml * 0.75:
        status_message = "Well hydrated — keep this flow going 🌿"
        status_level = "good"
    elif net_total_ml >= goal_ml * 0.40:
        status_message = "Solid progress — halfway to your target 💧"
        status_level = "moderate"
    elif net_total_ml > 0:
        status_message = "Hydration started — keep sipping throughout the day"
        status_level = "low"
    else:
        status_message = "No hydration logged yet today"
        status_level = "empty"

    # Fetch streak from HabitMetrics
    habit = db.query(models.HabitMetrics).filter(
        models.HabitMetrics.user_id == user_id,
        models.HabitMetrics.habit_name == "hydration"
    ).first()
    streak_days = habit.streak_days if habit else 0

    return {
        "date": target_date.isoformat(),
        "net_total_ml": round(net_total_ml, 1),
        "gross_total_ml": round(gross_total_ml, 1),
        "goal_ml": goal_ml,
        "percentage": percentage,
        "status_message": status_message,
        "status_level": status_level,
        "streak_days": streak_days,
        "logs": parsed_logs,
        "breakdown": beverage_breakdown
    }


@router.post("/log")
def log_water_intake(request: WaterLogRequest, db: Session = Depends(get_db)):
    """Log a beverage intake with Waterllama-style hydration factor calculation."""
    bev_key = request.beverage_type.lower().replace(" ", "_")
    prop = BEVERAGE_PROPERTIES.get(bev_key, BEVERAGE_PROPERTIES["water"])
    multiplier = prop["multiplier"]
    net_ml = request.volume_ml * multiplier

    # Store metadata in notes JSON
    notes_json = json.dumps({
        "beverage": bev_key,
        "gross_ml": request.volume_ml,
        "multiplier": multiplier,
        "user_note": request.notes or ""
    })

    created_time = datetime.now()
    if request.date_str:
        try:
            d = datetime.strptime(request.date_str, "%Y-%m-%d").date()
            created_time = datetime.combine(d, datetime.now().time())
        except ValueError:
            pass

    entry = models.WellnessEntry(
        user_id=request.user_id,
        type="water",
        value=net_ml,
        notes=notes_json,
        created_at=created_time
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)

    # Update habit streak if net total crosses 1500ml
    today = date.today()
    all_today = db.query(models.WellnessEntry).filter(
        models.WellnessEntry.user_id == request.user_id,
        func.date(models.WellnessEntry.created_at) == today,
        models.WellnessEntry.type == "water"
    ).all()
    today_net = sum(e.value or 0 for e in all_today)

    if today_net >= 1500:
        habit = db.query(models.HabitMetrics).filter(
            models.HabitMetrics.user_id == request.user_id,
            models.HabitMetrics.habit_name == "hydration"
        ).first()
        if not habit:
            habit = models.HabitMetrics(user_id=request.user_id, habit_name="hydration", streak_days=1, last_completed=datetime.now())
            db.add(habit)
            db.commit()
        else:
            # Check if updated today already
            last_date = habit.last_completed.date() if habit.last_completed else None
            if last_date != today:
                if last_date and last_date == today - timedelta(days=1):
                    habit.streak_days += 1
                else:
                    habit.streak_days = 1
                habit.last_completed = datetime.now()
                db.commit()

    return {
        "status": "success",
        "logged_entry": _parse_entry_beverage(entry),
        "today_net_ml": round(today_net, 1)
    }


@router.delete("/entry/{entry_id}")
def delete_water_entry(entry_id: int, db: Session = Depends(get_db)):
    """Delete a water log entry (Undo button)."""
    entry = db.query(models.WellnessEntry).filter(
        models.WellnessEntry.id == entry_id,
        models.WellnessEntry.type == "water"
    ).first()

    if not entry:
        raise HTTPException(status_code=404, detail="Water entry not found")

    user_id = entry.user_id
    db.delete(entry)
    db.commit()

    return {"status": "success", "deleted_id": entry_id}


@router.put("/goal/{user_id}")
def update_water_goal(user_id: int, request: GoalUpdateRequest, db: Session = Depends(get_db)):
    """Update user's daily water goal in milliliters."""
    prefs = db.query(models.UserPreferences).filter(models.UserPreferences.user_id == user_id).first()
    if not prefs:
        prefs = models.UserPreferences(user_id=user_id, water_goal_ml=request.goal_ml)
        db.add(prefs)
    else:
        prefs.water_goal_ml = request.goal_ml
    db.commit()

    return {"status": "success", "water_goal_ml": request.goal_ml}
