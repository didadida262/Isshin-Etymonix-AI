# Etymonix · English Root Zhan

Drill English word roots with **bombard sessions** and **AI grading**.

## Layout

```text
frontend/   React + Vite + TypeScript
backend/    FastAPI + PostgreSQL + JWT
deploy/     Docker Compose (Aliyun / local)
docs/       Local notes (gitignored)
```

## Quick start

### Backend

```bash
cd backend
python3.12 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Start Postgres (local compose or Aliyun), then:
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
yarn install
yarn dev
```

Open http://localhost:5173 — Vite proxies `/api` to `http://127.0.0.1:8000`.

### Deploy (Aliyun)

```bash
cd deploy
cp .env.example .env   # set SECRET_KEY / POSTGRES_PASSWORD
docker compose up -d --build
```

Project path on server: `/opt/etymonix` (`backend` + `deploy`).

## Auth API (Phase 1)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/health` | Health check |
| POST | `/api/auth/register` | Register |
| POST | `/api/auth/login` | Login |
| POST | `/api/auth/refresh` | Refresh tokens |
| POST | `/api/auth/logout` | Revoke refresh token |
| GET | `/api/me` | Current user (Bearer) |
