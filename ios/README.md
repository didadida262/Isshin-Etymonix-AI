# Etymonix iOS

SwiftUI client for the same FastAPI backend as `frontend/`.

## Open in Xcode

```bash
cd ios/Etymonix
xcodegen generate
open Etymonix.xcodeproj
```

Select an iPhone or iPad simulator (iOS 17+) and Run. The app target supports both device families.

## API base URL

| Runtime | Default |
|---------|---------|
| All (simulator / device) | `http://47.98.156.56/api` |

Optional override in **Settings → Server** (e.g. `http://127.0.0.1:8000/api` when local FastAPI is running). Stale localhost overrides are cleared automatically if you are not intentionally using them.

- Local backend: `uvicorn app.main:app --reload --host 0.0.0.0 --port 8000`
- Physical device → LAN IP works only if backend listens on `0.0.0.0` (not just localhost).

Start backend from repo root:

```bash
cd backend && source .venv/bin/activate
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

## Layout

```text
ios/
  README.md
  Etymonix/
    project.yml          # xcodegen
    Etymonix.xcodeproj   # generated
    Etymonix/
      App/               # entry, stores, shell
      Core/              # networking + keychain
      Features/          # Auth, Home, Units, Bombard, Chat, Settings, StudyLog
      Shared/            # theme, i18n, chrome
      Resources/         # assets
```

## Feature parity

Auth (JWT + refresh), home libraries, unit grids + month-complete, bombard (sprint/full, timer, judge SSE), personal word notes on flipped cards, persistent judge chat, study log + wrong-word export, LLM settings + connection test, zh/en.
