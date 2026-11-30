// What the demo video shows and says around the app's own demo mode.
// Edit the words here and run `npm run video` again. Keep it plain English, under 3 minutes.

// Windows voices (Settings > Time & language > Speech lists what is installed).
export const VOICES = {
  narrator: { voice: 'Mark', rate: 1.0, pitch: 1.0 },
  app: { voice: 'Zira', rate: 0.95, pitch: 1.0 },
  user: { voice: 'David', rate: 0.9, pitch: 0.85 },
};

// Cards shown before the live demo.
export const BEFORE = [
  {
    id: 'title',
    kind: 'title',
    title: 'Padh Ke Batao',
    subtitle: 'Read it to me, and tell me.',
    note: 'A voice-first scam check for older people in India',
    say: 'This is Padh Ke Batao. In Hindi, it means: read it to me, and tell me.',
  },
  {
    id: 'problem',
    kind: 'list',
    heading: 'The problem',
    items: [
      '₹22,845 crore lost to cyber fraud in India in 2024',
      'Scam SMS and calls run on fear: a blocked account, the police, a stuck parcel',
      'Many older people cannot read small English text. But they can talk.',
    ],
    source: 'Source: Ministry of Home Affairs, reply in the Lok Sabha, July 2025',
    say: 'In 2024, people in India lost over twenty two thousand crore rupees to cyber fraud. ' +
      'Scam messages and calls run on fear: your account is blocked, the police are coming, your parcel is stuck. ' +
      'Many older people cannot read small English text. But they can talk.',
  },
  {
    id: 'solution',
    kind: 'list',
    heading: 'Just ask, out loud',
    items: [
      'Share any SMS to the app, or describe a phone call',
      'It says what the message is, what it wants, and if it looks like a scam',
      'Two big buttons: orange to talk, red to call for help',
      'English by default. Hindi, Tamil and Bengali (beta) in settings.',
    ],
    say: 'With Padh Ke Batao, they just ask. Share any SMS to the app, or describe a phone call, ' +
      'and it answers out loud: what the message is, what it wants, and whether it looks like a scam. ' +
      'Here is the app running its own demo mode.',
  },
];

// The live demo: the real app in a phone-sized browser, driven by its own demo mode.
export const DEMO = {
  header: 'The real app, running its own demo mode',
  note: 'Both voices are Windows text-to-speech. On a phone, the person speaks and the phone answers.',
  // Steps light up when the person says the line that starts them.
  steps: [
    { label: 'Reads an SMS aloud', when: 'Read my SMS.' },
    { label: 'Catches a fake bank link', when: 'Next SMS.' },
    { label: 'Never dials without a yes', when: 'Call 1930.' },
    { label: 'Spots a scam phone call', when: 'Someone called me.' },
    { label: 'Sends it to family', when: 'Send it to my son.' },
  ],
};

// Cards shown after the live demo.
export const AFTER = [
  {
    id: 'how',
    kind: 'list',
    heading: 'How it decides',
    items: [
      'Fixed rules on the phone decide every verdict: 20 scam signals',
      'Taken from RBI, NPCI and telecom department advisories',
      'Example: real bank websites now end in .bank.in, so lookalike links are caught',
      'An optional Claude summary can only add caution, never remove it',
      'It never dials or sends anything without a spoken yes',
    ],
    say: 'Every verdict comes from fixed rules that run on the phone: twenty scam signals, ' +
      'taken from RBI, NPCI and telecom department advisories. ' +
      'For example, real bank websites in India now end in bank dot in, so a lookalike link is caught. ' +
      'An optional Claude summary can only make the app more careful, never less. ' +
      'And it never dials or sends anything without a spoken yes.',
  },
  {
    id: 'close',
    kind: 'close',
    heading: 'Try it',
    command: 'docker compose up',
    lines: ['No keys needed. Open source, MIT licence.', 'github.com/Sandeep-Bharadwaj/padh-ke-batao'],
    say: 'It runs with one command, docker compose up, and needs no keys. Padh Ke Batao: read it to me, and tell me.',
  },
];
