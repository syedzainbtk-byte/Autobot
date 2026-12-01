"""
AutoLead Hub demo server — static UI + free-tier AI chat API.

Providers (set AI_PROVIDER in .env):
  groq   — recommended free tier (console.groq.com, no card for many regions)
  ollama — local, free (ollama pull llama3.2)
  gemini — Google (may require billing on some Google Cloud projects)
"""

from __future__ import annotations

import json
import os
from pathlib import Path

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

ROOT = Path(__file__).resolve().parent
load_dotenv(ROOT / ".env")

GROQ_API_KEY = os.getenv("GROQ_API_KEY", "").strip()
GROQ_MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-20b")
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.0-flash")
OLLAMA_BASE = os.getenv("OLLAMA_BASE_URL", "http://127.0.0.1:11434").rstrip("/")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "llama3.2")


def ollama_up() -> bool:
    try:
        r = httpx.get(f"{OLLAMA_BASE}/api/tags", timeout=2.0)
        return r.status_code == 200
    except httpx.HTTPError:
        return False


def resolve_provider() -> str:
    forced = os.getenv("AI_PROVIDER", "").strip().lower()
    if forced == "groq" and not GROQ_API_KEY:
        forced = ""
    if forced in ("groq", "gemini", "ollama"):
        return forced
    if GROQ_API_KEY:
        return "groq"
    if GEMINI_API_KEY:
        return "gemini"
    if ollama_up():
        return "ollama"
    return "groq"


PROVIDER = resolve_provider()

app = FastAPI(title="AutoLead Hub Demo")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class ChatMessage(BaseModel):
    role: str
    text: str


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)
    history: list[ChatMessage] = Field(default_factory=list)
    inventory: list[dict] = Field(default_factory=list)


def system_prompt(inventory: list[dict]) -> str:
    stock = json.dumps(inventory, indent=2) if inventory else "[]"
    return f"""You are the WhatsApp/Facebook sales assistant for "Demo Motors", a car showroom in Pakistan.
Reply in the same language the customer uses (Urdu, Roman Urdu, or English). Keep answers short (2-5 sentences).

Rules:
- Only quote vehicles and prices from this inventory JSON (PKR). If not in stock, say so and suggest closest option.
- Do not invent bank names or exact EMI; suggest visiting showroom or using finance calculator for exact installment.
- If customer mentions price, final, documents, visit, finance, loan, or booking — end with tag [POTENTIAL_LEAD].
- One hero photo per car only; offer more photos after they show serious interest.
- Be professional and helpful like a senior sales coordinator.

Inventory:
{stock}
"""


def openai_messages(message: str, history: list[ChatMessage], inventory: list[dict]) -> list[dict]:
    messages = [{"role": "system", "content": system_prompt(inventory)}]
    for h in history[-12:]:
        role = "user" if h.role == "user" else "assistant"
        messages.append({"role": role, "content": h.text})
    messages.append({"role": "user", "content": message})
    return messages


def groq_reply(message: str, history: list[ChatMessage], inventory: list[dict]) -> str:
    r = httpx.post(
        "https://api.groq.com/openai/v1/chat/completions",
        headers={
            "Authorization": f"Bearer {GROQ_API_KEY}",
            "Content-Type": "application/json",
        },
        json={
            "model": GROQ_MODEL,
            "messages": openai_messages(message, history, inventory),
            "temperature": 0.4,
            "max_tokens": 512,
        },
        timeout=60.0,
    )
    if r.status_code != 200:
        raise RuntimeError(r.text[:500] or r.reason_phrase)
    data = r.json()
    return (data["choices"][0]["message"]["content"] or "").strip()


def ollama_reply(message: str, history: list[ChatMessage], inventory: list[dict]) -> str:
    messages = openai_messages(message, history, inventory)
    ollama_msgs = []
    for m in messages:
        if m["role"] == "system":
            continue
        ollama_msgs.append({"role": m["role"], "content": m["content"]})
    system = next(m["content"] for m in messages if m["role"] == "system")
    r = httpx.post(
        f"{OLLAMA_BASE}/api/chat",
        json={
            "model": OLLAMA_MODEL,
            "messages": [{"role": "system", "content": system}, *ollama_msgs],
            "stream": False,
            "options": {"temperature": 0.4},
        },
        timeout=120.0,
    )
    if r.status_code != 200:
        raise RuntimeError(r.text[:500] or r.reason_phrase)
    return (r.json().get("message", {}).get("content") or "").strip()


def gemini_reply(message: str, history: list[ChatMessage], inventory: list[dict]) -> str:
    import google.generativeai as genai

    genai.configure(api_key=GEMINI_API_KEY)
    model = genai.GenerativeModel(GEMINI_MODEL, system_instruction=system_prompt(inventory))
    chat_history = []
    for h in history[-12:]:
        role = "user" if h.role == "user" else "model"
        chat_history.append({"role": role, "parts": [h.text]})
    chat = model.start_chat(history=chat_history)
    response = chat.send_message(message)
    return (response.text or "").strip()


def ai_ready() -> bool:
    if GROQ_API_KEY:
        return True
    if GEMINI_API_KEY:
        return True
    if ollama_up():
        return True
    return False


def active_provider() -> str:
    """Provider used for the next chat request."""
    p = resolve_provider()
    if p == "groq" and not GROQ_API_KEY:
        if GEMINI_API_KEY:
            return "gemini"
        if ollama_up():
            return "ollama"
    if p == "gemini" and not GEMINI_API_KEY:
        if GROQ_API_KEY:
            return "groq"
    return p


def current_model() -> str | None:
    if not ai_ready():
        return None
    p = active_provider()
    if p == "groq":
        return GROQ_MODEL
    if p == "gemini":
        return GEMINI_MODEL
    if p == "ollama":
        return OLLAMA_MODEL
    return None


def generate_reply(message: str, history: list[ChatMessage], inventory: list[dict]) -> str:
    p = active_provider()
    if p == "groq":
        return groq_reply(message, history, inventory)
    if p == "gemini":
        return gemini_reply(message, history, inventory)
    if p == "ollama":
        return ollama_reply(message, history, inventory)
    raise HTTPException(status_code=503, detail=f"Unknown AI_PROVIDER: {p}")


def config_hint() -> str:
    if PROVIDER == "groq":
        return "Set GROQ_API_KEY in .env — free key: https://console.groq.com/keys"
    if PROVIDER == "gemini":
        return "Set GEMINI_API_KEY or switch AI_PROVIDER=groq if billing blocks Gemini."
    if PROVIDER == "ollama":
        return "Install Ollama, run: ollama pull llama3.2, then AI_PROVIDER=ollama"
    return "Set AI_PROVIDER=groq|gemini|ollama in .env"


@app.get("/api/health")
def health():
    ready = ai_ready()
    p = active_provider() if ready else resolve_provider()
    return {
        "ok": True,
        "ai_ready": ready,
        "provider": p,
        "model": current_model(),
        "hint": config_hint() if not ready else None,
        "note": (
            "Gemini may return 403 without billing — add GROQ_API_KEY and AI_PROVIDER=groq"
            if p == "gemini" and GEMINI_API_KEY and not GROQ_API_KEY
            else None
        ),
    }


@app.post("/api/chat")
def chat(req: ChatRequest):
    if not ai_ready():
        raise HTTPException(status_code=503, detail=config_hint())
    try:
        reply = generate_reply(req.message, req.history, req.inventory)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    return {"reply": reply, "provider": active_provider(), "model": current_model()}


@app.get("/chatbot")
def chatbot_page():
    return FileResponse(ROOT / "chatbot.html")


app.mount("/", StaticFiles(directory=ROOT, html=True), name="static")


if __name__ == "__main__":
    import uvicorn

    print("AutoLead Hub demo: http://127.0.0.1:8765")
    print("Live AI chatbot:  http://127.0.0.1:8765/chatbot.html")
    print(f"AI_PROVIDER={PROVIDER}  ready={ai_ready()}  model={current_model()}")
    if not ai_ready():
        print(config_hint())
    uvicorn.run(app, host="127.0.0.1", port=8765, log_level="info")