# IamBoss local setup for agents

用户请你部署时，请在用户自己的电脑上完成安装、首次采集、验证和启动，最后用用户的语言交付本机网址和使用说明。以下步骤适用于本地部署。处理其他开发任务时无需启动或采集用户数据。

## 1. Determine the target

- Run on the user's Windows or macOS computer, under their regular account. A remote workspace cannot read that computer's Codex sessions. Use a user-writable directory, preserve existing installations and keep `data/` private.
- If the user already has a working installation, use that folder. If its server is running, verify the current URL and reuse it. Avoid a second process writing to the same data directory.
- For a fresh install, use a dedicated folder such as `~/Applications/IamBoss` or `%LOCALAPPDATA%\Programs\IamBoss`. Keep the application files together. If updating, stop the old version and back up `data/` first. Restore only on the same machine.
- Windows PowerShell reports the OS architecture with `[System.Runtime.InteropServices.RuntimeInformation]::OSArchitecture`. On macOS, run `uname -m`. An Apple silicon Mac under Rosetta can report `x86_64`, so also check `sysctl -n hw.optional.arm64`.
- Match Windows X64 to `windows-x64`, Windows Arm64 to `windows-arm64`, Mac with Apple silicon to `macos-arm64`, and Intel Mac to `macos-x64`.

## 2. Select one installation path

### Portable release

If `runtime/` is present in this extracted release and matches this OS and CPU, proceed to step 3. Otherwise check [official releases](https://github.com/yoonaling520/IamBoss/releases) or query `https://api.github.com/repos/yoonaling520/IamBoss/releases/latest`.

1. Download the asset ending in `-<target>.zip` and `SHA256SUMS.txt` from the same release. GitHub's automatic source archives do not contain the binaries.
2. Compare the exact ZIP filename and its SHA-256 with the checksum list. On Windows use `Get-FileHash -Algorithm SHA256 -LiteralPath <zip>`. On Mac use `shasum -a 256 <zip>`. Do not run a mismatched archive. If no verified matching release exists, use the source path.
3. Extract the entire ZIP into a new directory. Enter its `IamBoss` folder. Check that `runtime/` has both Node.js and ccusage. This path needs no npm install or system Git. Keep normal OS security checks enabled.

### Source checkout

If necessary, obtain the official source with `git clone https://github.com/yoonaling520/IamBoss.git` or extract the default branch's source archive. Use the directory containing `package.json`, `package-lock.json` and `src/server.mjs`. The released source must include the `--setup` option. For older versions follow their own README.

Check `node --version` and `npm --version`. Use Node.js 20 or newer, preferably [Node.js 24 LTS](https://nodejs.org/en/download). In a fresh checkout, run the following command to install the pinned ccusage binary for the current platform. On Windows, `npm.cmd` also works if PowerShell blocks the script wrapper.

```sh
npm ci --include=optional --ignore-scripts --no-audit --no-fund
```

If the owner already has a checkout with dependencies installed, preserve it. Use a fresh folder for a clean install. Do not install ccusage globally.

## 3. Start and keep the server running

Run **one** of the following commands from the app folder as a long-running local process. Keep the process alive after replying to the user. Capture its startup lines. The default opens a browser, or append `--no-open` for an unattended check. Open the verified local URL for the user when appropriate.

| Installation | Command |
| --- | --- |
| Windows portable, PowerShell | `& .\Start-Windows.bat --setup` |
| macOS portable, Terminal | `./Start-Mac.command --setup` |
| Source, either OS | `node src/server.mjs --setup` |

The server prints `IamBoss listening at http://127.0.0.1:<port>` and then one line beginning with `IAMBOSS_SETUP `. Parse the JSON following that prefix. Use the actual URL from this run. The port changes on restart. Initial collection can take up to three minutes for a large history.

| Field | Meaning and next action |
| --- | --- |
| `url` | Only open the reported loopback HTTP URL. |
| `collector.kind` | Expect `bundled` for portable or `project` for source. `collector.version` identifies the pinned release. |
| `scan = imported` | The first offline scan saved usage locally. |
| `scan = no-logs` | Installation works. No daily records were found. Offer Demo only or check the user's configured `CODEX_HOME` without reading messages into chat. |
| `scan = preserved` | A snapshot or sync configuration already exists. Leave it intact. A manual refresh can trigger existing auto-sync. |
| `scan = missing-dependency` | Check the platform, extraction and optional npm dependencies. Repair in a clean directory and retry. |
| `scan = failed` | The dashboard can still open. Verify file permissions, available space and the local collector. Report the failure without exposing logs or claiming collection succeeded. |

## 4. Verify and hand off

- Check HTTP 200 for `/`, `/app.js`, `/i18n.js` and `/assets/brand/house.png` at the printed URL. Do not print the HTML body because it includes a per-launch token.
- In a browser, confirm the overview, chart or empty state and three desks render. If a demonstration is requested, select Pixel Studio, enable Demo only, choose Assistant B and click Run demo. Never share live previews or real usage screenshots without permission.
- Tell the owner where it was installed, the verified URL, the collector result, how to start it next time and how to stop it. The launch scripts can be double-clicked for later runs. Quit via Settings → Stop app or Ctrl+C. Closing a browser tab leaves the process running.
- A local setup does not require a GitHub account, an API key, a public port, a system service or a scheduled task. Do not upload the installation folder, snapshots, session titles, prompts, keys or credential files.

## Optional sync

Only configure sync when requested. Use a separate user-controlled private GitHub repository. Verify its visibility and owner before sending any data. Use system Git credentials, unique device names and distinct device IDs. Never use the IamBoss source repository for snapshots. Keep the existing sync clone if the user changes remotes until the old data has been backed up. For local installation alone, leave sync settings unchanged.
