import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { freePort, tempDir, waitFor } from '../../server/test/helpers.js';

const here = path.dirname(fileURLToPath(import.meta.url));
export const repoRoot = path.resolve(here, '..', '..');
const electronExe = path.resolve(repoRoot, 'node_modules', 'electron', 'dist', 'electron.exe');

export function workspaceTemp(prefix = 'el-') {
  const base = path.join(repoRoot, '.e2e-tmp');
  fs.mkdirSync(base, { recursive: true });
  return fs.mkdtempSync(path.join(base, prefix));
}

function defaultSettings(skipSetup) {
  return {
    version: 1,
    hotkeys: {},
    autoStart: false,
    reminder: { enabled: false, time: '20:00', lastSentDate: '' },
    widget: { visible: false, pinned: false, bounds: null },
    completedPlugins: skipSetup ? ['learning'] : []
  };
}

export function writeDesktopSettings(userDataDir, skipSetup) {
  fs.mkdirSync(userDataDir, { recursive: true });
  fs.writeFileSync(
    path.join(userDataDir, 'desktop-settings.json'),
    `${JSON.stringify(defaultSettings(skipSetup), null, 2)}\n`,
    'utf8'
  );
}

export function readDesktopSettings(userDataDir) {
  return JSON.parse(fs.readFileSync(path.join(userDataDir, 'desktop-settings.json'), 'utf8'));
}

export async function launchApp({
  userDataDir,
  env = {},
  skipSetup = true,
  clipboard = '',
  appArgs = ['.'],
  executablePath = electronExe,
  cwd = repoRoot
} = {}) {
  const dataDir = userDataDir || workspaceTemp('userdata-');
  if (skipSetup) writeDesktopSettings(dataDir, true);
  const port = await freePort();
  const logFile = path.join(dataDir, 'electron-test.log');
  fs.mkdirSync(dataDir, { recursive: true });
  const logFd = fs.openSync(logFile, 'a');
  const childEnv = {
    ...process.env,
    EL_E2E: '1',
    EL_USER_DATA_DIR: dataDir,
    EL_E2E_CLIPBOARD: clipboard,
    ...env
  };
  delete childEnv.ELECTRON_RUN_AS_NODE;
  delete childEnv.NODE_OPTIONS;
  const child = spawn(executablePath, ['--no-sandbox', `--remote-debugging-port=${port}`, ...appArgs], {
    cwd,
    env: childEnv,
    stdio: ['ignore', logFd, logFd],
    windowsHide: false
  });
  fs.closeSync(logFd);
  let browser;
  try {
    await waitFor(async () => {
      const response = await fetch(`http://127.0.0.1:${port}/json/version`);
      return response.ok;
    }, 25000);
    browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
    const context = browser.contexts()[0];
    if (!context) throw new Error('Electron CDP exposed no browser context');
    const main = await waitFor(() => {
      return context.pages().find((page) => page.url().startsWith('app://') && !page.url().includes('surface='));
    }, 25000);
    await main.waitForLoadState('domcontentloaded');
    return { child, browser, context, main, userDataDir: dataDir, port, logFile, executablePath, cwd };
  } catch (error) {
    try {
      if (browser) await browser.close();
    } catch {
      /* ignore */
    }
    if (child.exitCode === null) child.kill();
    let log = '';
    try {
      log = fs.readFileSync(logFile, 'utf8').slice(-4000);
    } catch {
      /* ignore */
    }
    throw new Error(`${error.message}\nElectron log:\n${log}`);
  }
}

export async function closeApp(handle) {
  const { main, browser, child } = handle;
  try {
    await main.evaluate(() => window.desktop?.__e2e?.quit?.());
  } catch {
    /* window may already be gone */
  }
  try {
    await waitFor(() => child.exitCode !== null, 6000);
  } catch {
    if (child.exitCode === null) child.kill();
  }
  // Chromium utility/renderer children can still hold dictionary/cache files
  // for a short moment after the main process exits.
  await new Promise((resolve) => setTimeout(resolve, 500));
  try {
    await browser.close();
  } catch {
    /* CDP connection closes when Electron exits */
  }
}

export async function pageForSurface(handle, surface, timeoutMs = 15000) {
  return waitFor(() => {
    for (const page of handle.context.pages()) {
      try {
        const url = new URL(page.url());
        if (url.protocol === 'app:' && url.searchParams.get('surface') === surface) return page;
      } catch {
        /* page not ready */
      }
    }
    return null;
  }, timeoutMs);
}

export async function api(page, method, route, body) {
  return page.evaluate(
    async ({ method, route, body }) => {
      const base = window.desktop.getApiBase();
      const token = window.desktop.getAuthToken();
      const headers = { authorization: `Bearer ${token}` };
      if (body !== undefined) headers['content-type'] = 'application/json';
      const response = await fetch(base + route, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body)
      });
      const text = await response.text();
      let parsed = null;
      try {
        parsed = text ? JSON.parse(text) : null;
      } catch {
        parsed = text;
      }
      return { status: response.status, body: parsed };
    },
    { method, route, body }
  );
}

export async function configureLlm(main, baseUrl) {
  return api(main, 'PUT', '/api/config', {
    providers: {
      llm: {
        enabled: true,
        baseUrl: `${baseUrl}/v1`,
        model: 'mock',
        apiKey: 'test-key'
      }
    },
    lookup: { defaultProvider: 'llm' }
  });
}

export function appState(page) {
  return page.evaluate(() => window.desktop?.__e2e?.getState?.());
}

export { tempDir, waitFor };

