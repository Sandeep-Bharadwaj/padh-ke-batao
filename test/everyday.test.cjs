// The everyday side of the problem: an older person gets an SMS they cannot fully read.
// The answer must say what it is, what to do and by when, and whether it is safe.
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../public/rules.js');
const A = require('../public/answer.js');
const { T, formatDate, formatTime, WORDS, clean } = require('../public/i18n.js').PKB_I18N;
const SAMPLES = require('../public/samples.js');

const fmt = (lang) => ({ date: (d) => formatDate(d, lang), time: (x) => formatTime(x, lang) });
const answer = (text, lang = 'en') => A.sms(R.analyzeSms(text), T[lang], fmt(lang), null);
const sample = (id) => SAMPLES.sms.find((s) => s.id === id).text;

test('everyday messages are recognised: pension, appointment, gas, mobile plan', () => {
  const cases = [
    ['Rs 18,500 pension credited to your A/c XX4321 on 29-11-2026. -Your Bank', 'pension', 'credited'],
    ['Dear Pensioner, please submit your Life Certificate by 12-12-2026 at your branch. -Your Bank', 'pension', 'life_certificate'],
    ['Your appointment with Dr. Mehta at City Hospital is on 03-12-2026 at 10:30 AM. -City Hospital', 'appointment', 'appointment'],
    ['Your LPG cylinder booking is confirmed. Delivery expected in 2 days. -Gas Agency', 'gas', 'booked'],
    ['Your mobile plan expires on 02-12-2026. Recharge to keep calls and data working.', 'recharge', 'expiry'],
    ['Rs 2,000 debited from A/c XX4321 on 30-11-2026 at an ATM. -Your Bank', 'bank', 'debited'],
    ['We have received your payment of Rs 1,840. Thank you. -Rajya Vidyut Board', 'electricity', 'paid'],
    ['Your electricity bill is Rs. 1,840.00, due on 05-12-2026. -Rajya Vidyut Board', 'electricity', 'pay'],
    ['482913 is your OTP for a payment of Rs 2,500. Do not share it with anyone.', 'otp', 'otp'],
  ];
  for (const [text, kind, event] of cases) {
    const f = R.extractFacts(text);
    assert.equal(f.kind, kind, text);
    assert.equal(f.event, event, text);
  }
});

test('times are read for appointments', () => {
  assert.deepEqual(R.extractTime('at 10:30 AM'), { h: 10, m: 30, pm: false });
  assert.deepEqual(R.extractTime('at 5 pm today'), { h: 5, m: 0, pm: true });
  assert.equal(R.extractTime('Rs 1,840 due'), null);
  assert.equal(formatTime({ h: 10, m: 30, pm: false }, 'en'), '10:30 AM');
  assert.equal(formatTime({ h: 10, m: 30, pm: false }, 'hi'), 'सुबह 10:30 बजे');
  assert.equal(formatTime({ h: 6, m: 0, pm: true }, 'hi'), 'शाम 6 बजे');
});

test('a bill: what it is, pay how much by when, looks real, and it can become a reminder', () => {
  const a = answer('Dear Consumer, your electricity bill is Rs. 1,840.00, due on 05-12-2026. Pay at the office. -Rajya Vidyut Board');
  assert.equal(a.what, 'This is a message in the name of the electricity board.');
  assert.equal(a.todo, 'You need to pay 1,840 rupees by 5 December.');
  assert.equal(a.big, '₹1,840');
  assert.equal(a.tone, 'real');
  assert.equal(a.remind, true);
  assert.deepEqual(a.lines, [a.what, a.todo, a.safe]);
});

test('the same bill in Hindi', () => {
  const a = answer('Dear Consumer, your electricity bill is Rs. 1,840.00, due on 05-12-2026. -Rajya Vidyut Board', 'hi');
  assert.equal(a.what, 'यह बिजली विभाग के नाम से आया संदेश है।');
  assert.equal(a.todo, '5 दिसंबर तक 1,840 रुपये भरने हैं।');
  assert.equal(a.tone, 'real');
});

test('pension and bank messages say what happened, and that nothing needs doing', () => {
  const credit = answer('Rs 18,500 pension credited to your A/c XX4321 on 29-11-2026. -Your Bank');
  assert.equal(credit.what, 'This is a message about your pension.');
  assert.equal(credit.todo, '18,500 rupees came into your account. You do not need to do anything.');
  assert.equal(credit.big, '+ ₹18,500');
  assert.equal(credit.remind, false);
  const debit = answer('Rs 2,000 debited from A/c XX4321 on 30-11-2026 at an ATM. -Your Bank');
  assert.match(debit.todo, /^2,000 rupees went out of your account\. If you did not do this, call your bank/);
  assert.equal(debit.tone, 'real');
});

test('a life certificate, an appointment and a plan ending have a date to act by', () => {
  const life = answer('Dear Pensioner, please submit your Life Certificate by 12-12-2026 at your home branch or through Jeevan Pramaan. -Your Bank');
  assert.equal(life.todo, 'Give your life certificate by 12 December, at your bank or with Jeevan Pramaan, so your pension does not stop.');
  assert.equal(life.remind, true);
  const appt = answer('Your appointment with Dr. Mehta at City Hospital is on 03-12-2026 at 10:30 AM. -City Hospital');
  assert.equal(appt.todo, 'Your appointment is on 3 December at 10:30 AM.');
  assert.equal(appt.big, '3 December');
  assert.equal(appt.sub, '10:30 AM');
  assert.equal(appt.remind, true);
  const plan = answer('Your mobile plan expires on 02-12-2026. Recharge to keep calls and data working.');
  assert.equal(plan.todo, 'Your mobile plan ends on 2 December. Recharge only from the official app or a shop.');
});

test('an OTP message says not to share it', () => {
  const a = answer(sample('otp-real'));
  assert.equal(a.todo, T.en.otpLine);
  assert.equal(a.big, T.en.ui.dontShare);
  assert.equal(a.tone, 'real');
});

test('a scam: says what not to do, never repeats its instructions, and gets no reminder', () => {
  const a = answer('Your electricity will be cut today. Pay Rs 1,840 now at http://bijli-bill-pay.top or call 9876543210.');
  assert.equal(a.tone, 'scam');
  assert.equal(a.todo, T.en.highTodo);
  assert.ok(a.safe.startsWith(T.en.highSafe));
  assert.equal(a.remind, false);
  assert.equal(a.big, null);
});

test('an everyday message that gives a number or a link is "not sure", never "looks real"', () => {
  assert.equal(answer('Your appointment is on 03-12-2026 at 10:30 AM. To change it call 9876543210.').tone, 'unsure');
  assert.equal(answer('Rs 18,500 pension credited. Check at http://pension-check.top').tone, 'unsure');
});

test('the AI can only add caution: a worried AI turns "looks real" into "not sure"', () => {
  const a = A.sms(R.analyzeSms(sample('bill-real')), T.en, fmt('en'), { summary_one_line: 'An electricity bill.', action_needed: '', scam_signals: ['unknown sender'], confidence: 'medium' });
  assert.equal(a.tone, 'unsure');
});

test('calls get the same three parts', () => {
  const a = A.call(R.analyzeCall('Someone called me. He said he is from my bank and asked for the OTP on my phone.'), T.en, null);
  assert.deepEqual([a.what, a.todo, a.tone], [T.en.callWhat, T.en.callHangUp, 'scam']);
  assert.ok(a.safe.includes(T.en.reasons.asks_secret));
});

test('every sample gives a complete three-part answer in every language', () => {
  for (const lang of Object.keys(T)) {
    for (const s of SAMPLES.sms) {
      const a = answer(s.text, lang);
      for (const part of [a.what, a.todo, a.safe]) assert.ok(part && !/undefined|null|NaN/.test(part), `${lang} ${s.id}: ${part}`);
    }
  }
});

test('the demo starts with everyday messages, then one scam', () => {
  assert.deepEqual(SAMPLES.sms.slice(0, 3).map((s) => s.expect), ['low', 'low', 'high']);
});

test('screen labels and reminder titles exist in every language', () => {
  for (const lang of Object.keys(T)) {
    assert.deepEqual(Object.keys(T[lang].ui).sort(), Object.keys(T.en.ui).sort(), lang + ' ui');
    assert.deepEqual(Object.keys(T[lang].titles).sort(), Object.keys(T.en.titles).sort(), lang + ' titles');
  }
});

test('"remind me" and "a call came" are understood in each language', () => {
  for (const s of [' remind me ', ' yaad dilana ', ' याद दिलाना ', ' நினைவூட்டு ', ' মনে করিয়ে দিও ']) assert.ok(WORDS.remind.test(clean(s)), s);
  for (const s of [' someone called ', ' phone aaya tha ', ' फ़ोन आया था ']) assert.ok(WORDS.callAbout.test(clean(s)), s);
});
