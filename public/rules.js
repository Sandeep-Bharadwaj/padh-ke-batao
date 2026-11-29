/*
 * Padh Ke Batao: fixed scam rules and fact extraction.
 * Runs in the browser (window.PKB_RULES) and in Node tests (module.exports).
 * No network, no model: these rules decide the risk verdict on their own.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PKB_RULES = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Lower case, single spaces, and no nukta dot (speech engines write फ़ोन and फोन both ways).
  function norm(text) {
    return String(text || '').normalize('NFD').replace(/[़়]/g, '').normalize('NFC')
      .toLowerCase().replace(/\s+/g, ' ').trim();
  }

  const any = (t, list) => list.some((re) => re.test(t));

  // ---------- Fact extraction ----------
  const LINK_RE = /(https?:\/\/|www\.|bit\.ly|tinyurl|\b[a-z0-9-]+\.(com|in|co|net|org|info|xyz|top|link|site|online|click)(\/|\b))/i;
  const MOBILE_RE = /(?:\+?91[\s-]?)?\b[6-9]\d{9}\b/;
  const UPI_RE = /\b[\w.-]+@(ybl|paytm|okaxis|oksbi|okhdfcbank|okicici|upi|ibl|axl|apl)\b/i;

  function extractAmount(text) {
    const t = String(text || '');
    const m =
      t.match(/(?:rs\.?|inr|₹|rupees?|rupaye|रु\.?|रुपये)\s*([0-9][0-9,]*(?:\.\d{1,2})?)/i) ||
      t.match(/([0-9][0-9,]*(?:\.\d{1,2})?)\s*(?:rs\.?|inr|rupees?|rupaye|रुपये|रु)/i);
    if (!m) return null;
    const n = Number(m[1].replace(/,/g, ''));
    return Number.isFinite(n) && n > 0 ? n : null;
  }

  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

  function extractDate(text) {
    const t = String(text || '');
    let m = t.match(/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})\b/);
    if (m) {
      const d = +m[1], mo = +m[2];
      if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12) return { day: d, month: mo };
    }
    m = t.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i);
    if (m) return { day: +m[1], month: MONTHS.indexOf(m[2].toLowerCase().slice(0, 3)) + 1 };
    m = t.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})\b/i);
    if (m) return { day: +m[2], month: MONTHS.indexOf(m[1].toLowerCase().slice(0, 3)) + 1 };
    return null;
  }

  function detectKind(t) {
    if (/\b(otp|one time password|verification code)\b/.test(t)) return 'otp';
    if (/(electricity|bijli|power|vidyut|बिजली|विद्युत|units consumed|ca no|consumer no)/.test(t)) return 'electricity';
    if (/(lottery|lucky draw|prize|winner|won rs|jeeta|inaam|इनाम|लॉटरी)/.test(t)) return 'lottery';
    if (/(pension|epfo|aadhaar|aadhar|pan card|government|sarkar|सरकार|पेंशन|आधार)/.test(t)) return 'government';
    if (/(courier|parcel|delivery|shipment|fedex|dhl)/.test(t)) return 'courier';
    if (/(bank|a\/c|account|debited|credited|kyc|upi|atm|बैंक|खाता)/.test(t)) return 'bank';
    if (/(bill|due date|recharge|plan|gas|water|पानी|बिल)/.test(t)) return 'bill';
    return 'other';
  }

  function extractFacts(text) {
    const t = norm(text);
    return {
      kind: detectKind(t),
      amount: extractAmount(text),
      date: extractDate(text),
      hasLink: LINK_RE.test(text || ''),
      mobile: (String(text || '').match(MOBILE_RE) || [null])[0],
      upi: (String(text || '').match(UPI_RE) || [null])[0],
    };
  }

  // ---------- SMS rules ----------
  const SECRET = /(otp|o\.t\.p|pin|cvv|password|card number|card no|atm pin|mpin|ओटीपी|पिन)/;
  const ASK = /(share|send|tell|provide|enter|reply|batao|bataiye|bataye|bhejo|bhejiye|de do|dijiye|बताएं|बताइए|भेजें|भेजो)/;
  const DONT_SHARE = /(do not share|don't share|dont share|never share|not share|never ask|kisi ko na|kisi ke saath share na|share na kare|किसी को न|साझा न|शेयर न)/;
  const URGENT = /(block|blocked|suspend|deactivat|expire|expiring|today|immediately|urgent|within 24|turant|aaj|band ho|kyc|update now|verify now|pending|last warning|तुरंत|आज|बंद)/;
  const THREAT = /(arrest|police|cbi|\bed\b|customs|narcotics|court|warrant|fir|giraftar|case darj|digital arrest|गिरफ्तार|पुलिस)/;
  const LOTTERY = /(lottery|lucky draw|prize|winner|you have won|won rs|jeeta|jeete|inaam|claim your|kbc|इनाम|लॉटरी|जीत)/;
  const PAY = /(pay|send|transfer|deposit|processing fee|fee of|bhejo|bhejiye|jama|भेजें|जमा)/;
  const APP = /(\.apk|anydesk|teamviewer|quick ?support|rustdesk|screen ?share|install (this|the|our) app|download (this|the|our) app)/;
  const POWER = /(electricity|bijli|power|vidyut|बिजली)/;
  const CUT = /(disconnect|cut|kat|kaat|कट|काट)/;

  function analyzeSms(text) {
    const t = norm(text);
    const f = extractFacts(text);
    const signals = [];
    const dontShare = DONT_SHARE.test(t);

    if (SECRET.test(t) && ASK.test(t) && !dontShare) signals.push('asks_secret');
    if (f.hasLink && URGENT.test(t)) signals.push('link_urgency');
    if (THREAT.test(t)) signals.push('threat');
    if (LOTTERY.test(t) && (PAY.test(t) || f.hasLink || f.mobile || f.upi)) signals.push('lottery');
    if (PAY.test(t) && (f.upi || (f.mobile && !/customer care|helpline|toll free/.test(t)))) signals.push('personal_payment');
    if (POWER.test(t) && CUT.test(t) && f.mobile) signals.push('power_cut_call');
    if (APP.test(t)) signals.push('remote_app');

    // "Looks real" only for a few known patterns that give no way to contact or pay anyone.
    // Everything else, however harmless it seems, is "not sure".
    const noContact = !f.hasLink && !f.mobile && !f.upi;
    let risk;
    if (signals.length) risk = 'high';
    else if (f.hasLink && f.kind === 'bank') risk = 'unknown';
    else if (f.kind === 'otp' && dontShare && noContact) risk = 'low';
    else if ((f.kind === 'electricity' || f.kind === 'bill') && (f.amount || f.date) && noContact) risk = 'low';
    else if (f.kind === 'bank' && /(debited|credited)/.test(t) && noContact) risk = 'low';
    else risk = 'unknown';

    return { mode: 'sms', risk, signals, facts: f, otpWarning: f.kind === 'otp' };
  }

  // ---------- Call rules ----------
  const AUTHORITY = /(police|cbi|\bed\b|enforcement|customs|narcotics|drugs?|parcel|rbi|trai|income tax|cyber cell|court|bank|manager|officer|courier|fedex|dhl|telecom|पुलिस|बैंक|अधिकारी|पार्सल)/;
  const MONEY = /(paise|paisa|money|rupees|rupaye|transfer|bhejo|bhejne|pay|jama|fine|penalty|deposit|upi|पैसे|पैसा|भेजो)/;
  const OTP_ASK = /(otp|o\.t\.p|pin|cvv|password|code (bata|bhej|maang)|ओटीपी)/;
  const DIGITAL_ARREST = /(digital arrest|arrest|giraftar|warrant|jail|गिरफ्तार|जेल)/;
  const SECRECY = /(kisi ko (mat|na) (batana|bataiye|bolna)|don'?t tell|do not tell|call (mat|na) (kaat|kaatna|katna)|stay on (the )?(call|line)|video call|camera on|किसी को मत|फोन मत काट)/;

  function analyzeCall(story, answers) {
    const t = norm(story);
    const a = answers || {};
    const signals = [];
    const authority = AUTHORITY.test(t) || a.authority === true;
    const money = MONEY.test(t) || a.money === true;
    const otp = OTP_ASK.test(t) || a.otp === true;

    if (otp) signals.push('asks_secret');
    if (DIGITAL_ARREST.test(t)) signals.push('digital_arrest');
    if (SECRECY.test(t)) signals.push('secrecy');
    if (APP.test(t) || /(app (download|install)|screen share|anydesk)/.test(t)) signals.push('remote_app');
    if (money && authority) signals.push('authority_money');
    if (LOTTERY.test(t)) signals.push('lottery');

    let risk = 'unknown';
    if (signals.length) risk = 'high';
    else if (a.otp === false && a.money === false && a.authority === false) risk = 'low';

    // Which yes/no questions are still worth asking (never more than 3).
    const questions = [];
    if (risk !== 'high') {
      if (!OTP_ASK.test(t) && a.otp === undefined) questions.push('otp');
      if (!MONEY.test(t) && a.money === undefined) questions.push('money');
      if (!AUTHORITY.test(t) && a.authority === undefined) questions.push('authority');
    }
    return { mode: 'call', risk, signals, facts: { authority, money, otp }, questions: questions.slice(0, 3) };
  }

  // A rough check for whether an utterance is a story about a phone call.
  function looksLikeCallStory(text) {
    const t = norm(text);
    if (t.split(' ').length < 4) return false;
    return /(phone|call|caller|kiya|kiya tha|bola|boli|kaha|said|told me|called|aadmi|aurat|someone|koi|फोन|कॉल|बोला|कहा)/.test(t);
  }

  return { norm, extractFacts, extractAmount, extractDate, analyzeSms, analyzeCall, looksLikeCallStory };
});
