/* Demo samples. Organisations and senders are made up on purpose. The demo opens the first two from the messages list, then says "next SMS" for the third. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PKB_SAMPLES = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Dates a few days from today, so the samples never go out of date.
  const pad = (n) => String(n).padStart(2, '0');
  function inDays(n, sep = '-') {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return [pad(d.getDate()), pad(d.getMonth() + 1), d.getFullYear()].join(sep);
  }

  return {
    sms: [
      // Everyday messages: what is it, what do I have to do, and by when?
      {
        id: 'bill-real', group: 'everyday',
        from: 'Rajya Vidyut Board',
        label: 'Electricity bill',
        expect: 'low',
        text: `Dear Consumer, your electricity bill for CA No. 1023456789 is Rs. 1,840.00, due on ${inDays(6)}. Pay at the office or the official app. -Rajya Vidyut Board`,
      },
      {
        id: 'pension-credit', group: 'everyday',
        from: 'Your Bank',
        label: 'Pension credited',
        expect: 'low',
        text: `Rs 18,500 pension credited to your A/c XX4321 on ${inDays(-1)}. -Your Bank`,
      },
      {
        id: 'bank-link-fake', group: 'scam',
        from: 'Unknown number',
        label: 'Fake bank link (not .bank.in)',
        expect: 'high',
        text: 'Your Bank: your net banking is blocked. Update your PAN now to unblock it: http://yourbank-netbanking-update.in/login',
      },
      {
        id: 'life-cert', group: 'everyday',
        from: 'Your Bank',
        label: 'Pension: life certificate due',
        expect: 'low',
        text: `Dear Pensioner, please submit your Life Certificate by ${inDays(12)} at your home branch or through Jeevan Pramaan, so that your pension continues. -Your Bank`,
      },
      {
        id: 'appointment', group: 'everyday',
        from: 'City Hospital',
        label: 'Hospital appointment',
        expect: 'low',
        text: `Your appointment with Dr. Mehta at City Hospital is on ${inDays(3)} at 10:30 AM. Please bring your old reports. -City Hospital`,
      },
      {
        id: 'otp-real', group: 'everyday',
        from: 'Your Bank',
        label: 'Bank OTP',
        expect: 'low',
        text: '482913 is your OTP for a payment of Rs 2,500 at City Mart. Valid for 10 minutes. Do not share it with anyone. -Your Bank',
      },
      {
        id: 'debit-real', group: 'everyday',
        from: 'Your Bank',
        label: 'Money taken out',
        expect: 'low',
        text: `Rs 2,000 debited from A/c XX4321 on ${inDays(0)} at an ATM. If this was not you, call the number on your passbook. -Your Bank`,
      },
      {
        id: 'plan-ends', group: 'everyday',
        from: 'Mobile Operator',
        label: 'Mobile plan ending',
        expect: 'low',
        text: `Your mobile plan expires on ${inDays(2)}. Recharge to keep calls and data working.`,
      },
      {
        id: 'gas-booked', group: 'everyday',
        from: 'Gas Agency',
        label: 'Gas cylinder booked',
        expect: 'low',
        text: 'Your LPG cylinder booking is confirmed. Amount Rs 853. Delivery expected in 2 days. -Gas Agency',
      },
      {
        id: 'bill-hindi', group: 'everyday',
        from: 'विद्युत विभाग',
        label: 'Bill in Hindi',
        expect: 'low',
        text: `प्रिय ग्राहक, आपका बिजली बिल ₹960 है, अंतिम तिथि ${inDays(8, '/')}. -विद्युत विभाग`,
      },
      // Scams: the third part of the answer, "is it safe?"
      {
        id: 'kyc-fake', group: 'scam',
        from: 'Unknown number',
        label: 'Fake "KYC blocked" SMS',
        expect: 'high',
        text: 'Dear Customer, your bank account will be BLOCKED today. Complete your KYC immediately: http://kyc-bank-update.in/verify',
      },
      {
        id: 'power-fake', group: 'scam',
        from: 'Unknown number',
        label: 'Fake power cut SMS',
        expect: 'high',
        text: 'Dear customer your electricity power will be disconnected tonight at 9:30 pm because your previous month bill was not updated. Please immediately contact our electricity officer 9876543210.',
      },
      {
        id: 'lottery-fake', group: 'scam',
        from: 'Unknown number',
        label: 'Fake lottery SMS',
        expect: 'high',
        text: 'Congratulations! You have won Rs 25,00,000 in the lucky draw. To claim, send a processing fee of Rs 5,000 to 9123456780@ybl today.',
      },
      {
        id: 'upi-pin-fake', group: 'scam',
        from: 'Unknown number',
        label: 'Fake "enter PIN to get money" SMS',
        expect: 'high',
        text: 'Congrats! Rs 5,000 cashback is waiting for you. Enter your UPI PIN on the request to receive the money in your account.',
      },
      {
        id: 'telecom-fake', group: 'scam',
        from: 'Unknown number',
        label: 'Fake "number will be blocked" SMS',
        expect: 'high',
        text: 'Telecom Department: your mobile number will be blocked in 2 hours because of illegal activity. Press 9 to talk to our officer.',
      },
      {
        id: 'parcel-fake', group: 'scam',
        from: 'Unknown number',
        label: 'Fake parcel "update address" SMS',
        expect: 'high',
        text: 'Your parcel could not be delivered because the address is incomplete. Update your address within 24 hours: https://post-redelivery.top/in',
      },
      {
        id: 'job-fake', group: 'scam',
        from: 'Unknown number',
        label: 'Fake part-time job SMS',
        expect: 'high',
        text: 'Part time job! Earn Rs 3,000 to 8,000 per day by liking YouTube videos. Contact us on WhatsApp 9876501234.',
      },
      {
        id: 'bank-link-real', group: 'everyday',
        from: 'Your Bank',
        label: 'Bank SMS with an official .bank.in link',
        expect: 'unknown',
        text: 'Your account statement for November is ready. View it at https://yourbank.bank.in -Your Bank',
      },
    ],
    calls: [
      {
        id: 'bank-otp-call',
        label: '"Bank" call asking for an OTP',
        expect: 'high',
        text: 'Someone called me. He said he is from my bank and asked for the OTP on my phone.',
      },
      {
        id: 'digital-arrest',
        label: '"Digital arrest" call',
        expect: 'high',
        text: 'Ek aadmi ne phone kiya, bola CBI se hoon, aapke naam ke parcel mein drugs mile hain, video call pe raho aur kisi ko mat batana, paise bhejo warna digital arrest.',
      },
      {
        id: 'unclear',
        label: 'Unclear call',
        expect: 'unknown',
        text: 'Abhi ek anjaan number se phone aaya tha, kuch bol raha tha mujhe samajh nahi aaya.',
      },
      {
        id: 'family-emergency',
        label: 'Family emergency call',
        expect: 'high',
        text: 'A man called and said my grandson had an accident and is in the hospital. He said send money right now and do not tell his parents.',
      },
      {
        id: 'telecom-call',
        label: '"Your number will be blocked" call',
        expect: 'high',
        text: 'Someone called saying he is from TRAI. He said my mobile number will be blocked in two hours unless I press 9.',
      },
    ],
  };
});
