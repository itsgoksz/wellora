from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
import json
from datetime import date, datetime, timedelta, time as dtime
from database import get_db
import schemas
import models
from services.weight_loss import calculate_weight_loss_plan

router = APIRouter()



def _get_time_period():
    """Return the current time period for emotional adaptation."""
    hour = datetime.now().hour
    if 5 <= hour < 12:
        return "morning"
    elif 12 <= hour < 17:
        return "afternoon"
    elif 17 <= hour < 21:
        return "evening"
    else:
        return "night"


def _get_meal_time_label(created_at):
    """Return a human-readable time from a datetime."""
    if created_at:
        return created_at.strftime("%-I:%M %p").lower()
    return ""


def _generate_contextual_tags(meal):
    """Generate intelligent contextual tags for a meal entry."""
    tags = []
    cal = meal.calories or 0
    protein = meal.protein or 0
    carbs = meal.carbs or 0
    fats = meal.fats or 0
    meal_type = (meal.meal_type or "").lower()
    
    if protein > 20:
        tags.append("high protein")
    if carbs > 80:
        tags.append("carb-heavy")
    if fats > 30:
        tags.append("rich meal")
    if cal > 600:
        tags.append("energy dense")
    if cal < 150 and cal > 0:
        tags.append("light bite")
    
    # Time-based tags
    if meal.created_at:
        hour = meal.created_at.hour
        if meal_type == "dinner" and hour >= 21:
            tags.append("late dinner")
        elif meal_type == "breakfast" and hour >= 11:
            tags.append("late breakfast")
        elif meal_type == "breakfast" and hour < 7:
            tags.append("early riser")
    
    return tags[:2]  # Max 2 tags per meal


def _build_daily_rhythm(meals, water_ml, time_period, is_today):
    """Build a narrative daily rhythm from the day's data."""
    rhythm = []
    
    meal_types_logged = set()
    total_cal = 0
    for m in meals:
        mt = (m.meal_type or "snack").lower()
        meal_types_logged.add(mt)
        total_cal += (m.calories or 0)
    
    # Morning context
    if "breakfast" in meal_types_logged:
        breakfast_meals = [m for m in meals if (m.meal_type or "").lower() == "breakfast"]
        bcal = sum(m.calories or 0 for m in breakfast_meals)
        if bcal < 200:
            rhythm.append({"icon": "☀️", "text": "Light breakfast", "tone": "neutral"})
        elif bcal > 500:
            rhythm.append({"icon": "☀️", "text": "Hearty breakfast", "tone": "positive"})
        else:
            rhythm.append({"icon": "☀️", "text": "Balanced breakfast", "tone": "positive"})
    elif is_today and time_period in ["afternoon", "evening", "night"]:
        rhythm.append({"icon": "☀️", "text": "Breakfast not logged", "tone": "gentle"})
    
    # Lunch context
    if "lunch" in meal_types_logged:
        lunch_meals = [m for m in meals if (m.meal_type or "").lower() == "lunch"]
        lcal = sum(m.calories or 0 for m in lunch_meals)
        if lcal > 700:
            rhythm.append({"icon": "🔥", "text": "High-energy lunch", "tone": "neutral"})
        else:
            rhythm.append({"icon": "🍽️", "text": "Lunch logged", "tone": "positive"})
    elif is_today and time_period in ["evening", "night"]:
        rhythm.append({"icon": "🍽️", "text": "Lunch not logged yet", "tone": "gentle"})
    
    # Dinner context
    if "dinner" in meal_types_logged:
        rhythm.append({"icon": "🌙", "text": "Dinner logged", "tone": "positive"})
    elif is_today and time_period == "night":
        rhythm.append({"icon": "🌙", "text": "Dinner not logged yet", "tone": "gentle"})
    
    # Snack context
    if "snack" in meal_types_logged:
        snack_count = len([m for m in meals if (m.meal_type or "").lower() == "snack"])
        if snack_count > 2:
            rhythm.append({"icon": "🍪", "text": f"{snack_count} snacks throughout the day", "tone": "neutral"})
        else:
            rhythm.append({"icon": "🍪", "text": "Snack logged", "tone": "neutral"})
    
    # Hydration
    if water_ml > 2000:
        rhythm.append({"icon": "💧", "text": "Great hydration today", "tone": "positive"})
    elif water_ml > 0 and water_ml < 1000:
        rhythm.append({"icon": "💧", "text": "Hydration below target", "tone": "gentle"})
    elif water_ml == 0 and is_today and len(meals) > 0:
        rhythm.append({"icon": "💧", "text": "No water logged yet", "tone": "gentle"})
        
    # Alcohol
    alcohol_meals = [m for m in meals if getattr(m, 'is_alcohol', False)]
    if alcohol_meals:
        rhythm.append({"icon": "🍷", "text": "Mindful alcohol log", "tone": "neutral"})
    
    # Overall energy
    if total_cal > 1800:
        rhythm.append({"icon": "⚡", "text": "High energy day", "tone": "neutral"})
    elif total_cal > 0 and total_cal < 800 and time_period in ["evening", "night"]:
        rhythm.append({"icon": "🌿", "text": "Light eating day", "tone": "gentle"})
    
    # Day still unfolding
    if is_today and time_period != "night" and len(meals) > 0:
        rhythm.append({"icon": "✨", "text": "Your day is still unfolding", "tone": "calm"})
    
    return rhythm


def _generate_smart_insight(meals, water_ml, total_protein, total_carbs, total_fats, total_fibre, total_calories, is_today, time_period):
    """Generate a deeply contextual, behavioral insight."""
    meal_count = len(meals)
    
    if meal_count == 0:
        if is_today:
            if time_period == "morning":
                return "A fresh day ahead. Log your first meal whenever you're ready."
            elif time_period == "afternoon":
                return "Afternoon already — your wellness journal is waiting for you."
            elif time_period == "evening":
                return "The evening is here. A good time to reflect on what you've had today."
            else:
                return "A quiet day in your journal. Tomorrow is a fresh start."
        else:
            return "No meals were logged on this day."
    
    insights = []
    
    # Alcohol analysis
    alcohol_meals = [m for m in meals if getattr(m, 'is_alcohol', False)]
    if alcohol_meals:
        if water_ml < 1500:
            insights.append("You logged some alcohol today with lower hydration. Consider resetting with some extra water to ease recovery")
        else:
            insights.append("Excellent job balancing your alcohol consumption with high hydration today")
            
    # Protein analysis
    if total_protein > 60:
        insights.append("your protein intake is strong today")
    elif total_protein < 20 and meal_count >= 2:
        insights.append("your meals have been light on protein so far")
    
    # Hydration cross-reference (if not already handled by alcohol)
    if not alcohol_meals:
        if water_ml < 1000 and meal_count > 0:
            if insights:
                insights[-1] += ", but hydration is still unusually low"
            else:
                insights.append("You've been eating well, but hydration needs attention")
        elif water_ml > 2000:
            insights.append("excellent hydration today")
    
    # Fibre insight
    if total_fibre > 20:
        insights.append("Good fibre intake — your gut will thank you")
    
    # Carb-heavy day
    if total_carbs > 200 and total_protein < 30:
        insights.append("Today has been carb-heavy with lower protein — consider balancing your next meal")
    
    # Caloric density
    if total_calories > 1500 and meal_count <= 2:
        insights.append("High caloric density across fewer meals — spacing them out could help energy levels")
    
    # Balanced day
    if total_protein > 40 and total_carbs > 100 and total_fats > 30 and water_ml > 1500 and not alcohol_meals:
        return "A beautifully balanced day — strong across all macros with good hydration. Keep this rhythm going."
    
    if insights:
        # Capitalize first letter and join
        result = ". ".join(insights)
        result = result[0].upper() + result[1:]
        if not result.endswith("."):
            result += "."
        return result
    
    # Fallback
    if is_today:
        return f"You've logged {meal_count} meal{'s' if meal_count > 1 else ''} so far — keep tracking at your own pace."
    else:
        return f"You logged {meal_count} meal{'s' if meal_count > 1 else ''} on this day."


def _compute_wellness_modules(total_calories, total_protein, total_carbs, total_fats, total_fibre, water_ml, meal_count, wearable=None, targets=None):
    """Compute adaptive wellness module scores with contextual explanations, personalized weight loss targets, and Apple Watch telemetry."""
    modules = []
    
    cal_target = (targets and targets.get("calories")) or 2000
    protein_target = (targets and targets.get("protein")) or 120
    water_target = (targets and targets.get("water")) or 2500

    # Energy Balance
    energy_score = min(100, int((total_calories / cal_target) * 100))
    if total_calories == 0:
        energy_reason = "No meals logged yet"
    elif total_calories < (cal_target * 0.4):
        energy_reason = f"Light intake — {round(cal_target - total_calories)} kcal budget left"
    elif total_calories <= cal_target:
        energy_reason = f"On track • {round(cal_target - total_calories)} kcal remaining"
    else:
        energy_reason = f"{round(total_calories - cal_target)} kcal above target"
    modules.append({
        "key": "energy",
        "title": "Energy",
        "value": total_calories,
        "unit": "kcal",
        "score": energy_score,
        "reason": energy_reason,
        "color": "orange"
    })
    
    # Protein quality
    protein_score = min(100, int((total_protein / protein_target) * 100))
    if total_protein == 0:
        protein_reason = "No protein logged"
    elif total_protein < (protein_target * 0.5):
        protein_reason = f"Need {round(protein_target - total_protein)}g more for muscle repair"
    elif total_protein >= protein_target:
        protein_reason = "Target reached — optimal muscle sparing!"
    else:
        protein_reason = f"Good progress — {round(protein_target - total_protein)}g to target"
    modules.append({
        "key": "protein",
        "title": "Protein",
        "value": round(total_protein, 1),
        "unit": "g",
        "score": protein_score,
        "reason": protein_reason,
        "color": "emerald"
    })
    
    # Hydration
    hydration_score = min(100, int((water_ml / water_target) * 100))
    if water_ml == 0:
        hydration_reason = "No hydration logged"
    elif water_ml < (water_target * 0.5):
        hydration_reason = f"Below target — drink {round(water_target - water_ml)}ml more"
    elif water_ml >= water_target:
        hydration_reason = "Hydration goal achieved!"
    else:
        hydration_reason = f"{round(water_target - water_ml)}ml remaining to goal"
    modules.append({
        "key": "hydration",
        "title": "Hydration",
        "value": water_ml,
        "unit": "ml",
        "score": hydration_score,
        "reason": hydration_reason,
        "color": "blue"
    })

    
    # Nutrition quality (balance of macros)
    if total_calories > 0:
        p_pct = (total_protein * 4) / total_calories * 100 if total_calories else 0
        c_pct = (total_carbs * 4) / total_calories * 100 if total_calories else 0
        f_pct = (total_fats * 9) / total_calories * 100 if total_calories else 0
        
        # Ideal: ~25% protein, ~45% carbs, ~30% fats
        balance = 100 - abs(p_pct - 25) - abs(c_pct - 45) * 0.5 - abs(f_pct - 30) * 0.5
        balance_score = max(0, min(100, int(balance)))
        
        if balance_score > 75:
            balance_reason = "Well-balanced macro distribution"
        elif p_pct < 15:
            balance_reason = "Low protein ratio"
        elif f_pct > 45:
            balance_reason = "Fat-heavy macro split"
        else:
            balance_reason = "Moderate balance"
    else:
        balance_score = 0
        balance_reason = "No data yet"
    
    modules.append({
        "key": "balance",
        "title": "Balance",
        "value": balance_score,
        "unit": "/100",
        "score": balance_score,
        "reason": balance_reason,
        "color": "purple"
    })

    def _get_val(obj, key, default=None):
        if not obj:
            return default
        if isinstance(obj, dict):
            return obj.get(key, default)
        return getattr(obj, key, default)

    # Sleep Recovery (Apple Watch / Apple Health)
    sleep_hours = _get_val(wearable, 'sleep_hours')
    if sleep_hours:
        s_val = round(float(sleep_hours), 1)
        s_score = min(100, int((s_val / 8.0) * 100))
        s_reason = "Optimal restorative sleep" if s_val >= 7.5 else "Moderate rest — aim for 8h"
        device_label = _get_val(wearable, 'device_name') or (_get_val(wearable, 'device_model') or "Apple Health")
        modules.append({
            "key": "sleep",
            "title": "Sleep",
            "value": s_val,
            "unit": "hrs",
            "score": s_score,
            "reason": f"{s_reason} ({device_label})",
            "color": "purple"
        })

    # Cardiovascular / Heart (Apple Watch / Apple Health)
    r_hr = _get_val(wearable, 'resting_heart_rate')
    c_hr = _get_val(wearable, 'current_heart_rate')
    hr_val_raw = r_hr or c_hr
    if hr_val_raw:
        hr_val = round(float(hr_val_raw))
        hr_score = max(50, min(100, int(115 - (hr_val * 0.65))))
        hrv_ms = _get_val(wearable, 'hrv_ms')
        hrv_text = f" • {int(hrv_ms)}ms HRV" if hrv_ms else ""
        modules.append({
            "key": "heart",
            "title": "Heart",
            "value": hr_val,
            "unit": "bpm",
            "score": hr_score,
            "reason": f"Resting Heart Rate{hrv_text}",
            "color": "rose"
        })
    
    return modules


@router.get("/{user_id}", response_model=schemas.DashboardSummary)
def get_dashboard_summary(user_id: int, date: str = None, db: Session = Depends(get_db)):
    # Parse target date timezone-safely
    if date:
        try:
            target_date = datetime.strptime(date, "%Y-%m-%d").date()
        except ValueError:
            target_date = datetime.now().date()
    else:
        target_date = datetime.now().date()
        
    today = datetime.now().date()
    is_today = target_date == today
    time_period = _get_time_period() if is_today else "evening"
    
    # Index-friendly [start, end) range instead of func.date() (which forces full scans)
    day_start = datetime.combine(target_date, dtime.min)
    day_end = day_start + timedelta(days=1)

    # Aggregate Meals for target date
    meals_today = db.query(models.MealEntry).filter(
        models.MealEntry.user_id == user_id,
        models.MealEntry.created_at >= day_start,
        models.MealEntry.created_at < day_end
    ).order_by(models.MealEntry.created_at.asc()).all()
    
    total_calories = sum((m.calories or 0) for m in meals_today)
    total_protein = sum((m.protein or 0.0) for m in meals_today)
    total_carbs = sum((m.carbs or 0.0) for m in meals_today)
    total_fats = sum((m.fats or 0.0) for m in meals_today)
    total_fibre = sum((m.fibre or 0.0) for m in meals_today)
    
    # Build rich meal entries with time and contextual tags
    recent_meals = []
    for m in meals_today:
        tags = _generate_contextual_tags(m)
        recent_meals.append({
            "id": m.id,
            "description": m.original_text, 
            "normalized": m.normalized_foods,
            "calories": m.calories, 
            "protein": m.protein,
            "carbs": m.carbs,
            "fats": m.fats,
            "fibre": m.fibre,
            "meal_type": m.meal_type,
            "is_alcohol": getattr(m, "is_alcohol", False),
            "time": _get_meal_time_label(m.created_at),
            "tags": tags,
        })
    
    # Aggregate Water
    wellness_today = db.query(models.WellnessEntry).filter(
        models.WellnessEntry.user_id == user_id,
        models.WellnessEntry.created_at >= day_start,
        models.WellnessEntry.created_at < day_end,
        models.WellnessEntry.type == "water"
    ).all()
    
    water_ml = sum((w.value or 0) for w in wellness_today)
    
    # Generate smart insight
    insight = _generate_smart_insight(
        meals_today, water_ml, total_protein, total_carbs, total_fats, total_fibre, total_calories, is_today, time_period
    )
    
    # Wellness score heuristic
    meal_count = len(meals_today)
    score = 50.0
    score += min(meal_count * 10, 20)
    score += min(total_protein / 5, 15)
    score += min(water_ml / 500, 15)
    
    # Alcohol penalties
    alcohol_today = any(getattr(m, 'is_alcohol', False) for m in meals_today)
    if alcohol_today:
        score -= 15.0 # Direct deduction for drinking today
        
    # Check frequency over the last 7 days
    seven_days_ago = datetime.now() - timedelta(days=7)
    recent_alcohol_days = db.query(func.date(models.MealEntry.created_at)).filter(
        models.MealEntry.user_id == user_id,
        models.MealEntry.created_at >= seven_days_ago,
        models.MealEntry.is_alcohol == True
    ).distinct().count()  # date() only in SELECT; filter uses the index
    
    if recent_alcohol_days >= 3:
        score -= 15.0
    elif recent_alcohol_days >= 1:
        score -= 5.0
        
    score = max(0.0, min(score, 100.0))
    
    # Alcohol Recovery Suggestions
    recovery_alert = None
    recovery_suggestions = []
    
    if alcohol_today:
        if water_ml < 1500:
            recovery_alert = {
                "title": "Recovery Focus Needed",
                "message": "Alcohol was logged alongside low hydration. Sip some extra water to ease recovery and maintain sleep quality.",
                "severity": "warning"
            }
            recovery_suggestions = [
                {"text": "Drink 500ml Water", "action": "drink_water"},
                {"text": "Add Electrolytes", "action": "add_electrolytes"},
                {"text": "Herbal Tea Routine", "action": "herbal_tea"}
            ]
        else:
            recovery_alert = {
                "title": "Balanced Habit Logged",
                "message": "Excellent mindful drinking practice. Your hydration levels are perfectly aligned to support alcohol processing.",
                "severity": "success"
            }
            recovery_suggestions = [
                {"text": "Keep Hydrated", "action": "sip_water"},
                {"text": "Magnesium Support", "action": "magnesium"}
            ]
            
    # Fetch Streaks
    habits = db.query(models.HabitMetrics).filter(models.HabitMetrics.user_id == user_id).all()
    streaks = {h.habit_name: h.streak_days for h in habits}

    # Fetch Apple Watch Wearable Sync Telemetry (Date-Aware)
    sync_record = db.query(models.WearableSync).filter(
        models.WearableSync.user_id == user_id,
        models.WearableSync.is_connected == True
    ).first()
    # Steps and burn belong to the day they were synced; an older record is not today's activity
    if sync_record and (sync_record.synced_at is None or sync_record.synced_at.date() != today):
        sync_record = None

    wearable_data = None
    if is_today:
        if sync_record:
            wearable_data = {
                "is_connected": True,
                "device_name": sync_record.device_name or "Apple Health",
                "device_model": getattr(sync_record, 'device_model', None) or "Apple Health",
                "is_apple_watch": bool(getattr(sync_record, 'is_apple_watch', False)),
                "source": sync_record.source or "apple_health",
                "steps": sync_record.steps or 0,
                "active_calories": round(sync_record.active_calories or 0.0, 1),
                "resting_heart_rate": round(sync_record.resting_heart_rate, 1) if sync_record.resting_heart_rate else None,
                "current_heart_rate": round(sync_record.current_heart_rate, 1) if sync_record.current_heart_rate else None,
                "sleep_hours": round(sync_record.sleep_hours, 1) if sync_record.sleep_hours else None,
                "hrv_ms": round(sync_record.hrv_ms, 1) if sync_record.hrv_ms else None,
                "distance_km": round(sync_record.distance_km or 0.0, 2),
                "synced_at": sync_record.synced_at.isoformat() if sync_record.synced_at else None,
            }
            if sync_record.steps and sync_record.steps >= 6000:
                score += 5.0
            if sync_record.sleep_hours and sync_record.sleep_hours >= 7.0:
                score += 5.0
            score = min(100.0, score)
    else:
        # Query historical records for target_date from WellnessEntry
        entries = db.query(models.WellnessEntry).filter(
            models.WellnessEntry.user_id == user_id,
            models.WellnessEntry.created_at >= day_start,
            models.WellnessEntry.created_at < day_end,
            models.WellnessEntry.type.in_(["activity", "sleep"])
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

        wearable_data = {
            "is_connected": bool(sync_record.is_connected) if sync_record else False,
            "device_name": sync_record.device_name if sync_record else "Apple Health",
            "device_model": getattr(sync_record, 'device_model', None) or "Apple Health",
            "is_apple_watch": bool(getattr(sync_record, 'is_apple_watch', False)) if sync_record else False,
            "source": sync_record.source if sync_record else "apple_health",
            "steps": steps,
            "active_calories": round(act_entry.value, 1) if act_entry else 0.0,
            "resting_heart_rate": round(hr, 1) if hr else None,
            "current_heart_rate": None,
            "sleep_hours": round(sleep_entry.value, 1) if sleep_entry else None,
            "hrv_ms": None,
            "distance_km": round(dist, 2),
            "synced_at": None,
        }
        if steps >= 6000:
            score += 5.0
        if sleep_entry and sleep_entry.value >= 7.0:
            score += 5.0
        score = min(100.0, score)
    
    # Build daily rhythm
    daily_rhythm = _build_daily_rhythm(meals_today, water_ml, time_period, is_today)
    if sync_record and is_today:
        if sync_record.steps and sync_record.steps > 0:
            daily_rhythm.append({"icon": "⌚", "text": f"{sync_record.steps:,} steps on {sync_record.device_name}", "tone": "positive"})
        if sync_record.active_calories and sync_record.active_calories > 0:
            daily_rhythm.append({"icon": "🔥", "text": f"{int(sync_record.active_calories)} kcal active burn synced", "tone": "positive"})
    
    # Fetch User Weight Loss Profile (if set)
    user_profile = db.query(models.UserProfile).filter(models.UserProfile.user_id == user_id).first()
    weight_profile_dict = None
    caloric_goal = 2000
    protein_target = 120
    water_target = 2500

    if user_profile:
        plan = calculate_weight_loss_plan(
            gender=user_profile.gender,
            age=user_profile.age,
            height_cm=user_profile.height_cm,
            current_weight_kg=user_profile.current_weight_kg,
            target_weight_kg=user_profile.target_weight_kg,
            activity_level=user_profile.activity_level,
            weekly_pace_kg=user_profile.weekly_pace_kg
        )
        caloric_goal = plan["daily_calorie_target"]
        protein_target = plan["macros"]["protein_g"]
        water_target = plan["water_target_ml"]
        weight_profile_dict = {
            "gender": user_profile.gender,
            "age": user_profile.age,
            "height_cm": user_profile.height_cm,
            "current_weight_kg": user_profile.current_weight_kg,
            "starting_weight_kg": user_profile.starting_weight_kg,
            "target_weight_kg": user_profile.target_weight_kg,
            "activity_level": user_profile.activity_level,
            "weekly_pace_kg": user_profile.weekly_pace_kg,
            "plan": plan
        }

    # Compute wellness modules with wearable & personalized targets
    wellness_modules = _compute_wellness_modules(
        total_calories, total_protein, total_carbs, total_fats, total_fibre, int(water_ml), meal_count,
        wearable=wearable_data,
        targets={"calories": caloric_goal, "protein": protein_target, "water": water_target}
    )
    
    # Build 14-day meal adherence map for calendar strip
    fourteen_days_ago = today - timedelta(days=14)
    past_meals = db.query(models.MealEntry.created_at, models.MealEntry.meal_type).filter(
        models.MealEntry.user_id == user_id,
        models.MealEntry.created_at >= datetime.combine(fourteen_days_ago, dtime.min)
    ).all()
    calendar_adherence = {}
    for created_at, meal_type in past_meals:
        if created_at:
            ds = created_at.strftime("%Y-%m-%d")
            calendar_adherence.setdefault(ds, set()).add((meal_type or "snack").lower().strip())
    adherence_payload = {d: list(types) for d, types in calendar_adherence.items()}

    return {
        "total_calories": total_calories,
        "total_protein": total_protein,
        "total_carbs": total_carbs,
        "total_fats": total_fats,
        "total_fibre": total_fibre,
        "water_ml": int(water_ml),
        "wellness_score": round(score, 1),
        "recent_meals": recent_meals,
        "insight_text": insight,
        "streaks": streaks,
        "time_period": time_period,
        "daily_rhythm": daily_rhythm,
        "wellness_modules": wellness_modules,
        "recovery_alert": recovery_alert,
        "recovery_suggestions": recovery_suggestions,
        "wearable_data": wearable_data,
        "caloric_goal": caloric_goal,
        "weight_profile": weight_profile_dict,
        "calendar_adherence": adherence_payload,
    }


@router.delete("/meal/{meal_id}")
def delete_meal(meal_id: int, db: Session = Depends(get_db)):
    meal = db.query(models.MealEntry).filter(models.MealEntry.id == meal_id).first()
    if meal:
        db.delete(meal)
        db.commit()
    return {"status": "success"}

@router.post("/quick-log/water/{user_id}/{ml}")
def quick_log_water(user_id: int, ml: float, db: Session = Depends(get_db)):
    import json
    wellness = models.WellnessEntry(
        user_id=user_id,
        type="water",
        value=ml,
        notes=json.dumps({"beverage": "water", "gross_ml": ml, "multiplier": 1.0, "user_note": "Quick log"})
    )
    db.add(wellness)
    db.commit()
    return {"status": "success", "water_ml": ml}
