# Demo video (under 3 minutes)

There are two ways to make the video. The first is already done; the second is stronger proof of real voice input if there is time.

1. **Ready-made video, rendered from the app itself** (`video/out/padh-ke-batao-demo.mp4`, 2:50, 1080p, MP4). The real app runs its own demo mode in a phone-sized browser; a narrator explains the problem before and the design after. Both voices are Windows text-to-speech, and the video says so on screen.
2. **Your own recording on a real phone** (optional): your voice, Chrome's real speech recognition, the phone's own voice. See "Record it on a phone" below.

## What the ready-made video shows

| Time | Scene | What happens |
|---|---|---|
| 0:00 | Title | "Padh Ke Batao: read it to me, and tell me." |
| 0:07 | The problem | ₹22,845 crore lost to cyber fraud in India in 2024 (MHA, Lok Sabha, July 2025). Scams run on fear. Many older people cannot read small English text, but they can talk. |
| 0:25 | The idea | Share any SMS or describe a call, hear the answer. Two big buttons. English by default, Hindi, Tamil and Bengali in settings. |
| 0:41 | Live demo | The app reads a real-looking electricity bill (₹1,840, due 5 December), says the amount digit by digit, catches a fake bank link ("real bank websites in India now end in bank dot in"), asks "Call 1930? Say yes or no" and accepts "No", catches a "digital arrest" phone call, and prepares a WhatsApp message to family. Captions show who is speaking; a step list shows where we are. |
| 2:16 | How it decides | 20 scam signals from RBI, NPCI and telecom department advisories. The optional Claude summary can only add caution. Nothing is dialled or sent without a spoken yes. |
| 2:41 | Try it | `docker compose up`, no keys, the GitHub link. |

To change the words, edit `video/script.mjs` and run it again (Windows, with Microsoft Edge installed):

```bash
cd video
npm install
npm run video      # writes video/out/padh-ke-batao-demo.mp4 in about 4 minutes
```

How it is made: Playwright drives Microsoft Edge with a phone-sized screen. The app's demo runs once with silent speech to learn every line, Windows voices speak each line (`video/tts.ps1`), then the demo runs again in real time while the screen is recorded through the Chrome DevTools screencast. A page in Edge draws the cards, the recording and the captions on a canvas and encodes H.264 and AAC with WebCodecs and Mediabunny. No ffmpeg, no video editor.

## Upload to YouTube

1. Open [studio.youtube.com](https://studio.youtube.com), then **Create**, **Upload videos**, and pick `padh-ke-batao-demo.mp4`.
2. **Title:** `Padh Ke Batao: a voice-first scam check for older Indians (demo)`
3. **Description:** paste the text below.
4. **Audience:** "No, it's not made for kids".
5. **Visibility:** **Unlisted** (allowed by the rules) or Public. Save, then copy the link.
6. Open the link in a private window to check that it plays without signing in. Paste it into the submission form and the README.

Description to paste:

```
Padh Ke Batao ("read it to me, and tell me") helps older people in India check a suspicious SMS or phone call by voice. Share an SMS to the app, or describe a call out loud, and it answers: what the message is, what it wants, and whether it looks like a scam. It never dials or sends anything without a spoken yes.

This video shows the real app running its own demo mode. Both voices are Windows text-to-speech; on a phone, the person speaks and the phone answers in its own voice.

How it decides: fixed rules on the phone, 20 scam signals taken from RBI, NPCI and telecom department advisories. An optional Claude summary can only add caution, never remove it.

Code (MIT): https://github.com/Sandeep-Bharadwaj/padh-ke-batao
Run it: docker compose up (no keys needed)

Lost money to a scam in India? Call 1930 or report it at cybercrime.gov.in. Report suspected fraud calls and SMS on Chakshu at sancharsaathi.gov.in.

Chapters:
0:00 The problem
0:25 The idea
0:41 Live demo
2:16 How it decides, and how to run it

Built for India Runs on Voice (Wispr Flow x Scaler), Everyday access track.
```

## Record it on a phone (optional, stronger proof)

This shows real speech recognition with a real voice. Keep it under 3 minutes. English by default; one Hindi sentence shows that the reply follows the language you speak.

**Before you record**

1. Get the app onto the phone over HTTPS (the microphone needs it): deploy it (see "a live link" in the README), or connect the phone by USB, open `chrome://inspect/#devices` on the laptop, turn on **Port forwarding** for `3000` to `localhost:3000`, and open `http://localhost:3000` on the phone.
2. In Chrome on the phone, choose **Install app**. Allow the microphone.
3. In settings (⚙): Language **English**, captions on, demo mode on. Family name `Ramesh`; family phone: only the number of someone who agreed to it, or leave it empty.
4. **Never call 1930 for real in the video.** It is a real helpline. When the app asks "Call 1930? Say yes or no", say **"No"**.
5. Screen recorder: Android's built-in one with sound set to "media and microphone". Quiet room, phone close to your mouth, media volume up.
6. Do one practice run. If Chrome mishears, tap the orange button and say it again.

**Shot list**

| Time | You say or do | The app |
|---|---|---|
| 0:00 to 0:15 | Narrate: "Older people in India get SMS they cannot read and calls they cannot judge. In 2024, India lost 22,845 crore rupees to cyber fraud." | Home screen. |
| 0:15 to 0:45 | Tap orange: **"Read my SMS."** Then **"How much is it?"** | Reads the bill: ₹1,840 by 5 December, "looks real, still ask your family"; then the amount digit by digit. |
| 0:45 to 1:20 | **"Next SMS."** Then **"Call 1930."** Then **"No."** | "Careful. This looks like a scam... Real bank websites in India now end in bank dot in." Then "Call 1930? Say yes or no." Then "Okay." |
| 1:20 to 1:50 | **"Someone called me. He said he is from the CBI, a parcel in my name has drugs, stay on video call and pay a fine."** | "This is a scam. There is no such thing as a digital arrest. Hang up." |
| 1:50 to 2:05 | **"Send it to my son."** | WhatsApp opens with the message and where to report it. Close it without sending. |
| 2:05 to 2:20 | Say in Hindi: **"SMS padho."** | Replies in Hindi. |
| 2:20 to 2:45 | Narrate: "The verdict comes from fixed rules we can test. An optional Claude summary can only add caution. It runs with docker compose up and no keys." | Show ⚙ settings. |

To mix the two (your phone recording inside the ready-made cards), Clipchamp, which comes with Windows 11, can replace the live demo part of `padh-ke-batao-demo.mp4` with your clip.
