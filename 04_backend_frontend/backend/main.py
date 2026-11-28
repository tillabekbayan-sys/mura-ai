import json, time, pathlib
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

ROOT = pathlib.Path(__file__).parent
PLACES = json.loads((ROOT / "data/places.json").read_text(encoding="utf-8"))
EVENTS = ROOT / "data/events.jsonl"

app = FastAPI(title="Mura AI API")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

@app.get("/api/places")
def places(year: int | None = None):
    return [p for p in PLACES if year is None or p["from"] <= year]

@app.get("/api/places/{pid}")
def place(pid: str):
    for p in PLACES:
        if p["id"] == pid:
            return p
    raise HTTPException(404, "Орын табылмады")

@app.post("/api/events")
async def events(req: Request):
    body = await req.json()
    body["ts"] = int(time.time())
    with EVENTS.open("a", encoding="utf-8") as f:
        f.write(json.dumps(body, ensure_ascii=False) + "\n")
    return {"ok": True}

app.mount("/", StaticFiles(directory=ROOT.parent / "frontend", html=True), name="web")

