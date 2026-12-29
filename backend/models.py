from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Text, Boolean, Index
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
from database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True)
    name = Column(String)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    meals = relationship("MealEntry", back_populates="user")
    wellness_entries = relationship("WellnessEntry", back_populates="user")
    summaries = relationship("DailySummary", back_populates="user")
    habits = relationship("HabitMetrics", back_populates="user")
    preferences = relationship("UserPreferences", back_populates="user", uselist=False)

class UserPreferences(Base):
    __tablename__ = "user_preferences"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True)
    dietary_preferences = Column(String) 
    caloric_goal = Column(Integer, default=2000)
    water_goal_ml = Column(Integer, default=2500)
    sleep_goal_hrs = Column(Float, default=8.0)
    
    user = relationship("User", back_populates="preferences")

class MealEntry(Base):
    __tablename__ = "meal_entries"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    
    original_text = Column(String)
    normalized_foods = Column(String) # Comma separated
    meal_type = Column(String) # breakfast, lunch, dinner, snack
    quantity_notes = Column(String)
    
    calories = Column(Integer, nullable=True)
    protein = Column(Float, nullable=True)
    carbs = Column(Float, nullable=True)
    fats = Column(Float, nullable=True)
    fibre = Column(Float, nullable=True)
    
    is_alcohol = Column(Boolean, default=False)
    
    confidence_score = Column(Float, default=1.0)
    needs_followup = Column(Boolean, default=False)
    followup_resolved = Column(Boolean, default=True)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="meals")

    __table_args__ = (Index('ix_meal_user_created', 'user_id', 'created_at'),)


class WellnessEntry(Base):
    __tablename__ = "wellness_entries"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    type = Column(String) # sleep, water, activity, mood
    value = Column(Float)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="wellness_entries")

    __table_args__ = (Index('ix_wellness_user_type_created', 'user_id', 'type', 'created_at'),)


class DailySummary(Base):
    __tablename__ = "daily_summaries"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    date = Column(DateTime(timezone=True), server_default=func.now()) 
    total_calories = Column(Integer, default=0)
    total_protein = Column(Float, default=0)
    water_ml = Column(Integer, default=0)
    wellness_score = Column(Float, default=0.0) 
    insight = Column(Text, nullable=True) 
    
    user = relationship("User", back_populates="summaries")

class HabitMetrics(Base):
    __tablename__ = "habit_metrics"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    habit_name = Column(String) 
    streak_days = Column(Integer, default=0)
    last_completed = Column(DateTime(timezone=True))
    
    user = relationship("User", back_populates="habits")

class ConversationHistory(Base):
    __tablename__ = "conversation_history"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    role = Column(String) 
    content = Column(Text)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    __table_args__ = (Index('ix_conv_user_created', 'user_id', 'created_at'),)


class SemanticMemory(Base):
    __tablename__ = "semantic_memories"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    fact = Column(String) 
    category = Column(String) # food_preference, routine, emotional_trigger
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    user = relationship("User")

class UserProfile(Base):
    __tablename__ = "user_profiles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True)
    gender = Column(String, default="male")
    age = Column(Integer, default=28)
    height_cm = Column(Float, default=175.0)
    current_weight_kg = Column(Float, default=80.0)
    starting_weight_kg = Column(Float, default=80.0)
    target_weight_kg = Column(Float, default=72.0)
    activity_level = Column(String, default="moderate")
    weekly_pace_kg = Column(Float, default=0.5)
    bmr = Column(Float, default=1759.0)
    tdee = Column(Float, default=2726.0)
    daily_calorie_target = Column(Integer, default=2176)
    daily_protein_target = Column(Float, default=144.0)
    daily_carbs_target = Column(Float, default=265.0)
    daily_fats_target = Column(Float, default=60.0)
    daily_fibre_target = Column(Float, default=30.0)
    daily_water_target_ml = Column(Integer, default=2800)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    user = relationship("User")

class WeightLog(Base):
    __tablename__ = "weight_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    weight_kg = Column(Float)
    date = Column(String)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User")


class WearableSync(Base):
    __tablename__ = "wearable_syncs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    device_name = Column(String, nullable=True) # Real Apple Watch or iPhone device name
    device_model = Column(String, nullable=True) # Exact hardware model (e.g. Apple Watch Ultra 2)
    is_apple_watch = Column(Boolean, default=False)
    source = Column(String, default="apple_health") # apple_health, apple_watch
    steps = Column(Integer, default=0)
    active_calories = Column(Float, default=0.0) # Active Energy Burned (kcal)
    resting_heart_rate = Column(Float, nullable=True) # bpm
    current_heart_rate = Column(Float, nullable=True) # bpm
    sleep_hours = Column(Float, nullable=True) # hours
    hrv_ms = Column(Float, nullable=True) # ms
    distance_km = Column(Float, default=0.0)
    synced_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    is_connected = Column(Boolean, default=False)

    user = relationship("User")

    __table_args__ = (Index('ix_wearable_user', 'user_id'),)



