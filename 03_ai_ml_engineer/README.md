# AI/ML Engineer — жұмыс көлемі
- `ai_service/main.py` — FastAPI, `/chat` эндпоинті: кейіпкер (persona) + тарихи дерекқордан іздеу (RAG-lite).
- `ANTHROPIC_API_KEY` орнатсаң, LLM жауап жазады; жоқ болса, офлайн шаблон жауап береді (демо ешқашан құламайды).
## Келесі қадамдар (сайысқа дейін)
1. Дерекқорды 8-ден 30+ орынға көбейту (тарих пәні мұғалімімен тексерту!).
2. TF-IDF орнына embedding іздеу (sentence-transformers / pgvector).
3. Дауыс: Web Speech API (қазір фронтта), кейін Kazakh TTS.
4. Сапа: 50 сұрақтан тұратын тест жиынтығы, "білмеймін" дұрыс айтыла ма — тексеру.
## Іске қосу
`cd ai_service && pip install -r requirements.txt && uvicorn main:app --port 8001 --reload`
