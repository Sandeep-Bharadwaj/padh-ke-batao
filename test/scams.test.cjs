// Newer scam scripts from official advisories (RBI, NPCI, DoT, India Post), and the
// real messages that look like them but must not be called scams.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const R = require('../public/rules.js');
const { T } = require('../public/i18n.js').PKB_I18N;

const first = (r) => r.signals[0];

test('every signal the rules can give has a spoken reason in every language', () => {
  const src = fs.readFileSync(require.resolve('../public/rules.js'), 'utf8');
  const names = [...new Set([...src.matchAll(/signals\.push\('([a-z_]+)'\)/g)].map((m) => m[1]))];
  assert.ok(names.length >= 19, 'found ' + names.length + ' signals'); // 15 for SMS, 8 for calls, 4 shared
  for (const lang of Object.keys(T)) {
    for (const n of names) assert.ok(T[lang].reasons[n], `${lang} has no reason for ${n}`);
    assert.ok(T[lang].reportTip.includes('1930'), `${lang} report tip`);
  }
});

test('the "what is it" line knows phone-number, earning and loan messages', () => {
  assert.equal(R.analyzeSms('Telecom Department: your mobile number will be blocked in 2 hours.').facts.kind, 'telecom');
  assert.equal(R.analyzeSms('Part time job! Earn Rs 3,000 per day. Contact on WhatsApp.').facts.kind, 'earning');
  assert.equal(R.analyzeSms('Your loan of Rs 2,00,000 is approved.').facts.kind, 'loan');
  assert.equal(R.analyzeSms('Rs 5,000 debited from A/c XX1234 for loan EMI.').facts.kind, 'bank'); // still a bank alert
  for (const lang of Object.keys(T)) {
    assert.deepEqual(Object.keys(T[lang].kinds).sort(), Object.keys(T.en.kinds).sort(), lang + ' kinds');
  }
});

test('official .bank.in and .gov.in links are not risky; lookalikes are', () => {
  assert.equal(R.extractFacts('View at https://yourbank.bank.in/stmt').riskyLink, false);
  assert.equal(R.extractFacts('Track at https://www.indiapost.gov.in').riskyLink, false);
  for (const fake of [
    'https://yourbank.bank.in.secure-login.ru/kyc', // the official name in front, another site behind it
    'http://yourbank.bank.in@kyc-verify.top/login', // the part before @ is not the site
    'https://yourbank-bank.in/kyc', // a hyphen, not a dot
    'http://192.168.10.4/kyc', // no name at all
  ]) {
    assert.equal(R.extractFacts('Update KYC at ' + fake).riskyLink, true, fake);
  }
});

test('a few large sites are not risky, but never make a message "looks real"', () => {
  const r = R.analyzeSms('Your plan expires today. Recharge now at https://www.airtel.in/recharge');
  assert.equal(r.facts.riskyLink, false);
  assert.equal(r.risk, 'unknown');
  assert.equal(R.extractFacts('Pay at airtel.in.bill-pay.top').riskyLink, true);
});

test('an urgent SMS with an official link is not called a scam', () => {
  const r = R.analyzeSms('Your KYC update is pending. Please complete it today at https://yourbank.bank.in or at your branch.');
  assert.notEqual(r.risk, 'high');
});

test('a bank link that is not on .bank.in is named as fake', () => {
  const r = R.analyzeSms('SBI: your YONO account is blocked. Update your PAN at http://sbi-yono-kyc.in to unblock.');
  assert.equal(r.risk, 'high');
  assert.equal(first(r), 'fake_bank_link');
});

test('"enter your PIN to receive money" is caught (NPCI: a PIN only sends money)', () => {
  const r = R.analyzeSms('You have received a refund of Rs 2,000. Enter your UPI PIN to receive it in your account.');
  assert.equal(first(r), 'pin_to_receive');
  assert.equal(first(R.analyzeSms('Scan this QR code to receive your cashback of Rs 500.')), 'pin_to_receive');
});

test('TRAI or telecom department threats are caught, the real DND message is not', () => {
  const r = R.analyzeSms('TRAI: your mobile number will be disconnected within 2 hours due to illegal use. Press 9 now.');
  assert.equal(first(r), 'telecom_threat');
  const dnd = R.analyzeSms('As per TRAI rules, to block promotional calls and SMS, send START 0 to 1909.');
  assert.ok(!dnd.signals.includes('telecom_threat'));
});

test('parcel "update your address" links are caught; the India Post site is not', () => {
  const r = R.analyzeSms('IndiaPost: your package is held at the warehouse due to an incomplete address. Update your address in 12 hours: https://indiapost.in-redeliver.top');
  assert.equal(first(r), 'parcel_link');
  const real = R.analyzeSms('Your India Post article EK123456789IN is out for delivery today. Track at https://www.indiapost.gov.in');
  assert.notEqual(real.risk, 'high');
});

test('reward points with a link or an APK are caught', () => {
  assert.equal(first(R.analyzeSms('HDFC Bank: your reward points worth Rs 4,750 expire today. Redeem now: http://hdfc-rewardz.in')), 'reward_bait');
  assert.equal(first(R.analyzeSms('Your reward points will expire. Install the SBI REWARDS.apk to redeem them.')), 'reward_bait');
});

test('task and job scams are caught; a data pack "per day" is not a job', () => {
  const r = R.analyzeSms('Part time job: earn Rs 3000 to 8000 daily by rating hotels. Message HR on Telegram t.me/hr_jobs_desk');
  assert.equal(first(r), 'job_scam');
  const pack = R.analyzeSms('Recharge with Rs 299 and get 1.5GB per day for 28 days. Pay at https://www.airtel.in/recharge');
  assert.deepEqual(pack.signals, []);
});

test('investment and loan-fee scams are caught; a normal loan offer is not', () => {
  assert.equal(first(R.analyzeSms('Join our VIP stock tips group on WhatsApp. Earn 5% profit daily, guaranteed.')), 'investment_scam');
  assert.equal(first(R.analyzeSms('Your loan of Rs 2,00,000 is approved. Pay a processing fee of Rs 1,999 to get it today.')), 'loan_fee');
  const real = R.analyzeSms('Pre-approved personal loan up to Rs 5 lakh. Processing fee 1%. Apply at https://yourbank.bank.in/loans');
  assert.notEqual(real.risk, 'high');
  assert.equal(R.analyzeSms('Convert your purchase to EMI at 1.33% per month. Reply EMI.').signals.includes('investment_scam'), false);
});

test('words that only contain "fir", "warrant" or "pin" do not raise alarms', () => {
  assert.deepEqual(R.analyzeSms('Please confirm your order. Thanks for shopping with us. Share your feedback.').signals, []);
  assert.deepEqual(R.analyzeSms('Your first EMI of Rs 1,200 is due on 5 Dec. Your product warranty is valid till 2027.').signals, []);
  assert.deepEqual(R.analyzeSms('Your courtesy call is booked. Pin code 560001 is serviceable.').signals, []);
});

test('call: a family member "in trouble" asking for money is a scam', () => {
  assert.equal(first(R.analyzeCall('Someone called, said my grandson had an accident and is in hospital, send money urgently')), 'family_emergency');
  assert.equal(first(R.analyzeCall('Ek aadmi ka phone aaya, bola aapka beta police thane mein hai, turant paise bhejo')), 'family_emergency');
  assert.ok(!R.analyzeCall('A person called about the reason for my bill, no money was asked').signals.includes('family_emergency'));
});

test('call: "your number will be blocked" is a scam even without money', () => {
  const r = R.analyzeCall('A man said he is from TRAI and my number will be blocked in two hours');
  assert.equal(r.risk, 'high');
  assert.equal(first(r), 'telecom_threat');
});

test('call: "everything is fine" is not a fine to pay', () => {
  const r = R.analyzeCall('My bank manager called to say everything is fine with my account');
  assert.ok(!r.signals.includes('authority_money'));
});
