# 技术英语生词本 Windows 桌面插件 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use executing-plans (recommended) or subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 按已批准的设计，把「技术英语生词本」交付为可用的 Windows 桌面插件：Electron 宿主 + 第一方学习插件，托盘/全局热键/速记与复习浮窗，复用现有 React 前端与 Node/SQLite 服务，保存先于释义，可导入旧数据，并产出经过验证的 Windows x64 便携包。

**Architecture:** Electron 主进程是通用宿主（窗口、托盘、热键、剪贴板、通知、本地服务、数据复制、`app://desktop` 协议）；`desktop/plugins/learning/plugin.cjs` 声明学习插件的服务、数据、命令、surface 和首次设置路由。渲染进程仍加载 `web/dist`，复用现有 React 页面；插件 UI 注册表把五个工作台页、两个浮窗和首次设置页注入 App。所有数据仍走现有 HTTP API + `node:sqlite`，桌面本机用一次性 token 免登录，服务只监听 `127.0.0.1`。

**Tech Stack:** Electron 45.8.2（Node 24.24，内置 `node:sqlite`）、React 18 + Vite 5 + TypeScript、现有零依赖 Node HTTP 服务、`node:test`、`playwright-core`（仅 Electron 驱动，不下载浏览器）、`@electron/packager`（win32-x64 便携目录）。

**Spec:** `docs/superpowers/specs/2026-12-21-windows-desktop-plugin-design.md`

## Global Constraints

- 用户约定：**所有 git 操作由用户执行，AI 不执行任何 git 命令**（包括只读命令、脚本内的 git、其他 agent 代跑）。每个任务结束时只做实现与验证；交付说明里再给用户建议的 git 命令。
- 绝不写入、移动或删除 `server/data` 里的真实数据；测试只用临时目录和临时副本。
- 服务端零第三方依赖；不新增数据库表、不改现有表结构、不做 schema 迁移。
- 本地服务只监听 `127.0.0.1`；桌面版本机免登录只接受一次性 `EL_DESKTOP_TOKEN`：不改变浏览器/PWA 的密码登录路径。
- 新增运行时依赖只允许出现在 devDependencies（Electron、测试、打包）；渲染端不直接 `require`/`import` Node 模块。
- Electron 固定 45.x（已验证 45.8.2，Node 24.24.0），只交付 win32-x64。
- 窗口初始尺寸必须按工作区裁剪；最小尺寸不能导致 1366×768 @150% 无法完整显示。
- 视觉沿用现有深蓝 + 青色语义 token；**首版不做浅色/跟随系统主题**；不用 emoji 做结构图标；正文不得小于 12px。
- 不做自动读取选中文本、剪贴板监听、OCR、浏览器/IDE 扩展、插件市场、NSIS 安装器、自动更新、代码签名。
- 所有新增界面文案用中文；关键状态使用 `aria-live`，输入框在中文输入法组合态（`isComposing`）不得提交。
- 构建与测试时把 npm/Electron 缓存放在工作区：`--cache .npm-cache`、`ELECTRON_CACHE=<workspace>\.electron-cache`。不要写入用户主目录缓存。
- 测试使用 `node:test`（服务端）和 `playwright-core` 的 `_electron`（Electron E2E）；E2E 设置 `EL_E2E=1` 时宿主跳过真实全局热键注册，避免占用用户系统热键，真实热键另做手工验证。

## Review Focus

1. **本地服务未就绪、端口冲突、旧数据损坏**：主窗口不能空白或卡死；必须给出中文原因、重试/恢复入口，恢复页在服务未启动时也能打开。
2. **外部来源慢/失败、重复收录、缓存命中**：保存反馈必须先于释义；失败后词条仍在、重试不重复累计查询次数；重复词优先缓存且不新增行。
3. **旧数据导入/替换（含 WAL/SHM、config、audio、ecdict）**：源目录只读；未初始化时可直接导入；已初始化时必须备份后替换；复制失败要回滚，不能产生半套数据。
4. **剪贴板/输入边界**：空剪贴板、超长文本（截到 500 字）、多行文本、中文输入法、按 Esc/隐藏再打开，不能误提交、崩溃、丢草稿或覆盖用户剪贴板。
5. **多显示器/高 DPI/预创建隐藏浮窗**：1366×768 @150%、多屏、重复呼出、关闭到托盘、再次打开时，窗口都在工作区内且不泄漏进程/端口/隐藏窗口焦点。

以上 5 类在 Task 1/2（服务）、Task 4/6（取词）、Task 8（导入）、Task 5/7（窗口与浮窗）各有测试或手工验收；Task 10 检查对比度，Task 11 做最终打包验证。

## File Structure

**服务端**
- `server/src/api.js` — 增加 desktop token 认证、`created` 标记、`countLookup`；不改表结构。
- `server/src/index.js` — `EL_DESKTOP` 时使用 `EL_HOST`/`EL_PORT`。
- `server/test/helpers.js` — 临时服务、mock-llm、HTTP 请求助手。
- `server/test/desktop-contract.test.js` — 服务端契约测试。

**Electron 宿主**
- `desktop/main.cjs` — 应用生命周期、协议、窗口、托盘、快捷键、服务、IPC 的总装。
- `desktop/preload.cjs` — `window.desktop` 白名单 bridge。
- `desktop/lib/plugins.cjs` — 扫描/校验插件描述。
- `desktop/lib/service.cjs` — 找空闲端口、启动 Electron-as-Node 子进程、健康检查、停止。
- `desktop/lib/settings.cjs` — `desktop-settings.json` 读写与默认值。
- `desktop/lib/layout.cjs` — 窗口尺寸按工作区裁剪、浮窗定位。
- `desktop/lib/hotkeys.cjs` — 快捷键校验、注册/回滚辅助。
- `desktop/lib/tray.cjs` — 托盘图标与菜单。
- `desktop/lib/reminders.cjs` — 每日提醒纯判定函数。
- `desktop/lib/data-store.cjs` — 数据标记、导入、备份、回滚。
- `desktop/plugins/learning/plugin.cjs` — 学习插件宿主侧声明。
- `desktop/test/helpers.mjs` — Playwright Electron 启动与 API 助手。
- `desktop/test/host.e2e.test.mjs`、`capture-page.e2e.test.mjs`、`capture-surface.e2e.test.mjs`、`review.e2e.test.mjs`、`setup.e2e.test.mjs`、`settings.e2e.test.mjs`、`units.test.mjs`。
- `scripts/package-desktop.mjs` — 组装资源并调用 `@electron/packager`。

**渲染端**
- `web/src/desktop.d.ts` — `window.desktop` 类型。
- `web/src/api.ts` — 桌面 base/token 优先；`createWord` 返回类型加 `created`。
- `web/src/main.tsx` — 桌面跳过 service worker；按 `?surface=` 选择 SurfaceApp。
- `web/src/App.tsx` — 使用插件注册表；支持 `#/words?word=<id>`、`#/desktop-setup`、宿主导航。
- `web/src/plugins/types.ts`、`registry.ts`、`learning/index.tsx` — 插件 UI 类型、注册表、学习插件的工作台/浮窗/首次页。
- `web/src/plugins/learning/CaptureSurface.tsx`、`ReviewSurface.tsx`、`SetupPage.tsx`、`DesktopSettings.tsx`。
- `web/src/surfaces/SurfaceApp.tsx`、`SurfaceShell.tsx`。
- `web/src/hooks/useWordCapture.ts` — 全量收录页与速记浮窗共用的取词逻辑。
- `web/src/views/Capture.tsx`、`Review.tsx`、`Words.tsx`、`Settings.tsx` — 接入新逻辑。
- `web/src/components.tsx` — `DefinitionView` 的 compact 变体。
- `web/src/styles.css` — 浮窗外壳、焦点、对比度、reduced-motion。
- `scripts/check-contrast.mjs` — 语义色对比度检查。

**文档/配置**
- `package.json`、`.gitignore`、`README.md`、`web/tools/make-icons.py`（生成 `.ico`）。

---

### Task 1: 服务端桌面契约

**Files:**
- Modify: `server/src/api.js:288-368`, `server/src/api.js:825-838`, `server/src/api.js:887-898`
- Modify: `server/src/index.js:176-177`
- Create: `server/test/helpers.js`, `server/test/desktop-contract.test.js`
- Modify: `package.json`（加 `test:server` 脚本）

**Interfaces:**
- 环境变量：`EL_DESKTOP=1` 时服务使用 `EL_HOST`/`EL_PORT`；`EL_DESKTOP_TOKEN` 作为本地 bearer。
- `POST /api/words` 返回 `{ item, lookup, created: boolean }`。
- `POST /api/lookup` 接受可选 `countLookup: true`；带 `wordId` 时在**发起查询前**累加 `lookup_count`。
- `authenticate(req)` 先接受 `EL_DESKTOP_TOKEN` 等值 token，否则走现有 `verifyToken`。
- `server/test/helpers.js` 导出 `freePort()`, `startServer({ dataDir, token, password }) -> { baseUrl, stop }`, `startMockLlm() -> { baseUrl, stop }`, `api(baseUrl, token, method, path, body) -> { status, body }`, `waitFor(fn, timeoutMs)`。

- [ ] **Step 1: 写服务端契约测试（先失败）**

`server/test/desktop-contract.test.js`：
```js
test('desktop token works; anonymous and wrong token are rejected; password login still works', async () => {
  const server = await startServer({ dataDir: await tempDir(), token: 'desk-token' });
  try {
    assert.equal((await api(server.baseUrl, 'desk-token', 'GET', '/api/config')).status, 200);
    assert.equal((await fetch(server.baseUrl + '/api/config')).status, 401);
    assert.equal((await api(server.baseUrl, 'wrong', 'GET', '/api/config')).status, 401);
    const login = await api(server.baseUrl, '', 'POST', '/api/auth/login', { password: 'test-password' });
    assert.equal(login.status, 200);
    assert.ok(login.body.token);
  } finally { await server.stop(); }
});

test('createWord reports created true then false without duplicating the row', async () => {
  const server = await startServer({ dataDir: await tempDir(), token: 'desk-token' });
  try {
    const first = await api(server.baseUrl, 'desk-token', 'POST', '/api/words', { text: 'register', lookup: false });
    assert.equal(first.body.created, true);
    assert.equal(first.body.lookup, null);
    const second = await api(server.baseUrl, 'desk-token', 'POST', '/api/words', { text: 'register', lookup: false });
    assert.equal(second.body.created, false);
    const list = await api(server.baseUrl, 'desk-token', 'GET', '/api/words?search=register');
    assert.equal(list.body.total, 1);
  } finally { await server.stop(); }
});

test('save-first lookup fills the definition; countLookup increments on attempt, not on retry', async () => {
  const llm = await startMockLlm();
  const server = await startServer({ dataDir: await tempDir(), token: 'desk-token' });
  try {
    await api(server.baseUrl, 'desk-token', 'PUT', '/api/config', {
      providers: { llm: { enabled: true, baseUrl: llm.baseUrl + '/v1', model: 'mock', apiKey: 'x' } },
      lookup: { defaultProvider: 'llm' }
    });
    const created = await api(server.baseUrl, 'desk-token', 'POST', '/api/words', { text: 'assert', lookup: false });
    const id = created.body.item.id;
    const first = await api(server.baseUrl, 'desk-token', 'POST', '/api/lookup', {
      text: 'assert', wordId: id, provider: 'llm', force: false, countLookup: true
    });
    assert.equal(first.status, 200);
    assert.equal(first.body.ok, true);
    let detail = await api(server.baseUrl, 'desk-token', 'GET', '/api/words/' + id);
    assert.equal(detail.body.item.lookupCount, 1);
    assert.ok(detail.body.item.definition);
    await llm.stop();
    const failed = await api(server.baseUrl, 'desk-token', 'POST', '/api/lookup', {
      text: 'assert', wordId: id, provider: 'llm', force: false, countLookup: true
    });
    assert.equal(failed.status, 502);
    detail = await api(server.baseUrl, 'desk-token', 'GET', '/api/words/' + id);
    assert.equal(detail.body.item.lookupCount, 2, 'attempt is counted');
    const retry = await api(server.baseUrl, 'desk-token', 'POST', '/api/lookup', {
      text: 'assert', wordId: id, provider: 'llm', force: false, countLookup: false
    });
    assert.equal(retry.status, 502);
    detail = await api(server.baseUrl, 'desk-token', 'GET', '/api/words/' + id);
    assert.equal(detail.body.item.lookupCount, 2, 'failed retry is not counted again');
  } finally { await server.stop(); await llm.stop(); }
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `node --test server/test/desktop-contract.test.js`
Expected: FAIL：server 没监听随机端口 / 桌面 token 401 / `created` 缺失 / `countLookup` 不生效。

- [ ] **Step 3: 实现最小服务端修改**

- `server/src/index.js`：`const host = process.env.EL_DESKTOP ? (process.env.EL_HOST || '127.0.0.1') : currentConfig().host || '0.0.0.0'; const port = process.env.EL_DESKTOP ? Number(process.env.EL_PORT || 8787) : currentConfig().port || 8787;`
- `server/src/api.js`：在 `createWord` 里于 `findWordByKey` 后记录 `const created = !row;`，返回体加 `created`；在 `/api/lookup` 分支里，`if (body?.countLookup && body.wordId) bumpLookup(body.wordId);`（在调用 `lookupAndCache` 之前）；`authenticate` 在 `verifyToken` 前用 `timingSafeEqual` 比对 `process.env.EL_DESKTOP_TOKEN`，匹配返回 `{ sub: 'owner', desktop: true }`。
- 不改 `createWord` 既有 `lookup:true` 行为；`lookup:false` 仍不计数（由调用方显式 `countLookup:true` 计数一次）。

- [ ] **Step 4: 运行测试确认通过**

Run: `node --test server/test/desktop-contract.test.js`
Expected: PASS（3 tests）。

- [ ] **Step 5: 加根脚本并记录手工验证方法**

`package.json` 增加 `"test:server": "node --test server/test/desktop-contract.test.js"`。在交付说明中记录：`EL_HOST=127.0.0.1` 时服务只监听本机。

---

### Task 2: Electron 宿主骨架 + 桌面认证 + `app://desktop`

**Files:**
- Modify: `package.json`（`main`、`desktop:dev`、devDependencies）
- Modify: `.gitignore`（`.npm-cache/`、`.electron-cache/`、`release/`）
- Create: `desktop/main.cjs`, `desktop/preload.cjs`, `desktop/lib/plugins.cjs`, `desktop/lib/service.cjs`, `desktop/lib/settings.cjs`, `desktop/plugins/learning/plugin.cjs`
- Create: `web/src/desktop.d.ts`, modify `web/src/api.ts`, `web/src/main.tsx`
- Create: `desktop/test/helpers.mjs`, `desktop/test/host.e2e.test.mjs`

**Interfaces:**
- `loadPlugins(pluginsDir) -> PluginDescriptor[]`。
- `findFreePort() -> Promise<number>`；`startService({ plugin, context, logFile }) -> Promise<{ baseUrl, port, stop }>`，`context = { userDataDir, appRoot, webDist, dataDir, authToken }`。
- `SettingsStore(file)` 读写 JSON；默认 `{ version: 1, hotkeys: {}, autoStart: false, reminder: { enabled: false, time: '20:00', lastSentDate: '' }, completedPlugins: [] }`。
- bridge 至少有 `getApiBase()`, `getAuthToken()`；`web/src/api.ts` 在桌面模式下优先使用它们；`main.tsx` 在 `window.desktop` 存在时不注册 service worker。

- [ ] **Step 1: 安装 devDependencies**

```powershell
$env:ELECTRON_CACHE="$PWD\.electron-cache"
npm install --cache .npm-cache --save-dev electron@45.8.2 playwright-core @electron/packager
```
Expected: 根 `node_modules` 有 `electron`、`playwright-core`；`node_modules/electron/dist/electron.exe` 存在。

- [ ] **Step 2: 写宿主启动 E2E（先失败）**

`desktop/test/helpers.mjs` 提供 `tempDir`、`writeDesktopSettings`、`launchApp({ userDataDir, env, skipSetup, clipboard })`、`pageForSurface(app, id)`、`api(main, method, path, body)`、`closeApp`。`launchApp` 用 `_electron.launch({ args: ['.'], cwd: repoRoot, env: { ...process.env, EL_E2E: '1', EL_USER_DATA_DIR, EL_E2E_CLIPBOARD: clipboard, ...env } })`。

`desktop/test/host.e2e.test.mjs`：
```js
test('host loads workbench with desktop token against a healthy local service', async () => {
  const userDataDir = await tempDir('el-host-');
  const { app, main } = await launchApp({ userDataDir });
  try {
    await main.getByText('收录生词').waitFor({ state: 'visible', timeout: 15000 });
    const info = await main.evaluate(() => ({
      base: window.desktop.getApiBase(),
      token: window.desktop.getAuthToken()
    }));
    assert.match(info.base, /^http:\/\/127\.0\.0\.1:\d+$/);
    assert.ok(info.token.length >= 32);
    const health = await (await fetch(info.base + '/api/health')).json();
    assert.equal(health.ok, true);
    assert.equal(await main.getByText('登录').count(), 0);
  } finally {
    await closeApp(app);
    await rm(userDataDir, { recursive: true, force: true });
  }
});
```

- [ ] **Step 3: 运行 E2E 确认失败**

Run: `npm run build` 然后 `node --test desktop/test/host.e2e.test.mjs`
Expected: FAIL（尚无 Electron 入口 / bridge / 服务启动）。

- [ ] **Step 4: 实现宿主骨架**

- `desktop/main.cjs`：在 `app.whenReady()` 前设置 `userDataDir = process.env.EL_USER_DATA_DIR || app.getPath('userData')`（调用 `app.setPath('userData', userDataDir)`）；生成 `authToken = randomBytes(32).toString('hex')`；`protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }])`；加载插件、启动本地服务；注册 `app://desktop` 协议，从 `web/dist` 提供静态文件（含 SPA fallback）；创建主窗口 `app://desktop/index.html#/capture`；IPC 处理 `host:get-api-base`/`host:get-auth-token`（`ipcMain.on` + `returnValue`）。
- `desktop/lib/service.cjs`：用 `findFreePort` 找端口；`spawn(process.execPath, [entry], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', ...plugin.service.env(context) }, stdio: ['ignore','pipe','pipe'] })`；把 stdout/stderr 写入 `userData/logs/server.log`；轮询 `healthPath`；`stop()` 先 `kill()` 再等待退出。
- `desktop/lib/plugins.cjs`：读取 `desktop/plugins/*/plugin.cjs`，校验 `id/service/surfaces/commands`。
- `desktop/lib/settings.cjs`：`SettingsStore` 实现读写、校验 JSON、默认值。
- `web/src/desktop.d.ts`：声明 `DesktopBridge` 与 `window.desktop`；`web/src/api.ts` 的 `getApiBase()` 先查 `window.desktop?.getApiBase?.()`，`getToken()` 先查 `window.desktop?.getAuthToken?.()`；`setToken` 在桌面模式下不清除桌面 token。
- `web/src/main.tsx`：`if ('serviceWorker' in navigator && !window.desktop && import.meta.env.PROD)`。
- 主窗口 `webPreferences`：`preload`, `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`。

- [ ] **Step 5: 运行构建与 E2E 确认通过**

Run: `npm run build && node --test desktop/test/host.e2e.test.mjs`
Expected: PASS（1 test）。若 `app://desktop` 到 `http://127.0.0.1` 的 fetch 被 CORS/混合内容拦截，按 spec 的兜底先改成固定本机端口加载，再保留桌面 token；同时记录原因。

---

### Task 3: 插件 UI 注册表、工作台、词条深链与 surface 挂载点

**Files:**
- Create: `web/src/plugins/types.ts`, `web/src/plugins/registry.ts`, `web/src/plugins/learning/index.tsx`, `web/src/plugins/learning/CaptureSurface.tsx`（占位）, `web/src/plugins/learning/ReviewSurface.tsx`（占位）, `web/src/surfaces/SurfaceApp.tsx`
- Modify: `web/src/App.tsx`, `web/src/main.tsx`, `web/src/views/Words.tsx`

**Interfaces:**
```ts
// web/src/plugins/types.ts
export type Notify = (text: string, kind?: 'ok' | 'error' | 'info') => void;
export interface WorkbenchContext {
  config: AppConfig | null; notify: Notify; refreshKey: number; online: boolean;
  onSaved: () => void; onConfigChange: (config: AppConfig) => void; onLogout: () => void;
  initialWordId?: string;
}
export interface SurfaceContext { config: AppConfig | null; notify: Notify; onDataChanged: () => void; }
export interface WorkbenchTab { key: string; label: string; icon: ComponentType<{ className?: string }>; }
export interface LearningPluginUI {
  id: 'learning';
  tabs: WorkbenchTab[];
  renderWorkbench(tab: string, ctx: WorkbenchContext): ReactNode;
  renderSurface(surface: string, ctx: SurfaceContext): ReactNode;
  getBadgeStats(): Promise<{ dueTotal: number; newAllowance: number }>;
}
```
- `appPlugin`：`registry.ts` 导出当前注册的学习插件。
- `Words` 新增可选 `initialWordId?: string`，复用同一个详情加载逻辑打开词条。
- `App` 路由：`#/<tab>`、`#/words?word=<id>`；监听 `window.desktop?.onNavigate(route => { location.hash = route; })`。
- `SurfaceApp`：读取 `?surface=`，加载 config、提供 `Toasts`，调用 `appPlugin.renderSurface(surface, ctx)`。

- [ ] **Step 1: 写深链 E2E（先失败）**

`desktop/test/host.e2e.test.mjs` 增加：
```js
test('workbench tabs come from the plugin and word deep link opens the detail modal', async () => {
  const userDataDir = await tempDir('el-deeplink-');
  const { app, main } = await launchApp({ userDataDir });
  try {
    for (const label of ['收录', '复习', '词库', '统计', '设置']) {
      await main.getByText(label, { exact: true }).first().waitFor();
    }
    const created = await api(main, 'POST', '/api/words', { text: 'register', lookup: false });
    await main.evaluate((id) => { location.hash = '#/words?word=' + id; }, created.body.item.id);
    await main.getByText('拼写（改完会自动用新拼写重新查询）').waitFor();
  } finally { await closeApp(app); await rm(userDataDir, { recursive: true, force: true }); }
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npm run build && node --test desktop/test/host.e2e.test.mjs`
Expected: FAIL（插件注册表不存在 / 深链未实现）。

- [ ] **Step 3: 实现注册表与工作台**

- 把 `App.tsx` 的 `TABS`、五个页面的渲染迁到 `web/src/plugins/learning/index.tsx` 的 `renderWorkbench`；App 只消费 `appPlugin.tabs` 与 `appPlugin.renderWorkbench(tab, ctx)`。
- App 的 hash 解析拆成 `tab` 与 `wordId`；`Words` 接收 `initialWordId`，在 `useEffect` 中调用 `api.getWord(id)` 并复用详情字段填充逻辑。
- 监听 `window.desktop.onNavigate`，收到 `#/words?word=...` 时更新 hash。
- `CaptureSurface.tsx`/`ReviewSurface.tsx` 先返回 `SurfaceShell` 占位（“快速收录（准备中）”“复习（准备中）”），`main.tsx` 在 `?surface=` 存在时渲染 `SurfaceApp`。
- `SurfaceApp` 在 config 加载失败时显示可读错误与重试，不阻塞占位界面。

- [ ] **Step 4: 运行构建与 E2E 确认通过**

Run: `npm run build && node --test desktop/test/host.e2e.test.mjs`
Expected: PASS（2 tests）。

---

### Task 4: 共享取词 hook + 全量收录页（保存先于释义）

**Files:**
- Create: `web/src/hooks/useWordCapture.ts`
- Modify: `web/src/views/Capture.tsx`, `web/src/api.ts`
- Create: `desktop/test/capture-page.e2e.test.mjs`

**Interfaces:**
```ts
export type CapturePhase =
  | 'idle' | 'saving' | 'looking' | 'done' | 'lookupFailed'
  | 'querying' | 'queryDone' | 'queryFailed';

export function useWordCapture(options: {
  notify: Notify;
  onSaved?: () => void;
  defaultProvider?: string;
}): {
  text: string; setText(v: string): void;
  sourceDoc: string; setSourceDoc(v: string): void;
  sourceSentence: string; setSourceSentence(v: string): void;
  tagText: string; setTagText(v: string): void;
  provider: string; setProvider(v: string): void;
  busy: boolean;
  phase: CapturePhase;
  error: string | null;
  saved: Word | null;
  created: boolean;
  result: LookupResult | null;
  activeProvider: string; setActiveProvider(v: string): void;
  spellHint: { suggestion: string; reason: string } | null;
  fixing: boolean;
  encounterCount: number | null;
  capture(): Promise<void>;
  queryOnly(): Promise<void>;
  retryLookup(): Promise<void>;
  saveFromQuery(): Promise<void>;
  applySpellingFix(): Promise<void>;
  keepOriginalSpelling(): Promise<void>;
  reset(): void;
  setError(v: string | null): void;
};
```
- `capture()`：`createWord({ lookup:false })` → 立即设置 `saved/created/encounterCount = item.lookupCount + 1` 与 `phase='looking'` → 调 `/api/lookup`（`wordId, force:false, countLookup:true`）→ 成功则 `getWord` 刷新 `saved`，失败则保留 `saved` 并设 `phase='lookupFailed'`。保存失败保留输入并设 `error`。
- `queryOnly()` 不保存、不计数；`saveFromQuery()` 走 `capture()`（会重新请求来源）。
- `retryLookup()` 不传 `countLookup`；`provider` 变更由调用方决定是否重新查。
- 拼音/缩写等非单词不提示拼写；`isComposing` 由组件拦截。

- [ ] **Step 1: 写全量收录页 E2E（先失败）**

`desktop/test/capture-page.e2e.test.mjs`：
```js
test('capture page saves before lookup, shows cached result, and can save a query-only result', async () => {
  const llm = await startMockLlm();
  const { app, main } = await launchApp({ userDataDir: await tempDir('el-capture-page-') });
  try {
    await configureLlm(main, llm.baseUrl);
    await main.locator('#word-input').fill('register');
    let release; const gate = new Promise((resolve) => { release = resolve; });
    await main.route('**/api/lookup', async (route) => { await gate; await route.continue(); });
    await main.getByRole('button', { name: '收录', exact: true }).click();
    await main.getByText(/已收录/).waitFor({ timeout: 1000 });
    release();
    await main.getByText('register（示例释义）').waitFor();
    const list = await api(main, 'GET', '/api/words?search=register');
    assert.equal(list.body.total, 1);
    await main.locator('#word-input').fill('power cycle');
    await main.getByRole('button', { name: '查词', exact: true }).click();
    await main.getByText('未保存').waitFor();
    await main.getByRole('button', { name: '收录并保存', exact: true }).click();
    await main.getByText(/已收录/).waitFor();
    const list2 = await api(main, 'GET', '/api/words?search=power%20cycle');
    assert.equal(list2.body.total, 1);
  } finally { await app.unroute('**/api/lookup').catch(() => {}); await closeApp(app); await llm.stop(); }
});
```
（`configureLlm` 用 `PUT /api/config` 设置 `providers.llm` 与 `lookup.defaultProvider='llm'`。）

- [ ] **Step 2: 运行 E2E 确认失败**

Run: `npm run build && node --test desktop/test/capture-page.e2e.test.mjs`
Expected: FAIL（按钮仍为旧名 / 无“未保存” / 保存与释义耦合）。

- [ ] **Step 3: 实现 hook 并改造 Capture 页**

- 从现有 `Capture.tsx` 抽出保存、查词、拼写处理、删除等逻辑到 `useWordCapture`；保留原 `DefinitionView`、`SpellingBanner`、`providerOptions` 的渲染。
- 按钮文案改成「收录」「查词」；空态说明改成「收录会保存并加入复习队列；查词只看释义，不保存」。查询结果增加「收录并保存」按钮。
- 输入 `Ctrl+Enter` 走 `capture()`；输入法组合态不提交。
- `api.createWord` 返回类型加上 `created: boolean`；`App`/`Capture` 的 `onSaved` 在 `createWord` 成功后调用，刷新队列角标。
- 保存失败时输入、来源、原句、标签不清空；释义失败时保留已保存词条。

- [ ] **Step 4: 运行服务端测试 + 构建 + E2E 确认通过**

Run: `npm run test:server && npm run build && node --test desktop/test/capture-page.e2e.test.mjs`
Expected: PASS。

---

### Task 5: 宿主外壳（托盘、全局热键、隐藏浮窗、剪贴板、桥扩展）

**Files:**
- Create: `desktop/lib/layout.cjs`, `desktop/lib/hotkeys.cjs`, `desktop/lib/tray.cjs`
- Modify: `desktop/main.cjs`, `desktop/preload.cjs`, `desktop/plugins/learning/plugin.cjs`
- Modify: `web/src/desktop.d.ts`, `desktop/test/host.e2e.test.mjs`
- Create: `desktop/test/units.test.mjs`

**Interfaces:**
- bridge 增加：`openSurface(id)`, `hideSurface()`, `openWorkbench(route?)`, `onNavigate(cb)`, `onSurfaceShown(cb)`, `setBadge(pluginId, { dueTotal, newAllowance })`, `getSettings()`。
- `onSurfaceShown` 回调参数：`{ surface: string; clipboard?: string }`。
- `fitSize({ width, height, minWidth, minHeight }, workArea, margin=16) -> { width, height }`；`topCenter(workArea, width, height, top=24) -> { x, y }`。
- 插件描述学习插件：`surfaces.capture/review`、`commands.capture/review`、`tray`；默认热键使用 `Control+Alt+E`、`Control+Alt+R`。
- 宿主 `EL_E2E=1` 时不调用 `globalShortcut.register`，但 `getSettings().commands` 仍返回快捷键；真实热键手工验证。

- [ ] **Step 1: 写窗口/设置单元测试（先失败）**

`desktop/test/units.test.mjs`：
```js
test('fitSize keeps windows inside 1366x768 at 150% (911x485 work area)', () => {
  assert.deepEqual(fitSize({ width: 1120, height: 760, minWidth: 780, minHeight: 420 }, { x: 0, y: 0, width: 911, height: 485 }), { width: 895, height: 469 });
  assert.deepEqual(fitSize({ width: 480, height: 600, minWidth: 360, minHeight: 320 }, { x: 0, y: 0, width: 911, height: 485 }), { width: 480, height: 469 });
});
test('topCenter centers a surface on the cursor display with 24px top margin', () => {
  assert.deepEqual(topCenter({ x: 1920, y: 0, width: 1920, height: 1040 }, 420, 600), { x: 2670, y: 24 });
});
test('settings store persists completed setup and hotkey overrides', () => {
  const store = new SettingsStore(file);
  store.markSetupComplete('learning');
  store.setHotkey('learning:capture', 'Control+Alt+Shift+E');
  assert.equal(new SettingsStore(file).isSetupComplete('learning'), true);
  assert.equal(new SettingsStore(file).getHotkey('learning:capture', 'Control+Alt+E'), 'Control+Alt+Shift+E');
});
```

- [ ] **Step 2: 运行单元测试确认失败**

Run: `node --test desktop/test/units.test.mjs`
Expected: FAIL（模块不存在）。

- [ ] **Step 3: 写宿主外壳 E2E（先失败）**

在 `desktop/test/host.e2e.test.mjs` 增加：
```js
test('host pre-creates surfaces, sends clipboard on capture show, hides it, and closes main to tray', async () => {
  const userDataDir = await tempDir('el-shell-');
  const { app, main } = await launchApp({ userDataDir, clipboard: 'power cycle' });
  try {
    const capture = await pageForSurface(app, 'capture');
    await capture.evaluate(() => {
      window.__shown = [];
      window.desktop.onSurfaceShown((event) => window.__shown.push(event));
    });
    await main.evaluate(() => window.desktop.openSurface('capture'));
    await capture.waitForFunction(() => window.__shown.length > 0);
    const shown = await capture.evaluate(() => window.__shown[0]);
    assert.equal(shown.surface, 'capture');
    assert.equal(shown.clipboard, 'power cycle');
    await capture.evaluate(() => window.desktop.hideSurface());
    const visible = await app.evaluate(async ({ BrowserWindow }) => {
      const find = () => BrowserWindow.getAllWindows().find((win) => win.webContents.getURL().includes('surface=capture'));
      for (let i = 0; i < 20; i += 1) {
        const w = find();
        if (w && !w.isVisible()) return false;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      return find() ? find().isVisible() : null;
    });
    assert.equal(visible, false);
    await app.evaluate(({ BrowserWindow }) => {
      const w = BrowserWindow.getAllWindows().find((win) => !win.webContents.getURL().includes('surface='));
      w.close();
    });
    const mainVisible = await app.evaluate(({ BrowserWindow }) => {
      const w = BrowserWindow.getAllWindows().find((win) => !win.webContents.getURL().includes('surface='));
      return w ? w.isVisible() : null;
    });
    assert.equal(mainVisible, false);
    const settings = await main.evaluate(() => window.desktop.getSettings());
    assert.ok(settings.commands.some((c) => c.hotkey === 'Control+Alt+E'));
  } finally { await closeApp(app); await rm(userDataDir, { recursive: true, force: true }); }
});
```
（`pageForSurface` 需轮询 `app.windows()` 直到找到 `?surface=<id>`，避免隐藏窗口事件丢失。）

- [ ] **Step 4: 实现宿主外壳**

- 主进程：单实例锁；`tray` 图标从 `web/dist/icons/icon-192.png` 生成 16px；托盘菜单包含插件命令、打开工作台、开机自启勾选、退出；托盘 tooltip 显示待复习/新词额度（来自 badge）。
- 全局热键按插件命令注册；注册失败记录错误，旧值回滚；`EL_E2E=1` 跳过真实注册。`before-quit` 置 `isQuitting=true`，`window-all-closed` 在有托盘时不退出；主窗口 `close` 默认隐藏并首次提示；`--hidden` 启动不显示主窗口。
- 预创建隐藏的 capture/review 窗口（`frame:false`、`skipTaskbar:true`、`alwaysOnTop:true`、`show:false`），加载 `app://desktop/index.html?surface=<id>#<route>`；窗口标题区分“快速收录”“复习”。显示前等待 `did-finish-load`，定位到鼠标所在显示器的 workArea 顶部居中，再 `show()`/`focus()`；通过 `webContents.send('host:surface-shown', { surface, clipboard })` 发送事件。capture 的 clipboard 使用 `EL_E2E_CLIPBOARD` 覆盖，否则 `clipboard.readText()`。
- `openWorkbench(route)`：显示主窗口并发送 `host:navigate`；从浮窗调用时隐藏来源浮窗。`hideSurface` 隐藏发送窗口；`onNavigate`/`onSurfaceShown` 由 preload 注册并返回取消函数。
- `setBadge` 更新宿主内存中的 badge、托盘 tooltip/menu；`getSettings` 返回 `{ commands:[{id,label,hotkey,defaultHotkey,error?}], autoStart, autoStartSupported, reminder:{enabled,time}, dataDir }`。
- 主窗口关闭到托盘首次提示：用 `tray.displayBalloon` 或 `new Notification` 兜底。

- [ ] **Step 5: 运行单元与 E2E 确认通过**

Run: `node --test desktop/test/units.test.mjs && npm run build && node --test desktop/test/host.e2e.test.mjs`
Expected: PASS。手工验证真实热键：`npm run desktop:dev` 后按 `Ctrl+Alt+E`/`Ctrl+Alt+R`，确认浮窗出现/隐藏、剪贴板预填且不被改写。

---

### Task 6: 速记浮窗 UI 与学习插件 badge

**Files:**
- Create: `web/src/plugins/learning/CaptureSurface.tsx`（替换占位）, `web/src/surfaces/SurfaceShell.tsx`
- Modify: `web/src/components.tsx`（`DefinitionView` compact）, `web/src/styles.css`（浮窗外壳/输入区/结果区）
- Modify: `web/src/plugins/types.ts`, `web/src/plugins/learning/index.tsx`, `web/src/surfaces/SurfaceApp.tsx`, `web/src/App.tsx`（badge 上报）
- Create: `desktop/test/capture-surface.e2e.test.mjs`

**Interfaces:**
- `DefinitionView` 增加 `compact?: boolean`：compact 默认只显示来源 chip、中文释义、音标/发音、技术语境、第一条例句；其余内容放进 `<details>更多释义</details>`。
- `SurfaceShell({ title, children, footer? })`：`-webkit-app-region: drag` 标题区 + 可访问名称的关闭按钮（`no-drag`）；内容区滚动。
- `appPlugin.getBadgeStats()` 使用 `api.reviewQueue(1, false)` 返回 `{ dueTotal, newAllowance }`。
- `SurfaceApp` 在 mount、每 120s、`onDataChanged` 时调用 `getBadgeStats` 并 `desktop.setBadge('learning', stats)`；App 的 `refreshQueue` 也调用 `setBadge`（`bump` 应触发一次 `refreshQueue`）。

- [ ] **Step 1: 写速记浮窗 E2E（先失败）**

`desktop/test/capture-surface.e2e.test.mjs`（使用 `launchApp({ clipboard: 'register' })` 和 mock-llm）覆盖：
```js
// 1) 显示：onSurfaceShown 后输入框值为 register，标题区有“快速收录”
// 2) 保存先于释义：route 延迟 /api/lookup；点击“收录”，1s 内看到“已收录”；放行后看到“register（示例释义）”、技术语境、至少一条例句
// 3) 重复词：再次输入 register 并收录；看到“已在词库”；GET /api/words?search=register total 仍为 1，详情 lookupCount 为 2
// 4) 查词→收录：输入 power cycle，点“查词”，看到“未保存”，点“收录并保存”，total 为 1
// 5) 释义失败：route 返回 502；收录新词 family；看到“已保存，但这次没查到释义”；GET 词条存在；取消 route 后点“重试”，看到释义
// 6) 展开完整释义：点“展开完整释义”，主窗口可见且 hash 为 #/words?word=<id>，详情弹窗出现
// 7) Esc：按 Escape 后 capture 窗口 isVisible() === false
```
每条等待都用 Playwright locator 的 `waitFor({ timeout })`；不要用固定 `sleep` 作为唯一断言。

- [ ] **Step 2: 运行 E2E 确认失败**

Run: `npm run build && node --test desktop/test/capture-surface.e2e.test.mjs`
Expected: FAIL（Surface 仍是占位）。

- [ ] **Step 3: 实现速记浮窗**

- `CaptureSurface` 用 `useWordCapture`；监听 `window.desktop.onSurfaceShown`：
  - 若 `text` 为空且 `clipboard` 非空：`reset()` 后 `setText(clipboard.trim().slice(0, 500))`；若已有草稿则保留草稿；聚焦输入框。
  - 输入框 `Enter`（非 Shift、非 `isComposing`）→ `capture()`；`Ctrl+Enter` → `queryOnly()`；`Escape` → `hideSurface()`。
- 布局：`SurfaceShell title="快速收录"`；输入框 + 「收录」「查词」；`<details>` 上下文（来源文档、原句、标签，沿用上次来源文档并显示提示）；状态 `aria-live="polite"`；错误 `role="alert"`；`SpellingBanner`；结果卡。
- 结果卡：词条 + `第 N 次` + 来源 chip + `DefinitionView compact` + 「展开完整释义」按钮（`openWorkbench('#/words?word=' + id)`）+「再收一个」（`reset()`）。
- 查词结果：显示「未保存」+「收录并保存」；`saveFromQuery()`。
- 隐藏后再显示：状态保留；`onSurfaceShown` 仅在输入为空时预填。
- `SurfaceApp` 的 `onDataChanged` 调 `getBadgeStats` + `setBadge`；错误显示为可关闭/可重试的条，不挡住输入。
- CSS：浮窗根容器 `height:100vh; display:flex; flex-direction:column; background:var(--bg)`；正文区 `overflow:auto; scroll-padding-bottom:...`；最小宽度 360；按钮/输入 min-height 32px。

- [ ] **Step 4: 运行构建 + 相关 E2E 确认通过**

Run: `npm run build && node --test desktop/test/capture-page.e2e.test.mjs desktop/test/capture-surface.e2e.test.mjs`
Expected: PASS。

---

### Task 7: 复习修复、复习浮窗、托盘 badge 与每日提醒

**Files:**
- Modify: `web/src/views/Review.tsx`
- Create: `web/src/plugins/learning/ReviewSurface.tsx`（替换占位）
- Modify: `web/src/plugins/learning/index.tsx`, `web/src/plugins/types.ts`, `web/src/surfaces/SurfaceApp.tsx`（如需要）
- Create: `desktop/lib/reminders.cjs`
- Modify: `desktop/main.cjs`, `desktop/test/units.test.mjs`, `desktop/test/host.e2e.test.mjs`
- Create: `desktop/test/review.e2e.test.mjs`

**Interfaces:**
- `Review` 增加 `compact?: boolean`、`refreshSignal?: number`；compact 时不显示「含新词」切换，固定 `includeNew=true`。
- `Review` 评分：只有成功或 `ApiError.status === 0`（离线排队）才前进；其他错误 `setBusy(false)`、保留当前卡与已揭示状态。
- `Review` 完成后显示本轮张数/重来数/用时 + 重新拉取后的剩余待复习/新词；移除完成页 emoji。
- `shouldRemind({ enabled, now, time, lastSentDate, dueTotal, newAllowance }) -> boolean`。
- 宿主在 `EL_E2E` 下不真正发系统通知；`shouldRemind` 纯函数由单元测试覆盖。

- [ ] **Step 1: 写提醒单元测试与复习 E2E（先失败）**

`units.test.mjs` 增加：
```js
test('shouldRemind triggers once after time when reviews or new words are available', () => {
  const base = { enabled: true, time: '20:00', lastSentDate: '', dueTotal: 0, newAllowance: 0 };
  assert.equal(shouldRemind({ ...base, now: new Date(2026, 11, 21, 19, 59) }), false);
  assert.equal(shouldRemind({ ...base, now: new Date(2026, 11, 21, 20, 0), dueTotal: 1 }), true);
  assert.equal(shouldRemind({ ...base, now: new Date(2026, 11, 21, 21, 0), newAllowance: 2 }), true);
  assert.equal(shouldRemind({ ...base, now: new Date(2026, 11, 22, 9, 0), dueTotal: 1, lastSentDate: '2026-12-21' }), true);
  assert.equal(shouldRemind({ ...base, now: new Date(2026, 11, 21, 20, 0), dueTotal: 0, newAllowance: 0 }), false);
  assert.equal(shouldRemind({ ...base, now: new Date(2026, 11, 21, 20, 0), dueTotal: 1, lastSentDate: '2026-12-21' }), false);
  assert.equal(shouldRemind({ ...base, now: new Date(2026, 11, 21, 20, 0), dueTotal: 1, enabled: false }), false);
});
```

`desktop/test/review.e2e.test.mjs`：
```js
test('review surface reveals, does not advance on non-network failure, and completes after success', async () => {
  const llm = await startMockLlm();
  const { app, main } = await launchApp({ userDataDir: await tempDir('el-review-') });
  try {
    await configureLlm(main, llm.baseUrl);
    const created = await api(main, 'POST', '/api/words', { text: 'assert', provider: 'llm' });
    const review = await pageForSurface(app, 'review');
    await main.evaluate(() => window.desktop.openSurface('review'));
    await review.getByText('assert', { exact: true }).waitFor({ timeout: 5000 });
    await review.getByRole('button', { name: /显示答案/ }).click();
    await review.route('**/api/review', (route) => route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: '服务器错误' }) }));
    await review.getByRole('button', { name: /良好/ }).click();
    await review.getByText('服务器错误').waitFor();
    await review.getByText('assert', { exact: true }).waitFor(); // still same card
    await review.unroute('**/api/review');
    await review.getByRole('button', { name: /良好/ }).click();
    await review.getByText(/这一轮复习完成/).waitFor();
  } finally { await closeApp(app); await llm.stop(); }
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `node --test desktop/test/units.test.mjs && npm run build && node --test desktop/test/review.e2e.test.mjs`
Expected: FAIL（Review 仍前进 / ReviewSurface 占位 / reminders 不存在）。

- [ ] **Step 3: 实现修复与浮窗**

- `Review.tsx`：按 Interfaces 修 `rate()` 的失败分支与 IME 守卫；compact 容器/隐藏含新词切换；`refreshSignal` 变化时重新 `load()`；完成页 fetch 队列统计并显示剩余，不显示 emoji。
- `ReviewSurface`：`SurfaceShell title="复习"` + `<Review compact refreshSignal={showKey} online={true} ... />`；监听 `onSurfaceShown` 时 `setShowKey(n => n+1)`。
- 主机提醒：生成/renew `setInterval(30s)`，读取当前 badge 与设置；若 `shouldRemind` 为真则用 `Notification`（不支持则 `tray.displayBalloon`）发送，内容只含数量，不显示原句/来源；点击打开 review surface；发送后把 `lastSentDate` 写回设置。每天最多一条。
- 托盘 badge：`setBadge` 后刷新 tooltip/menu；主窗口、浮窗的保存/评分都触发更新；`lastSentDate` 持久化在 `desktop-settings.json`。
- `App` 的 `bump` 调 `refreshQueue`，让保存后立即更新角标；应用隐藏时仍轮询（120s）。

- [ ] **Step 4: 运行单元 + 构建 + E2E 确认通过**

Run: `node --test desktop/test/units.test.mjs && npm run build && node --test desktop/test/review.e2e.test.mjs desktop/test/host.e2e.test.mjs`
Expected: PASS。手工验证：托盘 tooltip 数量、每日提醒（将时间设为 1 分钟后，`dueTotal+newAllowance>0` 时收到，一天一条，点击进复习）。E2E 下不发送真实通知。

---

### Task 8: 首次设置、旧数据导入/恢复与 ECDICT

**Files:**
- Create: `desktop/lib/data-store.cjs`
- Modify: `desktop/main.cjs`, `desktop/preload.cjs`, `desktop/plugins/learning/plugin.cjs`
- Create: `web/src/plugins/learning/SetupPage.tsx`
- Modify: `web/src/plugins/types.ts`, `web/src/plugins/learning/index.tsx`, `web/src/App.tsx`, `web/src/main.tsx`（如需要）
- Create: `desktop/test/data-store.unit.test.mjs`, `desktop/test/setup.e2e.test.mjs`

**Interfaces:**
- `resolveDataDir(plugin, userDataDir) -> string`；`isInitialized(dataDir, marker) -> boolean`。
- `importData({ sourceDir, targetDir, entries, marker, replace, backupRoot }) -> { backupDir?: string }`：目标无 marker 时可直接替换初始文件；有 marker 且 `replace !== true` 抛 `DataAlreadyInitializedError`；有 marker 且 replace 时先备份到 `backupRoot/backup-<timestamp>`，复制失败恢复旧目录；复制 entries 中存在的文件/目录，排除 marker；成功后写 marker。
- `getLegacyInfo(plugin, appRoot) -> { available: boolean; path: string | null }`：`EL_LEGACY_DATA_DIR` 优先；未打包时默认 `<repo>/server/data`；打包时只有用户选择。
- bridge 增加：`getDataInfo()`, `chooseLegacyFolder()`, `importData({ sourceDir, replace })`, `completeSetup(pluginId)`, `openDataDir()`。
- App 路由：`#/desktop-setup` 与 `#/desktop-setup?recovery=1`；插件 `renderSetup({ notify, recovery, onDone })`。
- 宿主启动：若插件未在 `completedPlugins` 中则打开 setup route；服务启动失败则打开 recovery route（主窗口仍从 `app://` 加载，不依赖服务）。

- [ ] **Step 1: 写 data-store 单元测试（先失败）**

`desktop/test/data-store.unit.test.mjs`：
```js
test('import copies db/wal/shm/config/audio/ecdict, marks data, and refuses silent overwrite', async () => {
  const source = await tempDir('el-src-');
  const target = await tempDir('el-dst-');
  await writeFile(path.join(source, 'english-learn.db'), 'db');
  await writeFile(path.join(source, 'english-learn.db-wal'), 'wal');
  await writeFile(path.join(source, 'config.json'), '{}');
  await mkdir(path.join(source, 'audio')); await writeFile(path.join(source, 'audio', 'a.mp3'), 'x');
  await writeFile(path.join(source, 'ecdict.db'), 'dict');
  const entries = ['english-learn.db','english-learn.db-wal','english-learn.db-shm','config.json','audio','ecdict.db','ecdict.csv'];
  await importData({ sourceDir: source, targetDir: target, entries, marker: '.desktop-data', replace: false });
  assert.equal(isInitialized(target, '.desktop-data'), true);
  assert.equal(await readFile(path.join(target, 'ecdict.db'), 'utf8'), 'dict');
  assert.equal(await readFile(path.join(target, 'audio', 'a.mp3'), 'utf8'), 'x');
  await assert.rejects(() => importData({ sourceDir: source, targetDir: target, entries, marker: '.desktop-data', replace: false }));
  const replaced = await importData({ sourceDir: source, targetDir: target, entries, marker: '.desktop-data', replace: true, backupRoot: path.join(target, '..', 'backups') });
  assert.ok(replaced.backupDir && existsSync(replaced.backupDir));
});
```

- [ ] **Step 2: 运行单元测试确认失败**

Run: `node --test desktop/test/data-store.unit.test.mjs`
Expected: FAIL（模块不存在）。

- [ ] **Step 3: 写首次导入 E2E（先失败）**

`desktop/test/setup.e2e.test.mjs`：
```js
test('first run opens setup, imports a legacy data copy, and enters capture', async () => {
  const legacy = await tempDir('el-legacy-');
  fs.cpSync(path.join(repoRoot, 'server', 'data'), legacy, { recursive: true });
  const userDataDir = await tempDir('el-setup-');
  const { app, main } = await launchApp({ userDataDir, skipSetup: false, env: { EL_LEGACY_DATA_DIR: legacy } });
  try {
    await main.getByText('导入现有词库').waitFor({ timeout: 15000 });
    await main.getByRole('button', { name: '导入现有词库' }).click();
    await main.getByText(/已导入/).waitFor({ timeout: 20000 });
    await main.getByRole('button', { name: '稍后配置' }).click();
    await main.locator('#word-input').waitFor();
    const list = await api(main, 'GET', '/api/words?limit=1');
    assert.ok(list.body.total > 0);
    assert.equal(existsSync(path.join(userDataDir, 'data', '.desktop-data')), true);
  } finally { await closeApp(app); await rm(userDataDir, { recursive: true, force: true }); }
});
```

- [ ] **Step 4: 实现数据复制与 SetupPage**

- `data-store.cjs` 按 Interfaces 实现；写 marker 只在复制成功后；失败回滚已备份目标。`app.getPath('userData')/data` 为默认目标。
- 宿主 `getDataInfo` 返回 `{ dataDir, initialized, legacy }`；`chooseLegacyFolder` 用 `dialog.showOpenDialog`；`importData` 停服务 → 复制 → 重启服务 → 返回新 `apiBase` 与 dataInfo；`completeSetup(pluginId)` 写 `completedPlugins` 并确保 marker 存在。
- App：在 token 检查后、正常工作台前，若 `window.desktop` 且 hash 是 `desktop-setup`（含 query）则渲染 `appPlugin.renderSetup({ notify, recovery, onDone: () => location.hash = '#/capture' })`；不渲染侧栏/底栏。`onDone` 后刷新 config。
- `SetupPage`：数据区展示检测到的旧目录；「导入现有词库」/「选择旧数据文件夹」/「从空词库开始」；数据完成后展示 LLM 表单（Base URL、模型名、API Key，可跳过）；「保存并开始」调 `api.updateConfig` 后 `completeSetup('learning')` → `onDone()`；「稍后配置」只 `completeSetup` → `onDone()`。导入时显示 loading 和错误；恢复模式要求确认并传 `replace:true`。
- 服务启动失败时：宿主捕获错误，主窗口打开 recovery route；`getApiBase()` 可为空；SetupPage 不因 config 加载失败而空白。

- [ ] **Step 5: 运行单元 + 构建 + E2E 确认通过**

Run: `node --test desktop/test/data-store.unit.test.mjs && npm run build && node --test desktop/test/setup.e2e.test.mjs desktop/test/host.e2e.test.mjs`
Expected: PASS。手工验证：把 `server/data` 的一个副本作为旧数据导入后，词条数与 `/api/stats` 一致；再次导入被拒绝；恢复页替换先产生 `data-backup-*`。

---

### Task 9: 桌面设置 UI 与设置页桌面模式

**Files:**
- Create: `web/src/plugins/learning/DesktopSettings.tsx`
- Modify: `web/src/views/Settings.tsx`
- Modify: `desktop/lib/hotkeys.cjs`, `desktop/main.cjs`, `desktop/preload.cjs`, `web/src/desktop.d.ts`
- Create: `desktop/test/settings.e2e.test.mjs`

**Interfaces:**
- `validateAccelerator(value) -> { ok: boolean; error?: string }`：空串允许（停用）；至少一个修饰键 + 一个非修饰键；只接受可打印字符/常见按键（F1–F12、Space、Tab 等）。E2E 下用它校验，非 E2E 再用 `globalShortcut.register` 检验冲突。
- `updateSettings({ hotkeys?, autoStart?, reminder? }) -> { ok, settings, errors: Record<string,string> }`；快捷键注册失败时回滚旧值；`autoStart` 仅在 `app.isPackaged` 时调用 `app.setLoginItemSettings({ openAtLogin, args: ['--hidden'] })`，未打包返回 `autoStartSupported:false` 且不写系统设置。
- `getSettings()` 返回见 Task 5；`DesktopSettings` 用它展示命令、热键、开机自启、提醒、数据目录。

- [ ] **Step 1: 写设置 E2E（先失败）**

`desktop/test/settings.e2e.test.mjs`：
```js
test('desktop settings hide server/login controls and persist valid hotkey/reminder changes', async () => {
  const userDataDir = await tempDir('el-settings-');
  const { app, main } = await launchApp({ userDataDir });
  try {
    await main.getByRole('button', { name: '设置' }).click();
    await main.getByText('桌面插件').waitFor();
    assert.equal(await main.getByText('账号与地址').count(), 0);
    assert.equal(await main.getByRole('button', { name: '退出登录' }).count(), 0);
    const captureInput = main.getByLabel('快速收录快捷键');
    await captureInput.fill('NotAKey');
    await main.getByRole('button', { name: '保存桌面设置' }).click();
    await main.getByText(/快捷键/).waitFor(); // inline error
    assert.equal((await main.evaluate(() => window.desktop.getSettings())).commands[0].hotkey, 'Control+Alt+E');
    await captureInput.fill('Control+Alt+Shift+E');
    await main.getByRole('button', { name: '保存桌面设置' }).click();
    await main.getByText('桌面设置已保存').waitFor();
    const settings = await main.evaluate(() => window.desktop.getSettings());
    assert.equal(settings.commands.find((c) => c.id === 'learning:capture').hotkey, 'Control+Alt+Shift+E');
    await main.getByLabel('启用每日提醒').check();
    await main.getByLabel('提醒时间').fill('21:30');
    await main.getByRole('button', { name: '保存桌面设置' }).click();
    const after = await main.evaluate(() => window.desktop.getSettings());
    assert.deepEqual(after.reminder, { enabled: true, time: '21:30' });
  } finally { await closeApp(app); await rm(userDataDir, { recursive: true, force: true }); }
});
```

- [ ] **Step 2: 运行 E2E 确认失败**

Run: `npm run build && node --test desktop/test/settings.e2e.test.mjs`
Expected: FAIL（无桌面设置区 / 服务端控件仍显示）。

- [ ] **Step 3: 实现桌面设置**

- 宿主导出 `commands` 的标签/热键/默认值；`updateSettings` 校验并持久化；E2E 下只验证格式，不注册系统热键；非 E2E 尝试注册，失败回滚。
- `updateSettings` 修改提醒时保留 `lastSentDate`（除非时间/开关变化由宿主清空当天状态，按手机口径每天一次即可）；设置时间格式 `HH:mm`。
- `DesktopSettings`：卡片标题“桌面插件”；每个命令一行 label（“快速收录快捷键”“开始复习快捷键”）+ 输入框 + 当前默认值提示；保存按钮“保存桌面设置”；内联错误；开机自启 checkbox（`disabled={!autoStartSupported}` + 提示“打包后可用”）；每日提醒 checkbox（aria-label="启用每日提醒"）+ time input（aria-label="提醒时间"）+ 说明“应用运行时生效”；数据目录路径 + “打开数据目录”按钮。
- `Settings.tsx`：`const desktop = typeof window !== 'undefined' && window.desktop`；桌面模式隐藏“账号与地址”整节、隐藏“退出登录”按钮、离线词库的目录文案改为“桌面数据目录”并显示“打开数据目录”；保留 provider 保存和测试；页面底部渲染 `DesktopSettings`（`notify` 传入）。
- 浏览器模式行为完全不变。

- [ ] **Step 4: 运行构建 + E2E 确认通过**

Run: `npm run build && node --test desktop/test/settings.e2e.test.mjs desktop/test/host.e2e.test.mjs`
Expected: PASS。手工验证（非 E2E）：改热键后在新会话按新组合生效；冲突组合保留旧值并显示错误；开机自启打包版可切换。

---

### Task 10: 无障碍基线、对比度与 reduced motion

**Files:**
- Modify: `web/src/styles.css`
- Create: `scripts/check-contrast.mjs`
- Modify: `package.json`（`check:contrast`）

**Interfaces:**
- `--faint` 从 `#64748b` 改为 `#8b9bb4`（在 `--bg`、`--surface`、`--surface-2`、`--surface-3` 上均 ≥ 4.5:1）；`.tiny` 字号不低于 0.75rem。
- `:focus-visible` 对所有 button/a/input/textarea/select/[tabindex] 使用 2px `--accent` 轮廓 + 2px offset。
- `@media (prefers-reduced-motion: reduce)` 关闭非必要过渡/动画。
- `SurfaceShell` 标题栏 `-webkit-app-region: drag`，按钮 `no-drag`；关闭按钮有 `aria-label="关闭浮窗"`；正文滚动容器不被固定栏遮挡。

- [ ] **Step 1: 写对比度检查脚本（先失败）**

`scripts/check-contrast.mjs` 读取 `web/src/styles.css` 的 `:root` 变量，计算 WCAG 对比度并断言：
```
--text 对 --bg、--surface：>= 4.5
--muted 对 --bg、--surface：>= 4.5
--faint 对 --bg、--surface、--surface-2、--surface-3：>= 4.5
--accent 对 --bg：>= 4.5
```
Run: `node scripts/check-contrast.mjs`
Expected: FAIL（`--faint` 当前不足 4.5）。

- [ ] **Step 2: 修改样式与脚本**

- 改 `--faint: #8b9bb4`；`.tiny` 0.75rem；加 focus-visible、reduced-motion、浮窗外壳/标题栏/关闭按钮样式（与 Task 6/7 的类名一致，若已有则合并）。
- `check-contrast.mjs` 使用 WCAG 相对亮度公式，不引入依赖。
- `package.json` 加 `"check:contrast": "node scripts/check-contrast.mjs"`。

- [ ] **Step 3: 运行检查与构建**

Run: `node scripts/check-contrast.mjs && npm run build`
Expected: PASS（所有断言 ≥4.5）。

- [ ] **Step 4: 手工无障碍冒烟**

- 键盘 Tab 能看到明确焦点环；浮窗 Esc 收起；关闭按钮可聚焦；错误/保存状态被 `aria-live` 播报；系统“减少动态效果”开启后无明显动画；1366×768 @150% 下主窗口与两个浮窗无横向溢出。

---

### Task 11: 打包、文档与最终验证

**Files:**
- Create: `scripts/package-desktop.mjs`
- Modify: `web/tools/make-icons.py`（生成 `icon.ico`）
- Modify: `README.md`（Windows 桌面插件章节）
- Modify: `package.json`（`desktop:pack` 等脚本）
- Create: `release/`（构建产物，不纳入代码；`release/` 已 ignore）

**Interfaces:**
- `npm run desktop:pack`：先构建 web，再组装 `release/.stage/resources/server`（`server/src` + `server/package.json`，**不含 data**）与 `release/.stage/resources/web/dist`，再用 `@electron/packager` 生成 `release/english-learn-win32-x64/`。
- 打包 `extraResource` 指向上述资源目录；应用 `package.json` 的 `main` 为 `desktop/main.cjs`；`app.isPackaged` 时资源根为 `process.resourcesPath`。
- `make-icons.py` 额外输出 `web/public/icons/icon.ico`（256/128/64/48/32/16），打包 exe 使用它；运行时窗口/tray 图标仍用 `web/dist/icons/icon-192.png`。

- [ ] **Step 1: 实现打包脚本并生成图标**

- 扩展 `make-icons.py` 写 `icon.ico`；运行生成。
- `scripts/package-desktop.mjs`：检查 `web/dist/index.html`；清理并创建 stage；复制 server/web 资源（排除 data）；生成 stage 的 app `package.json` 与 `desktop/`；调用 `@electron/packager`（`platform:'win32'`, `arch:'x64'`, `asar:true`, `overwrite:true`, `extraResource`, `icon`）。
- `package.json`：`"desktop:pack": "npm run build && node scripts/package-desktop.mjs"`；`"test:desktop": "npm run build && node --test --test-concurrency=1 desktop/test/*.e2e.test.mjs"`（如 Node 不支持 glob，则逐个列出测试文件）；`"test:all": "npm run test:server && npm run test:desktop"`。

- [ ] **Step 2: 运行完整测试与打包**

```powershell
npm run test:server
npm run test:desktop
npm run check:contrast
npm run desktop:pack
```
Expected: 服务端与 Electron E2E 全部通过；`release/english-learn-win32-x64/english-learn.exe` 存在；资源目录里没有 `server/data`。

- [ ] **Step 3: 打包后真实启动验证**

- 用临时 `EL_USER_DATA_DIR` 启动 `release/english-learn-win32-x64/english-learn.exe`（可以用 Playwright `_electron.launch({ executablePath })`，或在 `PATH` 只保留 Windows 系统目录的情况下手工启动，证明不依赖系统 Node）。
- 验证：主窗口/两个浮窗/托盘出现；服务健康；首次页/导入入口可见；数据写入 `%APPDATA%/english-learn/data`（测试用临时目录）；关闭主窗口后进程仍在托盘；退出后无残留 `english-learn` 或服务进程。
- 输出便携目录压缩包：`Compress-Archive -Path release/english-learn-win32-x64 -DestinationPath release/english-learn-win32-x64.zip`。
- 若打包启动失败，记录确切错误和原因，修复后再交付；不把未验证的包描述为可用。

- [ ] **Step 4: 写 README 与交付说明**

`README.md` 增加「Windows 桌面插件」：解压/启动、首次导入、托盘与快捷键、数据位置、开发（`npm run desktop:dev`）、测试与打包命令、已知限制（未签名、深色、浮窗不做 OCR、提醒需运行）。在最终交付说明中列出复用/新建文件、验证命令与结果，以及**由用户执行的 git 命令清单**（AI 不执行 git）。

---

## Self-Review

- **Spec coverage**：设计中的 A 形态、宿主/插件边界、托盘/热键/浮窗、保存先于释义、重复词缓存、查询计数、复习失败不前进、旧数据导入/恢复、ECDICT 复制、桌面设置、深链、对比度/焦点、便携打包均有对应任务；非目标没有被偷偷加入。
- **Step scan**：每个任务先写测试（或纯函数测试 + 手工验收）再实现；测试使用现有 `mock-llm` 和临时目录；没有“TBD/适当处理”式空步骤。
- **Type consistency**：`created`、`countLookup`、`getApiBase/getAuthToken`、`WorkbenchContext/SurfaceContext`、`useWordCapture`、`getBadgeStats`、`fitSize/topCenter`、`shouldRemind`、`importData` 在相关任务中名称一致；宿主设置文件字段 `completedPlugins`、`hotkeys`、`reminder.enabled/time/lastSentDate` 一致。
- **Review Focus**：5 类风险分别落在 Task 1/2、Task 4/6、Task 8、Task 6、Task 5/7 的测试或手工验收中。
- **Proportion**：计划按任务给出接口、断言和验证命令，不逐行复述实现源码；测试代码片段集中在关键契约上。

## Execution Handoff

计划保存在 `docs/superpowers/plans/2026-12-21-windows-desktop-plugin.md`。请审阅后选择执行方式：

- **Native（推荐）**：我在当前会话按任务顺序直接实现，最后做一次整体复核与打包验证。这个计划的任务高度共享同一套宿主/preload bridge 与插件注册表，Native 避免每个新 agent 重新理解同一上下文。
- **Subagent-driven**：每个任务由新 subagent 实现、另一个 reviewer 复核后再进入下一任务；更慢、成本更高，但每步独立检查。

无论选哪种，确认计划后我再开始实现；按你的约定，我不会执行任何 git 操作。
