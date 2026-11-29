import test from 'node:test';
import assert from 'node:assert/strict';

delete process.env.ANTHROPIC_API_KEY;
const { createServer } = await import('../server.mjs');

async function withServer(fn) {
  const server = createServer();
  await new Promise((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try { await fn(base); } finally { server.close(); }
}

test('starts with no key: main screen, health and config work', async () => {
  await withServer(async (base) => {
    const home = await fetch(base + '/');
    assert.equal(home.status, 200);
    assert.match(await home.text(), /Padh Ke Batao/);
    assert.deepEqual(await (await fetch(base + '/health')).json(), { ok: true });
    assert.deepEqual(await (await fetch(base + '/api/config')).json(), { llm: false, model: null });
  });
});

test('the placeholder key from .env.example counts as "not set"', async () => {
  process.env.ANTHROPIC_API_KEY = 'sk-ant-your-key-here';
  try {
    await withServer(async (base) => {
      assert.deepEqual(await (await fetch(base + '/api/config')).json(), { llm: false, model: null });
    });
  } finally {
    delete process.env.ANTHROPIC_API_KEY;
  }
});

test('understand says "key not set" instead of failing', async () => {
  await withServer(async (base) => {
    const r = await fetch(base + '/api/understand', { method: 'POST', body: JSON.stringify({ text: 'hi' }) });
    assert.deepEqual(await r.json(), { ok: false, reason: 'key_not_set' });
  });
});

test('share target path falls back to the app shell; path traversal is blocked', async () => {
  await withServer(async (base) => {
    const r = await fetch(base + '/share?text=hello');
    assert.equal(r.status, 200);
    const bad = await fetch(base + '/..%2fserver.mjs');
    assert.notEqual(bad.status, 200);
  });
});
