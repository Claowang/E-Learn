# 技术英语生词本

给嵌入式软件工程师用的英文生词收集＋间隔重复复习工具。看到不认识的词或短语，扔进来，
它会给出**结合嵌入式语境**的解释（大模型 / 在线词典 / 离线词库三种来源可切换），
能发音，按 Anki 那套间隔重复算法安排复习，电脑和手机共用同一份词库。

## 功能

- **收录**：单词、短语、整句都能收；自动记录时间戳、来源文档、你遇到的**原句**（原句会让释义贴合你的真实语境）。
- **拼写检查**：单个单词查词时顺带判断拼写；疑似拼错会给出建议和「改用 / 保留原文」两个选项。
  选择「改用」会直接改掉词条拼写并重新查释义，**复习进度不会丢**；如果正确拼写已经在词库里，会自动合并。
  短语、缩写、型号不会被误判；老词条（升级前收录的）打开详情时也会补查一次。
- **词库管理**：列表每行右侧有删除按钮；详情里可以改拼写、改笔记和标签。
- **释义（三种来源，随时切换）**
  - 大模型：默认，解释最贴合技术语境，含技术语境说明、常见搭配、易混辨析、可直接抄用的写作例句、记忆钩子、缩写全称。
  - 在线词典：有道智云 / 百度翻译 / dictionaryapi.dev（免费无需 Key）。
  - 离线词库：ECDICT（340 万词条），无网络也能查。
- **发音**：默认用有道公开发音接口（免费、国内可直连），服务端缓存音频文件；失败时自动退到浏览器内置语音。支持英音/美音。
- **复习**：Anki 同源的调度方式（学习步长 + SM-2 式的间隔增长），四档评分并显示每档的下次间隔；支持键盘 1/2/3/4 评分、空格看答案。
- **每日一句 / 每日5词**：「每日」页按服务器本地日期展示 1 句 + 5 个技术英语词（音标、词性、释义、技术语境、例句、发音）。优先用已配置的大模型生成并按天缓存；没配 Key 或生成失败时自动回退到内置内容库（至少 20 句 / 50 词按天轮换），页面标明来源（AI 生成 / 内置内容）和原因，可手动「重试 AI 生成」。每日 5 词可逐个加入词库并进入复习队列；已在词库但缺释义的词条会补上释义，不重复建词、不额外调用大模型。
- **语法学习**：「语法」页内置 6 类 18 课（句子骨架、时态与语态、情态与虚拟、从句、非谓语与修饰、技术文档高频结构），每课含讲解、技术英语例句、常见错误和记忆提示；可标记已学 / 未学，进度保存在服务端，多设备一致。
- **统计**：待复习数量、连续打卡、近 30 天复习量、标签分布，以及「查了 3 次以上还没记住」的重点词提醒。
- **多设备**：服务端自建，浏览器（PWA 可加到手机主屏）访问同一份数据；离线时复习结果先存本地，联网后自动补传。

## Windows 桌面插件（推荐）

桌面版把现有学习功能包进一个自包含的 Windows 应用：托盘常驻、全局热键、桌面小组件、速记浮窗、复习浮窗和完整工作台。用户不需要安装 Node，不需要命令行。

### 启动

1. 解压 `release/english-learn-win32-x64.zip`。
2. 双击文件夹里的 **`启动技术英语生词本.cmd`**（便携启动器，重命名/解压到任意目录都能用）。首次启动会进入「首次使用」页，可导入旧的 `server/data`，也可以从空词库开始；释义来源（大模型 API Key）可以稍后配置。
3. 关闭主窗口会留在托盘；右键托盘菜单「退出」才真正退出。

> **关于 `--no-sandbox`**：在当前 Windows 11 Build 26200 上，Electron/Chromium 的进程沙箱会让应用以 `STATUS_BREAKPOINT` 退出。便携启动器 `启动技术英语生词本.cmd` 已带 `--no-sandbox`；直接双击 `english-learn.exe` 若闪退，请改用启动器。应用仍保持 `contextIsolation`、渲染进程无 Node 权限。若你的机器不需要这个兼容参数，可以编辑启动器或用命令行去掉它。
>
> 首版是未签名便携包，Windows SmartScreen 可能提示，需要「更多信息 → 仍要运行」。

### 快捷键与浮窗

| 操作 | 默认快捷键 | 说明 |
| --- | --- | --- |
| 快速收录 | `Ctrl+Alt+E` | 呼出/收起速记浮窗；剪贴板文本自动预填；Enter 收录，Ctrl+Enter 查词，Esc 收起 |
| 开始复习 | `Ctrl+Alt+R` | 呼出/收起复习浮窗；空格显示答案，1–4 评分 |
| 打开工作台 | 托盘菜单 | 七个页面：收录 / 每日 / 复习 / 词库 / 语法 / 统计 / 设置 |

- 收录采用「保存先于释义」：先保存词条并给出反馈，再异步查释义；断网、没 Key、模型失败都不会回滚已保存的词条。
- 重复收录不新增词条，保留首次收录时间和复习进度；有缓存释义时不再等待外部来源。
- 托盘显示今日待复习数与新词额度；每日提醒默认关闭，可在「设置 → 桌面插件」里开启并修改时间（应用运行时生效）。
- 快捷键、开机自启、提醒时间都在「设置 → 桌面插件」里修改。

### 桌面小组件

完成首次设置后，桌面右下角会出现一个常驻小组件（340×224，无边框、不占任务栏）：

- 显示 **待复习** 与 **今日新词额度**，随收录/复习实时刷新。
- 直接提供「快速收录」「开始复习」「打开工作台」三个入口。
- 「置顶」按钮让小组件始终显示在其他窗口之上；不置顶时贴在桌面层级。
- 可拖拽标题栏移动，位置会记住；关闭按钮只是隐藏，不会退出应用。
- 托盘菜单「显示桌面小组件」可重新打开/隐藏；「设置 → 桌面插件」也有同样开关和置顶开关。

> 这是应用内的独立桌面窗口，不是 Windows 11 官方 Widgets 面板。官方 Widgets 小组件需要额外做 MSIX + Windows App SDK 原生组件，Electron 不能直接注册；如果后续要做，需要单独立项。

### 数据位置

### 数据位置

- 桌面版数据：`%APPDATA%\english-learn\data`（旧数据导入、词库、复习进度、API 配置、发音缓存、可选的 ECDICT）。
- 导入旧数据时会复制 `english-learn.db`、WAL/SHM、`config.json`、`audio/`、`ecdict.db`/`ecdict.csv`；源目录只读，不移动、不删除。
- 旧数据导入只会在首次设置页或数据恢复页提供；替换前会自动备份到 `%APPDATA%\english-learn\backups`。
- 桌面版本机免登录（每次启动一次性 token）；服务只监听 `127.0.0.1`。手机/浏览器多端仍走下面的 `start.cmd` + 密码方式。

### 开发、测试与打包

```powershell
npm install                 # 根依赖：Electron、Playwright core、@electron/packager
npm --prefix web install    # 前端依赖
npm run desktop:dev         # 构建前端并启动 Electron（开发模式）

npm run test:server         # 服务端契约 + 每日/语法测试
npm run test:desktop        # 单元 + Electron E2E（19 项）
npm run desktop:pack        # 生成 release/english-learn-win32-x64/
npm run test:packaged       # 启动打包后的 exe，验证 API 与浮窗
npm run check:contrast      # 语义色对比度检查
```

测试通过 `--test-isolation=none` 运行，Electron E2E 用 CDP 连接并用 `--no-sandbox` 启动（见上方兼容说明）。E2E 会跳过真实全局热键注册、真实系统通知和开机自启，这几项需在桌面环境手工验证。

## 快速开始（Windows，浏览器模式）

```bat
:: 双击 start.cmd 也可以，它会自动装依赖、构建、启动
start.cmd
```

启动后浏览器打开 <http://localhost:8787>。**首次启动会在控制台打印一个随机登录密码**，请记下它，
登录后在「设置」里可以修改，也可以用命令重置：

```bat
npm run set-password -- 你的新密码
```

手动分步：

```bat
npm run setup     :: 安装前端依赖
npm run build     :: 构建前端
npm start         :: 启动服务（同时提供网页和 API）
```

改前端代码时用开发模式（两个窗口）：

```bat
dev.cmd
:: 或者分开跑
npm run dev:server
npm run dev:web
```

需要 Node.js 22.5 以上（用到内置的 `node:sqlite`，所以服务端**零第三方依赖**，不需要编译原生模块）。

## 首次使用要做的两件事

### 1. 配置大模型（推荐）

登录后进「设置 → 大模型」，填 Base URL、模型名和 API Key。任何 OpenAI 兼容接口都能用：

| 服务 | Base URL | 模型名 | 说明 |
| --- | --- | --- | --- |
| DeepSeek | `https://api.deepseek.com/v1` | `deepseek-chat` | 便宜、中文好、国内直连，默认选项 |
| 阿里通义 | `https://dashscope.aliyuncs.com/compatible-mode/v1` | `qwen-plus` | 有免费额度 |
| 智谱 GLM | `https://open.bigmodel.cn/api/paas/v4` | `glm-4-flash` | 有免费额度 |
| 硅基流动 / OpenRouter 等 | 各自文档 | 各自模型 | 通用 OpenAI 兼容层 |

没有 Key 也能用：启用「在线词典」里的 `dictionaryapi.dev`（免费不用 Key，但只有英文释义），
或者装离线词库。想先验证链路，可以跑 `npm run mock:llm` 起一个假模型，
把 Base URL 填成 `http://localhost:8899/v1`、Key 随便填——它返回的是固定占位内容，不能用来学习。

### 2.（可选）装离线词库

1. 到 [skywind3000/ECDICT](https://github.com/skywind3000/ECDICT) 的 Releases 下载 `stardict.7z`（里面有 `stardict.db`）
   或 `ecdict-csv.7z`。
2. **用 stardict.db**：解压后改名成 `ecdict.db`，放进 `server/data/` 目录即可。
3. **用 CSV**：转换一次即可

   ```bat
   node server/src/tools/import-ecdict.js D:\downloads\ecdict.csv
   ```

装好后在「设置 → 离线词库」点「测试离线查询」验证。个人使用免费，商用前请自行确认授权。

## 多设备同步怎么用

方案是**自建服务端 + 手机当网页 App 用**，不需要写手机原生 App：

1. 在常开的电脑（或服务器）上跑 `npm start`。
2. 手机浏览器打开 `http://<电脑的局域网IP>:8787`。
3. iOS Safari / Android Chrome 菜单里选「添加到主屏幕」，就变成一个全屏 App 图标了。
4. 如果网页和 API 不在同一个地址（比如网页部署在别处），在「设置 → 账号与地址 → 服务器地址」里填 API 地址。

要在外面（不连家里 WiFi）也能用，见 [docs/部署方案.md](docs/部署方案.md) 里的服务器建议。

## 数据与备份

- 全部数据在 `server/data/`：`english-learn.db`（词条、释义、复习进度）、`config.json`（配置与密码）、`audio/`（发音缓存）。
- 换机器把整个 `server/data/` 拷过去就行。
- 「设置 → 数据」里可以导出全部词条为 JSON。
- `server/data/` 已在 `.gitignore` 里，不会被提交。

## 每日 / 语法接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/daily` | 当天的每日一句 + 每日5词（含是否已在词库）；`?retry=1` 仅在当天缓存为内置内容时重试一次大模型 |
| `POST` | `/api/daily/add` | body `{ date, index, word }`：把当天第 `index` 个词加入词库；跨天或当天内容已被更新返回 409 |
| `GET` | `/api/grammar` | 语法课程列表（6 类 18 课）与已学统计 |
| `GET` | `/api/grammar/:id` | 单课详情与已学状态 |
| `PUT` | `/api/grammar/:id/progress` | body `{ learned: boolean }`：标记已学 / 未学 |

所有接口都走现有登录鉴权；日期按服务端本地日期计算。

## 目录结构

```
server/                     零依赖 Node 服务端（同时托管前端静态文件）
  src/index.js              HTTP 服务、静态文件、路由入口
  src/api.js                所有 API 与鉴权
  src/db.js                 SQLite 表结构与数据访问
  src/srs.js                间隔重复调度算法
  src/daily.js              每日一句 / 每日5词（生成、按天缓存、内置兜底）
  src/daily-fallback.js     内置每日内容库
  src/grammar.js            语法课程与已学进度
  src/grammar-content.js    内置 6 类 18 课语法课程
  src/providers/            三种释义来源 + 发音
  src/tools/import-ecdict.js  离线词库导入
  src/tools/mock-llm.js       假模型，用于验证链路
  data/                     运行时数据（词库、配置、音频缓存）
web/                        React + Vite 的 PWA 前端
  src/views/                收录 / 每日 / 复习 / 词库 / 语法 / 统计 / 设置
  src/api.ts                接口封装、离线复习队列
  tools/make-icons.py       重新生成 PWA 图标
docs/需求草案.md            需求与设计取舍
docs/部署方案.md            服务器 / 内网穿透选型建议
docs/superpowers/specs/     桌面插件设计文档
docs/superpowers/plans/     桌面插件实现计划

desktop/                    Electron 宿主、插件声明、preload 与单元/E2E 测试
  main.cjs                  应用生命周期、托盘、热键、浮窗、服务、IPC
  preload.cjs               window.desktop 白名单 bridge
  lib/                      服务/设置/布局/提醒/数据导入等宿主能力
  plugins/learning/         第一方学习插件的宿主侧声明
  test/                     Playwright CDP E2E + 单元测试

scripts/                    对比度检查、Windows 便携包打包
server/test/                服务端桌面契约测试
release/                    打包输出（git 忽略）
```

## 已知边界

- 单用户：只有一个登录密码，没有多账号体系（本来就是给自己用的）。
- 大模型释义按词条缓存，换来源会在词条里保留多份释义；同一词条重复查询会累加「查询次数」，用来做「查了很多次还没记住」的提示。
- 离线只支持**复习**排队补传和已缓存词条的查看；离线**新增生词**需要联网（会提示失败）。
- 服务端默认监听 `0.0.0.0:8787`，暴露到公网前请务必设置强密码，或参考部署文档用 Tailscale / Cloudflare Tunnel 避免直接开放端口。
- 发音走的是有道公开接口，属非官方用法；如果哪天失效了，把「设置 → 发音来源」切成关闭，就用浏览器内置语音。
- 桌面版首版只做深色主题、Windows x64、未签名便携包；不做截图 OCR、自动复制选中文本、剪贴板监听、浏览器/IDE 扩展、Windows 11 官方 Widgets 面板和插件市场。
- 桌面版关闭主窗口只隐藏到托盘；再次启动 exe 会唤醒已运行的实例。
- 每日提醒依赖应用运行；Windows 勿扰/全屏时通知可能被抑制。
- 当前构建机器的 Windows 11 Build 26200 上 Electron 沙箱会启动崩溃，便携启动器带 `--no-sandbox`；详见上方「Windows 桌面插件」。
