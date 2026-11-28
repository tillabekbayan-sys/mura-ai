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
"""AI гид сервисі: RAG-lite (кілт сөз бойынша іздеу) + персонаждар.
ANTHROPIC_API_KEY болса — Claude жауап жазады, болмаса — білім базасынан жауап береді."""
import json, os, pathlib, re
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

PLACES_PATH = pathlib.Path(os.getenv("PLACES_PATH",
    pathlib.Path(__file__).parents[2] / "04_backend_frontend/backend/data/places.json"))
PLACES = json.loads(PLACES_PATH.read_text(encoding="utf-8"))

PERSONAS = {
    "jyrau":  {"name": "Жырау Ата", "style": "Көнеше, терең, жыр ырғағымен сөйлейтін дана жырау. Сөзін 'Балам,' деп бастайды."},
    "batyr":  {"name": "Батыр Дала", "style": "Қысқа, батыл, оқиғаны шайқас пен ерлік арқылы баяндайтын батыр."},
    "ana":    {"name": "Ана Ұлы Дала", "style": "Жылы, ертегі айтатын ана ырғағымен, балаларға да түсінікті."},
}

class Ask(BaseModel):
    message: str
    persona: str = "jyrau"
    place_id: str | None = None

app = FastAPI(title="Mura AI guide")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

def tokens(s): return set(re.findall(r"[\w]+", s.lower()))

def retrieve(q, place_id=None):
    if place_id:
        for p in PLACES:
            if p["id"] == place_id: return p
    qt, best, score = tokens(q), None, 0
    for p in PLACES:
        s = sum(2 for k in p["keys"] if k in q.lower()) + len(qt & tokens(p["desc"] + p["name"]))
        if s > score: best, score = p, s
    return best

def template_answer(q, p, persona):
    if not p:
        names = ", ".join(x["name"] for x in PLACES[:4])
        return f"Қай орын туралы білгің келеді? Мысалы: {names}."
    wants_legend = any(w in q.lower() for w in ["аңыз", "легенд", "ертегі", "аңыз айт"])
    body = p["legend"] if wants_legend else p["desc"]
    lead = {"jyrau": "Балам, тыңда: ", "batyr": "Қысқа айтам: ", "ana": "Қарағым, ертегідей тыңда: "}[persona]
    return f"{lead}{p['name']} ({p['era']}). {body}"

@app.post("/chat")
def chat(a: Ask):
    p = retrieve(a.message, a.place_id)
    key = os.getenv("ANTHROPIC_API_KEY")
    if key:
        try:
            import anthropic
            client = anthropic.Anthropic(api_key=key)
            ctx = json.dumps(p, ensure_ascii=False) if p else "Дерек жоқ"
            sys = (f"Сен {PERSONAS[a.persona]['name']} кейіпкерісің. {PERSONAS[a.persona]['style']} "
                   "Тек берілген дерекке сүйен, білмесең 'білмеймін' де. Қазақша, 4 сөйлемнен аспа.\n"
                   f"ДЕРЕК: {ctx}")
            r = client.messages.create(model=os.getenv("MODEL", "claude-sonnet-5-5"), max_tokens=400,
                                       system=sys, messages=[{"role": "user", "content": a.message}])
            return {"answer": r.content[0].text, "place_id": p["id"] if p else None}
        except Exception as e:
            print("LLM error:", e)
    return {"answer": template_answer(a.message, p, a.persona), "place_id": p["id"] if p else None}

@app.get("/health")
def health(): return {"ok": True, "places": len(PLACES)}
