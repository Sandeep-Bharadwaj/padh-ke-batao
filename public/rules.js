/*
 * Padh Ke Batao: reads what a message is about and what it asks for (fact extraction),
 * and decides with fixed rules whether it looks safe.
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

  // ---------- Fact extraction ----------
  const LINK_RE = /(https?:\/\/|www\.|bit\.ly|tinyurl|\b[a-z0-9-]+\.(com|in|co|net|org|info|xyz|top|link|site|online|click)(\/|\b))/i;
  const MOBILE_RE = /(?:\+?91[\s-]?)?\b[6-9]\d{9}\b/;
  const UPI_RE = /\b[\w.-]+@(ybl|paytm|okaxis|oksbi|okhdfcbank|okicici|upi|ibl|axl|apl)\b/i;

  // Web addresses named in the text. The lookahead stops "sbi.bank.in.evil.ru" being read as "sbi.bank.in".
  const HOST_RE = /(?:https?:\/\/)?((?:[a-z0-9-]+\.)+(?:com|in|co|net|org|info|biz|xyz|top|link|site|online|click|io|me|ly|app|dev|page|live|shop|store|vip|cc|club|fun|space|website|tech|sbi|bank|tk|ml|ga|cf|gq|buzz|cyou|icu|pw|sbs|cfd|bond|ru|cn))(?![a-z0-9-]|\.[a-z0-9])/gi;

  // Since 31 Oct 2025 Indian banks must use ".bank.in" (RBI circular of 22 Apr 2025), and only
  // RBI-regulated banks can register it. Nobody else can get ".gov.in" or ".nic.in", and ".sbi" belongs to SBI.
  const OFFICIAL_HOST = /(^|\.)(bank\.in|gov\.in|nic\.in|sbi)$/;

  // A few large Indian sites that send many real SMS. A link to them is not called risky,
  // but it never makes a message "looks real" either. Matched on the whole site name, so
  // "airtel.in.bill-pay.top" or "airtel-in.top" do not count.
  const KNOWN_SITES = new Set([
    'amazon.in', 'amzn.in', 'flipkart.com', 'airtel.in', 'jio.com', 'myvi.in', 'bsnl.co.in',
    'paytm.com', 'phonepe.com', 'irctc.co.in', 'licindia.in', 'sbicard.com', 'rbi.org.in', 'npci.org.in',
    // Cooking gas companies (Indane, HP Gas, Bharatgas) send booking and payment SMS with these links.
    'indianoil.in', 'myhpgas.in', 'hindustanpetroleum.com', 'ebharatgas.com', 'bharatpetroleum.in',
  ]);
  const SECOND_LEVEL = /^(co|org|net|gov|bank|nic|ac|edu|res|firm|gen|ind)\.in$/;
  function siteOf(host) {
    const parts = host.split('.');
    const two = parts.slice(-2).join('.');
    return SECOND_LEVEL.test(two) ? parts.slice(-3).join('.') : two;
  }

  function linkHosts(text) {
    return Array.from(String(text || '').matchAll(HOST_RE), (m) => m[1].toLowerCase().replace(/^www\./, ''));
  }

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

  // A time of day, for appointments: "10:30 AM", "5 pm", "10.30 a.m."
  function extractTime(text) {
    const m = String(text || '').match(/\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)/i);
    if (!m) return null;
    const h = +m[1], min = m[2] ? +m[2] : 0;
    if (h < 1 || h > 12 || min > 59) return null;
    return { h, m: min, pm: /^p/i.test(m[3]) };
  }

  const BANK_NAME = /\b(sbi|state bank|hdfc|icici|axis|kotak|pnb|punjab national|bank of baroda|canara|union bank|indian bank|bank of india|yes bank|idfc|indusind|federal bank|ippb)\b/;

  // Everyday messages older people get, and must act on by a date.
  const PENSION = /(pension|pensioner|life certificate|jeevan pramaa?n|पेंशन|पेन्शन|जीवन प्रमाण)/;
  const GAS = /(\blpg\b|cylinder|indane|hp ?gas|bharat ?gas|gas (booking|refill|agency)|सिलेंडर|सिलिंडर|गैस)/;
  const RECHARGE = /(recharge|validity|(plan|pack) (expires|expiring|expired|ends|will end|has ended)|रिचार्ज|वैलिडिटी)/;
  const APPOINTMENT = /(appointment|\bopd\b|consultation|token (no|number)|vaccination|अपॉइंटमेंट)/;

  function detectKind(t) {
    if (/\b(otp|one time password|verification code)\b/.test(t)) return 'otp';
    if (/(electricity|bijli|power|vidyut|बिजली|विद्युत|units consumed|ca no|consumer no)/.test(t)) return 'electricity';
    if (/(lottery|lucky draw|prize|winner|won rs|jeeta|inaam|इनाम|लॉटरी)/.test(t)) return 'lottery';
    if (PENSION.test(t)) return 'pension';
    if (/(epfo|aadhaar|aadhar|pan card|government|sarkar|सरकार|आधार)/.test(t)) return 'government';
    if (/(courier|parcel|delivery|shipment|fedex|dhl)/.test(t) && !GAS.test(t)) return 'courier';
    if (/(\btrai\b|telecom|\bsim\b|दूरसंचार|ट्राई|सिम)/.test(t)) return 'telecom';
    if (RECHARGE.test(t)) return 'recharge';
    if (GAS.test(t)) return 'gas';
    if (APPOINTMENT.test(t)) return 'appointment';
    if (/(bank|a\/c|account|debited|credited|kyc|upi|atm|बैंक|खाता)/.test(t) || BANK_NAME.test(t)) return 'bank';
    if (/(part[- ]?time|work from home|\bjobs?\b|naukri|नौकरी|daily income|stock tips|trading|invest)/.test(t)) return 'earning';
    if (/(\bloans?\b|लोन|ऋण)/.test(t)) return 'loan';
    if (/(bill|due date|recharge|plan|gas|water|पानी|बिल)/.test(t)) return 'bill';
    return 'other';
  }

  // What happened, or what the person has to do: the second part of every answer.
  const CREDIT = /(credited|deposited|has been added|added to your (a\/c|account)|received in your (a\/c|account)|जमा (हुआ|हुए|हो गया|हो गए|किया गया|किए गए))/;
  const DEBIT = /(debited|withdrawn|withdrawal|\bspent\b|deducted|डेबिट|निकाले)/;
  const PAID = /(received your payment|payment (of (rs\.?|inr|₹) ?[\d,.]+ )?(is |has been )?(received|successful)|thank you for (your |the )?payment|paid successfully)/;
  const LIFE_CERT = /(life certificate|jeevan pramaa?n|\bdlc\b|जीवन प्रमाण)/;
  const BOOKED = /(booked|booking (is )?(confirmed|successful|done)|out for delivery|will be delivered|delivery expected|बुक)/;
  const EXPIRES = /(expires?|expiring|expired|validity|ends on|will end|has ended|समाप्त|ख़त्म|खत्म)/;

  function detectEvent(t, kind, amount, date, time) {
    if (kind === 'otp') return 'otp';
    if (LIFE_CERT.test(t)) return 'life_certificate';
    if (PAID.test(t)) return 'paid';
    if (DEBIT.test(t) && amount) return 'debited';
    if (CREDIT.test(t) && amount) return 'credited';
    if (kind === 'appointment' && (date || time)) return 'appointment';
    if (kind === 'gas' && BOOKED.test(t)) return 'booked';
    if (kind === 'recharge' && EXPIRES.test(t)) return 'expiry';
    if ((kind === 'electricity' || kind === 'bill' || kind === 'gas') && amount) return 'pay';
    return null;
  }

  function extractFacts(text) {
    const t = norm(text);
    const hosts = linkHosts(text);
    const hasLink = LINK_RE.test(text || '') || hosts.length > 0;
    const safeHost = (h) => OFFICIAL_HOST.test(h) || KNOWN_SITES.has(siteOf(h));
    const kind = detectKind(t), amount = extractAmount(text), date = extractDate(text), time = extractTime(text);
    return {
      kind,
      event: detectEvent(t, kind, amount, date, time),
      amount,
      date,
      time,
      hasLink,
      hosts,
      officialLink: hosts.length > 0 && hosts.every((h) => OFFICIAL_HOST.test(h)),
      // A link we cannot read a web address from (an IP address, say) is risky too.
      riskyLink: hasLink && !(hosts.length > 0 && hosts.every(safeHost)),
      mobile: (String(text || '').match(MOBILE_RE) || [null])[0],
      upi: (String(text || '').match(UPI_RE) || [null])[0],
    };
  }

  // ---------- SMS rules ----------
  const SECRET = /(\botp\b|o\.t\.p|\b(upi |atm |m)?pin\b(?! ?code)|cvv|password|card number|card no|ओटीपी|पिन)/;
  const ASK = /(share|send|tell|provide|enter|reply|batao|bataiye|bataye|bhejo|bhejiye|de do|dijiye|बताएं|बताइए|भेजें|भेजो)/;
  const DONT_SHARE = /(do not share|don't share|dont share|never share|not share|never ask|kisi ko na|kisi ke saath share na|share na kare|किसी को न|साझा न|शेयर न)/;
  const URGENT = /(block|blocked|suspend|deactivat|expire|expiring|today|immediately|urgent|within 24|turant|aaj|band ho|kyc|update now|verify now|pending|last warning|तुरंत|आज|बंद)/;
  const THREAT = /(arrest|police|\bcbi\b|\bed\b|customs|narcotics|\bcourt\b|\bwarrant\b|\bfir\b|giraftar|case darj|digital arrest|गिरफ्तार|पुलिस)/;
  const LOTTERY = /(lottery|lucky draw|prize|winner|you have won|won rs|jeeta|jeete|inaam|claim your|kbc|इनाम|लॉटरी|जीत)/;
  const PAY = /(\bpay(ing|ment)?\b|\bpaid\b|send|transfer|deposit|processing fee|fee of|bhejo|bhejiye|jama|भेजें|जमा)/; // not "Paytm"
  const APP = /(\.apk|anydesk|teamviewer|quick ?support|rustdesk|screen ?share|install (this|the|our) app|download (this|the|our) app)/;
  const POWER = /(electricity|bijli|power|vidyut|बिजली)/;
  const CUT = /(disconnect|cut|kat|kaat|कट|काट)/;

  // Newer scam scripts. Sources: NPCI, DoT (Sanchar Saathi), RBI, India Post and bank advisories.
  // Receiving money never needs a UPI PIN or a QR scan (NPCI). A PIN only sends money out.
  const PIN_ASK = /(enter (your |the )?(upi )?pin\b|pin (daal|dal|dalo|daalo|daaliye|dijiye)|पिन (डाल|दर्ज)|scan (the |this |our )?(qr|code)|qr code (to|se))/;
  const RECEIVE = /(receive|refund|cashback|prize|reward|credited|get (the |your )?(money|amount|payment)|paise (milenge|paane|lene)|पैसे (मिलेंगे|पाने|लेने))/;
  // TRAI and the telecom department never call or message to cut a number (DoT advisory).
  const TELECOM_AUTH = /(\btrai\b|\bdot\b|department of telecom|telecom department|telecom regulatory|दूरसंचार|ट्राई)/;
  const CUT_THREAT = /(will be (permanently )?(blocked|disconnected|suspended|deactivated|barred|cut)|(block|disconnect|suspend|deactivate|cut off)(ed)? (with)?in \d+ ?(hours?|hrs?|minutes?|mins?)|(is|are) being (blocked|disconnected|suspended)|band (ho|kar) (jayega|jaega|jayegi|denge|diya jayega|di jayegi)|बंद (हो|कर) (जाएगा|जायेगा|जाएगी|देंगे|दिया जाएगा|दी जाएगी)|कट जाएगा)/;
  const SIM_WORD = /(\bsim\b|mobile number|(my|your) (mobile |phone )?number|phone number|mobile connection|सिम|नंबर)/;
  // "Your parcel could not be delivered. Update your address at this link."
  const PARCEL = /(india ?post|\bparcel|\bpackage|courier|shipment|consignment|पार्सल|डाक)/;
  const ADDRESS_UPDATE = /(update (your |the )?(delivery )?address|address (is )?(incomplete|wrong|invalid|not complete)|incomplete address|confirm (your )?address|re-?deliver|could not be delivered|undelivered|delivery (failed|attempt failed)|पता (अपडेट|अधूरा|गलत))/;
  // "Your reward points worth Rs 7,250 expire today. Redeem now" with a link or an APK.
  const REWARD = /(reward ?points?|rewardz|bonus points|loyalty points|points? (worth|expir)|redeem (your|now|the|it))/;
  // Task scams: money for liking videos or rating hotels, then "prepaid tasks".
  const TASK = /((like|liking) (youtube |yt |instagram |insta )?(videos?|posts?|reels?)|(youtube|instagram) (likes?|videos?|subscribe)|simple (online )?tasks?|(rate|rating|review|reviewing) (hotels|products|movies|restaurants)|prepaid tasks?)/;
  const JOB_WORD = /(part[- ]?time|work from home|\bwfh\b|ghar baithe|घर बैठे|\bjobs?\b|naukri|नौकरी|vacancy|hiring)/;
  const EARN = /(earn|income|salary|kamai|kamao|kamaye|कमा|payout)/;
  const DAILY = /(per day|daily|a day|\/day|per task|per like|\broz\b|rozana|रोज|प्रतिदिन)/;
  const CHAT_CONTACT = /(whatsapp|telegram|wa\.me|t\.me|contact|join|apply|message (us|me|hr))/;
  // Investment scams promise sure, fast or huge profits (SEBI warns no one can promise returns).
  const INVEST = /(double (your |the )?(money|investment|amount)|paisa double|पैसा डबल|daily profit|\d+ ?% ?(profit |returns? )?(daily|weekly|per day|per week|every day|every week|a day|a week)|stock (market )?tips|trading (group|tips|signals)|vip[a-z ]{0,25}group|(stock|trading|crypto|investment) (whatsapp|telegram) group|invest (rs\.?|₹) ?[\d,]+ (and|&) (get|earn))/;
  // "Guaranteed 30% returns" is a scam sign when it comes with a WhatsApp or Telegram group.
  const PROMISE = /((guaranteed|assured|sure|fixed) (\d+ ?% )?(returns?|profits?|income)|\d+ ?% (guaranteed|assured) (returns?|profits?))/;
  const GROUP_CHAT = /(whatsapp|telegram|wa\.me|t\.me|join (our|the|my|this) )/;
  // "Your KYC has expired, your account will be blocked, call 7008xxxxxx": banks use toll-free numbers.
  const ACCOUNT_WORD = /(\bkyc\b|\bpan\b|aadhaa?r|account|wallet|\bcard\b|net ?banking|yono)/;
  const CALL_WORD = /(\bcall\b|contact|whatsapp|\bdial\b|speak to|talk to)/;
  // Loan scams take a "processing fee" first and never give the loan.
  const LOAN = /(\bloans?\b|लोन|ऋण)/;
  const LOAN_HOOK = /(approved|sanctioned|pre-?approved|disburs|instant|guaranteed|without (documents|cibil)|no cibil)/;
  const FEE_FIRST = /((pay|send|transfer|deposit|jama)[^.]{0,40}(fee|charges?)|(fee|charges?)[^.]{0,40}(pay|send|transfer|deposit|jama))/;
  const NO_FEE = /((no|zero|nil|waived|without) (processing )?(fee|charges?))/;
  const BANK_ACTION = /(update|verify|log ?in|re-?activate|unblock|kyc|\bpan\b|aadhaa?r|redeem|claim|complete|confirm)/;

  function analyzeSms(text) {
    const t = norm(text);
    const f = extractFacts(text);
    const signals = [];
    const dontShare = DONT_SHARE.test(t);
    const risky = f.riskyLink;

    // Most specific first: the first signal is the reason that gets spoken.
    if (PIN_ASK.test(t) && RECEIVE.test(t) && !dontShare) signals.push('pin_to_receive');
    if (SECRET.test(t) && ASK.test(t) && !dontShare) signals.push('asks_secret');
    if (REWARD.test(t) && (risky || APP.test(t))) signals.push('reward_bait');
    if (PARCEL.test(t) && ADDRESS_UPDATE.test(t) && risky) signals.push('parcel_link');
    if (CUT_THREAT.test(t) && TELECOM_AUTH.test(t)) signals.push('telecom_threat');
    if ((TASK.test(t) || (JOB_WORD.test(t) && EARN.test(t) && DAILY.test(t))) && (CHAT_CONTACT.test(t) || risky || f.mobile)) signals.push('job_scam');
    if (INVEST.test(t) || (PROMISE.test(t) && GROUP_CHAT.test(t))) signals.push('investment_scam');
    if (LOAN.test(t) && LOAN_HOOK.test(t) && FEE_FIRST.test(t) && !NO_FEE.test(t)) signals.push('loan_fee');
    if (risky && (f.kind === 'bank' || BANK_NAME.test(t)) && BANK_ACTION.test(t)) signals.push('fake_bank_link');
    if (risky && URGENT.test(t)) signals.push('link_urgency');
    if (f.mobile && ACCOUNT_WORD.test(t) && CALL_WORD.test(t) && URGENT.test(t) && !/(customer care|helpline|toll free)/.test(t)) signals.push('kyc_call');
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
    else if (f.kind === 'otp' && dontShare && noContact) risk = 'low';
    else if ((f.kind === 'electricity' || f.kind === 'bill') && (f.amount || f.date) && noContact) risk = 'low';
    else if (f.kind === 'bank' && /(debited|credited)/.test(t) && noContact) risk = 'low';
    // Pension, money in or out, a paid bill, an appointment, a gas booking or a plan ending:
    // "looks real" only when the message gives no link, number or UPI ID to act on.
    else if (['credited', 'debited', 'paid', 'life_certificate', 'appointment', 'booked', 'expiry'].includes(f.event) && noContact) risk = 'low';
    else risk = 'unknown';

    return { mode: 'sms', risk, signals, facts: f, otpWarning: f.kind === 'otp' };
  }

  // ---------- Call rules ----------
  const AUTHORITY = /(police|\bcbi\b|\bed\b|enforcement|customs|narcotics|drugs?|parcel|\brbi\b|\btrai\b|income tax|cyber cell|\bcourt\b|bank|manager|officer|courier|fedex|dhl|telecom|पुलिस|बैंक|अधिकारी|पार्सल)/;
  const MONEY = /(paise|paisa|money|rupees|rupaye|transfer|bhejo|bhejne|\bpay|jama|(pay|paying|paid) (a |the )?fine|fine (of|amount|bharo|bharna|lagega)|penalty|jurmana|deposit|\bupi\b|पैसे|पैसा|भेजो|जुर्माना)/;
  const OTP_ASK = /(\botp\b|o\.t\.p|\b(upi |atm |m)?pin\b(?! ?code)|cvv|password|code (bata|bhej|maang)|ओटीपी)/;
  const DIGITAL_ARREST = /(digital arrest|arrest|giraftar|\bwarrant\b|\bjail\b|गिरफ्तार|जेल)/;
  const SECRECY = /(kisi ko (mat|na) (batana|bataiye|bolna)|don'?t tell|do not tell|call (mat|na) (kaat|kaatna|katna)|stay on (the )?(call|line)|video call|camera on|किसी को मत|फोन मत काट)/;
  // "Your grandson had an accident, send money now": often with a cloned voice.
  const FAMILY = /(\b(son|sons|daughter|grandson|granddaughter|grandchild|nephew|niece|beta|bete|beti|pota|poti|nati|naati|bhatija|bhanja)\b|बेटा|बेटे|बेटी|पोता|पोती|नाती|भतीजा|भांजा)/;
  const TROUBLE = /(accident|hospital|police|custody|arrest|\bjail\b|kidnap|trouble|emergency|operation|musibat|hadsa|thane|हादसा|अस्पताल|मुसीबत|पुलिस|थाने|गिरफ्तार)/;

  function analyzeCall(story, answers) {
    const t = norm(story);
    const a = answers || {};
    const signals = [];
    const authority = AUTHORITY.test(t) || a.authority === true;
    const money = MONEY.test(t) || a.money === true;
    const otp = OTP_ASK.test(t) || a.otp === true;

    if (otp) signals.push('asks_secret');
    if (FAMILY.test(t) && TROUBLE.test(t) && money) signals.push('family_emergency');
    if (DIGITAL_ARREST.test(t)) signals.push('digital_arrest');
    if (CUT_THREAT.test(t) && (TELECOM_AUTH.test(t) || SIM_WORD.test(t))) signals.push('telecom_threat');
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

  return { norm, extractFacts, extractAmount, extractDate, extractTime, analyzeSms, analyzeCall, looksLikeCallStory };
});
