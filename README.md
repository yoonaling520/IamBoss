# IamBoss · v0.1

本地优先的个人 AI 工作室核心。一套工程适用于 Windows 和 macOS，第一阶段是基于 ccusage 的成本与用量账本。

## 启动（不需要 npm install）

要求：Node.js 20+（建议已有的 Node 版本）、Git（仅同步时需要）、已有的 ccusage/npm 缓存。
- Windows：解压至 `E:\Codex\作品\IamBoss`，双击 `Start-Windows.bat`。
- macOS：解压后，在终端进入 IamBoss 目录运行 `node src/server.mjs`，也可运行 `Start-Mac.command`（必要时先 `chmod +x Start-Mac.command`）。
- 首次启动会自动打开本地浏览器中的仪表盘，点击「刷新本机」。
- 浏览器页面关闭**不会自动停止**本地服务器。关闭启动终端、按 Ctrl+C，或使用左侧「停止应用」。
- 仅绑定 127.0.0.1 的随机端口；不会开机自启，不注册系统服务，不需要管理员权限。

## 采集与隐私

默认只从 npm 已有缓存调用：
```
npx --offline --yes ccusage@latest codex daily --json --offline --timezone Asia/Shanghai
```
若缓存不足，在设置中暂时启用“允许下载或检查 ccusage 新版本”，再刷新。程序调用 ccusage 时始终使用离线定价与禁用遥测环境变量。实际的 npm 缓存位置为 `npm config get cache`，不属于程序自己的目录。此项目没有第三方 npm 依赖。

本程序不直接读取对话日志，只读取 ccusage 的数值报告。所有本应用数据可在 `data/` 看到：
- settings.json — 本机设备 ID、显示名称、同步配置
- local.json — 本机每日数值快照
- peers.json — 最近一次读取的远端设备快照
- sync-status.json — 上次同步状态
- sync-repo/ — 同步仓库独立克隆（不进入项目 Git 历史）

删除应用目录可移除本应用与本地快照（不会删除原始 Codex 日志或 npm 缓存）；远端历史仍保留在你的 GitHub 私有仓库，需要单独管理。不要直接把本应用的 data/ 目录复制给另一台机器，否则会重复使用设备 ID。

## GitHub 同步

1. 在 GitHub 上创建一个你自己控制的**专用私有仓库**，推荐命名 `iamboss-data`，建议初始化 README。
2. 确保每台电脑的 Git 已能正常访问仓库（SSH 或 Git Credential Manager）；不要在 URL 中嵌入访问令牌或密码。
3. 在 IamBoss → 设置中填入同一个仓库地址，如 `git@github.com:你的用户名/iamboss-data.git`，勾选私有仓库确认和自动同步，保存。
4. 两台电脑分别刷新本机；每次刷新后会拉取、提交本机快照、推送并合并其他设备数据。也可主动点「同步 GitHub」。
5. 另一台设备最新动作之后，当前页面须完成一次同步才能看到新快照。

每台机器只更新自身的设备 JSON；同一 ID 以最新快照替换旧值，不会把连续刷新重复相加。GitHub 仅同步日期、模型名、Token 计数、估价、推断/服务档位和设备名称/ID/平台/更新时间。不上传原始日志、对话、项目路径、SSH 密钥或 API Key。Git 历史会保留早期统计快照；请不要使用公开仓库。GitHub 的私有性由你负责，本应用不访问私有性 API。如果出现 Git 冲突或不干净工作区，本应用会停止同步并提示检查，不会强行覆盖。

## 统计边界

- 这是本地日志分析工具，不代表整个 ChatGPT 账号用量，也不保证读取全部云端任务。
- 跨设备的会话级重复尚未去重，合并值是设备快照相加；同一设备 ID 的旧快照已去重。
- 推理 Token 已包含在输出中。等效费用是 ccusage 估价，不是实际账单；Fast 档位标记不能证明实际 Fast 计费。
- 采用北京时间进行每日采集；历史 weekly JSON 可以导入到本机，按周起始日显示，不能切割成精确的每日数据。
- 导入 JSON 会替换本机快照，请只导入该设备的报告。应用不会自动下载、安装或执行任何 Git 仓库内的程序。

## 开发

```
npm test
npm start
```

参见 ARCHITECTURE.md。后续像素工作室、实时 Agent 采集、桌面窗口封装可在核心账本之外增加，不需要替换现有快照数据结构。
