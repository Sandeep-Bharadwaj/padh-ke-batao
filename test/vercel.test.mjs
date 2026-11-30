// The Vercel functions in api/ answer like the Docker server does, with no key.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import health from '../api/health.mjs';
import config from '../api/config.mjs';
import understand from '../api/understand.mjs';
import speak from '../api/speak.mjs';

delete process.env.ANTHROPIC_API_KEY;
delete process.env.ELEVENLABS_API_KEY;
delete process.env.APP_ACCESS_CODE;

async function serve(handler, fn) {
  const server = http.createServer((req, res) => handler(req, res));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try { return await fn(`http://127.0.0.1:${server.address().port}`); } finally { server.close(); }
}

test('vercel functions: health, config and "key not set" work with no key', async () => {
  await serve(health, async (url) => assert.deepEqual(await (await fetch(url)).json(), { ok: true }));
  await serve(config, async (url) => assert.deepEqual(await (await fetch(url)).json(), { llm: false, model: null, voice: false, voiceModel: null, needsCode: false }));
  await serve(understand, async (url) => {
    const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"text":"hi"}' });
    assert.deepEqual(await r.json(), { ok: false, reason: 'key_not_set' });
    assert.equal((await fetch(url)).status, 405);
  });
  await serve(speak, async (url) => {
    const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"text":"hello"}' });
    assert.deepEqual(await r.json(), { ok: false, reason: 'key_not_set' });
    assert.equal((await fetch(url)).status, 405);
  });
});

test('vercel config serves the app from public/ and keeps the video tools and secrets out', () => {
  const cfg = JSON.parse(fs.readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  assert.equal(cfg.outputDirectory, 'public');
  assert.ok(cfg.rewrites.some((r) => r.source === '/share' && r.destination === '/index.html'));
  assert.ok(cfg.rewrites.some((r) => r.source === '/health' && r.destination === '/api/health'));
  const ignore = fs.readFileSync(new URL('../.vercelignore', import.meta.url), 'utf8').split('\n').map((l) => l.trim());
  assert.ok(ignore.includes('/*'), 'everything is excluded unless listed');
  for (const keep of ['!/api', '!/public', '!/server.mjs', '!/package.json']) assert.ok(ignore.includes(keep), keep);
  assert.ok(!ignore.some((l) => /^!.*(video|\.env|docs)/.test(l)), 'never uploads the video folder, .env files or docs');
});
