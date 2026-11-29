# Demo video script (under 3 minutes)

Target length: 2:45. Upload to YouTube as **Unlisted** (or Public), then open the link in a private window to check it plays without signing in.

The app speaks Hindi in this script. Add English subtitles in the video (YouTube's subtitle editor, or burned-in captions) so judges can follow. The app's own on-screen captions also help.

## Before you record

1. Start the app: `docker compose up` (or `npm start`) and open `http://localhost:3000` in **Chrome**. Allow the microphone when asked.
2. For a phone-shaped view on a laptop: press F12, click the phone icon (device toolbar), pick a phone size, then close the DevTools panel only if the view stays. Or record on a real Android phone (see "Recording on a phone" below).
3. Open settings (⚙): Language **Hindi**, **Show captions** on, **Demo mode** on. Family name: `Ramesh` (or any name). Family phone: a number of someone who agreed to it, or leave it empty.
4. Quiet room, speak close to the mic, normal pace.
5. **Never actually call 1930 in the video.** It is a real helpline. At "1930 पर फ़ोन करूँ?" answer **"na"**, or if the dialer opens, do not press call.
6. How turn-taking works: after the app speaks, it listens by itself for about 10 seconds, so you can just talk. Tapping the orange button also works at any time; a tap while the app is talking interrupts it and listens.
7. Do a full practice run once. Chrome's speech recognition sometimes mishears; just press the orange button and say it again.

Recording tools: Windows Game Bar (Win+Alt+R, turn on "record mic"), OBS Studio, or the Android screen recorder with "media and mic" sound on. The app's voice must be audible in the recording.

## Script

| Time | On screen | You say (narration) | What you do and what the app says |
|---|---|---|---|
| 0:00 to 0:15 | App home screen, two big buttons | "Older people in India get SMS they cannot read, and calls they cannot judge. Scammers know it. In 2024, Indians lost about 22,845 crore rupees to cyber fraud." | Nothing yet. |
| 0:15 to 0:25 | Same | "Padh Ke Batao means: read it and tell me. Two buttons. Orange to talk, red for help." | Point at the two buttons. |
| 0:25 to 0:55 | Real bill | "First, a real electricity bill." | Tap orange, say **"SMS padho"**. App: "यह एक नमूना SMS है। यह बिजली विभाग के नाम से आया संदेश है। 5 दिसंबर तक 1,840 रुपये भरने हैं। यह असली लग रहा है। फिर भी पैसे देने से पहले घर वालों से पूछ लीजिए।" Screen: **₹1,840, 5 दिसंबर**. Then say **"kitna paisa hai"**: "रकम 1,840 रुपये है। 1 8 4 0." |
| 0:55 to 1:30 | Scam SMS | "Now a fake KYC message, the kind that empties bank accounts." | Tap orange, say **"agla SMS"**. App: "...सावधान। यह धोखा लग रहा है। लिंक मत खोलिए, कोई कोड या पैसे मत दीजिए। इसमें लिंक है और डराया गया है कि आज ही कुछ बंद हो जाएगा। क्या मैं 1930 साइबर हेल्पलाइन या आपके परिवार को फ़ोन करूँ?" Screen: **⚠ 1930**. Say **"1930"**. App: "1930 पर फ़ोन करूँ? हाँ या ना बोलिए।" Say **"na"** (do not call for real). App: "ठीक है।" |
| 1:30 to 1:40 | Same | "It never calls anyone without a spoken yes. And it never reads out the scammer's link or number." | Optional: say **"beta ko bhejo"** to show the WhatsApp forward opening (close it without sending). |
| 1:40 to 2:10 | Phone call story | "Phase two: phone calls. You just tell it what happened." | Tap orange, say: **"Ek aadmi ne phone kiya, bola CBI se hoon, parcel mein drugs mile hain, video call pe raho aur paise bhejo"**. App: "यह धोखा है। डिजिटल अरेस्ट जैसी कोई चीज़ नहीं होती। फ़ोन काट दीजिए। कोई पैसे या कोड मत दीजिए। ..." Screen: **⚠ 1930**. |
| 2:10 to 2:20 | English | "It answers in the language you speak." | Tap orange, say in English: **"read the next SMS"**. The reply comes in English. |
| 2:20 to 2:45 | Settings screen, then the deck's safety slide or the README | "The scam verdict comes from fixed rules we can test, not from an AI guess. An optional Claude summary can only add caution. It never says 'safe'. The family sets it up once. It runs with docker compose up and no keys." | Open ⚙ to show family settings and the "AI summaries: key not set" status line. |
| 2:45 to 2:55 | Home screen | "Padh Ke Batao. So no one has to ask a stranger what their own SMS says." | End. |

If you are short on time, cut the English beat (2:10 to 2:20) first, then the WhatsApp beat.

## Optional: show the real share flow (strongest proof)

Needs the app on an HTTPS link (see the README's "Live link" section) or Chrome port forwarding:

1. On an Android phone in Chrome, open the app's HTTPS link and choose **Install app** (or Add to Home screen).
2. Send yourself a test SMS with the text of a sample (for example the fake KYC text from settings, Samples).
3. In the Messages app, long-press the SMS, tap **Share**, pick **Padh Ke Batao**. The app opens with an envelope ✉ showing.
4. Tap the orange button. The app reads and judges the shared SMS.

Port forwarding instead of a public link: connect the phone by USB with USB debugging on, open `chrome://inspect/#devices` on the laptop, turn on **Port forwarding** for `3000` to `localhost:3000`, then open `http://localhost:3000` on the phone. Chrome treats it as a secure page, so the microphone works.

## Recording on a phone

Use the Android screen recorder with sound set to "media and microphone". Keep the phone close to your mouth so recognition works, and turn the media volume up so the app's voice is recorded.
