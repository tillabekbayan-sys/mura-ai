"""Backend жазған events.jsonl файлын оқып KPI және воронка есептейді.
Деректер жоқ болса — demo деректі өзі жасайды (диаграмма жасауды сынау үшін)."""
import json, pathlib, random, collections

SRC = pathlib.Path(__file__).parents[1] / "04_backend_frontend/backend/data/events.jsonl"

def load():
    if SRC.exists() and SRC.stat().st_size:
        return [json.loads(l) for l in SRC.read_text(encoding="utf-8").splitlines() if l.strip()]
    print("events.jsonl жоқ — DEMO деректер қолданылды\n")
    names = ["place_open"] * 60 + ["chat"] * 35 + ["persona"] * 18 + ["ar_open"] * 14 + ["time_travel"] * 40 + ["quiz_done"] * 9
    return [{"name": random.choice(names), "k": random.choice(["jyrau", "batyr", "ana"]), "id": random.choice(["yasawi", "issyk", "tamgaly", "otrar"])} for _ in range(200)]

ev = load()
cnt = collections.Counter(e["name"] for e in ev)
total = len(ev)
print("Оқиға саны:", total)
for k, v in cnt.most_common(): print(f"  {k:12} {v:4}  {'#' * (v * 40 // max(cnt.values()))}")

print("\nКейіпкер танымалдығы:")
per = collections.Counter(e.get("k") for e in ev if e["name"] == "persona")
for k, v in per.most_common(): print(f"  {k:8} {v}")

print("\nТоп-орындар:")
pl = collections.Counter(e.get("id") for e in ev if e["name"] == "place_open")
for k, v in pl.most_common(5): print(f"  {k:10} {v}")

opens = cnt["place_open"] or 1
print("\nKPI:")
print(f"  Чат / орын ашу: {cnt['chat'] / opens:.0%}")
print(f"  AR / орын ашу : {cnt['ar_open'] / opens:.0%}")
print(f"  Квиз аяқтау   : {cnt['quiz_done']} рет")
