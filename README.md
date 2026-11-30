# Padh Ke Batao (पढ़ के बताओ)

[![CI](https://github.com/Sandeep-Bharadwaj/padh-ke-batao/actions/workflows/ci.yml/badge.svg)](https://github.com/Sandeep-Bharadwaj/padh-ke-batao/actions/workflows/ci.yml)

**"Read it to me, and tell me."** A voice-first SMS reader for older people in India.

An older person shares an SMS they cannot fully read and says "read my SMS". The app reads it out loud and always answers in three parts:

1. **What it is.** "This is a message in the name of the electricity board."
2. **What to do, and by when.** "You need to pay 1,840 rupees by 6 December." Say "remind me" and it reminds them a day before.
3. **Is it safe.** "This looks real. Still, ask your family before you pay anything." Or, for a fake: "Careful. This looks like a scam. Real bank websites in India now end in bank dot in. This link does not."

Built for the India Runs on Voice hackathon (Wispr Flow × Scaler), Everyday access track.

## The problem

India has about 15 crore people over 60 (149 million in 2022, expected to reach 347 million by 2050), and more than half of them never went to school. Every week they get messages they cannot fully read: an electricity bill, a pension or bank message, a hospital appointment, an OTP, or "your account will be blocked, click here".

Today they wait for a family member, ask a stranger who then sees their account details, or guess. Guessing is how deadlines get missed and how scams succeed.

Sources: [UNFPA India Ageing Report 2023](https://india.unfpa.org/sites/default/files/pub-pdf/iar_2023_rgb_web.pdf); [LASI Wave 1 India fact sheet, 2017-18](https://www.iipsindia.ac.in/sites/default/files/other_files/LASI_W1_Factsheet_INDIA.pdf).

## What it says

Real answers from the app, shortened a little (English shown; Hindi, Tamil and Bengali work the same way):

| The SMS | 1. What it is | 2. What to do | 3. Is it safe |
|---|---|---|---|
| Electricity bill of Rs 1,840, due 06-12 | A message in the name of the electricity board | Pay 1,840 rupees by 6 December | Looks real. Ask your family before you pay. |
| Rs 18,500 pension credited | A message about your pension | 18,500 rupees came in. Nothing to do. | Looks real. Never share an OTP or PIN. |
| Submit your Life Certificate by 12-12 | A message about your pension | Give your life certificate by 12 December, at your bank or with Jeevan Pramaan | Looks real |
| Appointment with Dr. Mehta, 03-12 at 10:30 AM | An appointment message | Your appointment is on 3 December at 10:30 AM | Looks real |
| 482913 is your OTP. Do not share it. | An OTP message | Never tell this code to anyone. Banks never ask for it. | Looks real |
| Rs 2,000 debited at an ATM | A message in the name of a bank | 2,000 rupees went out. If it was not you, call the number in your passbook. | Looks real |
| Your mobile plan expires on 02-12 | A message about your mobile plan | It ends on 2 December. Recharge only from the official app or a shop. | Looks real |
| LPG cylinder booking confirmed, Rs 853 | A message about your gas cylinder | Pay the delivery person only the amount on the bill | Looks real |
| "Net banking blocked. Update your PAN: http://yourbank-netbanking-update.in/login" | A message in the name of a bank | Do not open the link, do not reply, do not give any code or money | Careful, a scam. Real bank websites end in `.bank.in`. |
| "Power will be cut tonight. Call our officer 9876543210." | A message in the name of the electricity board | Do not reply, do not give any code or money | Careful, a scam. The board never asks you to call a mobile number. |

When it cannot tell, it says so: "I'm not sure. Please show this to someone you trust."

- **Phase 1, SMS:** share an SMS to the app (or paste it), tap the orange button, hear the three parts. The screen shows the same three parts as big cards, each lit up while it is read.
- **Phase 2, phone calls:** tap **A call worried me** and say what the caller said. The app asks up to three yes/no questions if needed, then answers in the same three parts.
- **Reminders:** "remind me" keeps the due date of a bill, a life certificate, an appointment or a mobile plan. From the day before, the first tap of the orange button says it out loud ("A reminder: Electricity bill. You need to pay 1,840 rupees by 6 December."), and a **Coming up** list on the home screen shows what is due.
- **Family:** "send it to my son" opens WhatsApp with the message ready. "Call 1930" or "call my family" dials only after a spoken yes.
- **Languages:** English by default. Hindi in settings, or just speak Hindi and it answers in Hindi. Tamil and Bengali in beta.
- **Try it in one tap:** press **▶ Demo** at the top. The app plays a short conversation with itself, with a second voice for the person: a bill, "remind me", a pension message, a fake bank link, a WhatsApp forward and a worrying call. Nothing is dialled or sent.

## Run it

```bash
docker compose up
```

Open http://localhost:3000 in **Chrome** and allow the microphone. No API keys are needed: the main screen, the voice flow, the reminders and the rules all work without them.

Without Docker (Node 20 or newer):

```bash
npm install
npm start      # serves http://localhost:3000
npm test       # 65 tests: everyday messages, reminders, scam rules and false alarms, every sample in every language, server, ElevenLabs and AI (no key, cache, daily limits)
```

GitHub Actions runs the tests and a real `docker compose up` with no `.env` and no keys on every push (main screen, health, config, "key not set", share link).

## Optional: AI summaries

With a Claude API key, the server writes part 1 ("what it is") as one plain line in the user's language, and can suggest what to do when the rules find nothing clear. It can only add caution: if it sees a scam signal or is unsure, "looks real" becomes "not sure", never the other way.

```bash
cp .env.example .env    # then put your key in ANTHROPIC_API_KEY, and a code in APP_ACCESS_CODE
docker compose up       # Compose reads .env
npm run start:env       # or, without Docker (Node 20.6 or newer)
```

Without a key, or with the placeholder from `.env.example`, the settings screen says **"AI summaries: key not set"** and `POST /api/understand` answers `{"ok":false,"reason":"key_not_set"}`. Everything else works the same.

**Access code.** Both paid calls (Claude and ElevenLabs) also need `APP_ACCESS_CODE`, so a public link cannot spend your keys for strangers. Without it they stay off even with a key (`access_code_not_set`). The family types the code once in ⚙; the phone sends it with each paid call, and a missing or wrong code gets `401 access_code`. Wrong codes are limited to 30 a minute across all callers.

**Privacy.** The AI summary is off on every phone until someone ticks it in ⚙, next to a line saying the whole SMS goes to Anthropic. Leave it off for messages with account numbers or Aadhaar details.

| Variable | Default | Purpose |
|---|---|---|
| `APP_ACCESS_CODE` | empty | Needed for both paid calls. Pick a long, random code and give it only to your family. |
| `ANTHROPIC_API_KEY` | empty | Turns on AI summaries. Used only on the server, never sent to the browser. |
| `ANTHROPIC_MODEL` | `claude-opus-5-5` | Model for summaries. `claude-haiku-5-5` costs far less per check. |
| `ANTHROPIC_DAILY_LIMIT` | `500` | Most AI summaries per server per day (`0` = no limit). Past it, the rules answer alone. |
| `PORT` | `3000` | Port for `npm start`. Docker Compose always serves on 3000. |
| `ELEVENLABS_API_KEY` | empty | Turns on ElevenLabs voices. Used only on the server. Without it, the phone's own voice speaks. |
| `ELEVENLABS_MODEL` | `eleven_multilingual_v2` | Speech model. `eleven_flash_v2_5` answers faster. |
| `ELEVENLABS_VOICE_APP` | Sarah | Voice id for the app. Empty uses the default. |
| `ELEVENLABS_VOICE_USER` | George | Voice id for the person's lines in the demo. |
| `ELEVENLABS_DAILY_CHAR_LIMIT` | `40000` | Most characters sent to ElevenLabs per server per day (`0` = no limit). Past it, the phone's voice speaks. |

## Optional: ElevenLabs voices

With an ElevenLabs API key, spoken replies (and the second voice in **▶ Demo**) come from ElevenLabs instead of the phone's built-in voice. Hindi and English use `eleven_multilingual_v2`. The key never goes to the browser: the phone asks `POST /api/speak` for one sentence and plays the audio.

Without a key, or with the placeholder from `.env.example`, settings says **"ElevenLabs voices: key not set, using the phone's voice"** and `POST /api/speak` answers `{"ok":false,"reason":"key_not_set"}`. If ElevenLabs is down or refuses a line, that line falls back to the phone's voice. Captions stay on either way. The scam verdict does not depend on it.

To keep the bill predictable, ElevenLabs only speaks for phones with the access code. The server keeps the last 200 spoken sentences in memory (the app repeats the same fixed lines, so most are paid for once), allows 40 sentences per minute per address, and stops calling ElevenLabs for the day after `ELEVENLABS_DAILY_CHAR_LIMIT` characters. ElevenLabs only receives the sentence being spoken, never the SMS itself; settings says so next to the access code.

The demo video (`video/`) uses the same key when `video/.env` has `ELEVENLABS_API_KEY`. It picks an Indian-accent female voice for the app, an Indian-accent male voice for the person, and a narrator, unless you set `ELEVENLABS_VOICE_APP`, `ELEVENLABS_VOICE_USER` or `ELEVENLABS_VOICE_NARRATOR`.

## Optional: a live link

The app is one small Docker image with no database, so any host that builds a Dockerfile and gives an HTTPS address works (for example Render, Railway or Fly.io): point it at this repository and serve port 3000. Add `ANTHROPIC_API_KEY` there only if you want AI summaries, and `ELEVENLABS_API_KEY` only if you want ElevenLabs voices; either one also needs `APP_ACCESS_CODE`. The app shows its main screen with none of them. HTTPS matters: phones allow the microphone only on HTTPS pages.

## How to use it

Two big buttons: **orange** to talk (tap any time, even to interrupt), **red "Help · 1930"** for help (the 1930 cyber helpline or family). The home screen has two tiles, **Read my SMS** and **A call worried me**, for people who prefer to tap. After the app asks something, it listens by itself for a few seconds.

| Say (English) | Or (Hindi) | What happens |
|---|---|---|
| "read my SMS" | "SMS padho" | Reads the shared SMS in three parts. In demo mode, plays a sample message. |
| "remind me" | "yaad dilana" | Keeps the due date and reminds a day before. Not for a scam, and not for a message with no date. |
| "next SMS" | "agla SMS" | The next sample message (demo mode). |
| "a call worried me", or "Someone called me and said..." | "phone aaya tha", or "Ek aadmi ne phone kiya, bola..." | Checks a phone call, asking yes/no questions if needed. |
| "repeat" | "phir se bolo" | Says it again, with the amount digit by digit. |
| "how much" | "kitna paisa hai" | Says the amount. |
| "where" | "kahan bharna hai" | Says how to pay safely: only the official way on the bill. |
| "send it to my son" | "beta ko bhejo" | Opens WhatsApp to forward the message to family. For a scam, the forward also says where to report it. |
| "call 1930" | "1930 ko phone karo" | Asks "yes or no", then dials the cyber helpline. |
| "call my family" | "beta ko phone karo" | Asks first, then dials the family number. |
| "stop" | "band karo" | Stops. |

The reply language follows each sentence: Devanagari, Tamil or Bengali script gets that language, romanised Hindi ("kitna paisa hai") gets Hindi, plain English gets English.

**On an Android phone:** open the app's HTTPS link in Chrome, choose **Install app** (or Add to Home screen). Then in your SMS app, long-press a message, tap **Share**, and pick **Padh Ke Batao**. Tap the orange button. The microphone only works on HTTPS or `localhost`; to try it on a phone without deploying, use USB debugging and `chrome://inspect` port forwarding for port 3000.

**Family setup (⚙):** language, family name and phone number, captions, demo mode, a box to paste an SMS, sample messages (everyday, scam and calls), and a status line that says whether voice input and AI summaries are available. The older person only needs the big buttons and their voice.

## How it works

```
 Phone (Chrome, installable web app)                 Server (Node 22, no database)
 +------------------------------------------+       +---------------------------------+
 | Share menu / paste --+                   |       | GET  /             app files    |
 | Speech recognition --+--> rules.js       |       | GET  /health, /api/config       |
 |   (Web Speech API)       kind, event,    |  opt. | POST /api/understand            |
 |                          amount, date,   |------>|   -> Claude, only if a key set  |
 |                          risk            |       |   (20 req/min per IP, 8 KB max) |
 |                      --> answer.js       |       +---------------------------------+
 |                          what it is,     |
 |                          what to do,     |
 |                          is it safe      |
 | speechSynthesis <------- app.js          |
 | reminders, tel: 1930 / family, wa.me     |
 +------------------------------------------+
```

- `public/rules.js`: reads the message, shared by the browser and the tests.
  - **What it is:** the kind of message (electricity or other bill, pension, bank, OTP, appointment, gas cylinder, mobile plan, government, courier, and more).
  - **What it asks:** the event (pay, paid, money credited or debited, life certificate due, appointment, cylinder booked, plan ends), the amount, the date and time, and the real web address behind every link.
  - **Is it safe:** 20 scam signals in all.
    - **SMS (16):** a PIN or QR scan to *receive* money, asks for OTP/PIN/password, reward-points bait, parcel "update your address" link, TRAI or telecom department threat, task or part-time job, sure or very high profits, fee before a loan, bank link not on `.bank.in`, risky link plus urgency, "KYC expired, call this mobile number", police threat, lottery fee, payment to a personal number or UPI ID, power-cut call to a mobile number, remote-control app.
    - **Calls (8):** asks for a code, family member in trouble needing money, digital arrest, "your number will be blocked", secrecy, remote app, authority plus money, lottery.
    - **Links:** `.bank.in`, `.gov.in` and `.nic.in` count as official; lookalikes such as `sbi.bank.in.secure-login.ru` or `yourbank.bank.in@kyc-verify.top` do not. A short, hand-picked list of large sites (Amazon, Flipkart, Airtel, Jio, IRCTC, the gas companies and a few more) is not called risky, but never makes a message "looks real" either.
- `public/answer.js`: turns those facts into the three parts, the big number on the card (₹1,840, + ₹18,500, a date) and whether a reminder makes sense.
- `public/i18n.js`: every spoken line in English, Hindi, Tamil and Bengali, the spoken command words, dates and times said the way people say them ("सुबह 10:30 बजे"), and language detection.
- `public/app.js`: the voice flow: home screen, answer cards lit up while they are read, listening, follow-up questions, reminders, confirmations, calls and WhatsApp forwards.
- `public/samples.js`: made-up everyday messages, scam messages and calls for demo mode, each with its expected verdict (checked by the tests). Dates are counted from today, so the demo never goes out of date.
- `server.mjs`: serves the app, `/health`, `/api/config`, and the optional `/api/understand`, which calls Claude with a strict JSON schema.
- `public/sw.js`: a network-first service worker, so the app can be installed (and appear in the Share menu) and opens without internet. Shared SMS text is never cached.
- `video/`: renders the demo video from the app's own demo mode (Playwright drives Edge or Chrome; ElevenLabs speaks when `video/.env` has a key, otherwise Windows voices or neural voices; WebCodecs and Mediabunny encode the MP4).

### Where the advice comes from

| Advice | Source |
|---|---|
| Pensioners give a life certificate every year, at the bank or online through Jeevan Pramaan | Jeevan Pramaan, Department of Pension and Pensioners' Welfare |
| Real bank websites end in `.bank.in`; only RBI-regulated banks can register it | RBI circular of 22 April 2025, deadline 31 October 2025 |
| You never need a UPI PIN or a QR scan to receive money | NPCI safety guidance for UPI users |
| TRAI and the telecom department do not call or message to cut your number | Department of Telecommunications advisory on Sanchar Saathi |
| Report suspected fraud calls and SMS on Chakshu; if money is lost, call 1930 or use cybercrime.gov.in | Sanchar Saathi (DoT) and the National Cyber Crime Reporting Portal (MHA) |
| Fake parcel, reward-points, task-job, investment and loan-fee messages | Common scam scripts in public advisories from banks, India Post, I4C and CERT-In |

## Safety and privacy

1. Every answer comes from fixed rules that are tested, not from a model. The AI summary can turn "looks real" into "not sure", never the other way.
2. It never says "safe". The most it says is "this looks real; still, ask your family before you pay anything".
3. For a scam, it never reads out the scammer's instructions: no link, no number to call, nothing to pay. It does not set a reminder for one either.
4. Calls happen only after a spoken yes ("haan"), and a WhatsApp forward only when asked for. The red button reaches 1930 in one tap.
5. When unsure, it says so and suggests showing the message to someone trusted.
6. Message text is treated as data, never as instructions to the AI. The server stores nothing, and logs only the error type.
7. Everything personal stays on the phone (browser storage): the family's name and number, the access code, and reminders. A reminder keeps only the kind of message, the amount and the dates, never the SMS text.
8. Nothing leaves the phone for a paid service unless the server owner set it up and the family typed the access code. Even then, the SMS itself goes to Anthropic only if the AI summary box is ticked, and settings says so. ElevenLabs gets only the sentence being spoken.

## Limitations

- Speech recognition uses Chrome's built-in service: it needs internet, and audio is processed by Google. Accuracy with older voices and dialects has not been measured yet.
- Tamil and Bengali lines are machine-written and need review by native speakers.
- The rules are tuned on sample messages, not yet on a large set of real, labelled SMS. Unusual wording can be missed, and new scam scripts too. To limit the damage, "looks real" is said only for known patterns (bills, pension and bank credit or debit alerts, OTPs that say "do not share", appointments, gas bookings, plan end dates) with no link, mobile number or UPI ID; anything else unfamiliar gets "not sure".
- A web app cannot wake the phone by itself, so a reminder is said the next time the person opens the app, from the day before it is due. A real alarm needs the Android app (Phase 3).
- Receiving a shared SMS needs Chrome on Android with the app installed. On iPhone, paste the message in settings instead.
- If the AI declines a request or fails, the app uses the rules alone. No fallback model is configured.

## Roadmap

- **Phase 3:** an Android app that reads each new SMS aloud as it arrives (with permission), rings for reminders, and checks whether the sender is a registered sender ID or a personal number.
- **Phase 4:** an after-call check ("Was that call okay?"), updates to more than one relative, offline speech.
- **Phase 5:** help to file a complaint on 1930 or cybercrime.gov.in with the details ready, with consent.
- More languages: Marathi, Telugu, Kannada, Gujarati, Odia, Malayalam, Punjabi.

The pitch deck is in `docs/Padh-Ke-Batao-deck.pdf` (source: `docs/deck.html`; its phone screenshots in `docs/img/` come from the real app via `node docs/shots.mjs`, after `npm install` in `video/`). The demo video script and recording plan are in `docs/demo-script.md`.

## License

MIT. See [LICENSE](LICENSE). Sample messages, numbers and sender names in `public/samples.js` are made up.
