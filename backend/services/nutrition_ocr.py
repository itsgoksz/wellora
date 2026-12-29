"""
Wellora Nutrition Facts Label OCR Engine
Extracts Product Name, Serving Weight, Calories, Protein, Carbs, Fats, and Fibre
from a packaged food nutrition label photo, and cross-checks with Atwater energy math.
"""

import base64
import json
import os
import re
import subprocess
import tempfile
import urllib.request
from typing import Any, Dict, Optional

OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434/api/generate")
VISION_MODEL = os.getenv("WELLORA_VISION_MODEL", "gemma3:4b")


def parse_nutrition_text(raw_text: str) -> Dict[str, Any]:
    """
    Deterministic regex parser for Indian FSSAI / global Nutrition Facts tables.
    Supports per-100g and per-serve formats.
    """
    text = re.sub(r"[ \t]+", " ", raw_text or "")
    lower = text.lower()

    def _extract_num(patterns: list[str]) -> Optional[float]:
        for pat in patterns:
            m = re.search(pat, lower, re.IGNORECASE)
            if m:
                try:
                    return round(float(m.group(1)), 1)
                except (ValueError, TypeError):
                    continue
        return None

    calories = _extract_num([
        r"(?:energy|calories|kcal)\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*(?:kcal|cal)?",
        r"(\d+(?:\.\d+)?)\s*kcal",
    ])
    protein = _extract_num([
        r"(?:protein|proteins)\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*g?",
    ])
    carbs = _extract_num([
        r"(?:total\s+)?(?:carbohydrate|carbohydrates|carbs)\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*g?",
    ])
    fats = _extract_num([
        r"(?:total\s+)?(?:fat|fats|lipid)\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*g?",
    ])
    fibre = _extract_num([
        r"(?:dietary\s+)?(?:fibre|fiber)\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*g?",
    ])

    serving_g = _extract_num([
        r"serving\s+size\s*[:\-]?\s*(?:\d+\s*\w+\s*\()?\s*(\d+(?:\.\d+)?)\s*(?:g|gm|ml)",
        r"per\s+(\d+(?:\.\d+)?)\s*(?:g|gm|ml)\s+serve",
    ])
    is_per_100g = bool(re.search(r"per\s*100\s*(?:g|gm|ml)", lower)) and not serving_g

    # If calories missing but macros present, derive via Atwater (4P + 4C + 9F)
    p_val = protein or 0.0
    c_val = carbs or 0.0
    f_val = fats or 0.0
    if calories is None and (p_val > 0 or c_val > 0 or f_val > 0):
        calories = round((p_val * 4.0) + (c_val * 4.0) + (f_val * 9.0))

    return {
        "calories": int(round(calories)) if calories is not None else 0,
        "protein": p_val,
        "carbs": c_val,
        "fats": f_val,
        "fibre": fibre or 0.0,
        "serving_weight_g": serving_g or (100.0 if is_per_100g else None),
        "is_per_100g": is_per_100g,
        "raw_text": text[:600],
    }


def _try_apple_vision_ocr(image_bytes: bytes) -> Optional[str]:
    """
    On macOS dev/host machines, uses Apple's native Vision framework via Swift CLI
    (zero external dependencies) to extract high-accuracy text from nutrition labels.
    """
    if os.uname().sysname != "Darwin":
        return None
    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(suffix=".jpg", delete=False) as tf:
            tf.write(image_bytes)
            tmp_path = tf.name

        swift_code = f'''
import Foundation
import Vision
import AppKit

let url = URL(fileURLWithPath: "{tmp_path}")
guard let image = NSImage(contentsOf: url),
      let cgImage = image.cgImage(forProposedRect: nil, context: nil, hints: nil) else {{
    exit(1)
}}
let request = VNRecognizeTextRequest()
request.recognitionLevel = .accurate
request.usesLanguageCorrection = false
let handler = VNImageRequestHandler(cgImage: cgImage, options: [:])
try handler.perform([request])
let lines = (request.results ?? []).compactMap {{ $0.topCandidates(1).first?.string }}
print(lines.joined(separator: "\\n"))
'''
        res = subprocess.run(
            ["swift", "-e", swift_code],
            capture_output=True,
            text=True,
            timeout=12,
        )
        if res.returncode == 0 and res.stdout.strip():
            return res.stdout.strip()
    except Exception:
        return None
    finally:
        if tmp_path and os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except OSError:
                pass
    return None


def extract_nutrition_from_label(image_base64: str) -> Dict[str, Any]:
    """
    Extracts structured nutrition data from a packaged food Nutrition Facts image.
    Pipeline:
    1. Vision LLM (Ollama gemma3:4b if running) -> structured JSON
    2. macOS Apple Vision VNRecognizeTextRequest OCR -> FSSAI table regex parser
    3. Graceful diagnostic payload if neither engine is reachable
    """
    clean_b64 = (image_base64 or "").strip()
    if "base64," in clean_b64:
        clean_b64 = clean_b64.split("base64,", 1)[1]
    clean_b64 = re.sub(r"\s+", "", clean_b64)

    if not clean_b64:
        return {"status": "error", "message": "Empty image payload"}

    # 1. Try Vision LLM first for clean structured table extraction
    prompt = """You are an FSSAI food nutrition label OCR parser.
Read the Nutrition Facts table in this image carefully. Extract values for ONE serving (if listed) or per 100g.
Respond ONLY with valid JSON matching this schema:
{
  "product_name": "Detected brand & product name or empty string",
  "calories": 150,
  "protein": 4.2,
  "carbs": 18.5,
  "fats": 6.4,
  "fibre": 1.2,
  "serving_weight_g": 30,
  "is_per_100g": false
}
Do not include markdown or extra commentary."""

    try:
        req = urllib.request.Request(
            OLLAMA_URL,
            data=json.dumps({
                "model": VISION_MODEL,
                "prompt": prompt,
                "images": [clean_b64],
                "stream": False,
                "format": "json",
            }).encode("utf-8"),
            headers={"Content-Type": "application/json"},
        )
        with urllib.request.urlopen(req, timeout=18) as resp:
            resp_data = json.loads(resp.read().decode("utf-8"))
            raw = resp_data.get("response", "").strip()
            if "```" in raw:
                m = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", raw)
                if m:
                    raw = m.group(1)
            parsed = json.loads(raw)
            cal = int(round(float(parsed.get("calories") or 0)))
            p = round(float(parsed.get("protein") or 0), 1)
            c = round(float(parsed.get("carbs") or 0), 1)
            f = round(float(parsed.get("fats") or 0), 1)
            fb = round(float(parsed.get("fibre") or 0), 1)
            if cal > 0 or (p + c + f) > 0:
                if cal == 0:
                    cal = int(round(p * 4 + c * 4 + f * 9))
                return {
                    "status": "ok",
                    "engine": "vision_llm",
                    "product_name": (parsed.get("product_name") or "").strip(),
                    "calories": cal,
                    "protein": p,
                    "carbs": c,
                    "fats": f,
                    "fibre": fb,
                    "serving_weight_g": parsed.get("serving_weight_g"),
                    "is_per_100g": bool(parsed.get("is_per_100g")),
                }
    except Exception:
        pass

    # 2. Fallback: Apple Vision native OCR + FSSAI regex parser
    try:
        image_bytes = base64.b64decode(clean_b64)
        ocr_text = _try_apple_vision_ocr(image_bytes)
        if ocr_text:
            parsed = parse_nutrition_text(ocr_text)
            if parsed["calories"] > 0 or (parsed["protein"] + parsed["carbs"] + parsed["fats"]) > 0:
                return {
                    "status": "ok",
                    "engine": "apple_vision_ocr",
                    "product_name": "",
                    **parsed,
                }
    except Exception:
        pass

    return {
        "status": "unavailable",
        "message": "Could not auto-read label text from this photo. Try a sharper close-up of the Nutrition Facts box or enter manually.",
    }
