from fastapi import FastAPI, HTTPException, Header
from pydantic import BaseModel, Field
from transformers import M2M100ForConditionalGeneration, M2M100Tokenizer
import torch
import os
import hmac
import threading

MODEL_ID = os.getenv("M2M100_MODEL", "facebook/m2m100_418M")
DEVICE = "cuda" if torch.cuda.is_available() else "cpu"
app = FastAPI(title="PANORAMA M2M100 translation engine", version="1.0.0")
tokenizer = None
model = None
translation_lock = threading.Lock()

class TranslationRequest(BaseModel):
    texts: list[str] = Field(min_length=1, max_length=2)
    source_language: str = Field(min_length=2, max_length=2)
    target_language: str = "es"

@app.on_event("startup")
def load_model():
    global tokenizer, model
    tokenizer = M2M100Tokenizer.from_pretrained(MODEL_ID)
    model = M2M100ForConditionalGeneration.from_pretrained(MODEL_ID)
    model.to(DEVICE)
    model.eval()

@app.get("/health")
def health():
    return {"status": "ok" if model is not None else "loading", "engine": "M2M100", "device": DEVICE, "model": MODEL_ID}

@app.post("/translate")
def translate(request: TranslationRequest, authorization: str | None = Header(default=None)):
    expected = os.getenv("PANORAMA_TRANSLATION_TOKEN", "")
    if not expected or not hmac.compare_digest(authorization or "", f"Bearer {expected}"):
        raise HTTPException(status_code=401, detail="Unauthorized")
    if model is None or tokenizer is None:
        raise HTTPException(status_code=503, detail="Model is loading")
    if request.target_language != "es":
        raise HTTPException(status_code=400, detail="Only Spanish target is enabled")
    try:
        with translation_lock, torch.inference_mode():
            tokenizer.src_lang = request.source_language
            encoded = tokenizer(request.texts, return_tensors="pt", padding=True, truncation=True, max_length=512).to(DEVICE)
            generated = model.generate(**encoded, forced_bos_token_id=tokenizer.get_lang_id("es"), max_new_tokens=512, num_beams=3)
            outputs = tokenizer.batch_decode(generated, skip_special_tokens=True)
        if len(outputs) != len(request.texts) or any(not text.strip() for text in outputs):
            raise ValueError("Incomplete translation")
        return {"translations": outputs}
    except Exception as exc:
        raise HTTPException(status_code=500, detail="M2M100 translation failed") from exc
