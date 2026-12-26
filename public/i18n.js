// Chinese source strings double as keys. Only bind the original UI, never
// device labels, conversation previews, model names, paths or form values.
const english={
  '工作室总工时':'Total studio time','工时明细':'Time breakdown','按任务':'Tasks','按会话':'Sessions',
  '北京时间 · 并行任务分别累加，包含等待。跨期任务仅计所选时段。':'Beijing time. Parallel tasks count separately, including waits. Only time in this period counts.',
  '配置工时同步':'Set up time sync','请先配置私有仓库。':'Configure a private repository first.',
  '请勿将数据同步到公开的代码仓库。':'Do not sync data to the public source repository.',
  '工时设备':'Devices for time tracking','工时范围':'Time period','全部设备':'All devices',
  '同步已结束任务的工时':'Sync time for completed and interrupted tasks',
  '会将任务起止时间、耗时、状态和代号写入私有仓库历史。不同步会话标题、原始 ID 或消息。请在每台设备分别开启。':'Start and end times, duration, status and pseudonymous IDs enter private Git history. Titles, original IDs and messages stay local. Enable on each device.',
  '远端只同步工时。请在来源设备上查看任务内容。':'Only timing data is synced. View the task text on its original device.',
  '部分日志不可读，未更新工时快照。':'Some logs are unreadable. The time snapshot was not updated.',
  '无效的工时快照':'Invalid time snapshot','该时段暂无任务记录':'No tasks in this period.',
  '上一页':'Previous','下一页':'Next','第 {0} 轮':'Turn {0}','{0} 轮任务':'{0} tasks','{0} 个会话':'{0} sessions',
  '{0} 进行中':'{0} active','{0} 小时 {1} 分 {2} 秒':'{0}h {1}m {2}s','{0} 秒':'{0}s','不足 1 秒':'<1s',
  '任务 / 会话':'Task / Session','开始时间':'Started','最近开始':'Latest start','状态':'Status','任务数':'Tasks',
  '工作时长':'Duration','进行中':'Active','已完成':'Completed','已中断':'Interrupted','记录不全':'Incomplete',
  '查看本轮任务':'View task preview','暂无任务摘要':'No preview available','正在读取…':'Loading…',
  '正在统计本机任务…':'Reading local tasks…','暂无本机任务记录':'No tasks recorded on this device yet.',
  '部分记录不可读取，统计可能不完整。':'Some logs could not be read. Totals may be incomplete.',
  '无法读取工时，正在重试。':'Unable to load time records. Retrying…',
  '{0} 轮缺少结束记录，未计入总工时。':'Missing end records excluded from the total: {0}.',
  '返回所有会话':'Back to all sessions','加载摘要失败':'Unable to load preview',
  '主导航':'Main navigation','总览':'Overview','用量总览':'Usage overview',
  '像素工作室':'Pixel Studio','模型分析':'Models','设备与同步':'Devices & sync',
  '设置':'Settings','本地运行':'Local','连接失败':'Offline',
  '切换深色模式':'Switch to dark mode','切换浅色模式':'Switch to light mode',
  '同步 GitHub':'Sync GitHub','刷新本机':'Refresh local','日期范围':'Date range',
  '本周':'Week','本月':'Month','近30天':'Last 30 days','全部':'All time',
  '总 Token':'Total tokens','等效 API 费用':'API cost','估算 · 非实际扣费':'Estimate only',
  '缓存占比':'Cache share','输出 Token':'Output tokens','使用趋势':'Usage trend',
  '每日 Token':'Daily tokens','按记录日期':'Tokens by report date',
  '使用趋势，左右键查看每天的精确用量':'Usage trend. Press the left and right arrow keys for exact totals.',
  '暂无记录':'No records','用量构成':'Breakdown','缓存读取':'Cache reads','非缓存输入':'Uncached input',
  '输出':'Output','缓存写入':'Cache writes','模型用量':'Usage by model','设备用量':'Usage by device',
  '模型':'Model','设备':'Device','Token 用量':'Tokens','模型用量排名':'Model usage ranking',
  '设备用量排名':'Device usage ranking','暂无统计':'No usage data','尚未采集':'No data collected',
  '约 ¥{0} · 估算汇率 7.0':'Approx. ¥{0} at 7.0 CNY/USD','读取缓存 {0} Token · {1}%':'{0} cached tokens · {1}%',
  '{0} Token，含 {1} 推理 Token':'{0} tokens, including {1} reasoning tokens','{0} Token':'{0} tokens',
  '分模型统计':'Model breakdown','已加载设备 · 当前日期范围':'All loaded devices · Selected period',
  '导出 CSV':'Export CSV','缓存输入':'Cached input','推理':'Reasoning','标记':'Flag','Fast Token':'Fast tokens',
  'Fast 加价':'Fast premium','其中 Fast 加价':'Included Fast premium','长上下文加价':'Long context premium',
  'ccusage 原估价':'Original ccusage estimate','含推算':'Estimated inputs','沿用原估价':'Original estimate',
  '费率版本 {0} · 仅为 API 等效估价':'Rate card {0} · API equivalent estimate only',
  '{0} 条记录沿用原估价，模型明细不完整':'{0} records retain the original estimate. Model breakdowns are incomplete.',
  '加价已计入总额。单次输入含缓存超过 272,000 Token 时按长上下文估价。缺少请求明细时按短上下文估算，未知档位采用标准价。Fallback 表示 ccusage 推断了模型或价格。':'Totals include premiums. Long rates apply above 272,000 input tokens per request, including cache reads. Missing request details use short rates. Unknown tiers use Standard. Fallback indicates a model or price inferred by ccusage.',
  '设备快照':'Device snapshots','同一设备 ID 只保留较新统计':'Latest snapshot for each device ID',
  '导入本机 JSON':'Import local JSON','GitHub 同步状态':'GitHub sync status','未配置':'Not configured',
  '同步包含日期、模型及数值统计、设备 ID 和名称，不包含任何对话文本、日志、项目路径、凭证。请仅使用专用私有仓库。跨设备重复会话尚不能可靠识别。':'Sync shares dates, models, usage metrics, device IDs and names. It excludes conversations, logs, project paths and credentials. Use a dedicated private repository. Sessions shared between devices may be counted twice.',
  '配置 GitHub':'Set up GitHub','本机':'This device','历史等效费用':'All-time estimated cost',
  '更新':'Updated','尚未加载设备':'No devices loaded','已同步':'Synced','同步失败':'Sync failed',
  '已配置，尚未同步':'Configured, awaiting first sync','未配置 GitHub 仓库':'No GitHub repository configured',
  '同步完成':'Sync complete','本机设置':'Local settings','设备名称':'Device name',
  'GitHub 私有仓库地址':'Private GitHub repository URL','git@github.com:用户名/iamboss-data.git':'git@github.com:username/iamboss-data.git',
  '我确认仓库为我控制的专用私有仓库':'I control this dedicated private repository',
  '每次刷新本机后自动同步':'Sync automatically after each local refresh',
  '便携版内置':'Bundled','项目依赖':'Project dependency','npm 缓存':'npm cache',
  '本机采集采用离线定价，已关闭 ccusage 遥测。':'Local usage uses offline pricing. ccusage telemetry is disabled.',
  '允许 npx 下载指定版本的 ccusage':'Allow npx to download the pinned version of ccusage',
  '默认仅使用 npm 缓存。没有缓存时，可开启下载并保存设置后刷新，或改用便携版。':'The fallback uses only the npm cache by default. If empty, enable downloads, save and refresh, or use the portable edition.',
  '本地数据目录':'Local data folder','保存设置':'Save settings','停止应用':'Stop app',
  '操作完成':'Done','请求失败':'Request failed','正在处理…':'Working…',
  '正在读取本机 ccusage 日志… 大型历史记录可能需要一些时间。':'Reading local usage with ccusage… Large histories can take a while.',
  '正在拉取并合并 GitHub 设备快照…':'Fetching and merging device snapshots from GitHub…',
  '正在保存设置…':'Saving settings…','正在导入统计…':'Importing usage…',
  '导入会替换本机统计快照。只导入属于本机的报告，是否继续？':'Importing replaces the local snapshot. Continue only if this report belongs to this device.',
  '导入失败：{0}':'Import failed. {0}','本机数据已保留，GitHub 同步失败：{0}':'Local data saved. GitHub sync failed. {0}',
  '停止本地应用？需要重新运行启动脚本才能打开。':'Stop IamBoss? Run the startup script to open it again.',
  'IamBoss 已停止。你可以关闭此页面。':'IamBoss has stopped. You can close this tab.',
  '显示偏好未能保存，重启后可能会还原。':'Could not save display preferences. They may reset on restart.',
  '正在连接 Codex':'Connecting to Codex','放大场景':'Zoom in','适应窗口':'Fit to window',
  '放大后可横向滚动':'Scroll horizontally when zoomed in','派活演示':'Run demo',
  '点击员工或空工位查看状态':'Select a person or empty desk for details',
  '程序员 A':'Developer A','项目助理 B':'Assistant B','技术员工 C':'Engineer C',
  '演示动作':'Demo action','完整任务流程':'Full task cycle','播放动作':'Play action','结束演示':'Stop demo',
  '独立演示':'Demo only','独立演示 · 不执行真实任务':'Demo only · No real tasks',
  '本机任务自动分配 · 悬停查看任务，双击员工打开 Codex':'Local tasks are assigned automatically. Hover for details or double-click to open Codex.',
  '选择员工，再播放完整流程或单个动作。':'Select a team member, then play the full cycle or one action.',
  '员工详情':'Team member details','关闭':'Close','在 Codex 中打开 ↗':'Open in Codex ↗','双击打开 Codex ↗':'Double-click to open Codex ↗',
  '等待任务':'Idle','空工位':'Away','趴桌休息':'Sleeping','接收任务':'Task received',
  '抱文件入场':'Carrying files','走向工位':'Approaching desk','拉椅入座':'Sitting down','惊醒':'Waking up',
  '揉眼睛':'Rubbing eyes','分析需求':'Analyzing','编写代码':'Coding','搜索资料':'Researching',
  '等待确认':'Awaiting approval','执行成功':'Completed','执行失败':'Failed','结束任务':'Finish task',
  '整理桌面':'Tidying up','离开工位':'Leaving','喝咖啡':'Coffee break','伸懒腰':'Stretching',
  '实现导出功能':'Build an export feature','整理项目资料':'Organize project files','排查构建问题':'Troubleshoot the build',
  '当前状态':'Status','会话':'Session','当前任务':'Task','使用模型':'Model','已运行时间':'Elapsed',
  'Token 消耗':'Tokens used','等效费用':'Estimated cost','演示':'Demo','{0} 分 {1} 秒':'{0}m {1}s',
  'Codex · 进行中':'Codex · In progress','Codex · 工作中':'Codex · Working','任务进行中':'Task in progress',
  'ChatGPT · 桌面活动':'ChatGPT · Desktop activity','正在连接工作室':'Connecting to studio',
  '桌面侧栏显示工作中，未计入 Codex 工时':'Working in the desktop sidebar. Excluded from Codex hours.',
  '桌面端报告后台活动，未计入 Codex 工时':'Background activity reported by the desktop app. Excluded from Codex hours.',
  '悬停查看对话 · 双击 Codex 工位打开原会话':'Hover for details. Double-click a Codex desk to reopen its thread.',
  '{0} 个活动对话':'{0} active chats','等待工位':'Waiting for a desk',
  '暂时无法读取 ChatGPT 侧栏':'ChatGPT sidebar unavailable',
  '暂时无法读取 ChatGPT 桌面状态':'ChatGPT desktop status unavailable',
  '当前 Node.js 版本不支持桌面状态表':'This Node.js version cannot read the desktop status database',
  '{0} 开始':'Started at {0}','未连接本机 Codex':'Local Codex unavailable',
  '{0} 人工作中':'{0} active','{0} 待显示':'{0} queued','部分日志不可读':'Some logs unavailable',
  '工作室素材加载失败，请重新启动 IamBoss 并刷新。':'Studio assets could not load. Restart IamBoss and refresh.',
  '文件过大':'File too large','已有操作正在运行':'Another operation is in progress',
  '请确认仓库是你控制的私有仓库。':'Confirm that you control the private repository.',
  '请输入 GitHub SSH 或 HTTPS 仓库地址，不要在 URL 内嵌令牌。':'Enter a GitHub SSH or HTTPS URL without embedded credentials.',
  '远端分支与本机不匹配，请检查 data/sync-repo。':'Branch mismatch. Check data/sync-repo.',
  '本机快照路径异常，已停止同步。':'Invalid local snapshot path. Sync stopped.',
  '快照设备 ID 与文件名不匹配。':'Snapshot device ID does not match the filename.',
  '尚未配置专用私有仓库。':'Configure a dedicated private repository first.',
  '同步目录已存在但不是 Git 仓库，请检查 data/sync-repo。':'The sync folder exists but is not a Git repository. Check data/sync-repo.',
  '同步仓库地址与原地址不同。为保护旧数据，请先备份并重命名 data/sync-repo，再切换仓库。':'Repository URL changed. Back up and rename data/sync-repo before switching.',
  '同步仓库存在未提交修改，请在 data/sync-repo 中检查后重试。':'Uncommitted changes in data/sync-repo. Review them before retrying.',
  '设备目录必须是普通目录，不能使用链接。':'The device folder cannot be a symbolic link.',
  '无效的统计日期：':'Invalid report date: ','统计包含重复日期，请重新导出。':'Duplicate dates. Export the report again.',
  '需要 ccusage codex daily --json 或 weekly --json 的输出。':'Use the JSON output of ccusage codex daily or weekly.',
  '无效的设备快照':'Invalid device snapshot','无效的快照更新时间':'Invalid snapshot timestamp',
  '命令超时':'Command timed out','命令输出超出安全上限':'Command output exceeded the size limit','命令失败':'Command failed'
};

export function translate(language,key,...args){
  const text=language==='en'&&Object.hasOwn(english,key)?english[key]:key;
  return args.length?text.replace(/\{(\d+)\}/g,(_,i)=>args[i]):text;
}
export const language=()=>document.documentElement.lang;
export const t=(key,...args)=>translate(language(),key,...args);
export const dark=()=>document.documentElement.dataset.theme==='dark';

export function errorText(message=''){
  const prefix=['无效的统计日期：','命令失败','命令超时','命令输出超出安全上限'].find(key=>message.startsWith(key));
  return prefix?t(prefix)+message.slice(prefix.length):t(message);
}

export function bindLabels(root){
  const bindings=[];
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  while(walker.nextNode()){
    const node=walker.currentNode,key=node.data.trim();
    if(Object.hasOwn(english,key)){
      const value=node.data;
      bindings.push(()=>{node.data=value.replace(key,()=>t(key))});
    }
  }
  for(const el of root.querySelectorAll('[title],[aria-label],[placeholder]')){
    for(const attr of ['title','aria-label','placeholder']){
      const key=el.getAttribute(attr);
      if(Object.hasOwn(english,key))bindings.push(()=>el.setAttribute(attr,t(key)));
    }
  }
  return ()=>{for(const update of bindings)update()};
}
