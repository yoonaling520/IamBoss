# IamBoss 像素工作室

## 使用和数据边界

Windows 使用默认 Codex 目录时，工作室还会通过系统辅助功能读取 ChatGPT 桌面侧栏中带有工作中标志的标题，并与本机日志和桌面状态表去重。活动总数包含工位和等待列表。仅有桌面活动信号的对话不提供消息预览、跳转或计时，不写入工时及 Git。

总览和独立工作室复用同一个 Canvas 和场景时钟。默认选中项目助理 B。点击人物或空工位查看详情，在工作室下方选人可切换演示对象。

- **用量**来自带令牌的 `GET /api/state`。按北京时间筛选，按日期合并各设备的快照。柱图按有记录的日期排列。特别小的非零值保留 2 像素，悬停可读精确值。周报计入周起始日。账本不把整台设备的消耗分摊给员工。
- **本机活动**来自 `GET /api/presence`。只在本机展示会话状态、标题、开始时间和消息预览。打字表示这一轮仍活跃，不能用它判断具体工具、计费或执行结果。工位按活跃会话分配，Mac 的每日快照不会在 Windows 上创建实时员工。
- **演示**使用浏览器内的时钟。勾选「独立演示」会切换到独立的三名演示员工并暂停本机轮询，取消后恢复。演示的任务、动作和耗时不会写入账本或 Git。普通模式只允许给空闲员工播放演示，真实活动优先。
- 页面隐藏时暂停动画时钟。浏览器重载会清空演示。若使用旧版服务，先从原页面停止或在原终端按 Ctrl+C，再重新启动，确保服务提供新增的 JS 和 PNG。
- **工作室总工时**读取本机任务记录，独立于工位数量、动画和 Token 账本。按轮次累计，包含等待，排除子代理、演示和过期未结束记录。独立演示和离开工作室时清空页面中的工时明细。可按北京时间和设备筛选。开启工时同步后，使用独立的工时快照交换已结束任务的时段、耗时、状态和散列代号。

## 工作室文件清单

| 文件 | 功能 |
| --- | --- |
| `public/index.html`、`public/style.css` | 水平导航、三栏统计、滚动榜单、工作室及员工信息面板 |
| `public/app.js`、`public/chart.js` | 真实统计、筛选、日期级悬停和键盘交互、页面切换 |
| `public/i18n.js` | 中英文界面、员工状态和演示任务文案 |
| `public/assets/brand/house.png` | 蓝色像素小屋 Logo |
| `public/assets/studio/city.png` | 城市和晚霞远景 |
| `public/assets/studio/furniture.png` | 书架、挂画、两类植物、椅子、桌子、电脑、灯和可移动道具 |
| `public/assets/studio/staff.png`、`poses.png` | 三名员工的 36 个正面动作和过渡姿势 |
| `public/assets/studio/motion.png`、`walk.png` | 助理抱文件、站立、跑动和空手行走共 20 帧 |
| `public/assets/studio/cat.png` | 白猫的 8 个独立动作帧 |
| `public/studio/sprites.js` | 图集矩形、底部中心锚点、分区绘制和帧选择 |
| `public/studio/room.js` | 晚霞与月夜、移动云层、窗框、反光、室内和装饰层 |
| `public/studio/renderer.js` | 人物、猫、电脑、道具、表情、蒸汽和前后遮挡 |
| `public/studio/scene.js` | 共用时钟、放大与跟随、选人、详情、独立演示和减少动态效果 |
| `public/studio/state-machine.js`、`events.js` | 单员工状态机、移动路径、任务事件桥接 |
| `src/server.mjs` | 静态资源白名单与受保护的本机状态接口 |
| `src/worktime.mjs`、`public/studio/worktime.js`、`tests/worktime.test.mjs` | 本机工时、任务预览、会话汇总及测试 |
| `src/presence.mjs`、`public/studio/presence.js`、`public/studio/presence.css` | 同期加入的本机活动适配、工位分配、悬停与会话跳转 |
| `tests/studio.test.mjs`、`tests/server.test.mjs`、`tests/presence.test.mjs`、`package.json` | 场景、事件、服务、素材、会话与测试入口 |
| `README.md`、`ARCHITECTURE.md`、`STUDIO.md` | 启动、隐私边界、架构和接入指引 |

场景素材均在本地加载，工作室不需要 CDN 或浏览器扩展。用量采集使用随便携版提供或通过 npm 安装的 ccusage。

## 接入细粒度 Agent 事件

已有本机活动接口提供会话开始与结束信息。要展示更细的动作，需要上游明确报告步骤。把可信提供方的状态映射到 `iamboss:task`，由页面内的适配器发出事件。不要直接把日志、任意消息或未验证的跨窗口事件送入这个入口。

```js
// 在可信的前端适配器中调用。每次执行使用不同的 taskId。
function dispatchTask(worker, taskId, status, fields = {}) {
  window.dispatchEvent(new CustomEvent('iamboss:task', {
    detail: { ...fields, worker, taskId, status }
  }));
}
```

| 字段 | 约定 |
| --- | --- |
| `worker` | 固定工位 `a`、`b` 或 `c`，不使用设备 UUID |
| `taskId` | 非空字符串，同一轮保持不变，保留 `codex:` 前缀供本机适配器使用 |
| `status` | 先发送 `start`，再按真实进度发送 `analyze`、`code`、`search` 或 `confirm` |
| 结束状态 | 有明确结果时发送 `success` 或 `failed`。中断或结果未知时发送 `finish`。三者都会自动收尾 |
| `title` | 可选。在开始事件中提供适合本机显示的简短任务名 |
| `model`、`tokens`、`costUSD` | 可选，分别传入模型名、累计 Token 数和美元估价。数值用非负数，省略表示未知或沿用上次值 |

同一个工位一次绑定一个活动任务。先为提供方分配空闲工位，多来源接入时应在适配器统一分配，避免外部任务和本机会话同时抢占。重复开始和其他任务的迟到更新会被忽略。入场时收到的状态会在坐下后展示。离场时可以等候下一次任务。

后续若从服务端推送事件，可在本地服务新增受现有令牌保护的同源流式 `fetch`，先校验字段和来源，再交给上述适配器。不要将令牌放进 URL。任务文本、实时事件和中间状态都应留在本机。独立演示使用 `Employee.demo()`，不要把演示数据投递到真实事件入口。

## 验收

安装源码依赖后运行 `npm test`。测试使用临时仓库和临时会话目录。人工验收时打开「像素工作室」，勾选「独立演示」，选 B 后点「派活演示」。约 3 秒时在桌旁，约 5 秒后开始工作，约 14 秒出现爱心，约 22 秒离场。中途可切换「总览」观察进度连续性。
