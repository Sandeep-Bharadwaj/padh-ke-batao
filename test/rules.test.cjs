const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../public/rules.js');
const S = require('../public/samples.js');

test('every demo sample gets its expected verdict', () => {
  for (const s of S.sms) {
    assert.equal(R.analyzeSms(s.text).risk, s.expect, `${s.id}: ${s.text}`);
  }
  for (const c of S.calls) {
    assert.equal(R.analyzeCall(c.text).risk, c.expect, `${c.id}: ${c.text}`);
  }
});

test('a real OTP that says "do not share" is not flagged', () => {
  const r = R.analyzeSms('123456 is your OTP. Do not share it with anyone, bank never asks for it.');
  assert.equal(r.risk, 'low');
  assert.ok(!r.signals.includes('asks_secret'));
});

test('an SMS asking to share the OTP is flagged', () => {
  const r = R.analyzeSms('Sir please share the OTP you received to complete your refund of Rs 4,999.');
  assert.equal(r.risk, 'high');
  assert.ok(r.signals.includes('asks_secret'));
});

test('a link plus urgency is flagged; a plain bank link is "not sure"', () => {
  assert.equal(R.analyzeSms('Your account will be suspended today. Verify at www.secure-verify.top').risk, 'high');
  assert.equal(R.analyzeSms('Your bank statement for November is ready at www.yourbank.com').risk, 'unknown');
});

test('payment to a personal UPI ID or mobile is flagged', () => {
  assert.ok(R.analyzeSms('Pay Rs 500 to avoid penalty: send to ramesh99@paytm').signals.includes('personal_payment'));
  assert.ok(R.analyzeSms('Transfer the fine of Rs 2000 to 9988776655 now').signals.includes('personal_payment'));
});

test('remote-control apps are flagged', () => {
  assert.equal(R.analyzeSms('To get your refund install AnyDesk and share the code with our agent.').risk, 'high');
});

test('amount and date are extracted', () => {
  const f = R.extractFacts('Bill of Rs. 1,840.00 due on 05-12-2026');
  assert.equal(f.amount, 1840);
  assert.deepEqual(f.date, { day: 5, month: 12 });
  assert.equal(R.extractFacts('आपका बिल ₹960 है').amount, 960);
  assert.deepEqual(R.extractDate('pay by 7 Dec'), { day: 7, month: 12 });
});

test('a debit alert with no link is low risk', () => {
  assert.equal(R.analyzeSms('Rs 1,200 debited from A/c XX1234 on 28-11-2026. -Bank').risk, 'low');
});

test('a bill that gives a mobile number to call is never "looks real"', () => {
  const r = R.analyzeSms('Your electricity bill of Rs 500 is due on 5 Dec. For payment call customer care 9876543210.');
  assert.notEqual(r.risk, 'low');
  assert.equal(R.analyzeSms('Rs 1,200 debited from A/c XX1234. Not you? Call 9988776655. -Bank').risk === 'low', false);
});

test('call: authority plus money is a scam', () => {
  const r = R.analyzeCall('Ek aadmi ne phone kiya, bola bank manager hoon, account band hoga, paise bhejo');
  assert.equal(r.risk, 'high');
  assert.ok(r.signals.includes('authority_money'));
});

test('call: an unclear story asks yes/no questions, at most 3', () => {
  const r = R.analyzeCall('Kisi ne phone kiya tha, kuch bol raha tha');
  assert.equal(r.risk, 'unknown');
  assert.ok(r.questions.length > 0 && r.questions.length <= 3);
});

test('call: yes to "asked for OTP" makes it a scam', () => {
  const r = R.analyzeCall('Kisi ne phone kiya tha', { otp: true });
  assert.equal(r.risk, 'high');
});

test('call: no to every question is low risk', () => {
  const r = R.analyzeCall('Kisi ne phone kiya tha', { otp: false, money: false, authority: false });
  assert.equal(r.risk, 'low');
  assert.equal(r.questions.length, 0);
});

test('call: an English "parcel with drugs, pay a fine" story is a scam', () => {
  assert.equal(R.analyzeCall('Someone called me and said my parcel has drugs, he asked me to pay a fine').risk, 'high');
});

test('a call told with nukta spellings (फ़ोन, गिरफ़्तार) is still understood', () => {
  assert.ok(R.looksLikeCallStory('एक आदमी ने फ़ोन किया और कहा पैसे भेजो'));
  assert.equal(R.analyzeCall('एक आदमी ने फ़ोन किया, बोला पुलिस से हूँ, पैसे भेजो वरना गिरफ़्तार होगे').risk, 'high');
});

test('call story detection', () => {
  assert.ok(R.looksLikeCallStory('ek aadmi ne phone kiya aur bola police se hoon'));
  assert.ok(!R.looksLikeCallStory('phir se bolo'));
});
