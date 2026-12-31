# Etymonix · English Root Kill

Drill English word roots with **bombard sessions** and **AI grading**.

## Layout

```text
frontend/   React + Vite + TypeScript
backend/    FastAPI + PostgreSQL + JWT
ios/        SwiftUI iPhone / iPad app (same /api)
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

### iOS

```bash
cd ios/Etymonix
xcodegen generate   # once / after project.yml changes
open Etymonix.xcodeproj
```

Default API: `http://47.98.156.56/api` (override in Settings for local backend). Details in [`ios/README.md`](ios/README.md).

### 词库草稿 → JSON / DB

**韦小绿（词根）** — 手写稿在 `docs/resources/UniteN.txt`。脚本**只生成 JSON**（不写库）：

```bash
cd backend && source .venv/bin/activate
python scripts/import_units_from_txt.py --dry-run   # 只解析
python scripts/import_units_from_txt.py             # 写出 JSON
```

**雅思核心词库** — 源文件只在 `docs/resources/汇总.docx`（不进 `backend/`）。本地解析 / 写库：

```bash
cd backend && source .venv/bin/activate
python scripts/import_ielts_from_docx.py --dry-run  # 只解析
python scripts/import_ielts_from_docx.py            # JSON + 本地 DB
```

本机有 `docs/resources/汇总.docx` 时，后端启动（lifespan）/ 前端 `yarn predev` 会自动刷新雅思词库；服务器镜像里没有 docs，启动只做「空库补种」JSON。

| 路径 | 说明 |
|------|------|
| `docs/resources/UniteN.txt` | 韦小绿手写草稿 |
| `docs/resources/汇总.docx` | 雅思核心词库源文档（唯一 docx 源） |
| `docs/unit-json/uniteN.json` | 韦小绿生成的 JSON |
| `backend/app/seed/uniteN.json` | 韦小绿 seed（随代码 deploy） |
| `backend/app/seed/ielts/unitN.json` | 雅思 seed JSON（随代码 deploy；不含 docx） |

**远程更新雅思词库**（与发版解耦；前端通过 `/api/units` 读库，无需 rebuild web）：

```bash
./deploy/sync-ielts-data.sh           # docs → 远程 DB
./deploy/sync-ielts-data.sh --dry-run # 只本机解析写 seed JSON
```

代码发版默认**不再** force-reseed。紧急从 seed JSON 重种：`UNIT_SEED=1 ./deploy/sync-to-server.sh api`。

### Deploy (Aliyun)

**当前（推荐）**：本机一键同步源码（自动排除 `node_modules` / `.venv` / `dist`），服务器 Docker 再 build：

```bash
# 改完后端（含 Phase 2 API）
./deploy/sync-to-server.sh api

# 改完前端
./deploy/sync-to-server.sh web

# 前后端都改（不同步词库数据）
./deploy/sync-to-server.sh all

# 改了 docs/resources/汇总.docx 后单独刷远程词库
./deploy/sync-ielts-data.sh
```

首次或只同步不重建：`./deploy/sync-to-server.sh sync`，再 SSH 到服务器 `docker compose up -d --build`。

服务器目录 `/opt/etymonix`，`.env` 不会被覆盖。

**目标（ACR 域名恢复后）**：本地 `./deploy/build-push.sh` 或 GitHub Actions 推镜像 → 服务器 `docker compose pull && up -d`。仓库与脚本已就绪（`etymonix/etymonix-api`、`etymonix/etymonix-web`）。

- Site: `http://<公网IP>/`（实验站，不绑业务域名）
- API via Nginx: `/api/...`
- Swagger: `http://<公网IP>/docs`（Etymonix + Isshin Car）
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
| POST | `/api/rounds` | Start a study round (`mode`: `full` / `strike`, plus `tz_offset_minutes`) |
| GET | `/api/rounds` | List logged rounds (full runs and strike clears) |
| PATCH | `/api/rounds/{id}` | End round + scores; full runs add misses to the monthly pool |
| GET | `/api/rounds/{id}/answers` | Answers in a round (ordered by `round_no`) |
| POST | `/api/answers` | Persist one answer; a correct strike answer removes that word from the pool |
| GET | `/api/stats/summary` | Accuracy / recent rounds (full practice only) |
| GET | `/api/stats/wrong-pool` | Current-month wrong-word pool for a unit (`unit_id`, `tz_offset_minutes`) |
| GET | `/api/stats/month-summary` | Month recap (`tz_offset_minutes`; optional `month_key`, default last month) |
| GET | `/api/stats/months` | Months that have full or strike records (`tz_offset_minutes`) |
| GET | `/api/units` | Curriculum units 1–30 with unlock flags |
| GET | `/api/units/{id}` | Unit roots + words (404 if empty/unpublished) |
| GET | `/api/word-notes` | Current user's personal word notes (not used for judging) |
| PUT | `/api/word-notes` | Upsert a personal note (`word` + `explanation`; empty clears) |
