# IamBoss Architecture

## v0.1 · Local-first foundation

```
Codex local logs
     │
     └─ ccusage CLI (read-only, offline pricing)
             │ daily JSON
       src/collector.mjs
             │ normalized report
       src/model.mjs ── own device snapshot (schema: 1)
             │
       src/server.mjs ─── src/sync.mjs ── dedicated private Git repo
             │                                 │
       Local HTTP interface             per-device snapshots
             │                                 │
       public/ dashboard   ◄───── merged local/peer snapshots
```

- collector.mjs uses the pinned native ccusage binary from the portable runtime or local npm dependencies. An older checkout without a local install can use the npm cache. Only an explicit fallback preference allows npx downloads. Collection requests offline pricing and disables telemetry.
- model.mjs normalizes and validates only numerical aggregate data (including model and tier breakdowns), and chooses the latest snapshot per device UUID. Stable schema for historical usage.
- pricing.mjs rebuilds row costs from aggregate token counts using a versioned offline rate card. Schema 1 keeps the original ccusage estimate in ccusageUSD. Long-context premiums are calculated before speed premiums. Repricing from tokens on load, import and sync is idempotent.
- context.mjs reconciles individual request counters against each day, model and tier before attaching long-context aggregate counts. Modern token_usage_record events take precedence over legacy token_count records per file. No request identifiers, prompts, paths or raw log records enter the pricing snapshot. Missing or mismatched context details fall back to short rates with an estimate flag.
- sync.mjs uses the system's Git credentials to manage a dedicated data repository and never runs repository files.
- server.mjs serves a fixed asset list and local state, presence, scan, import, sync, settings, display and stop endpoints. It binds to a random loopback port. API requests require a startup token. Writes also require a matching origin.
- public/ uses simple HTML/CSS/JS without framework dependencies. It is a replaceable view layer. The app does not need to be an Electron application; later a Tauri window can host the local interface if installed desktop UX is desired.

## Pixel workspace

The overview and studio pages share a Canvas 2D renderer and a single scene clock. Each worker has a separate state machine. Static room layers are cached while sprites and transient effects are composed in depth order. See [STUDIO.md](STUDIO.md) for the event contract, demonstration mode and file inventory.

Display preferences live in `data/display.json`. The server validates language and theme before emitting the page. The browser translates UI labels with `public/i18n.js` and switches the scene and chart palette without restarting the studio. Session text and device names stay unchanged.

The usage ledger and local presence use separate data streams.

- `src/desktop.mjs` optionally queries `sqlite/codex.db` using read-only Node SQLite in a worker (Node 22.12+). A recent ChatGPT active-turn observation or background status 3 is a hint. These desktop internals can change. Missing data falls back to rollout detection.
- On Windows with the default home, `src/sidebar.ps1` checks ChatGPT sidebar working badges via UI Automation on demand. It quits after 15 seconds without polling. Sidebar titles are deduplicated in memory against the active records. The UI displays queue overflow and suppresses deep links and elapsed times for desktop-only signals. This data never enters the worktime or usage collectors.
- Ledger: persisted aggregate date/model/device metrics sourced from ccusage. Git sync is appropriate for eventually consistent historical records.
- src/presence.mjs reads local rollout lifecycle events and the title index. It keeps three assignments in memory, preserving active seats and filling vacancies in turn start order. The token-protected GET /api/presence response is never saved to the ledger.
- public/studio/presence.js polls every two seconds while visible. It passes assignments to the employee state machine, renders previews as plain text and opens a fixed codex://threads/ URL with the rollout UUID on user interaction. The typing animation represents an active turn.
- src/worktime.mjs scans sessions and archived_sessions on demand and caches only in memory. It tracks file offsets at complete line boundaries, reloads replaced logs and deduplicates turn IDs. The token-protected GET /api/worktime returns per-turn timings and titles. A separate preview query returns a short user excerpt only when expanding a row. The studio tab polls every five seconds while visible outside Demo only. The ledger stays separate. Optional sync writes only completed and interrupted task timings, status, hashed identifiers and device metadata to iamboss-hours/. Raw identifiers, titles and prompts stay local. The UI clips task intervals to Beijing calendar boundaries.
- Cross-device live presence, if later required, needs a separate realtime channel with explicit authentication. GitHub is **not** a real-time event bus.
- Maintain device IDs distinct from worker/session IDs. Future session-level dedup requires matching identifiers and event IDs with careful handling of continuation/resume; never present direct device sums as deduplicated.

## Portable builds

`tools/portable.py` assembles a separate Windows or macOS ZIP per architecture. It selects files explicitly, verifies official runtime archives against pinned digests, checks native ccusage tarballs against `package-lock.json` and includes the upstream licenses. Neither npm nor Git is bundled. Git is required only for optional sync. `tools/verify_portable.py` checks the release file lists, hashes and executable bits and tests the matching host build with synthetic Codex logs.
