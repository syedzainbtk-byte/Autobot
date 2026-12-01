# AutoLead Hub — client demo (Phase 1)

Interactive prototype aligned with the showroom call requirements:

- Lead dashboard (potential vs casual, missed recovery)
- Chat automation (rules vs AI toggle)
- Light inventory (one image per car)
- Bank / finance calculator with “save as hot lead”
- Settings outlining Phase 1 vs Phase 2

## Run locally (with live AI chatbot)

```bash
cd "c:\Users\Administrator\Documents\Syed Zain Portfolio\Client Requirements\demo"
pip install -r requirements-demo.txt
copy .env.example .env
# Edit .env — Groq free key (recommended): https://console.groq.com/keys
# If Gemini shows 403 billing error, use AI_PROVIDER=groq instead of gemini
python server.py
```

| URL | Purpose |
|-----|---------|
| http://127.0.0.1:8765 | Full AutoLead Hub demo |
| http://127.0.0.1:8765/chatbot.html | WhatsApp-style **functional AI chat** |

Plain `python -m http.server` only serves static files — **no AI**.

## Present to client

1. **Dashboard** — funnel & insights  
2. **Leads** — click “Simulate new Facebook lead”  
3. **Chat automation** — try quick replies; toggle AI in Settings  
4. **Finance** — calculate then “Save as hot lead”

This is **UI + logic demo**, not production Meta/WhatsApp integration.