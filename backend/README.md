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
服务器公网：http://\<公网IP\>/docs

## Import unit drafts (txt → JSON)

Hand-written drafts: `docs/resources/UniteN.txt`. Script **only generates JSON** (no DB):

```bash
cd backend && source .venv/bin/activate
python scripts/import_units_from_txt.py --dry-run
python scripts/import_units_from_txt.py
```

Outputs:
- `docs/unit-json/uniteN.json`
- `backend/app/seed/uniteN.json` (synced to server; used for DB reseed)

Deploy code vs content:

```bash
./deploy/sync-to-server.sh all     # rebuild only (no docx reseed)
./deploy/sync-ielts-data.sh        # docs/resources/汇总.docx → remote DB
# UNIT_SEED=1 ./deploy/sync-to-server.sh api   # optional: force-reseed from seed JSON
```

## Aliyun

From `deploy/`:

```bash
docker compose up -d --build
```

See root README for layout.
