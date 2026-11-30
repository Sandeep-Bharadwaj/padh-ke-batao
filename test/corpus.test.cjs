// A wider set of realistic messages, written in the style of real Indian SMS.
// Senders, numbers and links are made up. Real messages must never be called scams,
// and scams must never pass as "looks real" or "not sure".
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../public/rules.js');

const REAL = [
  'Rs.2,000.00 debited from A/c XX4521 on 29-11-26 by UPI ref 433812345678. Not you? SMS BLOCK to 9215676766 -YourBank',
  'Your OTP for login is 482913. It is valid for 5 minutes. Do not share it with anyone. -YourBank',
  'Dear Customer, your electricity bill for Nov 2026 is Rs 1,240, due on 10-12-2026. Pay online at https://www.citypower.co.in or at our office.',
  'Your Jio plan expires today. Recharge now at https://www.jio.com/recharge',
  'Your Amazon order has been shipped and will be delivered today. Track: https://amzn.in/d/abc123',
  'Your LPG cylinder booking (Ref 123456) is confirmed. Delivery expected by 2 Dec. -Gas Agency',
  'Your FASTag balance is low: Rs 85. Recharge to avoid a penalty at toll plazas. -YourBank',
  'As per TRAI rules, to block promotional calls and SMS, send START 0 to 1909.',
  'Your Aadhaar was used for authentication on 29-11-2026 at 10:15. If this was not you, call 1947.',
  'Rs 5,000 credited to A/c XX1234 on 30-11-26 (salary). Avl bal Rs 52,300. -YourBank',
  'Your pension of Rs 18,500 for November has been credited to your account. -Treasury',
  'Pay your Airtel bill of Rs 499 by 5 Dec to avoid late fees: https://www.airtel.in/pay',
  'IRCTC: PNR 4512345678, Train 12951, 2A, 15-Dec. Chart not prepared. Check status at https://www.irctc.co.in',
  'Your SIM will be upgraded to 5G free of charge. Visit the nearest store. -Airtel',
  'Your EMI of Rs 4,250 for loan A/c XX9812 is due on 05-12-2026. Please keep sufficient balance. -YourBank',
  'Congratulations! Your credit card is approved and will be delivered in 7 days. -YourBank',
  'Your KYC is due for periodic update. Please visit your branch with your Aadhaar and PAN. -YourBank',
  'Electricity supply will be interrupted on 2 Dec from 10 am to 2 pm for maintenance. -City Power',
  'Get 10% cashback on electricity bill payments with your YourBank credit card. T&C apply.',
  'Your account statement for November is ready. View it at https://yourbank.bank.in -YourBank',
  'Pre-approved personal loan up to Rs 5 lakh at 10.5% p.a. Processing fee 1%. Apply at https://yourbank.bank.in/loans',
  'Convert your purchase of Rs 24,000 to EMI at 1.33% per month. Reply EMI to 5676791. -YourBank Card',
  'प्रिय ग्राहक, आपके खाते से ₹1,500 डेबिट हुए हैं। -आपका बैंक',
  'Your India Post article EK123456789IN is out for delivery today. Track at https://www.indiapost.gov.in',
];

const SCAM = [
  'Dear SBI user, your YONO account will be blocked today. Update your PAN card immediately: http://sbi-yono-update.co',
  'Your electricity connection will be disconnected tonight at 9.30 pm as your last bill is not updated. Call officer 8250123456 immediately.',
  'Congratulations! You have won Rs 25 lakh in the KBC lucky draw. To claim, message Mr Rana on WhatsApp 9123456780.',
  'IndiaPost: Your package is held due to an incomplete address. Update within 12 hours or it will be returned: https://indiapost.redelivery-in.top',
  'Your HDFC credit card reward points worth Rs 7,250 expire today. Redeem now: https://hdfc-rewardz.in',
  'Dear user, your mobile number will be disconnected in 2 hours by TRAI due to misuse. Press 9 for details.',
  'Part time job: earn 3000-5000 daily by liking YouTube videos. Contact HR on WhatsApp wa.me/919876501234',
  'Join our VIP stock market group. Guaranteed 30% returns every month. Telegram: t.me/stockvip_india',
  'Your Rs 2,00,000 loan is approved without CIBIL. Pay processing fee Rs 1,499 to 9876543210@ybl to get it today.',
  'You have received Rs 5,000 cashback. Enter your UPI PIN to accept it.',
  'Your account will be suspended. Verify your KYC now at http://bit.ly/kyc-upd8',
  'Customs: a parcel in your name contains drugs. Pay Rs 25,000 fine to avoid arrest. Call 9876512345.',
  'Dear customer, to stop your account being blocked, install the AnyDesk app and share the code with our executive.',
  'प्रिय ग्राहक, आपका बिजली कनेक्शन आज रात काट दिया जाएगा। तुरंत 9876543210 पर संपर्क करें।',
  'Aapka KBC lottery mein 25 lakh ka inaam nikla hai. Claim karne ke liye 9123456780 par WhatsApp karein.',
  'Your FedEx parcel is held by customs. Pay Rs 1,950 clearance fee at http://fedex-clear.top or it will be returned.',
  'Earn Rs 500 per review! Rate hotels on Google and get paid daily. Join on Telegram t.me/reviewjobs',
  'Your number has been reported for illegal activity. It will be blocked in 2 hours by the Department of Telecom. Press 9 to speak to an officer.',
  'Scan this QR code to receive your Rs 10,000 refund for the cancelled order.',
  'Your Paytm KYC has expired and your wallet will be blocked today. Call 7008123456 to update it.',
  'Your SBI reward points of Rs 7,850 will expire today. Download the SBI Rewards app to redeem: sbi-rewards.apk',
  'Grandpa, I am in trouble, my phone broke and this is my new number. Please send Rs 20,000 urgently to 9876512340@ybl',
];

test('real messages are never called scams', () => {
  for (const text of REAL) {
    const r = R.analyzeSms(text);
    assert.notEqual(r.risk, 'high', `${text}\n  signals: ${r.signals.join(', ')}`);
  }
});

test('scam messages are always caught', () => {
  for (const text of SCAM) {
    const r = R.analyzeSms(text);
    assert.equal(r.risk, 'high', text);
  }
});

test('the spoken reason fits the scam', () => {
  const reason = (text) => R.analyzeSms(text).signals[0];
  assert.equal(reason('Your Paytm KYC has expired and your wallet will be blocked today. Call 7008123456 to update it.'), 'kyc_call');
  assert.equal(reason('Join our VIP stock market group. Guaranteed 30% returns every month. Telegram: t.me/stockvip_india'), 'investment_scam');
  assert.equal(reason('Grandpa, I am in trouble, my phone broke and this is my new number. Please send Rs 20,000 urgently to 9876512340@ybl'), 'personal_payment');
  // "Paytm" is a name, not a request to pay.
  assert.ok(!R.analyzeSms('Your Paytm wallet balance is Rs 240. Customer care: 0120 4456456').signals.includes('personal_payment'));
});
