# Etymonix API

FastAPI + PostgreSQL + JWT auth.

## Local (against Docker Postgres on the server or local compose)

```bash
cd ../deploy
docker compose -f docker-compose.dev.yml up -d   # optional local Postgres

cd ../backend
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
alembic upgrade head
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Swagger: http://127.0.0.1:8000/docs

## Aliyun

From `deploy/`:

```bash
docker compose up -d --build
```

See root README for layout.
