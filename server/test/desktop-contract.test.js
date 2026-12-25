import assert from 'node:assert/strict';
import { rm } from 'node:fs/promises';
import test from 'node:test';
import { api, startMockLlm, startServer, tempDir } from './helpers.js';

test('desktop token works; anonymous and wrong token are rejected; password login still works', async () => {
  const dataDir = tempDir();
  const server = await startServer({ dataDir, token: 'desk-token' });
  try {
    assert.equal((await api(server.baseUrl, 'desk-token', 'GET', '/api/config')).status, 200);
    assert.equal((await fetch(server.baseUrl + '/api/config')).status, 401);
    assert.equal((await api(server.baseUrl, 'wrong', 'GET', '/api/config')).status, 401);
    const login = await api(server.baseUrl, '', 'POST', '/api/auth/login', { password: 'test-password' });
    assert.equal(login.status, 200);
    assert.ok(login.body.token);
  } finally {
    await server.stop();
    await rm(dataDir, { recursive: true, force: true });
  }
});

test('createWord reports created true then false without duplicating the row', async () => {
  const dataDir = tempDir();
  const server = await startServer({ dataDir, token: 'desk-token' });
  try {
    const first = await api(server.baseUrl, 'desk-token', 'POST', '/api/words', { text: 'register', lookup: false });
    assert.equal(first.status, 200);
    assert.equal(first.body.created, true);
    assert.equal(first.body.lookup, null);
    const second = await api(server.baseUrl, 'desk-token', 'POST', '/api/words', { text: 'register', lookup: false });
    assert.equal(second.status, 200);
    assert.equal(second.body.created, false);
    const list = await api(server.baseUrl, 'desk-token', 'GET', '/api/words?search=register');
    assert.equal(list.body.total, 1);
  } finally {
    await server.stop();
    await rm(dataDir, { recursive: true, force: true });
  }
});

test('force:false reuses an existing cached provider and input longer than 500 is capped', async () => {
  const dataDir = tempDir();
  const llm = await startMockLlm();
  const server = await startServer({ dataDir, token: 'desk-token' });
  try {
    await api(server.baseUrl, 'desk-token', 'PUT', '/api/config', {
      providers: { llm: { enabled: true, baseUrl: `${llm.baseUrl}/v1`, model: 'mock', apiKey: 'x' } },
      lookup: { defaultProvider: 'llm' }
    });
    const created = await api(server.baseUrl, 'desk-token', 'POST', '/api/words', {
      text: 'register',
      lookup: false
    });
    const id = created.body.item.id;
    const first = await api(server.baseUrl, 'desk-token', 'POST', '/api/lookup', {
      text: 'register',
      wordId: id,
      provider: 'llm',
      force: false
    });
    assert.equal(first.status, 200);
    await llm.stop();
    const cached = await api(server.baseUrl, 'desk-token', 'POST', '/api/lookup', {
      text: 'register',
      wordId: id,
      provider: 'dict',
      force: false
    });
    assert.equal(cached.status, 200);
    assert.equal(cached.body.cached, true);
    assert.equal(cached.body.provider, 'llm');

    const longText = 'a'.repeat(600);
    const capped = await api(server.baseUrl, 'desk-token', 'POST', '/api/words', {
      text: longText,
      lookup: false
    });
    assert.equal(capped.status, 200);
    assert.equal(capped.body.item.text.length, 500);
  } finally {
    await llm.stop();
    await server.stop();
    await rm(dataDir, { recursive: true, force: true });
  }
});

test('save-first lookup fills the definition; countLookup increments on attempt, not on retry', async () => {
  const dataDir = tempDir();
  const llm = await startMockLlm();
  const server = await startServer({ dataDir, token: 'desk-token' });
  try {
    const configured = await api(server.baseUrl, 'desk-token', 'PUT', '/api/config', {
      providers: { llm: { enabled: true, baseUrl: `${llm.baseUrl}/v1`, model: 'mock', apiKey: 'x' } },
      lookup: { defaultProvider: 'llm' }
    });
    assert.equal(configured.status, 200);

    const created = await api(server.baseUrl, 'desk-token', 'POST', '/api/words', {
      text: 'assert',
      lookup: false
    });
    const id = created.body.item.id;

    const first = await api(server.baseUrl, 'desk-token', 'POST', '/api/lookup', {
      text: 'assert',
      wordId: id,
      provider: 'llm',
      force: false,
      countLookup: true
    });
    assert.equal(first.status, 200);
    assert.equal(first.body.ok, true);
    let detail = await api(server.baseUrl, 'desk-token', 'GET', `/api/words/${id}`);
    assert.equal(detail.body.item.lookupCount, 1);
    assert.ok(detail.body.item.definition);

    await llm.stop();
    const failed = await api(server.baseUrl, 'desk-token', 'POST', '/api/lookup', {
      text: 'assert',
      wordId: id,
      provider: 'llm',
      force: true,
      countLookup: true
    });
    assert.equal(failed.status, 502);
    detail = await api(server.baseUrl, 'desk-token', 'GET', `/api/words/${id}`);
    assert.equal(detail.body.item.lookupCount, 2, 'the failed lookup attempt is counted');

    const retry = await api(server.baseUrl, 'desk-token', 'POST', '/api/lookup', {
      text: 'assert',
      wordId: id,
      provider: 'llm',
      force: true,
      countLookup: false
    });
    assert.equal(retry.status, 502);
    detail = await api(server.baseUrl, 'desk-token', 'GET', `/api/words/${id}`);
    assert.equal(detail.body.item.lookupCount, 2, 'a failed retry is not counted again');
  } finally {
    await llm.stop();
    await server.stop();
    await rm(dataDir, { recursive: true, force: true });
  }
});
