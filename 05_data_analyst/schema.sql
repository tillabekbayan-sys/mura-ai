-- Егер кейін PostgreSQL-ге көшсек
CREATE TABLE events (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,           -- place_open, chat, persona, ar_open, quiz_done, time_travel
  payload JSONB,
  ts TIMESTAMPTZ DEFAULT now()
);
-- Воронка
SELECT name, COUNT(*) FROM events GROUP BY name ORDER BY 2 DESC;
