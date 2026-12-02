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

**当前（推荐）**：服务器上有源码时直接构建（ACR 个人版 `crpi-…` 域名曾出现 NXDOMAIN，推镜像暂不可用时用这套）：

```bash
cd /opt/etymonix/deploy
cp .env.example .env   # 设置 SECRET_KEY / POSTGRES_PASSWORD / CORS_ORIGINS
docker compose up -d --build
```

**目标（ACR 域名恢复后）**：本地 `./deploy/build-push.sh` 或 GitHub Actions 推镜像 → 服务器 `docker compose pull && up -d`。仓库与脚本已就绪（`etymonix/etymonix-api`、`etymonix/etymonix-web`）。

- Site: `https://mileswang262.com` / `http://<公网IP>/`
- API via Nginx: `/api/...`
- API debug on server only: `http://127.0.0.1:8000`

## Auth API (Phase 1)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/health` | Health check |
| POST | `/api/auth/register` | Register |
| POST | `/api/auth/login` | Login |
| POST | `/api/auth/refresh` | Refresh tokens |
| POST | `/api/auth/logout` | Revoke refresh token |
| GET | `/api/me` | Current user (Bearer) |
