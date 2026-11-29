# Padh Ke Batao (पढ़ के बताओ)

**"Read it and tell me."** A voice-first scam check for older people in India.

Share a confusing SMS, or describe a phone call out loud, in your own language. The app tells you what it is, what it asks you to do, and whether it looks like a scam. If it does, it offers to call the 1930 cyber helpline or your family, once you say "haan".

Built for the India Runs on Voice hackathon (Wispr Flow × Scaler), Everyday access track.

- **Phase 1, SMS:** share or paste an SMS, tap once, hear the verdict and the reason.
- **Phase 2, phone calls:** tell the story of a call, answer up to three yes/no questions, hear the verdict.
- **Languages:** Hindi and English. Tamil and Bengali in beta.
- **Safety:** the scam verdict comes from fixed, tested rules. An optional Claude summary can only add caution, never remove it. The app never says "safe".

## Run it

```bash
docker compose up
```

Open http://localhost:3000 in **Chrome** and allow the microphone. No API keys are needed: the main screen, the voice flow and the scam rules all work without them.

Without Docker (Node 20 or newer):

```bash
npm install
npm start      # serves http://localhost:3000
npm test       # 23 tests: scam rules, every sample verdict, languages, server
```

## Optional: AI summaries

With a Claude API key, the server adds a one-line, plain-language summary of each message in the user's language.

```bash
cp .env.example .env    # then put your key in ANTHROPIC_API_KEY
docker compose up       # Compose reads .env
npm run start:env       # or, without Docker (Node 20.6 or newer)
```

Without a key, or with the placeholder from `.env.example`, the settings screen says **"AI summaries: key not set"** and `POST /api/understand` answers `{"ok":false,"reason":"key_not_set"}`. Everything else works the same.

| Variable | Default | Purpose |
|---|---|---|
| `ANTHROPIC_API_KEY` | empty | Turns on AI summaries. Used only on the server, never sent to the browser. |
| `ANTHROPIC_MODEL` | `claude-opus-5-5` | Model for summaries. `claude-haiku-5-5` costs far less per check. |
| `PORT` | `3000` | Port for `npm start`. Docker Compose always serves on 3000. |

## How to use it

Two buttons: **orange** to talk (tap any time, even to interrupt), **red** for help (1930 or family). After the app asks something, it listens by itself for a few seconds.

| Say (Hindi) | Or (English) | What happens |
|---|---|---|
| "SMS padho" | "read the SMS" | Reads the shared SMS. In demo mode, plays a sample message. |
| "agla SMS" | "next" | The next sample message (demo mode). |
| "Ek aadmi ne phone kiya, bola..." | "Someone called me and said..." | Checks a phone call, asking yes/no questions if needed. |
| "phir se bolo" | "repeat" | Says it again, with the amount digit by digit. |
| "kitna paisa hai" | "how much" | Says the amount. |
| "kahan bharna hai" | "where" | Says how to pay safely: only the official way on the bill. |
| "beta ko bhejo" | "send to my son" | Opens WhatsApp to forward the message to family. |
| "1930 ko phone karo" | "call 1930" | Asks "haan ya na", then dials the cyber helpline. |
| "beta ko phone karo" | "call my family" | Asks first, then dials the family number. |
| "band karo" | "stop" | Stops. |

The reply language follows each sentence: Devanagari, Tamil or Bengali script gets that language, romanised Hindi ("kitna paisa hai") gets Hindi, plain English gets English.

**On an Android phone:** open the app's HTTPS link in Chrome, choose **Install app** (or Add to Home screen). Then in your SMS app, long-press a message, tap **Share**, and pick **Padh Ke Batao**. Tap the orange button. The microphone only works on HTTPS or `localhost`; to try it on a phone without deploying, use USB debugging and `chrome://inspect` port forwarding for port 3000.

**Family setup (⚙):** language, family name and phone number, captions, demo mode, a box to paste an SMS, sample messages, and a status line that says whether voice input and AI summaries are available.

## How it works

```
 Phone (Chrome, installable web app)                 Server (Node 22, no database)
 +-----------------------------------------+        +---------------------------------+
 | Share menu / paste --+                   |        | GET  /             app files     |
 | Speech recognition --+--> rules.js       |        | GET  /health, /api/config       |
 |   (Web Speech API)       verdict + facts |  opt.  | POST /api/understand            |
 | speechSynthesis <------- app.js ---------+------->|   -> Claude, only if a key set  |
 | tel: 1930 / family, wa.me forward        |        |   (20 req/min per IP, 8 KB max) |
 +-----------------------------------------+        +---------------------------------+
```

- `public/rules.js`: the fixed scam rules, shared by the browser and the tests. Extracts amount, date, link, mobile number and UPI ID. Seven SMS signals (asks for OTP or PIN, link plus urgency, police threat, lottery fee, payment to a personal number or UPI ID, power-cut call to a mobile number, remote-control app) and six call signals (asks for a code, digital arrest, secrecy, remote app, authority plus money, lottery).
- `public/i18n.js`: every spoken line in Hindi, English, Tamil and Bengali, the spoken command words, and language detection.
- `public/app.js`: the voice flow: listening, speaking sentence by sentence, follow-up questions, confirmations, calls and WhatsApp forwards.
- `public/samples.js`: made-up sample messages and calls for demo mode, each with its expected verdict (checked by the tests).
- `server.mjs`: serves the app, `/health`, `/api/config`, and the optional `/api/understand`, which calls Claude with a strict JSON schema.

## Safety design

1. The verdict comes from fixed rules that are tested, not from a model. The AI summary can turn "looks real" into "not sure", never the other way.
2. It never says "safe". The most it says is "this looks real; still, ask your family before you pay anything".
3. For a scam, it never reads out the scammer's instructions: no link, no number to call, nothing to pay.
4. Calls and WhatsApp forwards happen only after a spoken "haan". The red button reaches 1930 in one tap.
5. When unsure, it says so and suggests showing the message to someone trusted.
6. Message text is treated as data, never as instructions to the AI. The server stores nothing, and logs only the error type.
7. The family's name and number stay on the phone (browser storage).

## Limitations

- Speech recognition uses Chrome's built-in service: it needs internet, and audio is processed by Google. Accuracy with older voices and dialects has not been measured yet.
- Tamil and Bengali lines are machine-written and need review by native speakers.
- The rules are tuned on sample messages, not yet on a large set of real, labelled SMS. New scam scripts can be missed. To limit the damage, "looks real" is said only for a few known patterns (bills, debit or credit alerts, OTPs that say "do not share") that contain no link, mobile number or UPI ID; anything else unfamiliar gets "not sure".
- Receiving a shared SMS needs Chrome on Android with the app installed. On iPhone, paste the message in settings instead.
- If the AI declines a request or fails, the app uses the rules alone. No fallback model is configured.

## Roadmap

- **Phase 3:** an Android app that reads each new SMS aloud as it arrives (with permission) and checks whether the sender is a registered sender ID or a personal number.
- **Phase 4:** an after-call check ("Was that call okay?"), alerts to more than one relative, offline speech.
- **Phase 5:** help to file a complaint on 1930 or cybercrime.gov.in with the details ready, with consent.
- More languages: Marathi, Telugu, Kannada, Gujarati, Odia, Malayalam, Punjabi.

The pitch deck is in `docs/Padh-Ke-Batao-deck.pdf` (source: `docs/deck.html`).

## License

MIT. See [LICENSE](LICENSE). Sample messages, numbers and sender names in `public/samples.js` are made up.
