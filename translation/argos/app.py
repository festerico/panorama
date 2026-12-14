from fastapi import FastAPI, HTTPException, Header
from pydantic import BaseModel, Field
import argostranslate.translate
import hmac
import os
import threading

app = FastAPI(title="PANORAMA Argos translation engine", version="1.0.0")
translation_lock = threading.Lock()

class TranslationRequest(BaseModel):
    texts: list[str] = Field(min_length=1, max_length=2)
    source_language: str = Field(min_length=2, max_length=2)
    target_language: str = "es"

@app.get("/health")
def health():
    installed = argostranslate.translate.get_installed_languages()
    pairs = []
    for source in installed:
        for target in source.translations:
            pairs.append(f"{source.code}-{target.to_lang.code}")
    return {"status": "ok", "engine": "Argos Translate", "pairs": pairs}

@app.post("/translate")
def translate(request: TranslationRequest, authorization: str | None = Header(default=None)):
    expected = os.getenv("PANORAMA_TRANSLATION_TOKEN", "")
    if not expected or not hmac.compare_digest(authorization or "", f"Bearer {expected}"):
        raise HTTPException(status_code=401, detail="Unauthorized")
    if request.target_language != "es":
        raise HTTPException(status_code=400, detail="Only Spanish target is enabled")
    languages = argostranslate.translate.get_installed_languages()
    source = next((lang for lang in languages if lang.code == request.source_language), None)
    target = next((lang for lang in languages if lang.code == "es"), None)
    if not source or not target:
        raise HTTPException(status_code=422, detail="Language pair unavailable")
    try:
        translator = source.get_translation(target)
        if translator is None:
            raise HTTPException(status_code=422, detail="Language pair unavailable")
        with translation_lock:
            outputs = [translator.translate(text) for text in request.texts]
        return {"translations": outputs}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail="Argos translation failed") from exc
