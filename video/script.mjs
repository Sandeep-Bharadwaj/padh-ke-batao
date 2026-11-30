// What the demo video shows and says around the app's own demo mode.
// Edit the words here and run `npm run video` again. Keep it plain English, under 3 minutes.

// The live link, shown on the last card. Leave it empty to show only the GitHub link.
export const LIVE_URL = process.env.LIVE_URL || '';

// Windows voices, used when video/.env has no ElevenLabs key
// (Settings > Time & language > Speech lists what is installed).
export const VOICES = {
  narrator: { voice: 'Mark', rate: 1.0, pitch: 1.0 },
  app: { voice: 'Zira', rate: 0.95, pitch: 1.0 },
  user: { voice: 'David', rate: 0.9, pitch: 0.85 },
};

// ElevenLabs voices, used when video/.env has ELEVENLABS_API_KEY=... For each role the first
// match wins: ELEVENLABS_VOICE_APP, _USER or _NARRATOR in video/.env (a voice ID or name),
// then a voice in your account with the labels in `prefer`, then the first of `names` you have.
export const ELEVENLABS = {
  model: 'eleven_multilingual_v2',
  app: {
    prefer: { accent: 'indian', gender: 'female' },
    names: ['Sarah', 'Alice', 'Matilda', 'Laura', 'Jessica', 'Charlotte', 'Lily', 'Aria', 'Rachel'],
    settings: { stability: 0.6, similarity_boost: 0.75, style: 0.1 },
  },
  user: {
    prefer: { accent: 'indian', gender: 'male' },
    names: ['Bill', 'George', 'Brian', 'Chris', 'Daniel', 'Adam'],
    settings: { stability: 0.5, similarity_boost: 0.75, style: 0.2 },
  },
  narrator: {
    prefer: { gender: 'male', use_case: 'narrat' },
    names: ['Daniel', 'George', 'Brian', 'Roger', 'Adam'],
    settings: { stability: 0.6, similarity_boost: 0.75, style: 0.1 },
  },
};

// One short card, then straight into the app.
export const BEFORE = [
  {
    id: 'title',
    kind: 'title',
    title: 'Padh Ke Batao',
    subtitle: 'Read it to me, and tell me.',
    note: 'For 15 crore Indians over 60 who cannot fully read their SMS',
    say: 'Padh Ke Batao reads SMS out loud for older people in India, and tells them what to do. Here it is on a phone.',
  },
];

// The live demo: the real app in a phone-sized browser, tapped and spoken to by its own demo mode.
export const DEMO = {
  header: 'The real app on a phone screen: taps and voice',
  // Each step lights up at the next tap on `tap`, or the next line from the person that starts with `when`.
  steps: [
    { label: 'Reads a bill: how much, by when', tap: 'tileSms' },
    { label: 'Sets a reminder, says where to pay', when: 'Remind me.' },
    { label: 'Explains a pension message', tap: 'msg:pension-credit' },
    { label: 'Warns about a fake bank link', when: 'Next SMS.' },
    { label: 'Tells the family on WhatsApp', when: 'Send it to my son.' },
    { label: 'Checks a worrying phone call', tap: 'tileCall' },
  ],
};

const host = LIVE_URL.replace(/^https?:\/\//, '').replace(/\/$/, '');

// Short cards after the demo.
export const AFTER = [
  {
    id: 'how',
    kind: 'list',
    heading: 'How it works',
    items: [
      'Fixed, tested rules on the phone find the amount, the date and what to do',
      'Is it safe: 20 scam signals from RBI, NPCI and telecom department advisories',
      'Optional keys: ElevenLabs voices, and a Claude summary that can only add caution. Nothing is dialled or sent without a yes.',
    ],
    say: 'Fixed, tested rules on the phone find the amount, the date and what to do. ' +
      'To check if it is safe, they use twenty scam signals from official advisories. ' +
      'With an ElevenLabs key, replies use ElevenLabs voices. An optional Claude summary can only add caution.',
  },
  {
    id: 'close',
    kind: 'close',
    heading: 'Try it',
    command: 'docker compose up',
    lines: [
      'No keys needed. Open source, MIT licence.',
      host ? 'Live: ' + host : null,
      'github.com/Sandeep-Bharadwaj/padh-ke-batao',
    ].filter(Boolean),
    say: (host ? 'Try it at the live link, or run it with one command, docker compose up. ' : 'It runs with one command, docker compose up. ') +
      'No keys needed. Padh Ke Batao: read it to me, and tell me.',
  },
];

// `npm run video -- --short`: about a minute, the bill and the scam message only.
// `steps` replaces the app's demo script (same format as DEMO_STEPS in public/app.js).
export const SHORT = {
  BEFORE,
  steps: [
    { tap: 'tileSms' }, { tap: 'msg:bill-real' }, { say: 'Remind me.' }, { tap: 'ask:where' },
    { tap: 'backHome', wait: 1200 }, { tap: 'tileSms', wait: 500 }, { tap: 'msg:bank-link-fake' },
  ],
  DEMO: {
    header: DEMO.header,
    steps: [
      { label: 'Reads a bill: how much, by when', tap: 'tileSms' },
      { label: 'Sets a reminder, says where to pay', when: 'Remind me.' },
      { label: 'Warns about a fake bank link', tap: 'msg:bank-link-fake' },
    ],
  },
  AFTER: AFTER.filter((card) => card.id === 'close'),
};
