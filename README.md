# Etymonix · English Root Kill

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

### 词库草稿 → JSON / DB

**韦小绿（词根）** — 手写稿在 `docs/resources/UniteN.txt`。脚本**只生成 JSON**（不写库）：

```bash
cd backend && source .venv/bin/activate
python scripts/import_units_from_txt.py --dry-run   # 只解析
python scripts/import_units_from_txt.py             # 写出 JSON
```

**雅思核心词库** — 从 `docs/resources/汇总.docx`（Chapter 切分）解析并分批写入 DB：

```bash
cd backend && source .venv/bin/activate
python scripts/import_ielts_from_docx.py --dry-run  # 只解析
python scripts/import_ielts_from_docx.py            # JSON + 写库
```

后端启动（lifespan）与前端 `yarn dev`（`predev`）都会自动跑一遍雅思导入。

| 路径 | 说明 |
|------|------|
| `docs/resources/UniteN.txt` | 韦小绿手写草稿 |
| `docs/resources/汇总.docx` | 雅思核心词库源文档 |
| `docs/unit-json/uniteN.json` | 韦小绿生成的 JSON |
| `backend/app/seed/uniteN.json` | 韦小绿 seed（随 deploy） |
| `backend/app/seed/ielts/unitN.json` | 雅思 seed（随 deploy） |

部署时 `./deploy/sync-to-server.sh api` / `all` 会在服务器上按 seed **force-reseed** 两套词库；跳过：`SKIP_UNIT_SEED=1 ./deploy/sync-to-server.sh all`。

### Deploy (Aliyun)

**当前（推荐）**：本机一键同步源码（自动排除 `node_modules` / `.venv` / `dist`），服务器 Docker 再 build：

```bash
# 改完后端（含 Phase 2 API）
./deploy/sync-to-server.sh api

# 改完前端
./deploy/sync-to-server.sh web

# 前后端都改
./deploy/sync-to-server.sh all
```

首次或只同步不重建：`./deploy/sync-to-server.sh sync`，再 SSH 到服务器 `docker compose up -d --build`。

服务器目录 `/opt/etymonix`，`.env` 不会被覆盖。

**目标（ACR 域名恢复后）**：本地 `./deploy/build-push.sh` 或 GitHub Actions 推镜像 → 服务器 `docker compose pull && up -d`。仓库与脚本已就绪（`etymonix/etymonix-api`、`etymonix/etymonix-web`）。

- Site: `http://<公网IP>/`（实验站，不绑业务域名）
- API via Nginx: `/api/...`
- API debug on server only: `http://127.0.0.1:8000`

## API surface

### Auth (Phase 1)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/health` | Health check |
| POST | `/api/auth/register` | Register |
| POST | `/api/auth/login` | Login |
| POST | `/api/auth/refresh` | Refresh tokens |
| POST | `/api/auth/logout` | Revoke refresh token |
| GET | `/api/me` | Current user (Bearer) |

### LLM + study (Phase 2)

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/test` | LLM connectivity (BYOK) |
| POST | `/api/chat` | Non-streaming chat |
| POST | `/api/chat/stream` | SSE chat |
| POST | `/api/judge` | Sync grading |
| POST | `/api/judge/stream` | SSE grading |
| GET | `/api/models` | Proxy upstream model list |
| POST | `/api/rounds` | Start a study round |
| GET | `/api/rounds` | List rounds for current user (`limit`/`offset`) |
| PATCH | `/api/rounds/{id}` | End round + scores |
| GET | `/api/rounds/{id}/answers` | Answers in a round (ordered by `round_no`) |
| POST | `/api/answers` | Persist one answer (`round_id` + word/root/explanation/verdict/feedback) |
| GET | `/api/stats/summary` | Accuracy / recent rounds |
| GET | `/api/units` | Curriculum units 1–30 with unlock flags |
| GET | `/api/units/{id}` | Unit roots + words (404 if empty/unpublished) |
