from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from datetime import datetime, date, timedelta
from pydantic import BaseModel, Field
from typing import Optional, List

from database import get_db
import models
from agents.food_db import search_food_database, lookup_food
from services.nutrition_ocr import extract_nutrition_from_label

router = APIRouter()

class ManualMealLogRequest(BaseModel):
    user_id: int
    meal_name: str = Field(..., min_length=1, description="Name of the meal or food item")
    meal_type: str = Field(default="snack", description="breakfast, lunch, dinner, or snack")
    servings: float = Field(default=1.0, gt=0, description="Number of servings / multiplier")
    calories: int = Field(..., ge=0, description="Total energy in kcal")
    protein: float = Field(default=0.0, ge=0, description="Total protein in grams")
    carbs: float = Field(default=0.0, ge=0, description="Total carbohydrates in grams")
    fats: float = Field(default=0.0, ge=0, description="Total fats in grams")
    fibre: float = Field(default=0.0, ge=0, description="Total dietary fibre in grams")
    is_alcohol: bool = Field(default=False, description="Whether the entry is alcoholic")
    date_str: Optional[str] = None


@router.get("/search")
def search_foods(q: str = Query(default="", description="Search query string"), limit: int = Query(default=15, ge=1, le=50)):
    """
    Search Wellora's built-in offline food database.
    Returns matching foods with complete per-serving macronutrient breakdown.
    Works 100% offline without any LLM dependency.
    """
    return {"results": search_food_database(q, limit=limit)}


@router.post("/manual")
def log_meal_manually(request: ManualMealLogRequest, db: Session = Depends(get_db)):
    """
    Directly logs a meal into the user's journal with calculated macros.
    Completely independent of LLM / Ollama availability.
    """
    user = db.query(models.User).filter(models.User.id == request.user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    created_time = datetime.now()
    if request.date_str:
        try:
            target_date = datetime.strptime(request.date_str, "%Y-%m-%d").date()
            created_time = datetime.combine(target_date, datetime.now().time())
        except ValueError:
            pass

    # Normalize meal type
    valid_types = {"breakfast", "lunch", "dinner", "snack"}
    clean_type = request.meal_type.lower().strip()
    if clean_type not in valid_types:
        clean_type = "snack"

    meal_entry = models.MealEntry(
        user_id=request.user_id,
        original_text=request.meal_name,
        normalized_foods=request.meal_name,
        meal_type=clean_type,
        quantity_notes=f"{request.servings} serving(s)" if request.servings != 1.0 else "1 serving",
        calories=int(request.calories),
        protein=round(float(request.protein), 1),
        carbs=round(float(request.carbs), 1),
        fats=round(float(request.fats), 1),
        fibre=round(float(request.fibre), 1),
        confidence_score=1.0,
        needs_followup=False,
        followup_resolved=True,
        is_alcohol=request.is_alcohol,
        created_at=created_time
    )

    db.add(meal_entry)
    
    # Update habit metrics for meal logging streak
    habit = db.query(models.HabitMetrics).filter(
        models.HabitMetrics.user_id == request.user_id,
        models.HabitMetrics.habit_name == "logging_meals"
    ).first()

    today_date = date.today()
    if not habit:
        habit = models.HabitMetrics(
            user_id=request.user_id,
            habit_name="logging_meals",
            streak_days=1,
            last_completed=datetime.now()
        )
        db.add(habit)
    else:
        last_date = habit.last_completed.date() if habit.last_completed else None
        if last_date != today_date:
            if last_date == today_date - timedelta(days=1):
                habit.streak_days = (habit.streak_days or 0) + 1
            elif last_date and last_date < today_date - timedelta(days=1):
                habit.streak_days = 1
            else:
                habit.streak_days = max(1, habit.streak_days or 1)
            habit.last_completed = datetime.now()

    db.commit()
    db.refresh(meal_entry)

    return {
        "status": "success",
        "meal": {
            "id": meal_entry.id,
            "description": meal_entry.original_text,
            "meal_type": meal_entry.meal_type,
            "calories": meal_entry.calories,
            "protein": meal_entry.protein,
            "carbs": meal_entry.carbs,
            "fats": meal_entry.fats,
            "fibre": meal_entry.fibre,
            "is_alcohol": meal_entry.is_alcohol,
            "created_at": meal_entry.created_at.isoformat() if meal_entry.created_at else None
        }
    }


@router.get("/recent/{user_id}")
def get_recent_meals(user_id: int, limit: int = 8, db: Session = Depends(get_db)):
    """Fetch user's recently logged meals for fast 1-tap re-logging."""
    meals = db.query(models.MealEntry).filter(
        models.MealEntry.user_id == user_id
    ).order_by(models.MealEntry.created_at.desc()).limit(30).all()

    seen_names = set()
    unique_recents = []
    for m in meals:
        name = (m.original_text or "").strip()
        if name and name.lower() not in seen_names:
            seen_names.add(name.lower())
            unique_recents.append({
                "id": m.id,
                "food_name": name,
                "meal_type": m.meal_type or "snack",
                "calories": m.calories or 0,
                "protein": m.protein or 0.0,
                "carbs": m.carbs or 0.0,
                "fats": m.fats or 0.0,
                "fibre": m.fibre or 0.0,
                "is_alcohol": m.is_alcohol or False
            })
            if len(unique_recents) >= limit:
                break

    return {"recent_meals": unique_recents}


class NutritionLabelOcrRequest(BaseModel):
    image_base64: str


@router.post("/ocr-nutrition-label")
def ocr_nutrition_label_endpoint(request: NutritionLabelOcrRequest):
    """
    Extracts Nutrition Facts (Calories, Protein, Carbs, Fats, Fibre)
    from a packaged food label photo for unknown barcodes.
    """
    return extract_nutrition_from_label(request.image_base64)
