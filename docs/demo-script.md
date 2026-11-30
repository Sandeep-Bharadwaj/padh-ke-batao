# Demo video (under 3 minutes)

There are two ways to make the video. The first is already done; the second is stronger proof of real voice input if there is time.

1. **Ready-made video, rendered from the app itself** (`video/out/padh-ke-batao-demo.mp4`, 2:52, 1080p, MP4). The real app runs its own demo mode in a phone-sized browser; a narrator explains the problem before and the design after. Both voices are Windows text-to-speech, and the video says so on screen.
2. **Your own recording on a real phone** (optional): your voice, Chrome's real speech recognition, the phone's own voice. See "Record it on a phone" below.

## What the ready-made video shows

| Time | Scene | What happens |
|---|---|---|
| 0:00 | Title | "Padh Ke Batao: read it to me, and tell me." |
| 0:07 | The problem | About 15 crore Indians are over 60, and more than half never went to school (UNFPA India Ageing Report 2023; LASI Wave 1, 2017-18). Every week they get SMS they cannot fully read: a bill, a pension notice, a bank alert. They wait for family, ask a stranger, or guess. Guessing means missed deadlines, and scams. |
| 0:27 | The idea | Just ask, out loud. Every answer has three parts: what it is, what to do and by when, and whether it is safe. "Remind me" keeps the due date. Two big buttons. |
| 0:41 | Live demo | The real app reads an electricity bill as three cards (₹1,840, due in 6 days, looks real). "Remind me" sets a reminder for the day before. It explains a pension credit ("you do not need to do anything"), catches a fake bank link ("real bank websites in India now end in bank dot in"), prepares a WhatsApp message for the family, and checks a phone call that asked for an OTP ("Hang up"). It ends on the home screen with the bill in the **Coming up** list. Captions show who is speaking; a step list shows where we are. |
| 2:21 | How it works | Bills, pension and bank messages, OTPs, appointments, gas, mobile plans. Fixed rules on the phone find the amount, the date and what to do; 20 scam signals from RBI, NPCI and telecom department advisories check if it is safe. The optional Claude summary can only add caution. Nothing is dialled or sent without a spoken yes. |
| 2:43 | Try it | `docker compose up`, no keys, the GitHub link. |

Dates in the demo are counted from the day it runs, so the bill is always due in 6 days.

To change the words, edit `video/script.mjs` and run it again (Windows, with Microsoft Edge installed):

```bash
cd video
npm install
npm run video      # writes video/out/padh-ke-batao-demo.mp4 in a few minutes
```

How it is made: Playwright drives Microsoft Edge with a phone-sized screen. The app's demo runs once with silent speech to learn every line, Windows voices speak each line (`video/tts.ps1`), then the demo runs again in real time while the screen is recorded through the Chrome DevTools screencast. A page in Edge draws the cards, the recording and the captions on a canvas and encodes H.264 and AAC with WebCodecs and Mediabunny. No ffmpeg, no video editor. It warns if the video is longer than 3 minutes.

## Upload to YouTube

1. Open [studio.youtube.com](https://studio.youtube.com), then **Create**, **Upload videos**, and pick `padh-ke-batao-demo.mp4`.
2. **Title:** `Padh Ke Batao: a voice-first SMS reader for older Indians (demo)`
3. **Description:** paste the text below.
4. **Audience:** "No, it's not made for kids".
5. **Visibility:** **Unlisted** (allowed by the rules) or Public. Save, then copy the link.
6. Open the link in a private window to check that it plays without signing in. Paste it into the submission form and the README.

Description to paste:

```
Padh Ke Batao ("read it to me, and tell me") reads SMS out loud for older people in India who cannot fully read them: electricity bills, pension and bank messages, hospital appointments, OTPs. Share an SMS to the app and say "read my SMS". It always answers in three parts: what it is, what to do and by when, and whether it is safe. Say "remind me" and it reminds you a day before the due date. A worrying phone call works the same way: say what the caller said.

This video shows the real app running its own demo mode. Both voices are Windows text-to-speech; on a phone, the person speaks and the phone answers in its own voice.

How it works: fixed rules on the phone find the amount, the date and what to do, and check 20 scam signals taken from RBI, NPCI and telecom department advisories. An optional Claude summary can only add caution, never remove it. Nothing is dialled or sent without a spoken yes.

Code (MIT): https://github.com/Sandeep-Bharadwaj/padh-ke-batao
Run it: docker compose up (no keys needed)

Lost money to a scam in India? Call 1930 or report it at cybercrime.gov.in. Report suspected fraud calls and SMS on Chakshu at sancharsaathi.gov.in.

Chapters:
0:00 The problem
0:27 The idea: just ask, out loud
0:41 Live demo: a bill, and "remind me"
1:08 A pension message
1:23 A fake bank link, and telling the family
1:52 A worrying phone call
2:21 How it works, and how to run it

Built for India Runs on Voice (Wispr Flow x Scaler), Everyday access track.
```

## Record it on a phone (optional, stronger proof)

This shows real speech recognition with a real voice. Keep it under 3 minutes. English by default; one Hindi sentence shows that the reply follows the language you speak.

**Before you record**

1. Get the app onto the phone over HTTPS (the microphone needs it): deploy it (see "a live link" in the README), or connect the phone by USB, open `chrome://inspect/#devices` on the laptop, turn on **Port forwarding** for `3000` to `localhost:3000`, and open `http://localhost:3000` on the phone.
2. In Chrome on the phone, choose **Install app**. Allow the microphone.
3. In settings (⚙): Language **English**, captions on, demo mode on (so "read my SMS" and "next SMS" play the sample messages in order: the bill, the pension credit, the fake bank link). Family name `Ramesh`; family phone: only the number of someone who agreed to it, or leave it empty.
4. **Never call 1930 for real in the video.** It is a real helpline. When the app asks "Call 1930? Say yes or no", say **"No"**.
5. Screen recorder: Android's built-in one with sound set to "media and microphone". Quiet room, phone close to your mouth, media volume up.
6. Do one practice run. If Chrome mishears, tap the orange button and say it again.

**Shot list**

| Time | You say or do | The app |
|---|---|---|
| 0:00 to 0:15 | Narrate: "Older people in India get SMS they cannot fully read: bills, pension messages, bank alerts. They wait for family, ask a stranger, or guess." | Home screen with the two tiles. |
| 0:15 to 0:50 | Tap orange: **"Read my SMS."** Then **"Remind me."** | Three cards: a message in the name of the electricity board; ₹1,840, due in 6 days; looks real, still ask your family. Then "Okay. I will remind you on" the day before. |
| 0:50 to 1:10 | **"Next SMS."** | "This is a message about your pension. 18,500 rupees came into your account. You do not need to do anything." |
| 1:10 to 1:40 | **"Next SMS."** Then **"Call 1930."** Then **"No."** | "Careful. This looks like a scam. Real bank websites in India now end in bank dot in." Then "Call 1930? Say yes or no." Then "Okay." |
| 1:40 to 1:55 | **"Send it to my son."** | WhatsApp opens with the message and where to report it. Close it without sending. |
| 1:55 to 2:20 | Tap **A call worried me**. Say: **"He said he is from my bank and asked for the OTP on my phone."** | "Hang up. Do not give any money or code. This is a scam." |
| 2:20 to 2:30 | Say in Hindi: **"SMS padho."** | Replies in Hindi. |
| 2:30 to 2:50 | Narrate: "Every answer comes from fixed rules we can test. An optional Claude summary can only add caution. It runs with docker compose up and no keys." | Tap **← Home** to show the bill in **Coming up**, then ⚙. |

To mix the two (your phone recording inside the ready-made cards), Clipchamp, which comes with Windows 11, can replace the live demo part of `padh-ke-batao-demo.mp4` with your clip.
