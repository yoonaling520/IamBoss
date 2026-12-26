<div align="center">

<img src="public/assets/brand/house.png" width="220" alt="IamBoss pixel house">

# IamBoss

**A pixel studio for your Codex sessions and a local ledger for your tokens.**

Windows · macOS　 /　 English · 中文　 /　 Light · Dark

[Quick start](#quick-start)　·　[Pixel Studio](#pixel-studio)　·　[Sync](#sync-across-devices)　·　[Privacy](#privacy)　·　[简体中文](README.md)

<img src="docs/images/studio.gif" width="100%" alt="An assistant runs in with a stack of papers. The team gets to work, wraps up and takes a break.">

</div>

Track daily usage across your computers and see which Codex sessions are still running. Three animated coworkers share a window overlooking the city. Hover to preview a task, or double-click to return to the conversation.

> The screenshots and animation come from the running app. Usage figures, device names and conversations are fictional.

## Let your agent set it up

**Send this message to an agent that can run commands on your computer.** It can pick a build, install it and verify the dashboard for you.

```text
Install and start IamBoss on this computer from https://github.com/yoonaling520/IamBoss
Read AGENTS.md in the repository root first. Detect my OS and CPU and prefer a verified
portable release. If none matches, install from source. Run --setup for the initial local
scan, verify the dashboard and give me its URL, the scan result and restart/quit steps.
Preserve existing data and settings. Keep it local. Do not enable GitHub sync or upload
my logs or conversations.
```

See the [deployment and verification guide for agents](AGENTS.md). Without Codex logs you can still try Demo only.

## Quick start

**Download a portable ZIP** from [GitHub Releases](https://github.com/yoonaling520/IamBoss/releases). It includes Node.js and [ccusage](https://github.com/ccusage/ccusage). Local use requires no global package installation or GitHub account. If a release is unavailable, follow the source instructions below.

| Computer | ZIP suffix | Double-click after extracting |
| --- | --- | --- |
| Windows · Intel / AMD | `windows-x64.zip` | `Start-Windows.bat` |
| Windows · ARM | `windows-arm64.zip` | `Start-Windows.bat` |
| Mac · Apple silicon | `macos-arm64.zip` | `Start-Mac.command` |
| Mac · Intel | `macos-x64.zip` | `Start-Mac.command` |

1. Extract the entire archive to a writable folder. Start the app and keep the terminal open. If your browser stays closed, copy the full `http://127.0.0.1` address from the terminal, including the port.
2. Click **EN** in the header to switch from the default Chinese interface. The sun and moon toggle the theme. IamBoss remembers both choices on this computer.
3. Click **Refresh local** to read local Codex logs. The dashboard opens on the current month. Choose **All time** for earlier data. You can try the studio without logs.
4. To quit, click **Settings → Stop app** or press `Ctrl+C` in the terminal. Closing a browser tab leaves the local server running.

<details>
<summary><strong>Run from source</strong> · Git clones and GitHub source archives</summary>

Install [Node.js](https://nodejs.org/en/download) 20 or newer. We recommend 24 LTS. In the folder containing `package.json`, run the commands below. The first install needs npm registry access or a populated cache.

```sh
npm ci --include=optional --ignore-scripts
npm start
```

After installation the launcher scripts also work. Source builds use the pinned local ccusage dependency. Older checkouts without dependencies fall back to the npm cache via npx. Downloads in fallback mode require opting in under Settings.

</details>

## Usage overview

![A month of synthetic usage on two computers, shown with the night theme](docs/images/night.png)

| Question | Where to look |
| --- | --- |
| Which day was busiest? | Hover over a bar or focus **Usage trend** and use the arrow keys to inspect exact totals. |
| How much came from cache? | **Breakdown** shows cache reads as a share of all tokens, plus uncached input, output and cache writes. |
| Which model did I use most? | Click **Usage by model**. Inspect reasoning and Fast counts, or export a CSV for the selected period. |
| What did each device contribute? | Open **Devices & sync** for snapshot times and all-time estimates. |

<details>
<summary><strong>View the light theme</strong> · Chinese interface at sunset</summary>

![Usage dashboard in Chinese with an assistant carrying files](docs/images/overview.png)

</details>

Dates use `Asia/Shanghai`. Reasoning tokens are included in output. Fallback indicates an inferred model or price. Fast reflects the service tier recorded in logs.

### How pricing works

In **Model analysis**, compare the API equivalent with the original ccusage estimate for any period. The total already includes Fast and long-context premiums. Export the amounts and estimate flags per model as CSV. Consult the provider for actual charges, subscription usage and historical invoices.

- v0.3.0 recalculates local and synced history from token counts with a [versioned local rate card](src/pricing.mjs) based on [OpenAI API pricing](https://developers.openai.com/api/docs/pricing) and model documentation. Each period uses the same rate card. The original estimate is preserved. Repeated sync does not compound premiums.
- Above 272,000 input tokens in a single request, including cache reads, eligible models use long rates for the full request. Fast premiums are calculated against Standard for that context length. For GPT-6.3 Astra, 50,000 uncached input, 50,000 cached input and 10,000 output tokens cost $0.82 at Standard or $1.64 at Fast.
- Refresh and sync each source device to add verified context splits. Only aggregates are shared. Missing request details use short rates, unknown tiers use Standard, and cache writes assume 30 minutes. Legacy DeepSeek V4 Flash uses a historical estimate. Unsupported rates or inconsistent model totals retain the original daily or weekly estimate.

## Pixel Studio

![Three sample sessions in progress with a preview of the assistant's task](docs/images/sessions-en.png)

**Follow a session.** A free coworker takes each active local turn. Hover over a green dot to see its title, start time and the first 100 characters of the latest user message. Double-click a coworker or choose **Open in Codex**. Your OS must have a handler for `codex://` links.

**Try the animation.** Open **Pixel Studio**, turn on **Demo only**, select **Assistant B** and click **Run demo**. She runs in with a stack of papers, takes her seat after about five seconds and leaves after tidying up. Switch back to Overview to watch the same scene. Demos run locally and consume no tokens.

**Read the signals.** Up to three sessions appear at once. Additional sessions take the next free desk. Typing signals an active turn. More specific actions are available in demo mode. Unknown task metrics appear as `—`. A session that stops writing logs for 30 minutes may release its seat.

**ChatGPT desktop tasks.** The navigation count includes chats waiting for a desk. The studio reads the local desktop status database in read-only mode. On Windows with the default Codex home, it also checks accessibility indicators in the ChatGPT sidebar and reads titles only for working items. Some chats enter the database only after completion. Unloaded sidebar items, identical titles or absent signals can cause missed activity. Desktop-only signals appear as **ChatGPT · Desktop activity**. They supply no reliable duration, stay out of Codex hours and usage, and never sync to GitHub. Demo only pauses detection.

### Total studio time

Open **Pixel Studio** and scroll below the desks. Select **Week**, **Month**, **Last 30 days** or **All time** independently of Overview. Weeks start on Monday in Beijing time. Only the portion of a task within the selected period counts. **Tasks** shows the start time, status and duration of each turn. Expand a local row to preview the first recognized user message (up to 100 characters) and reopen the conversation. **Sessions** groups turns by conversation. Select a session to see its turns, or sort by start time or duration.

- Elapsed time includes waiting within a turn. Two concurrent ten-minute tasks contribute twenty minutes. Idle time between turns is excluded.
- Recorded durations take priority over timestamp differences. Interrupted turns count until the interruption. Live turns tick up until completion. A missing end event after 30 minutes of inactivity marks a turn incomplete and excludes it from the total.
- The history includes available archives on this device, deduplicates turn IDs and excludes subagents and demos. Time sync is off by default. Demo only hides the history.

## Sync across devices

Sync is optional. Install Git on each computer and configure SSH or HTTPS credentials.

1. Create a **separate private repository** you control, such as `iamboss-data`. Keep it separate from this code repository. The app asks you to confirm privacy and does not query GitHub for visibility.
2. In **Settings**, give each device a different name and use the same private remote, such as `git@github.com:YOUR_NAME/iamboss-data.git`. Keep tokens out of repository URLs.
3. Confirm that the repository is private and save. Optionally enable **Sync automatically after each local refresh**.
4. Refresh and sync both devices. Click **Sync GitHub** on the first device again to fetch the second snapshot.

Only the latest snapshot per device ID counts. Token usage for a session copied between devices may count twice. Live coworkers reflect local activity only.

**Time sync** is optional. Enable **Sync time for completed and interrupted tasks** and save on each computer. Sync each device and sync the first one again. With automatic sync enabled, a successful local refresh or report import triggers sync. There is no background timer. The studio can show all devices or just one. Finished and interrupted turns are stored separately in `iamboss-hours/` and deduplicated by turn identifier. Remote entries show the device name and a session code. Open the original device to see titles or messages. Active tasks count locally only. Disabling this option leaves existing Git history intact.

## Privacy

| Data | Where it goes |
| --- | --- |
| Session titles, message previews and session IDs | Read from local `CODEX_HOME` (default `~/.codex`) for the interface. Excluded from usage snapshots. |
| Dates, models, service tiers, token counts, estimates and device metadata | Saved under `data/`. Optional sync also retains these fields in private Git history. |
| Task start, end, duration, status and hashed session and turn IDs | Optional time sync retains these in private Git history. The codes can link matching tasks. |
| Repository address, sync status, language and theme | Stored locally. System Git manages authentication. |
| CSV exports | Saved by the browser to your chosen location. |

The app listens on a random port on `127.0.0.1`. A visible page polls local activity roughly every two seconds. Usage collection uses offline pricing with ccusage telemetry disabled. **Demo only** hides active conversations for screen sharing. Overview usage figures remain visible.

> **Share only the original release ZIP.** The folder contains private data after first use. Before updating, quit the app and back up `data/`. Restore it on the same computer only.

## Troubleshooting

- **Missing history.** Refresh local data and choose **All time**. Check that Codex logs are available to your user account. Sync the other machine before fetching its snapshot here.
- **Existing reports.** Use **Devices & sync → Import local JSON** with output from `ccusage codex daily --json` or `weekly --json`. This replaces the local snapshot. Weekly reports appear on the first day of each week.
- **Launcher or ccusage missing.** Check the architecture and extract the complete release ZIP including `runtime/`. GitHub source archives need the dependencies above. If a trusted Mac release lost its executable bits, run `chmod +x Start-Mac.command runtime/node runtime/ccusage` in its folder.

## Development

After installing dependencies, run `npm test`. Tests use temporary sessions and local Git repositories. Run `node src/server.mjs --no-open` to start without opening the browser.

Maintainers can build the portable ZIPs and SHA-256 checksums under `dist/` with Python 3.10+. The build uses a fixed list of files and verifies the downloaded runtimes. The second command checks all archives and exercises the matching launcher on Windows or macOS using synthetic Codex logs.

```sh
python tools/portable.py
python tools/verify_portable.py
```

[Architecture](ARCHITECTURE.md) · [Animation and event integration (Chinese)](STUDIO.md) · [Third-party software](THIRD_PARTY.md)

IamBoss is an independent project. Thanks to [ccusage](https://github.com/ccusage/ccusage) for the local usage reports.
