import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const serverEntry = path.resolve(here, '..', 'src', 'index.js');
const mockEntry = path.resolve(here, '..', 'src', 'tools', 'mock-llm.js');

export function tempDir(prefix = 'english-learn-test-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

export function freePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const address = probe.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      probe.close(() => resolve(port));
    });
  });
}

export async function waitFor(check, timeoutMs = 8000, intervalMs = 50) {
  const deadline = Date.now() + timeoutMs;
  let lastError = null;
  while (Date.now() < deadline) {
    try {
      const value = await check();
      if (value) return value;
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  throw lastError || new Error(`waitFor timed out after ${timeoutMs}ms`);
}

async function stopChild(child) {
  if (!child || child.exitCode !== null) return;
  child.kill();
  await Promise.race([
    once(child, 'exit').catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, 3000))
  ]);
  if (child.exitCode === null) child.kill('SIGKILL');
}

function spawnWithLog(entry, env, logFile) {
  fs.mkdirSync(path.dirname(logFile), { recursive: true });
  const logFd = fs.openSync(logFile, 'a');
  const child = spawn(process.execPath, [entry], {
    env,
    stdio: ['ignore', logFd, logFd]
  });
  fs.closeSync(logFd);
  return child;
}

function readLog(logFile) {
  try {
    return fs.readFileSync(logFile, 'utf8');
  } catch {
    return '';
  }
}

export async function startServer({ dataDir, token, password = 'test-password' }) {
  const port = await freePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const logFile = path.join(dataDir, 'server-test.log');
  const child = spawnWithLog(
    serverEntry,
    {
      ...process.env,
      EL_DESKTOP: '1',
      EL_HOST: '127.0.0.1',
      EL_PORT: String(port),
      EL_DESKTOP_TOKEN: token,
      EL_PASSWORD: password,
      EL_DATA_DIR: dataDir
    },
    logFile
  );
  try {
    await waitFor(async () => {
      const response = await fetch(`${baseUrl}/api/health`);
      return response.ok;
    }, 8000);
  } catch (error) {
    await stopChild(child);
    throw new Error(`server did not become healthy on ${baseUrl}: ${error.message}\n${readLog(logFile)}`);
  }
  return {
    baseUrl,
    port,
    child,
    stop: () => stopChild(child)
  };
}

export async function startMockLlm() {
  const port = await freePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const logDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mock-llm-'));
  const logFile = path.join(logDir, 'mock-llm.log');
  const child = spawnWithLog(mockEntry, { ...process.env, MOCK_PORT: String(port) }, logFile);
  try {
    await waitFor(async () => {
      try {
        await fetch(`${baseUrl}/v1`);
        return true;
      } catch {
        return false;
      }
    }, 8000);
  } catch (error) {
    await stopChild(child);
    throw new Error(`mock LLM did not start on ${baseUrl}: ${error.message}\n${readLog(logFile)}`);
  }
  return {
    baseUrl,
    port,
    stop: async () => {
      await stopChild(child);
      fs.rmSync(logDir, { recursive: true, force: true });
    }
  };
}

export async function api(baseUrl, token, method, route, body) {
  const headers = {};
  if (token) headers.authorization = `Bearer ${token}`;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const response = await fetch(`${baseUrl}${route}`, {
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
}
