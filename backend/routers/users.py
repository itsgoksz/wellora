from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from datetime import datetime
from database import get_db
import schemas
import models
from services.weight_loss import calculate_weight_loss_plan

router = APIRouter()

@router.post("/", response_model=schemas.UserResponse)
def create_user(user: schemas.UserCreate, db: Session = Depends(get_db)):
    db_user = db.query(models.User).filter(models.User.email == user.email).first()
    if db_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    new_user = models.User(email=user.email, name=user.name)
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user

@router.get("/{user_id}/profile")
def get_user_profile(user_id: int, db: Session = Depends(get_db)):
    profile = db.query(models.UserProfile).filter(models.UserProfile.user_id == user_id).first()
    if not profile:
        # Create default profile
        plan = calculate_weight_loss_plan(
            gender="male",
            age=28,
            height_cm=175.0,
            current_weight_kg=80.0,
            target_weight_kg=72.0,
            activity_level="moderate",
            weekly_pace_kg=0.5
        )
        profile = models.UserProfile(
            user_id=user_id,
            gender="male",
            age=28,
            height_cm=175.0,
            current_weight_kg=80.0,
            starting_weight_kg=80.0,
            target_weight_kg=72.0,
            activity_level="moderate",
            weekly_pace_kg=0.5,
            bmr=plan["bmr"],
            tdee=plan["tdee"],
            daily_calorie_target=plan["daily_calorie_target"],
            daily_protein_target=plan["macros"]["protein_g"],
            daily_carbs_target=plan["macros"]["carbs_g"],
            daily_fats_target=plan["macros"]["fats_g"],
            daily_fibre_target=plan["macros"]["fibre_g"],
            daily_water_target_ml=plan["water_target_ml"],
        )
        db.add(profile)
        db.commit()
        db.refresh(profile)
    else:
        plan = calculate_weight_loss_plan(
            gender=profile.gender,
            age=profile.age,
            height_cm=profile.height_cm,
            current_weight_kg=profile.current_weight_kg,
            target_weight_kg=profile.target_weight_kg,
            activity_level=profile.activity_level,
            weekly_pace_kg=profile.weekly_pace_kg
        )

    # Fetch recent weight logs
    logs = db.query(models.WeightLog).filter(
        models.WeightLog.user_id == user_id
    ).order_by(models.WeightLog.created_at.desc()).limit(30).all()

    return {
        "user_id": user_id,
        "gender": profile.gender,
        "age": profile.age,
        "height_cm": profile.height_cm,
        "current_weight_kg": profile.current_weight_kg,
        "starting_weight_kg": profile.starting_weight_kg or profile.current_weight_kg,
        "target_weight_kg": profile.target_weight_kg,
        "activity_level": profile.activity_level,
        "weekly_pace_kg": profile.weekly_pace_kg,
        "plan": plan,
        "recent_weights": [
            {"id": l.id, "weight_kg": l.weight_kg, "date": l.date} for l in logs
        ]
    }

@router.post("/{user_id}/profile")
def update_user_profile(user_id: int, req: schemas.UserProfileUpdate, db: Session = Depends(get_db)):
    plan = calculate_weight_loss_plan(
        gender=req.gender or "male",
        age=req.age or 28,
        height_cm=req.height_cm or 175.0,
        current_weight_kg=req.current_weight_kg or 80.0,
        target_weight_kg=req.target_weight_kg or 72.0,
        activity_level=req.activity_level or "moderate",
        weekly_pace_kg=req.weekly_pace_kg or 0.5
    )

    profile = db.query(models.UserProfile).filter(models.UserProfile.user_id == user_id).first()
    if not profile:
        profile = models.UserProfile(user_id=user_id)
        db.add(profile)

    profile.gender = req.gender or "male"
    profile.age = req.age or 28
    profile.height_cm = req.height_cm or 175.0
    profile.current_weight_kg = req.current_weight_kg or 80.0
    if not profile.starting_weight_kg:
        profile.starting_weight_kg = req.current_weight_kg or 80.0
    profile.target_weight_kg = req.target_weight_kg or 72.0
    profile.activity_level = req.activity_level or "moderate"
    profile.weekly_pace_kg = req.weekly_pace_kg or 0.5

    profile.bmr = plan["bmr"]
    profile.tdee = plan["tdee"]
    profile.daily_calorie_target = plan["daily_calorie_target"]
    profile.daily_protein_target = plan["macros"]["protein_g"]
    profile.daily_carbs_target = plan["macros"]["carbs_g"]
    profile.daily_fats_target = plan["macros"]["fats_g"]
    profile.daily_fibre_target = plan["macros"]["fibre_g"]
    profile.daily_water_target_ml = plan["water_target_ml"]

    # Also update user_preferences for consistent system-wide goal references
    pref = db.query(models.UserPreferences).filter(models.UserPreferences.user_id == user_id).first()
    if not pref:
        pref = models.UserPreferences(user_id=user_id)
        db.add(pref)
    pref.caloric_goal = plan["daily_calorie_target"]
    pref.water_goal_ml = plan["water_target_ml"]

    db.commit()
    db.refresh(profile)

    return {
        "status": "success",
        "message": "Weight loss plan updated successfully",
        "plan": plan
    }

@router.post("/{user_id}/weight")
def log_weight(user_id: int, req: schemas.WeightLogCreate, db: Session = Depends(get_db)):
    date_str = req.date_str or datetime.now().strftime("%Y-%m-%d")
    log = models.WeightLog(
        user_id=user_id,
        weight_kg=req.weight_kg,
        date=date_str
    )
    db.add(log)

    profile = db.query(models.UserProfile).filter(models.UserProfile.user_id == user_id).first()
    if profile:
        profile.current_weight_kg = req.weight_kg
        plan = calculate_weight_loss_plan(
            gender=profile.gender,
            age=profile.age,
            height_cm=profile.height_cm,
            current_weight_kg=req.weight_kg,
            target_weight_kg=profile.target_weight_kg,
            activity_level=profile.activity_level,
            weekly_pace_kg=profile.weekly_pace_kg
        )
        profile.bmr = plan["bmr"]
        profile.tdee = plan["tdee"]
        profile.daily_calorie_target = plan["daily_calorie_target"]
        profile.daily_protein_target = plan["macros"]["protein_g"]
        profile.daily_carbs_target = plan["macros"]["carbs_g"]
        profile.daily_fats_target = plan["macros"]["fats_g"]
        profile.daily_fibre_target = plan["macros"]["fibre_g"]
        profile.daily_water_target_ml = plan["water_target_ml"]

    db.commit()

    return {
        "status": "success",
        "weight_kg": req.weight_kg,
        "date": date_str
    }
