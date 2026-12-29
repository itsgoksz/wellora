"""
Clinical-grade, 100% deterministic Weight Loss & Energy Expenditure Engine (Backend Service)
Mifflin-St Jeor BMR, WHO/ADA TDEE multipliers, safe caloric deficits, and muscle-sparing macro partitioning.
"""
from datetime import datetime, timedelta
from typing import Dict, Any

ACTIVITY_MULTIPLIERS = {
    "sedentary": 1.20,
    "light": 1.375,
    "moderate": 1.55,
    "active": 1.725,
    "extra_active": 1.90,
}

def calculate_weight_loss_plan(
    gender: str = "male",
    age: int = 28,
    height_cm: float = 175.0,
    current_weight_kg: float = 80.0,
    target_weight_kg: float = 72.0,
    activity_level: str = "moderate",
    weekly_pace_kg: float = 0.5
) -> Dict[str, Any]:
    is_male = (gender or "male").lower() == "male"
    age_val = max(16, min(100, int(age or 28)))
    height_val = max(120.0, min(230.0, float(height_cm or 175.0)))
    weight_val = max(35.0, min(250.0, float(current_weight_kg or 80.0)))
    target_val = max(35.0, min(250.0, float(target_weight_kg or 72.0)))
    pace_val = max(0.1, min(1.5, float(weekly_pace_kg or 0.5)))

    # 1. Mifflin-St Jeor BMR
    if is_male:
        bmr = 10.0 * weight_val + 6.25 * height_val - 5.0 * age_val + 5.0
        safety_floor = 1500
    else:
        bmr = 10.0 * weight_val + 6.25 * height_val - 5.0 * age_val - 161.0
        safety_floor = 1200

    # 2. Activity Multiplier -> TDEE
    multiplier = ACTIVITY_MULTIPLIERS.get((activity_level or "moderate").lower(), 1.55)
    tdee = bmr * multiplier

    # 3. Deficit Modeling (1 kg adipose ≈ 7,700 kcal -> 7,700 / 7 = 1,100 kcal deficit per 1.0 kg/wk)
    target_daily_deficit = round(pace_val * (7700.0 / 7.0))
    unconstrained_target = tdee - target_daily_deficit

    # 4. Clinical Safety Floor
    daily_calorie_target = max(safety_floor, round(unconstrained_target))
    effective_daily_deficit = max(0, round(tdee - daily_calorie_target))
    effective_weekly_loss_kg = round((effective_daily_deficit * 7.0 / 7700.0), 2)
    is_floor_enforced = unconstrained_target < safety_floor

    # 5. Muscle-Preservation Macronutrient Partitioning
    # Protein: 1.8g per kg bodyweight
    protein_g = round(weight_val * 1.8)
    protein_kcal = protein_g * 4

    # Fats: 25% of total caloric intake
    fats_g = round((daily_calorie_target * 0.25) / 9.0)
    fats_kcal = fats_g * 9

    # Carbohydrates: Remaining energy
    carbs_kcal = max(0, daily_calorie_target - protein_kcal - fats_kcal)
    carbs_g = round(carbs_kcal / 4.0)

    # Dietary Fibre: 14g per 1,000 kcal (ADA guideline)
    fibre_g = max(25, min(40, round((daily_calorie_target / 1000.0) * 14.0)))

    # Hydration Target: 35 ml per kg of bodyweight
    water_target_ml = round((weight_val * 35.0) / 50.0) * 50

    # 6. Timeline & Goal Projections
    kg_to_lose = max(0.0, round(weight_val - target_val, 1))
    weeks_to_goal = round(kg_to_lose / effective_weekly_loss_kg, 1) if effective_weekly_loss_kg > 0 else 0.0

    target_date = datetime.now() + timedelta(days=int(weeks_to_goal * 7))

    # 7. BMI
    height_m = height_val / 100.0
    bmi = round(weight_val / (height_m * height_m), 1)
    target_bmi = round(target_val / (height_m * height_m), 1)

    if bmi < 18.5:
        bmi_category = "Underweight"
    elif bmi < 25.0:
        bmi_category = "Normal"
    elif bmi < 30.0:
        bmi_category = "Overweight"
    elif bmi < 35.0:
        bmi_category = "Obesity Class I"
    else:
        bmi_category = "Obesity Class II+"

    return {
        "bmr": round(bmr),
        "tdee": round(tdee),
        "daily_calorie_target": daily_calorie_target,
        "daily_deficit": effective_daily_deficit,
        "is_floor_enforced": is_floor_enforced,
        "safety_floor": safety_floor,
        "effective_weekly_loss_kg": effective_weekly_loss_kg,
        "macros": {
            "protein_g": protein_g,
            "carbs_g": carbs_g,
            "fats_g": fats_g,
            "fibre_g": fibre_g,
        },
        "water_target_ml": water_target_ml,
        "progress": {
            "current_weight_kg": weight_val,
            "target_weight_kg": target_val,
            "kg_to_lose": kg_to_lose,
            "weeks_to_goal": weeks_to_goal,
            "target_date_iso": target_date.strftime("%Y-%m-%d"),
            "target_date_formatted": target_date.strftime("%b %d, %Y"),
            "bmi": bmi,
            "target_bmi": target_bmi,
            "bmi_category": bmi_category,
        }
    }

