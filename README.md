<div align="center">

<img src="public/assets/brand/house.png" width="220" alt="IamBoss 蓝色像素小屋">

# IamBoss

**在桌面上开一间像素工作室，看见 Codex 的每一次忙碌。**

Windows · macOS　 /　 中文 · English　 /　 浅色 · 深色

[快速开始](#快速开始)　·　[工作室](#三张办公桌)　·　[跨设备同步](#跨设备同步)　·　[数据与隐私](#数据与隐私)　·　[English](README.en.md)

<img src="docs/images/studio.gif" width="100%" alt="项目助理抱着文件跑过窗前，在中间工位坐下。三名员工陆续开始工作，完成任务后回到休息状态。">

</div>

IamBoss 把本机 Codex 的用量账本和正在运行的会话放在同一个页面。上半屏看今天用了多少 Token、缓存命中了多少、哪台设备最忙。下半屏的三位像素员工会随会话入座、工作和休息。悬停查看任务，双击回到对应的 Codex 对话。

> 截图和动画来自实际运行的 IamBoss。图中的用量、设备名称和会话内容均为演示数据。

## 让你的 Agent 帮你部署

**把下面这段话发给能操作你电脑的 Agent，就可以让它直接在本机部署 IamBoss。** 不用自己选安装包或敲命令。

```text
请在我这台电脑上安装并启动 IamBoss。
仓库地址是 https://github.com/yoonaling520/IamBoss
请先阅读仓库根目录的 AGENTS.md，识别系统和芯片，优先使用校验通过的便携版。
如果没有合适的发布包，就从源码安装。用 --setup 完成首次本机采集，
验证仪表盘能打开，再告诉我访问地址、采集结果、下次如何启动和退出。
保留已有数据和设置。只在本机运行，不开启 GitHub 同步，不上传我的日志或会话。
```

Agent 可直接阅读 [部署和验收说明](AGENTS.md)。如果电脑上还没有 Codex 日志，安装完成后也能体验独立演示。

## 快速开始

**推荐使用便携版。** 在 [GitHub Releases](https://github.com/yoonaling520/IamBoss/releases) 中选择适合电脑的 ZIP。便携版已包含 Node.js 和 [ccusage](https://github.com/ccusage/ccusage)，本机使用无需全局安装命令行工具或登录 GitHub。如果还没有发布包，可以按下方说明从源码启动。

| 你的电脑 | 选择文件名末尾为 | 完整解压后双击 |
| --- | --- | --- |
| Windows · Intel / AMD | `windows-x64.zip` | `Start-Windows.bat` |
| Windows · ARM | `windows-arm64.zip` | `Start-Windows.bat` |
| Mac · Apple 芯片 | `macos-arm64.zip` | `Start-Mac.command` |
| Mac · Intel | `macos-x64.zip` | `Start-Mac.command` |

1. 解压到有写入权限的文件夹，启动后保持终端窗口开启。若浏览器没有自动打开，复制终端里的 `http://127.0.0.1` 地址，保留末尾端口号。
2. 点击 **刷新本机** 读取本地 Codex 日志。默认显示本月，选 **全部** 可查看历史记录。没有日志也能先体验下方的独立演示。
3. 右上角的月亮和太阳切换晚霞与月夜。按 **EN / 中文** 切换语言。偏好保存在本机，重启后继续沿用。
4. 退出时点击 **设置 → 停止应用**，或在启动终端按 `Ctrl+C`。只关闭网页会保留本机服务。

<details>
<summary><strong>从源码启动</strong> · 适用于 Git 克隆和 GitHub 的 Source code 压缩包</summary>

安装 [Node.js](https://nodejs.org/en/download) 20 或更高版本，建议使用 24 LTS。在含有 `package.json` 的目录运行以下命令。首次安装需要访问 npm，或已缓存对应版本。

```sh
npm ci --include=optional --ignore-scripts
npm start
```

以后可以直接双击对应的启动脚本。项目会优先使用安装到本目录的 ccusage。未安装依赖的旧版源码目录会尝试通过 npx 读取本地缓存，仅在设置中明确允许后才会下载指定版本。

</details>

## 用量总览

![浅色中文版总览，按日显示两台示例设备最近 30 天的用量和缓存构成](docs/images/overview.png)

| 想了解什么 | 在哪里看 |
| --- | --- |
| 哪天用量最高 | 在 **使用趋势** 上悬停，或聚焦图表后用左右方向键逐日查看精确数值。 |
| 输入有多少来自缓存 | 查看 **用量构成**。中心比例为缓存读取量除以总 Token，明细区分读取、非缓存输入、输出和写入。 |
| 哪个模型用得最多 | 点击 **模型用量** 进入 **模型分析**。可按当前日期范围导出 CSV，查看推理量和 Fast 标记。 |
| 哪台电脑贡献了这些用量 | 打开 **设备与同步**，查看每台设备的快照时间与累计估价。 |

<details>
<summary><strong>查看英文深色界面</strong> · 夜间的城市、月光与台灯</summary>

![English dashboard with a moonlit pixel studio](docs/images/night.png)

</details>

账本按北京时间 `Asia/Shanghai` 汇总本机日志。推理 Token 已包含在输出中。等效 API 费用来自 ccusage 的离线估价，实际扣费以服务提供方的账单为准。Fallback 表示模型或价格经过推断，Fast 表示日志中的服务档位。

## 三张办公桌

![三名像素员工处理模拟会话，悬停可见本轮任务提示](docs/images/sessions.png)

**看真实任务。** 本机出现活动会话时，空闲员工会接手。悬停带绿点的员工可查看会话标题、开始时间和最近一条用户消息的前 100 个字符。双击员工，或从详情里选择 **在 Codex 中打开**，可跳转到对应对话。跳转需要系统已关联 `codex://`。

**试一次派活。** 进入 **像素工作室**，勾选 **独立演示**，选中 **项目助理 B**，点击 **派活演示**。她会抱着文件跑过走廊，约 5 秒后坐下，完成任务后整理桌面离开。切回总览也能继续看。演示不发出真实任务，不消耗 Token。

**怎么看状态。** 同时展示最多三条活跃会话，额外会话依次补位。打字代表会话活跃，详细动作可以在演示中体验。员工的任务级用量未知时显示 `—`。本机日志超过 30 分钟没有更新时，工位会暂时释放。

## 跨设备同步

单机使用可跳过这一节。想把 Mac 和 Windows 的统计放到一起时，请在两台设备上安装 Git，并配置可用的 SSH 或 HTTPS 凭证。

1. 创建由自己控制的**独立私有仓库**，例如 `iamboss-data`。请勿填入本项目的代码仓库。应用会要求你确认私有性，不会自动检查仓库可见性。
2. 在两台设备的 **设置** 中填写不同的设备名称和同一私有仓库地址，例如 `git@github.com:YOUR_NAME/iamboss-data.git`。不要把访问令牌写进地址。
3. 勾选私有仓库确认并保存。需要自动同步时，勾选 **每次刷新本机后自动同步**。
4. 每台电脑分别点击 **刷新本机** 并完成同步。回到第一台电脑点击 **同步 GitHub**，即可看到另一台的快照。

每台设备按独立 ID 保存最新快照。重复同步同一设备不会叠加旧快照。跨设备复制的同一会话仍可能重复统计。同步只传递历史用量，实时工位只反映本机活动。

## 数据与隐私

| 数据 | 保存与使用范围 |
| --- | --- |
| Codex 会话标题、消息预览与会话 ID | 从本机 `CODEX_HOME`（默认 `~/.codex`）读取，供本地界面使用，不写入用量快照。 |
| 日期、模型、档位、Token、估价和设备信息 | 存放在本机 `data/`。启用同步后，这些字段也会进入私有仓库的 Git 历史。 |
| 仓库地址、语言、主题与同步状态 | 仅保存在本机。Git 凭证由系统 Git 管理。 |
| 导出的 CSV | 由浏览器保存到所选位置，请自行保管。 |

服务只监听 `127.0.0.1` 的随机端口。网页可见时约每两秒检查本机活动。采集时使用离线定价，并关闭 ccusage 遥测。共享屏幕前可勾选 **独立演示** 隐藏真实会话。总览中的用量仍然可见。

> **请只分享原始发布包。** 使用后的目录含有私有数据。升级前停止应用、备份 `data/`，再将它迁移到同一台电脑的新版本目录。请勿把这个目录复制到另一台设备。

## 常见问题

<details>
<summary>只有空白统计，或以前月份的记录不见了</summary>

先点 **刷新本机**，把时间范围切到 **全部**。确认当前系统用户能读取本地 Codex 会话。账本只覆盖日志中存在的记录。另一台电脑的数据需先在来源设备完成同步，再从当前设备拉取。

</details>

<details>
<summary>可以导入已有的 ccusage 报告吗</summary>

进入 **设备与同步 → 导入本机 JSON**，选择 `ccusage codex daily --json` 或 `weekly --json` 的输出。导入会替换当前设备快照，只应导入属于该设备的报告。周报按周起始日显示。

</details>

<details>
<summary>启动脚本没有运行，或提示找不到 ccusage</summary>

先核对系统和架构，确保完整解压，保留 `runtime/`。GitHub 自动生成的 Source code 压缩包需要先安装源码依赖。如果 macOS 上启动文件缺少执行权限，在确认文件来源后，在所在目录运行 `chmod +x Start-Mac.command runtime/node runtime/ccusage`。也可选择源码启动。

</details>

## 开发与构建

安装源码依赖后，运行 `npm test` 检查采集、快照合并、同步、会话分配、显示偏好和动画。同步测试使用本地临时 Git 仓库。使用 `node src/server.mjs --no-open` 可启动服务并自行打开终端中的网址。

维护者可使用 Python 3.10+ 构建和验证便携包。构建脚本按清单收集发布文件，校验 Node.js 与 ccusage 下载内容，在 `dist/` 输出 ZIP 和 SHA-256 校验值。验证脚本会检查全部包，并在匹配的 Windows 或 macOS 电脑上用模拟日志运行启动测试。

```sh
python tools/portable.py
python tools/verify_portable.py
```

[架构说明](ARCHITECTURE.md) · [动画与事件接入](STUDIO.md) · [第三方组件与许可](THIRD_PARTY.md)

IamBoss 是独立项目。感谢 [ccusage](https://github.com/ccusage/ccusage) 提供本地用量分析能力。
