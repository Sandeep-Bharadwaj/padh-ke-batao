// Saves finished ElevenLabs takes into video/clips, matched to video/lines.json by their words.
//   node fetch-clips.mjs status.json [more.json ...]
// Each file is a flow-run status result (JSON with `generations` holding prompt, status and content_url).
// Prints which lines still have no clip.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CLIPS = path.join(HERE, 'clips');
const lines = JSON.parse(fs.readFileSync(path.join(HERE, 'lines.json'), 'utf8'));
const byText = new Map(lines.map((l) => [l.text, l]));
fs.mkdirSync(CLIPS, { recursive: true });

let saved = 0;
for (const file of process.argv.slice(2)) {
  const status = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const g of status.generations || []) {
    const line = byText.get(g.prompt);
    const out = line && path.join(CLIPS, line.clip);
    if (!line || g.status !== 'completed' || !g.content_url || fs.existsSync(out)) continue;
    const res = await fetch(g.content_url);
    if (!res.ok) { console.log(`could not download "${g.prompt}" (HTTP ${res.status})`); continue; }
    fs.writeFileSync(out, Buffer.from(await res.arrayBuffer()));
    saved++;
  }
}
const missing = lines.filter((l) => !fs.existsSync(path.join(CLIPS, l.clip)));
console.log(`saved ${saved} new clips; ${lines.length - missing.length} of ${lines.length} lines have a clip`);
for (const l of missing) console.log(`  missing: [${l.role}] ${l.text}`);
