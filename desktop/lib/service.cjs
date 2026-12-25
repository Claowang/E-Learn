'use strict';

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');

function findFreePort(host = '127.0.0.1') {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', reject);
    probe.listen(0, host, () => {
      const address = probe.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      probe.close(() => resolve(port));
    });
  });
}

async function waitForHealth(baseUrl, healthPath, timeoutMs = 15000, child = null) {
  const deadline = Date.now() + timeoutMs;
  let lastError = null;
  while (Date.now() < deadline) {
    if (child && child.exitCode !== null) {
      throw new Error(`service exited with code ${child.exitCode}`);
    }
    try {
      const response = await fetch(`${baseUrl}${healthPath}`);
      if (response.ok) return true;
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 80));
  }
  throw lastError || new Error(`service did not become healthy within ${timeoutMs}ms`);
}

function readLog(logFile) {
  try {
    return fs.readFileSync(logFile, 'utf8').slice(-4000);
  } catch {
    return '';
  }
}

async function stopChild(child) {
  if (!child || child.exitCode !== null) return;
  child.kill();
  await Promise.race([
    new Promise((resolve) => child.once('exit', resolve)),
    new Promise((resolve) => setTimeout(resolve, 2500))
  ]);
  if (child.exitCode === null) child.kill('SIGKILL');
}

async function startService({ plugin, context, logFile }) {
  const port = await findFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const service = plugin.service;
  if (!service || !service.entry) throw new Error(`Plugin ${plugin.id} has no local service`);
  const entryPath = path.resolve(context.resourceRoot, service.entry);
  if (!fs.existsSync(entryPath)) throw new Error(`Service entry not found: ${entryPath}`);
  fs.mkdirSync(path.dirname(logFile), { recursive: true });
  const logFd = fs.openSync(logFile, 'a');
  const env = {
    ...process.env,
    ELECTRON_RUN_AS_NODE: '1',
    ...service.env({ ...context, port, baseUrl })
  };
  const child = spawn(process.execPath, [entryPath], {
    cwd: context.appRoot,
    env,
    stdio: ['ignore', logFd, logFd],
    windowsHide: true
  });
  fs.closeSync(logFd);
  try {
    await waitForHealth(baseUrl, service.healthPath || '/api/health', 15000, child);
  } catch (error) {
    await stopChild(child);
    throw new Error(`local service failed to start: ${error.message}\n${readLog(logFile)}`);
  }
  return {
    baseUrl,
    port,
    child,
    logFile,
    stop: () => stopChild(child)
  };
}

module.exports = { findFreePort, waitForHealth, startService, stopChild, readLog };
