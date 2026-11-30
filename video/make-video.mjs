// Renders the demo video from the app's own demo mode.
//
//   cd video && npm install && npm run video      ->  video/out/padh-ke-batao-demo.mp4
//
// Windows only: it uses the Windows voices (tts.ps1) and the installed Microsoft Edge.
// 1. Starts the app with no key, as `docker compose up` would.
// 2. Runs the demo once with silent, instant speech to learn every line it says.
// 3. Speaks each line with a Windows voice and measures it.
// 4. Runs the demo again in real time, with each line lasting as long as its audio,
//    and records the phone-sized screen (Chrome DevTools screencast).
// 5. Draws title cards, the recording and captions on a canvas inside Edge, and encodes
//    an MP4 with WebCodecs and Mediabunny. No ffmpeg needed.
import { chromium } from 'playwright-core';
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { VOICES, BEFORE, DEMO, AFTER } from './script.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const WORK = path.join(HERE, 'work');
const OUT = path.join(HERE, 'out');
const APP_PORT = 3123;
const FILE_PORT = 3124;
const FPS = 30;
const log = (...a) => console.log('[video]', ...a);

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

// Replaces the browser's speech with a timer, and logs every line with who said it and when.
function fakeSpeech(durations) {
  window.__events = [];
  speechSynthesis.speak = (u) => {
    const role = u.pkbRole === 'user' ? 'user' : 'app';
    const ms = durations ? (durations[role + '|' + u.text] ?? 60 * u.text.length) : 5;
    window.__events.push({ role, text: u.text, t: performance.timeOrigin + performance.now(), ms });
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
const lines = [...new Map(dry.events.map((e) => [e.role + '|' + e.text, e])).values()];
log(`the demo says ${dry.events.length} lines (${lines.length} different)`);

// ---------- 3. Voices ----------
const jobs = [];
const fileFor = {};
lines.forEach((e, i) => {
  const file = path.join(WORK, 'audio', `demo-${String(i).padStart(3, '0')}.wav`);
  fileFor[e.role + '|' + e.text] = file;
  jobs.push({ file, text: e.text, ...VOICES[e.role] });
});
for (const card of [...BEFORE, ...AFTER]) {
  const file = path.join(WORK, 'audio', `card-${card.id}.wav`);
  fileFor['narrator|' + card.id] = file;
  jobs.push({ file, text: card.say, ...VOICES.narrator });
}
const jobsFile = path.join(WORK, 'tts-jobs.json');
fs.writeFileSync(jobsFile, JSON.stringify(jobs), 'utf8');
log(`speaking ${jobs.length} lines with Windows voices`);
execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(HERE, 'tts.ps1'), '-Jobs', jobsFile], { stdio: 'inherit' });

// Cut the silence Windows adds before and after each line, and measure what is left.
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
log('recording the demo in real time (about a minute and a half)');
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
const tl = { fps: FPS, icon: '/public/icon-512.png', scenes: [], clips: [], frames: [], events: [], steps: [], demo: DEMO };
let at = 0;
function addCard(card) {
  const say = seconds['narrator|' + card.id];
  const scene = { ...card, start: at, end: at + 0.7 + say + 1.1 };
  // List items appear one by one while the narrator speaks.
  if (card.items) scene.reveal = card.items.map((_, i) => at + 0.5 + (i * say * 0.85) / card.items.length);
  tl.scenes.push(scene);
  tl.clips.push({ src: rel(fileFor['narrator|' + card.id]), at: at + 0.7 });
  at = scene.end;
}
function rel(file) { return '/' + path.relative(ROOT, file).split(path.sep).join('/'); }

BEFORE.forEach(addCard);
const base = live.start - 400;
const lastEvent = live.events[live.events.length - 1];
const demoLen = (lastEvent.t + lastEvent.ms + 1200 - base) / 1000;
const demoStart = at;
tl.scenes.push({ kind: 'demo', start: demoStart, end: demoStart + demoLen });
const firstShown = Math.max(0, frames.findLastIndex((f) => f.t <= base));
frames.slice(firstShown).forEach((f, i) => tl.frames.push({ src: rel(path.join(WORK, f.file)), at: i === 0 ? demoStart : demoStart + (f.t - base) / 1000 }));
for (const e of live.events) {
  const evAt = demoStart + (e.t - base) / 1000;
  tl.events.push({ role: e.role, text: e.text, at: evAt, dur: e.ms / 1000 });
  tl.clips.push({ src: rel(fileFor[e.role + '|' + e.text]), at: evAt });
}
let stepAfter = -Infinity; // two steps can start with the same words ("Next SMS."): take them in order
for (const s of DEMO.steps) {
  const e = tl.events.find((x) => x.role === 'user' && x.at > stepAfter && x.text.startsWith(s.when));
  tl.steps.push({ label: s.label, at: e ? e.at : Infinity });
  if (e) stepAfter = e.at;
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
page.on('console', (m) => log('renderer:', m.text()));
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
