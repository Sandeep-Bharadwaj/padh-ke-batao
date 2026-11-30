// Renders the demo video from the app's own demo mode.
//
//   cd video && npm install && npm run video      ->  video/out/padh-ke-batao-demo.mp4
//
// Windows only: it uses the installed Microsoft Edge, and the Windows voices (tts.ps1) unless
// video/.env has an ElevenLabs key (ELEVENLABS_API_KEY=...), in which case ElevenLabs speaks.
// 1. Starts the app with no key, as `docker compose up` would.
// 2. Runs the demo once with silent, instant speech to learn every line it says and every tap.
// 3. Speaks each line and measures it.
// 4. Runs the demo again in real time, with each line lasting as long as its audio,
//    and records the phone-sized screen (Chrome DevTools screencast).
// 5. Draws the cards, the recording and the captions on a canvas inside Edge, and encodes
//    an MP4 with WebCodecs and Mediabunny. No ffmpeg needed.
import { chromium } from 'playwright-core';
import { spawn, execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const WORK = path.join(HERE, 'work');
const OUT = path.join(HERE, 'out');
const CACHE = path.join(HERE, 'cache'); // ElevenLabs audio, kept between runs so a re-render costs nothing
const APP_PORT = 3123;
const FILE_PORT = 3124;
const FPS = 30;
const log = (...a) => console.log('[video]', ...a);

// Keys and settings from video/.env (never printed).
const envFile = path.join(HERE, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && m[2] && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
const ELEVEN_KEY = (process.env.ELEVENLABS_API_KEY || '').trim();
const { VOICES, ELEVENLABS, BEFORE, DEMO, AFTER } = await import('./script.mjs');

fs.rmSync(WORK, { recursive: true, force: true });
for (const d of ['frames', 'audio']) fs.mkdirSync(path.join(WORK, d), { recursive: true });
fs.mkdirSync(OUT, { recursive: true });

// ---------- 1. The app, with no key ----------
const app = spawn(process.execPath, [path.join(ROOT, 'server.mjs')], {
  env: { ...process.env, PORT: String(APP_PORT), ANTHROPIC_API_KEY: '' },
  stdio: 'ignore',
});
const appUrl = `http://127.0.0.1:${APP_PORT}`;
for (let i = 0; ; i++) {
  try { if ((await fetch(appUrl + '/health')).ok) break; } catch { /* not up yet */ }
  if (i > 50) throw new Error('the app did not start');
  await new Promise((r) => setTimeout(r, 200));
}

// Static files for the renderer page (the page, Mediabunny, frames, audio, the app icon).
const MIME = { '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.wav': 'audio/wav' };
const files = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!p.startsWith(ROOT + path.sep) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
}).listen(FILE_PORT, '127.0.0.1');

const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'light', locale: 'en-IN' };

// Replaces the browser's speech with a timer, and logs every line (who said it, when) and every tap.
function fakeSpeech(durations) {
  try { localStorage.setItem('pkb.welcomed', 'true'); } catch { /* storage off */ }
  window.__events = [];
  const now = () => performance.timeOrigin + performance.now();
  window.__onDemoTap = (target, label) => window.__events.push({ role: 'tap', target, text: label, t: now(), ms: 0 });
  speechSynthesis.speak = (u) => {
    const role = u.pkbRole === 'user' ? 'user' : 'app';
    const ms = durations ? (durations[role + '|' + u.text] ?? 60 * u.text.length) : 5;
    window.__events.push({ role, text: u.text, t: now(), ms });
    setTimeout(() => { if (u.onend) u.onend(new Event('end')); }, ms);
  };
  speechSynthesis.cancel = () => {};
}

async function runDemo(durations, beforeStart) {
  const context = await browser.newContext(phone);
  await context.addInitScript(fakeSpeech, durations);
  const page = await context.newPage();
  await page.goto(appUrl + '/');
  await page.waitForFunction(() => window.PKB && window.PKB.playDemo);
  await page.waitForTimeout(500);
  const stop = beforeStart ? await beforeStart(page, context) : null;
  const start = await page.evaluate(() => performance.timeOrigin + performance.now());
  await page.click('#demoBtn');
  await page.waitForFunction(() => window.PKB.demo.on === false, null, { timeout: 300000, polling: 100 });
  const events = await page.evaluate(() => window.__events);
  await page.waitForTimeout(1500);
  if (stop) await stop();
  await context.close();
  return { start, events };
}

// ---------- 2. What does the demo say? ----------
const dry = await runDemo(null);
const spoken = dry.events.filter((e) => e.role !== 'tap');
const lines = [...new Map(spoken.map((e) => [e.role + '|' + e.text, e])).values()];
log(`the demo says ${spoken.length} lines (${lines.length} different) and taps ${dry.events.length - spoken.length} times`);

// ---------- 3. Voices ----------
const jobs = [];
const fileFor = {};
lines.forEach((e, i) => {
  const file = path.join(WORK, 'audio', `demo-${String(i).padStart(3, '0')}.wav`);
  fileFor[e.role + '|' + e.text] = file;
  jobs.push({ file, text: e.text, role: e.role, ...VOICES[e.role] });
});
for (const card of [...BEFORE, ...AFTER]) {
  const file = path.join(WORK, 'audio', `card-${card.id}.wav`);
  fileFor['narrator|' + card.id] = file;
  jobs.push({ file, text: card.say, role: 'narrator', ...VOICES.narrator });
}

function wavFromPcm(pcm, rate) {
  const out = Buffer.alloc(44 + pcm.length);
  out.write('RIFF', 0); out.writeUInt32LE(36 + pcm.length, 4); out.write('WAVE', 8);
  out.write('fmt ', 12); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22);
  out.writeUInt32LE(rate, 24); out.writeUInt32LE(rate * 2, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34);
  out.write('data', 36); out.writeUInt32LE(pcm.length, 40); pcm.copy(out, 44);
  return out;
}

async function elevenLabs() {
  const api = 'https://api.elevenlabs.io/v1';
  const headers = { 'xi-api-key': ELEVEN_KEY };
  const r = await fetch(api + '/voices', { headers });
  if (!r.ok) throw new Error(`ElevenLabs could not list voices (HTTP ${r.status}). Check ELEVENLABS_API_KEY in video/.env.`);
  const all = (await r.json()).voices || [];
  const label = (v, k) => String((v.labels || {})[k] || '').toLowerCase();
  const used = new Set();
  const voiceFor = {};
  for (const role of ['app', 'user', 'narrator']) {
    const want = ELEVENLABS[role];
    const pinned = (process.env['ELEVENLABS_VOICE_' + role.toUpperCase()] || '').trim().toLowerCase();
    const free = all.filter((v) => !used.has(v.voice_id));
    const first = (name) => free.find((v) => v.name.toLowerCase().split(/[\s-]/)[0] === name.toLowerCase());
    const v = (pinned && all.find((x) => x.voice_id.toLowerCase() === pinned || x.name.toLowerCase() === pinned))
      || free.find((x) => Object.entries(want.prefer).every(([k, val]) => label(x, k).includes(val)))
      || want.names.map(first).find(Boolean)
      || free.find((x) => label(x, 'gender') === want.prefer.gender)
      || free[0];
    if (!v) throw new Error('ElevenLabs: this account has no voices to use');
    used.add(v.voice_id);
    voiceFor[role] = v;
  }
  log('ElevenLabs voices: ' + Object.entries(voiceFor).map(([role, v]) => `${role} ${v.name}`).join(', '));
  fs.mkdirSync(CACHE, { recursive: true });
  // The helpline is said digit by digit, as people say it, not like the year 1930.
  const forSpeech = (text) => text.replace(/\b1930\b/g, 'one nine three zero');
  let chars = 0, cached = 0;
  const queue = jobs.slice();
  async function worker() {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const v = voiceFor[job.role], settings = ELEVENLABS[job.role].settings, text = forSpeech(job.text);
      const id = crypto.createHash('sha1').update([v.voice_id, ELEVENLABS.model, JSON.stringify(settings), text].join('|')).digest('hex').slice(0, 24);
      const hit = path.join(CACHE, id + '.wav');
      if (fs.existsSync(hit)) { cached++; fs.copyFileSync(hit, job.file); continue; }
      let pcm = null;
      for (let attempt = 0; attempt < 4 && !pcm; attempt++) {
        const res = await fetch(`${api}/text-to-speech/${v.voice_id}?output_format=pcm_24000`, {
          method: 'POST',
          headers: { ...headers, 'content-type': 'application/json' },
          body: JSON.stringify({ text, model_id: ELEVENLABS.model, voice_settings: { ...settings, use_speaker_boost: true } }),
        });
        if (res.ok) { pcm = Buffer.from(await res.arrayBuffer()); break; }
        const detail = (await res.text()).slice(0, 300);
        if (res.status === 429 || res.status >= 500) { await new Promise((ok) => setTimeout(ok, 2000 * (attempt + 1))); continue; }
        throw new Error(`ElevenLabs text-to-speech failed (HTTP ${res.status}): ${detail}`);
      }
      if (!pcm) throw new Error('ElevenLabs kept refusing (rate limit or server error); try again in a minute');
      chars += text.length;
      fs.writeFileSync(hit, wavFromPcm(pcm, 24000));
      fs.copyFileSync(hit, job.file);
    }
  }
  await Promise.all([worker(), worker()]); // two at a time: the free plan allows two
  log(`ElevenLabs: ${jobs.length - cached} new lines (${chars} characters), ${cached} from the cache`);
}

let voiceNote;
if (ELEVEN_KEY) {
  log(`speaking ${jobs.length} lines with ElevenLabs`);
  await elevenLabs();
  voiceNote = 'Voices: ElevenLabs text-to-speech. On a phone, the person speaks and the phone answers.';
} else {
  const jobsFile = path.join(WORK, 'tts-jobs.json');
  fs.writeFileSync(jobsFile, JSON.stringify(jobs), 'utf8');
  log(`speaking ${jobs.length} lines with Windows voices (put ELEVENLABS_API_KEY in video/.env for ElevenLabs voices)`);
  execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(HERE, 'tts.ps1'), '-Jobs', jobsFile], { stdio: 'inherit' });
  voiceNote = 'Both voices are Windows text-to-speech. On a phone, the person speaks and the phone answers.';
}

// Cut the silence before and after each line, and measure what is left.
function trimWav(file) {
  const b = fs.readFileSync(file);
  let pos = 12, fmt = null, data = null;
  while (pos + 8 <= b.length) {
    const id = b.toString('ascii', pos, pos + 4), size = b.readUInt32LE(pos + 4);
    if (id === 'fmt ') fmt = { channels: b.readUInt16LE(pos + 10), rate: b.readUInt32LE(pos + 12), bits: b.readUInt16LE(pos + 22) };
    if (id === 'data') { data = { start: pos + 8, size: Math.min(size, b.length - pos - 8) }; break; }
    pos += 8 + size + (size & 1);
  }
  if (!fmt || !data || fmt.bits !== 16) throw new Error('unexpected WAV: ' + file);
  const frame = 2 * fmt.channels, n = Math.floor(data.size / frame);
  const loud = (i) => Math.abs(b.readInt16LE(data.start + i * frame)) > 300;
  let a = 0, z = n - 1;
  while (a < n && !loud(a)) a++;
  while (z > a && !loud(z)) z--;
  const pad = Math.round(0.06 * fmt.rate);
  a = Math.max(0, a - pad); z = Math.min(n - 1, z + pad);
  const pcm = b.subarray(data.start + a * frame, data.start + (z + 1) * frame);
  const out = Buffer.alloc(44 + pcm.length);
  out.write('RIFF', 0); out.writeUInt32LE(36 + pcm.length, 4); out.write('WAVE', 8);
  out.write('fmt ', 12); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(fmt.channels, 22);
  out.writeUInt32LE(fmt.rate, 24); out.writeUInt32LE(fmt.rate * frame, 28); out.writeUInt16LE(frame, 32); out.writeUInt16LE(16, 34);
  out.write('data', 36); out.writeUInt32LE(pcm.length, 40); pcm.copy(out, 44);
  fs.writeFileSync(file, out);
  return pcm.length / frame / fmt.rate;
}
const seconds = {};
for (const [key, file] of Object.entries(fileFor)) seconds[key] = trimWav(file);

// ---------- 4. The real-time run, recorded ----------
// The app speaks sentence by sentence; a short gap after each sentence sounds natural.
const durations = {};
for (const e of lines) durations[e.role + '|' + e.text] = Math.round(seconds[e.role + '|' + e.text] * 1000) + (e.role === 'app' ? 220 : 80);
const frames = [];
log('recording the demo in real time (about two minutes)');
const live = await runDemo(durations, async (page, context) => {
  const cdp = await context.newCDPSession(page);
  let n = 0;
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    const t = metadata.timestamp ? metadata.timestamp * 1000 : Date.now();
    const jpg = Buffer.from(data, 'base64');
    // At most one frame per 33 ms, but always the newest one: the frame that ends an
    // animation is often the only picture of the next, still screen.
    const prev = frames[frames.length - 1];
    if (prev && t - prev.windowStart < 33) {
      fs.writeFileSync(path.join(WORK, prev.file), jpg);
      prev.t = t;
      return;
    }
    const file = `frames/${String(n++).padStart(5, '0')}.jpg`;
    fs.writeFileSync(path.join(WORK, file), jpg);
    frames.push({ file, t, windowStart: t });
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92 });
  await page.waitForTimeout(300);
  return () => cdp.send('Page.stopScreencast');
});
log(`recorded ${frames.length} frames`);

// ---------- 5. Timeline ----------
const tl = { fps: FPS, icon: '/public/icon-512.png', scenes: [], clips: [], frames: [], events: [], steps: [], demo: { ...DEMO, note: voiceNote } };
let at = 0;
function rel(file) { return '/' + path.relative(ROOT, file).split(path.sep).join('/'); }
function addCard(card) {
  const say = seconds['narrator|' + card.id];
  const scene = { ...card, start: at, end: at + 0.7 + say + 1.1 };
  // List items appear one by one while the narrator speaks.
  if (card.items) scene.reveal = card.items.map((_, i) => at + 0.5 + (i * say * 0.85) / card.items.length);
  tl.scenes.push(scene);
  tl.clips.push({ src: rel(fileFor['narrator|' + card.id]), at: at + 0.7 });
  at = scene.end;
}

BEFORE.forEach(addCard);
const base = live.start - 400;
const lastEnd = Math.max(...live.events.map((e) => e.t + e.ms));
const demoLen = (lastEnd + 1200 - base) / 1000;
const demoStart = at;
tl.scenes.push({ kind: 'demo', start: demoStart, end: demoStart + demoLen });
const firstShown = Math.max(0, frames.findLastIndex((f) => f.t <= base));
frames.slice(firstShown).forEach((f, i) => tl.frames.push({ src: rel(path.join(WORK, f.file)), at: i === 0 ? demoStart : demoStart + (f.t - base) / 1000 }));
for (const e of live.events) {
  const evAt = demoStart + (e.t - base) / 1000;
  if (e.role === 'tap') { tl.events.push({ role: 'tap', target: e.target, text: e.text, at: evAt, dur: 1.2 }); continue; }
  tl.events.push({ role: e.role, text: e.text, at: evAt, dur: e.ms / 1000 });
  tl.clips.push({ src: rel(fileFor[e.role + '|' + e.text]), at: evAt });
}
let stepAfter = -Infinity; // two steps can start the same way ("Next SMS."): take them in order
for (const s of DEMO.steps) {
  const e = tl.events.find((x) => x.at > stepAfter &&
    (s.tap ? x.role === 'tap' && x.target === s.tap : x.role === 'user' && x.text.startsWith(s.when)));
  tl.steps.push({ label: s.label, at: e ? e.at : Infinity });
  if (e) stepAfter = e.at; else log(`WARNING: the step "${s.label}" never happened`);
}
at = demoStart + demoLen;
AFTER.forEach(addCard);
tl.duration = at;
fs.writeFileSync(path.join(WORK, 'timeline.json'), JSON.stringify(tl, null, 1));
log(`video length ${tl.duration.toFixed(1)} s (demo part ${demoLen.toFixed(1)} s)`);
if (tl.duration > 180) log('WARNING: longer than 3 minutes; shorten the cards in script.mjs');

// ---------- 6. Draw and encode inside Edge ----------
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, acceptDownloads: true });
const page = await context.newPage();
page.on('console', (m) => { if (!/Failed to load resource/.test(m.text())) log('renderer:', m.text()); });
page.on('pageerror', (e) => log('renderer error:', e.message));
await page.goto(`http://127.0.0.1:${FILE_PORT}/video/compose.html`);
const [download, result] = await Promise.all([
  page.waitForEvent('download', { timeout: 0 }),
  page.evaluate((t) => window.render(t), tl),
]);
const outFile = path.join(OUT, download.suggestedFilename());
await download.saveAs(outFile);
log(`saved ${path.relative(ROOT, outFile)}: ${(fs.statSync(outFile).size / 1e6).toFixed(1)} MB, ${result.videoCodec} + ${result.audioCodec}, ${result.seconds.toFixed(1)} s`);

await browser.close();
files.close();
app.kill();
