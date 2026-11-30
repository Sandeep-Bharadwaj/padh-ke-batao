import test from 'node:test';
import assert from 'node:assert/strict';

delete process.env.ANTHROPIC_API_KEY;
delete process.env.ELEVENLABS_API_KEY;
delete process.env.APP_ACCESS_CODE;
const NO_KEYS = { llm: false, model: null, voice: false, voiceModel: null, needsCode: false };
const CODE = 'family-code-123';
const { createServer, resetUsage } = await import('../server.mjs');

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
    assert.deepEqual(await (await fetch(base + '/api/config')).json(), NO_KEYS);
  });
});

test('the placeholder key from .env.example counts as "not set"', async () => {
  process.env.ANTHROPIC_API_KEY = 'sk-ant-your-key-here';
  process.env.ELEVENLABS_API_KEY = 'xi-your-key-here';
  try {
    await withServer(async (base) => {
      assert.deepEqual(await (await fetch(base + '/api/config')).json(), NO_KEYS);
    });
  } finally {
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.ELEVENLABS_API_KEY;
  }
});

test('understand says "key not set" instead of failing', async () => {
  await withServer(async (base) => {
    const r = await fetch(base + '/api/understand', { method: 'POST', body: JSON.stringify({ text: 'hi' }) });
    assert.deepEqual(await r.json(), { ok: false, reason: 'key_not_set' });
  });
});

test('speak says "key not set" instead of failing, and only accepts POST', async () => {
  await withServer(async (base) => {
    const r = await fetch(base + '/api/speak', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: 'hello' }) });
    assert.deepEqual(await r.json(), { ok: false, reason: 'key_not_set' });
    assert.equal((await fetch(base + '/api/speak')).status, 405);
  });
});

test('paid calls stay off without an access code, and refuse a wrong one', async () => {
  const realFetch = globalThis.fetch;
  let paid = 0;
  globalThis.fetch = async (url, opts) => {
    if (/^https:\/\/api\.(elevenlabs\.io|anthropic\.com)\//.test(String(url))) { paid++; throw new Error('must not be called'); }
    return realFetch(url, opts);
  };
  process.env.ELEVENLABS_API_KEY = 'xi-test-secret';
  process.env.ANTHROPIC_API_KEY = 'sk-ant-test-secret';
  const post = (base, path, headers = {}) => realFetch(base + path, {
    method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify({ text: 'Your bill is Rs 500' }),
  });
  try {
    await withServer(async (base) => {
      assert.deepEqual(await (await realFetch(base + '/api/config')).json(), NO_KEYS, 'keys alone do not turn paid calls on');
      assert.deepEqual(await (await post(base, '/api/speak')).json(), { ok: false, reason: 'access_code_not_set' });
      assert.deepEqual(await (await post(base, '/api/understand')).json(), { ok: false, reason: 'access_code_not_set' });

      process.env.APP_ACCESS_CODE = CODE;
      const config = await (await realFetch(base + '/api/config')).json();
      assert.equal(config.needsCode, true);
      assert.ok(!JSON.stringify(config).includes(CODE));
      for (const path of ['/api/speak', '/api/understand']) {
        const none = await post(base, path);
        assert.equal(none.status, 401);
        assert.deepEqual(await none.json(), { ok: false, reason: 'access_code' });
        const wrong = await post(base, path, { 'x-access-code': 'guess' });
        assert.equal(wrong.status, 401);
      }
      assert.equal(paid, 0, 'nothing paid is called without the right code');
    });
  } finally {
    globalThis.fetch = realFetch;
    delete process.env.ELEVENLABS_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.APP_ACCESS_CODE;
  }
});

test('speak with a key: returns audio, says 1930 as digits, reuses audio, keeps the key and a daily cap', async () => {
  const realFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, opts) => {
    if (!String(url).startsWith('https://api.elevenlabs.io/')) return realFetch(url, opts);
    calls.push({ url: String(url), key: opts.headers['xi-api-key'], body: JSON.parse(opts.body) });
    return new Response(Buffer.from('ID3-fake-mp3'), { status: 200, headers: { 'content-type': 'audio/mpeg' } });
  };
  process.env.ELEVENLABS_API_KEY = 'xi-test-secret';
  process.env.ELEVENLABS_DAILY_CHAR_LIMIT = '80';
  process.env.APP_ACCESS_CODE = CODE;
  resetUsage();
  const say = (base, text, role) => realFetch(base + '/api/speak', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-access-code': CODE }, body: JSON.stringify({ text, role, lang: 'en' }),
  });
  try {
    await withServer(async (base) => {
      const config = await (await realFetch(base + '/api/config')).json();
      assert.equal(config.voice, true);
      assert.ok(!JSON.stringify(config).includes('xi-test-secret'));

      const first = await say(base, 'Should I call 1930?', 'app');
      assert.equal(first.headers.get('content-type'), 'audio/mpeg');
      assert.equal(Buffer.from(await first.arrayBuffer()).toString(), 'ID3-fake-mp3');
      assert.equal(calls.length, 1);
      assert.equal(calls[0].key, 'xi-test-secret');
      assert.equal(calls[0].body.text, 'Should I call one nine three zero?');

      await (await say(base, 'Should I call 1930?', 'app')).arrayBuffer();
      assert.equal(calls.length, 1, 'the same sentence is served from the cache');

      await (await say(base, 'Should I call 1930?', 'user')).arrayBuffer();
      assert.equal(calls.length, 2, 'a different voice is a different recording');
      assert.ok(calls[1].url.includes(process.env.ELEVENLABS_VOICE_USER || 'JBFqnCBsd6RMkjVDRZzb'));

      const over = await say(base, 'This sentence is new and would go past the daily limit.', 'app');
      assert.deepEqual(await over.json(), { ok: false, reason: 'daily_limit' });
      assert.equal(calls.length, 2);
    });
  } finally {
    globalThis.fetch = realFetch;
    delete process.env.ELEVENLABS_API_KEY;
    delete process.env.ELEVENLABS_DAILY_CHAR_LIMIT;
    delete process.env.APP_ACCESS_CODE;
    resetUsage();
  }
});

test('AI summaries stop for the day at ANTHROPIC_DAILY_LIMIT, and the rules answer alone', async () => {
  const realFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async (url, opts) => {
    if (!String(url).startsWith('https://api.anthropic.com/')) return realFetch(url, opts);
    calls++;
    return new Response(JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: 'test' } }),
      { status: 400, headers: { 'content-type': 'application/json' } });
  };
  process.env.ANTHROPIC_API_KEY = 'sk-ant-test-secret';
  process.env.ANTHROPIC_DAILY_LIMIT = '1';
  process.env.APP_ACCESS_CODE = CODE;
  resetUsage();
  const ask = (base) => realFetch(base + '/api/understand', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-access-code': CODE }, body: JSON.stringify({ text: 'Your bill is Rs 500', lang: 'en' }),
  }).then((r) => r.text());
  try {
    await withServer(async (base) => {
      const first = await ask(base);
      assert.equal(calls, 1);
      assert.match(first, /"ok":false/);
      assert.ok(!first.includes('sk-ant-test-secret'));
      assert.deepEqual(JSON.parse(await ask(base)), { ok: false, reason: 'daily_limit' });
      assert.equal(calls, 1);
    });
  } finally {
    globalThis.fetch = realFetch;
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_DAILY_LIMIT;
    delete process.env.APP_ACCESS_CODE;
    resetUsage();
  }
});

test('share target path falls back to the app shell; path traversal is blocked', async () => {
  await withServer(async (base) => {
    const r = await fetch(base + '/share?text=hello');
    assert.equal(r.status, 200);
    const bad = await fetch(base + '/..%2fserver.mjs');
    assert.notEqual(bad.status, 200);
  });
});

test('a broken percent-encoded path gets a 400 and the server keeps running', async () => {
  await withServer(async (base) => {
    for (const path of ['/%', '/%E0%A4%A', '/a%ZZ.js']) assert.equal((await fetch(base + path)).status, 400, path);
    assert.deepEqual(await (await fetch(base + '/health')).json(), { ok: true });
  });
});
