import asyncio
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
import schemas
from agents.orchestrator import process_user_message
from agents.deterministic_nlu import parse_and_log_nlu
from services.plate_vision import analyze_food_plate
from pydantic import BaseModel
from typing import Optional
import models

router = APIRouter()

class PlateScanRequest(BaseModel):
    user_id: int
    image_base64: str
    meal_type: Optional[str] = "lunch"

@router.post("/scan-plate")
def scan_meal_plate_endpoint(request: PlateScanRequest, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.id == request.user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    plate_data = analyze_food_plate(request.image_base64)
    return plate_data

@router.get("/status")
@router.options("/")
@router.options("")
async def chat_status():
    return {"status": "ok"}

@router.post("/", response_model=schemas.ChatResponse)
async def chat_endpoint(request: schemas.ChatRequest, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.id == request.user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Store user message
    user_msg = models.ConversationHistory(user_id=user.id, role="user", content=request.message)
    db.add(user_msg)
    db.commit()

    mode = (request.mode or "auto").lower().strip()
    response_text = ""
    extracted_data = {}
    audio_url = None

    if mode == "fast":
        # 100% Deterministic Local Engine — Zero LLM, <5ms latency
        nlu_result = await asyncio.to_thread(parse_and_log_nlu, request.message, user.id, db)
        response_text = nlu_result["reply"]
        extracted_data = nlu_result.get("extracted_data", {})
    elif mode == "auto":
        # Smart Hybrid Mode:
        # Fast NLU handles meals & hydration instantly;
        # Falls back to conversational LLM orchestrator for broader wellness queries
        nlu_result = await asyncio.to_thread(parse_and_log_nlu, request.message, user.id, db)
        if nlu_result.get("type") in {"food_log", "hydration_log"}:
            response_text = nlu_result["reply"]
            extracted_data = nlu_result.get("extracted_data", {})
        else:
            try:
                response_text, extracted_data = await process_user_message(request.message, user.id, db)
                audio_url = extracted_data.pop("audio_url", None)
            except Exception as e:
                print(f"[Chat Router] LLM unavailable: {e}. Falling back to NLU.")
                response_text = nlu_result["reply"]
                extracted_data = nlu_result.get("extracted_data", {})
    else:
        # Explicit Pro mode (Full LLM Pipeline with Voicebox audio)
        try:
            response_text, extracted_data = await process_user_message(request.message, user.id, db)
            audio_url = extracted_data.pop("audio_url", None)
        except Exception as e:
            print(f"[Chat Router] Pro LLM unavailable: {e}. Falling back to Fast NLU.")
            nlu_result = await asyncio.to_thread(parse_and_log_nlu, request.message, user.id, db)
            response_text = nlu_result["reply"]
            extracted_data = nlu_result.get("extracted_data", {})

    # Store assistant response in history
    assistant_msg = models.ConversationHistory(user_id=user.id, role="assistant", content=response_text)
    db.add(assistant_msg)
    db.commit()

    return {
        "reply": response_text,
        "extracted_data": extracted_data,
        "audio_url": audio_url,
    }
