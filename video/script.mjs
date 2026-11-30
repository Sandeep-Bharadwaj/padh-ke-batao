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
    note: 'A voice-first SMS reader for older people in India',
    say: 'This is Padh Ke Batao. In Hindi, it means: read it to me, and tell me.',
  },
  {
    id: 'problem',
    kind: 'list',
    heading: 'The problem',
    items: [
      'About 15 crore Indians are over 60. More than half never went to school.',
      'Every week they get SMS they cannot fully read: a bill, a pension notice, a bank alert',
      'They wait for family, ask a stranger, or guess. Guessing means missed deadlines, and scams.',
    ],
    source: 'Sources: UNFPA India Ageing Report 2023; LASI Wave 1 (2017-18)',
    say: 'India has about fifteen crore people over sixty, and more than half of them never went to school. ' +
      'Every week they get messages they cannot fully read: a bill, a pension notice, a bank alert. ' +
      'They wait for family, ask a stranger, or guess. Guessing is how deadlines get missed, and how scams work.',
  },
  {
    id: 'solution',
    kind: 'list',
    heading: 'Just ask, out loud',
    items: [
      'Share any SMS to the app and say "read my SMS"',
      'The answer always has three parts: what it is, what to do and by when, is it safe',
      '"Remind me" keeps the due date, so nothing is missed',
      'Two big buttons: orange to talk, red for help. English, Hindi, Tamil and Bengali.',
    ],
    say: 'With Padh Ke Batao, they just ask. It reads the message out loud, always in three parts: ' +
      'what it is, what to do and by when, and whether it is safe. Here is the real app, running its own demo.',
  },
];

// The live demo: the real app in a phone-sized browser, driven by its own demo mode.
export const DEMO = {
  header: 'The real app, running its own demo mode',
  note: 'Both voices are Windows text-to-speech. On a phone, the person speaks and the phone answers.',
  // Each step lights up at the next line from the person that starts with `when`.
  steps: [
    { label: 'Reads a bill: how much, by when', when: 'Read my SMS.' },
    { label: 'Sets a reminder for the due date', when: 'Remind me.' },
    { label: 'Explains a pension message', when: 'Next SMS.' },
    { label: 'Warns about a fake bank link', when: 'Next SMS.' },
    { label: 'Tells the family on WhatsApp', when: 'Send it to my son.' },
    { label: 'Checks a worrying phone call', when: 'Someone called me.' },
  ],
};

// Cards shown after the live demo.
export const AFTER = [
  {
    id: 'how',
    kind: 'list',
    heading: 'How it works',
    items: [
      'Bills, pension and bank messages, OTPs, appointments, gas, mobile plans',
      'Fixed rules on the phone find the amount, the date and what to do',
      'Is it safe: 20 scam signals from RBI, NPCI and telecom department advisories',
      'An optional Claude summary can only add caution. Nothing is dialled or sent without a yes.',
    ],
    say: 'Fixed rules on the phone find the amount, the date and what to do, in bills, pension and bank messages, appointments and more. ' +
      'To check if it is safe, they use twenty scam signals from RBI, NPCI and telecom advisories. ' +
      'An optional Claude summary can only add caution, and nothing is dialled or sent without a spoken yes.',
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
