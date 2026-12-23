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

- collector.mjs handles subprocess boundaries; the dashboard never invokes shell commands.
- model.mjs normalizes and validates only numerical aggregate data (including model and tier breakdowns), and chooses the latest snapshot per device UUID. Stable schema for historical usage.
- sync.mjs uses the system's Git credentials to manage a dedicated data repository and never runs repository files.
- server.mjs exposes loopback-only state/scan/import/sync/settings/stop endpoints. Random origin/host + request token guard mutating requests; no external HTTP access.
- public/ uses simple HTML/CSS/JS without framework dependencies. It is a replaceable view layer. The app does not need to be an Electron application; later a Tauri window can host the local interface if installed desktop UX is desired.

## Next: Pixel workspace

The usage ledger and the future agent presence system are different data streams:
- Ledger: persisted aggregate date/model/device metrics sourced from ccusage. Git sync is appropriate for eventually consistent historical records.
- Live presence: separate Agent provider adapters (such as supported Codex CLI task events, local session watchers, explicit lifecycle events), with stable worker identity and timestamps. Do not infer running/idle from a weekly usage report. Use verified events to render walk/sit/type/review states.
- Extend the local server with a local event stream (SSE or WebSocket), retaining the usage report API. A pixel renderer (Canvas/WebGL) subscribes to the presence layer and queries ledger metrics separately.
- Cross-device live presence, if later required, needs a separate realtime channel with explicit authentication. GitHub is **not** a real-time event bus.
- Maintain device IDs distinct from worker/session IDs. Future session-level dedup requires matching identifiers and event IDs with careful handling of continuation/resume; never present direct device sums as deduplicated.

Suggested phases:
1. IamBoss v0.1 — usage ledger + sync (this package)
2. v0.2 — real-time local worker status, task lifecycle and provider abstraction
3. v0.3 — original pixel-art workspace, room layout and live worker avatars
4. v0.4 — realtime cross-device presence, task orchestration and optional desktop packaging

The pixel office and realtime worker visualisation are intentionally not included in v0.1.
