from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime

class UserBase(BaseModel):
    email: str
    name: str

class UserCreate(UserBase):
    pass

class UserResponse(UserBase):
    id: int
    created_at: datetime
    
    class Config:
        from_attributes = True

class ChatRequest(BaseModel):
    message: str
    user_id: int
    mode: Optional[str] = "auto"  # "auto" | "fast" (zero-LLM) | "pro" (Ollama LLM)

class ChatResponse(BaseModel):
    reply: str
    extracted_data: Optional[dict] = None
    audio_url: Optional[str] = None

class DashboardSummary(BaseModel):
    total_calories: int
    total_protein: float
    total_carbs: float
    total_fats: float
    total_fibre: float
    water_ml: int
    wellness_score: float
    recent_meals: List[dict]
    insight_text: str
    streaks: dict
    # New contextual fields
    time_period: Optional[str] = "afternoon"
    daily_rhythm: Optional[List[dict]] = []
    wellness_modules: Optional[List[dict]] = []
    recovery_alert: Optional[dict] = None
    recovery_suggestions: Optional[List[dict]] = []
    wearable_data: Optional[dict] = None
    caloric_goal: Optional[int] = 2000
    weight_profile: Optional[dict] = None
    calendar_adherence: Optional[dict] = {}

class UserProfileUpdate(BaseModel):
    gender: Optional[str] = "male"
    age: Optional[int] = 28
    height_cm: Optional[float] = 175.0
    current_weight_kg: Optional[float] = 80.0
    target_weight_kg: Optional[float] = 72.0
    activity_level: Optional[str] = "moderate"
    weekly_pace_kg: Optional[float] = 0.5

class WeightLogCreate(BaseModel):
    weight_kg: float
    date_str: Optional[str] = None


class WearableSyncRequest(BaseModel):
    user_id: int = 1
    device_name: Optional[str] = None
    device_model: Optional[str] = None
    is_apple_watch: Optional[bool] = False
    source: Optional[str] = "apple_health"
    steps: Optional[int] = 0
    active_calories: Optional[float] = 0.0
    resting_heart_rate: Optional[float] = None
    current_heart_rate: Optional[float] = None
    sleep_hours: Optional[float] = None
    hrv_ms: Optional[float] = None
    distance_km: Optional[float] = 0.0
    date_str: Optional[str] = None

class WearableSyncResponse(BaseModel):
    status: str
    message: str
    data: dict
