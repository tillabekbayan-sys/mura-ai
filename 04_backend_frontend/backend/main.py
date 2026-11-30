import json, os, re, time, pathlib
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

ROOT = pathlib.Path(__file__).resolve().parent
REPO = ROOT.parents[1]
WEB = next((p for p in [ROOT.parent / "frontend", REPO / "docs", REPO] if (p / "index.html").exists()), None)

def load_places():
    f = ROOT / "data/places.json"
    if f.exists():
        return json.loads(f.read_text(encoding="utf-8"))
    if WEB and (WEB / "places.js").exists():
        t = (WEB / "places.js").read_text(encoding="utf-8")
        return json.loads(t[t.index("["): t.rindex("]") + 1])
    return []

PLACES = load_places()
PERSONAS = {
    "jyrau": {"name": "Жырау Ата", "lead": "Балам, тыңда. ", "style": "Көнеше, дана жырау, жыр ырғағымен сөйлейді."},
    "batyr": {"name": "Батыр Дала", "lead": "Қысқа айтам. ", "style": "Қысқа, батыл, ерлік туралы сөйлейді."},
    "ana": {"name": "Ана Ұлы Дала", "lead": "Қарағым, тыңда. ", "style": "Жылы, ертегі айтатын ана."},
}

app = FastAPI(title="Mura AI")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


class Ask(BaseModel):
    message: str
    persona: str = "jyrau"
    place_id: str | None = None


def retrieve(q, pid=None):
    if pid:
        for p in PLACES:
            if p["id"] == pid:
                return p
    ql, best, score = q.lower(), None, 0
    for p in PLACES:
        s = sum(1 for k in p["keys"] if k in ql)
        if s > score:
            best, score = p, s
    return best


def template_answer(q, p, persona):
    lead = PERSONAS.get(persona, PERSONAS["jyrau"])["lead"]
    if not p:
        return "Мен мына орындарды білемін: " + ", ".join(x["name"] for x in PLACES[:4]) + ". Қайсысын айтайын?"
    ql = q.lower()
    if re.search(r"аңыз|легенд|ертегі", ql):
        return lead + p["legend"]
    return lead + f"{p['name']} ({p['era']}). {p['desc']}"


@app.post("/chat")
def chat(a: Ask):
    persona = a.persona if a.persona in PERSONAS else "jyrau"
    p = retrieve(a.message, a.place_id)
    key = os.getenv("ANTHROPIC_API_KEY")
    if key and p:
        try:
            import anthropic
            client = anthropic.Anthropic(api_key=key)
            system = (f"Сен {PERSONAS[persona]['name']} кейіпкерісің. {PERSONAS[persona]['style']} "
                      "Тек берілген дерекке сүйен, білмесең 'білмеймін' де. Қазақша, 4 сөйлемнен аспа.\n"
                      f"ДЕРЕК: {json.dumps(p, ensure_ascii=False)}")
            r = client.messages.create(model=os.getenv("MODEL", "claude-sonnet-5-5"), max_tokens=400,
                                       system=system, messages=[{"role": "user", "content": a.message}])
            return {"answer": r.content[0].text, "place_id": p["id"]}
        except Exception as e:
            print("LLM error:", e)
    return {"answer": template_answer(a.message, p, persona), "place_id": p["id"] if p else None}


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
    try:
        body = await req.json()
        body["ts"] = int(time.time())
        (ROOT / "data").mkdir(exist_ok=True)
        with (ROOT / "data/events.jsonl").open("a", encoding="utf-8") as f:
            f.write(json.dumps(body, ensure_ascii=False) + "\n")
    except Exception:
        pass
    return {"ok": True}


@app.get("/health")
def health():
    return {"ok": True, "places": len(PLACES), "web": str(WEB)}


if WEB:
    app.mount("/", StaticFiles(directory=WEB, html=True), name="web")
