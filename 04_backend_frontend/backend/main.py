
@app.post("/chat")
async def chat(req: Request):
    body = await req.json()
    message = str(body.get("message", "")).strip()
    persona = body.get("persona", "jyrau")
    pid = body.get("place_id")

    if not message:
        raise HTTPException(400, "Сұрақ бос болмауы керек")

    place = next(
        (p for p in PLACES if p["id"] == pid),
        None
    )

    if place is None:
        q = message.lower()
        place = next(
            (p for p in PLACES
             if any(k.lower() in q for k in p.get("keys", []))),
            None
        )

    if any(x in message.lower() for x in ["сәлем", "салем", "привет"]):
        answer = "Сәлем! Мен Mura AI тарихи гидімін. Қандай тарихи орын туралы білгің келеді?"
    elif place:
        if any(x in message.lower() for x in ["аңыз", "легенд"]):
            answer = f"{place['name']}. {place.get('legend', place['desc'])}"
        else:
            answer = (
                f"{place['name']}. {place['era']}. "
                f"{place['desc']}"
            )
    else:
        answer = (
            "Мен Қазақстанның тарихи орындары туралы ақпарат бере аламын. "
            "Алтын адам, Отырар немесе Қожа Ахмет Ясауи кесенесі туралы сұрап көр."
        )

    return {"answer": answer}
