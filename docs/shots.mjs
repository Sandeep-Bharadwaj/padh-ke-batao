// Takes the phone screenshots used in the pitch deck (docs/img/*.png) from the real app.
//
//   cd video && npm install && cd .. && node docs/shots.mjs
//
// Starts the app with no keys, replaces speech with an instant stand-in, and photographs
// the home screen, the messages list, a bill, a scam and a phone call at phone size.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const OUT = path.join(HERE, 'img');
const PORT = 3125;
const require = createRequire(path.join(ROOT, 'video', 'package.json'));
const { chromium } = require('playwright-core');
const SAMPLES = require(path.join(ROOT, 'public', 'samples.js'));
const sample = (id) => [...SAMPLES.sms, ...SAMPLES.calls].find((s) => s.id === id).text;

fs.mkdirSync(OUT, { recursive: true });
const app = spawn(process.execPath, [path.join(ROOT, 'server.mjs')], {
  env: { ...process.env, PORT: String(PORT), ANTHROPIC_API_KEY: '', ELEVENLABS_API_KEY: '' },
  stdio: 'ignore',
});
const base = `http://127.0.0.1:${PORT}`;
for (let i = 0; ; i++) {
  try { if ((await fetch(base + '/health')).ok) break; } catch { /* not up yet */ }
  if (i > 50) throw new Error('the app did not start');
  await new Promise((r) => setTimeout(r, 200));
}

async function launch() {
  try { return await chromium.launch({ channel: 'msedge', headless: true }); } catch {
    return chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/local/bin/google-chrome', headless: true });
  }
}
const browser = await launch();
const context = await browser.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'en-IN',
});
await context.addInitScript(() => {
  localStorage.setItem('pkb.welcomed', 'true');
  localStorage.setItem('pkb.settings', JSON.stringify({ lang: 'en', familyName: 'Ramesh', familyNumber: '', captions: true, demo: true }));
  speechSynthesis.speak = (u) => setTimeout(() => u.onend && u.onend(new Event('end')), 5);
  speechSynthesis.cancel = () => {};
  window.SpeechRecognition = undefined;
  window.webkitSpeechRecognition = undefined;
});
const page = await context.newPage();
await page.goto(base + '/');
await page.waitForFunction(() => window.PKB && window.PKB.checkSms);
await page.waitForTimeout(600);
const idle = () => page.waitForFunction(() => document.body.dataset.state === 'idle', null, { timeout: 15000 });
const shot = async (name, { top = false } = {}) => {
  await page.waitForTimeout(400);
  await page.evaluate((toTop) => {
    document.getElementById('toast').hidden = true;
    document.getElementById('heard').textContent = '';
    if (toTop) { document.getElementById('stage').scrollTop = 0; window.scrollTo(0, 0); }
  }, top);
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, name) });
  console.log('saved docs/img/' + name);
};

await page.evaluate((t) => window.PKB.checkSms(t, { demo: true }), sample('bill-real'));
await idle();
await shot('bill.png', { top: true });
await page.evaluate(() => window.PKB.handle('remind me'));
await idle();
await page.evaluate(() => { window.PKB.showHome(); });
await shot('home.png');

await page.evaluate(() => window.PKB.openMessages());
await shot('messages.png');
await page.evaluate(() => { document.getElementById('msgSheet').hidden = true; });

await page.evaluate((t) => window.PKB.checkSms(t, { demo: true }), sample('bank-link-fake'));
await idle();
await shot('scam.png', { top: true });

await page.evaluate((t) => window.PKB.startCall(t), sample('bank-otp-call'));
await idle();
await shot('call.png', { top: true });

await browser.close();
app.kill();
