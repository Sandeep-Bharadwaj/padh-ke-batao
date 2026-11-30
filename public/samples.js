/* Demo samples. Organisations are made up on purpose. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PKB_SAMPLES = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  return {
    sms: [
      {
        id: 'bill-real',
        label: 'Real electricity bill',
        expect: 'low',
        text: 'Dear Consumer, your electricity bill for CA No. 1023456789 is Rs. 1,840.00, due on 05-12-2026. Pay at the office or the official app. -Rajya Vidyut Board',
      },
      {
        id: 'kyc-fake',
        label: 'Fake "KYC blocked" SMS',
        expect: 'high',
        text: 'Dear Customer, your bank account will be BLOCKED today. Complete your KYC immediately: http://kyc-bank-update.in/verify',
      },
      {
        id: 'power-fake',
        label: 'Fake power cut SMS',
        expect: 'high',
        text: 'Dear customer your electricity power will be disconnected tonight at 9:30 pm because your previous month bill was not updated. Please immediately contact our electricity officer 9876543210.',
      },
      {
        id: 'otp-real',
        label: 'Real bank OTP',
        expect: 'low',
        text: '482913 is your OTP for a payment of Rs 2,500 at City Mart. Valid for 10 minutes. Do not share it with anyone. -Your Bank',
      },
      {
        id: 'lottery-fake',
        label: 'Fake lottery SMS',
        expect: 'high',
        text: 'Congratulations! You have won Rs 25,00,000 in the lucky draw. To claim, send a processing fee of Rs 5,000 to 9123456780@ybl today.',
      },
      {
        id: 'bill-hindi',
        label: 'Real bill in Hindi',
        expect: 'low',
        text: 'प्रिय ग्राहक, आपका बिजली बिल ₹960 है, अंतिम तिथि 10/12/2026. -विद्युत विभाग',
      },
      {
        id: 'bank-link-fake',
        label: 'Fake bank link (not .bank.in)',
        expect: 'high',
        text: 'Your Bank: your net banking is blocked. Update your PAN now to unblock it: http://yourbank-netbanking-update.in/login',
      },
      {
        id: 'bank-link-real',
        label: 'Bank SMS with an official .bank.in link',
        expect: 'unknown',
        text: 'Your account statement for November is ready. View it at https://yourbank.bank.in -Your Bank',
      },
      {
        id: 'upi-pin-fake',
        label: 'Fake "enter PIN to get money" SMS',
        expect: 'high',
        text: 'Congrats! Rs 5,000 cashback is waiting for you. Enter your UPI PIN on the request to receive the money in your account.',
      },
      {
        id: 'telecom-fake',
        label: 'Fake "number will be blocked" SMS',
        expect: 'high',
        text: 'Telecom Department: your mobile number will be blocked in 2 hours because of illegal activity. Press 9 to talk to our officer.',
      },
      {
        id: 'parcel-fake',
        label: 'Fake parcel "update address" SMS',
        expect: 'high',
        text: 'Your parcel could not be delivered because the address is incomplete. Update your address within 24 hours: https://post-redelivery.top/in',
      },
      {
        id: 'job-fake',
        label: 'Fake part-time job SMS',
        expect: 'high',
        text: 'Part time job! Earn Rs 3,000 to 8,000 per day by liking YouTube videos. Contact us on WhatsApp 9876501234.',
      },
    ],
    calls: [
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
