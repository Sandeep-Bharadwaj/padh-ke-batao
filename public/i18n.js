/*
 * Spoken lines. Hindi and English are the main languages.
 * Tamil and Bengali lines are machine-written and need a native speaker's review.
 */
(function (root) {
  'use strict';

  const MONTHS = {
    hi: ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'],
    en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    ta: ['ஜனவரி', 'பிப்ரவரி', 'மார்ச்', 'ஏப்ரல்', 'மே', 'ஜூன்', 'ஜூலை', 'ஆகஸ்ட்', 'செப்டம்பர்', 'அக்டோபர்', 'நவம்பர்', 'டிசம்பர்'],
    bn: ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'],
  };

  const money = (n) => Number(n).toLocaleString('en-IN');

  const T = {
    hi: {
      speech: 'hi-IN',
      greet: 'नमस्ते। कोई SMS या फ़ोन कॉल समझना हो तो माइक दबाकर मुझसे बोलिए।',
      kinds: {
        electricity: 'बिजली विभाग के नाम से आया संदेश', bank: 'बैंक के नाम से आया संदेश', otp: 'OTP का संदेश',
        government: 'सरकारी विभाग के नाम से आया संदेश', courier: 'कूरियर के नाम से आया संदेश',
        lottery: 'इनाम या लॉटरी का संदेश', bill: 'बिल का संदेश', other: 'एक संदेश',
      },
      whatItIs: (k) => `यह ${k} है।`,
      payBy: (amt, date) => `${date} तक ${money(amt)} रुपये भरने हैं।`,
      mentionsAmount: (amt) => `इसमें ${money(amt)} रुपये की बात है।`,
      otpLine: 'इसमें एक OTP कोड है। यह कोड किसी को मत बताइए, बैंक भी कभी नहीं पूछता।',
      noAction: 'क्या करना है, यह साफ़ नहीं लिखा है।',
      high: 'सावधान। यह धोखा लग रहा है। लिंक मत खोलिए, कोई कोड या पैसे मत दीजिए।',
      highNoLink: 'सावधान। यह धोखा लग रहा है। कोई कोड या पैसे मत दीजिए।',
      low: 'यह असली लग रहा है। फिर भी पैसे देने से पहले घर वालों से पूछ लीजिए।',
      unknown: 'मुझे पक्का नहीं पता। किसी भरोसेमंद व्यक्ति को दिखाइए।',
      reasons: {
        asks_secret: 'इसमें OTP, PIN या पासवर्ड माँगा गया है।',
        link_urgency: 'इसमें लिंक है और डराया गया है कि आज ही कुछ बंद हो जाएगा।',
        threat: 'इसमें पुलिस या गिरफ़्तारी का डर दिखाया गया है।',
        lottery: 'इसमें इनाम के बदले पैसे माँगे गए हैं।',
        personal_payment: 'इसमें किसी निजी नंबर या UPI पर पैसे भेजने को कहा गया है।',
        power_cut_call: 'बिजली विभाग किसी मोबाइल नंबर पर फ़ोन करने को नहीं कहता।',
        remote_app: 'इसमें कोई ऐप डालने या स्क्रीन दिखाने को कहा गया है।',
        digital_arrest: 'डिजिटल अरेस्ट जैसी कोई चीज़ नहीं होती।',
        secrecy: 'किसी को न बताने को कहना धोखेबाज़ों का तरीका है।',
        authority_money: 'पुलिस, बैंक या सरकारी अफ़सर फ़ोन पर पैसे नहीं माँगते।',
      },
      scamOffer: 'क्या मैं 1930 साइबर हेल्पलाइन या आपके परिवार को फ़ोन करूँ?',
      confirm1930: '1930 पर फ़ोन करूँ? हाँ या ना बोलिए।',
      confirmFamily: (n) => `${n} को फ़ोन करूँ? हाँ या ना बोलिए।`,
      calling: 'फ़ोन लगा रही हूँ।',
      noFamily: 'परिवार का नंबर अभी सेट नहीं है। घर वाले ऊपर के बटन से नंबर डाल सकते हैं।',
      sentFamily: 'मैंने परिवार को भेजने के लिए व्हाट्सऐप खोल दिया है।',
      ok: 'ठीक है।',
      didntHear: 'मुझे आवाज़ नहीं आई। थोड़ा पास आकर बोलिए।',
      notUnderstood: 'मैं समझ नहीं पाई। कोई SMS शेयर कीजिए, या फ़ोन कॉल के बारे में बताइए।',
      noSms: 'अभी कोई SMS नहीं है। SMS को शेयर करके मेरे पास भेजिए।',
      demoLoaded: 'यह एक नमूना SMS है।',
      smsIntro: 'आपके पास एक संदेश आया है।',
      callIntro: 'ठीक है, समझती हूँ।',
      callQ: { otp: 'क्या उन्होंने OTP या कोई कोड माँगा? हाँ या ना।', money: 'क्या उन्होंने पैसे भेजने को कहा? हाँ या ना।', authority: 'क्या उन्होंने कहा कि वे पुलिस, बैंक या सरकार से हैं? हाँ या ना।' },
      callHigh: 'यह धोखा है।',
      callHangUp: 'फ़ोन काट दीजिए। कोई पैसे या कोड मत दीजिए।',
      callLow: 'इसमें धोखे के बड़े संकेत नहीं दिखे। फिर भी अनजान नंबर को कोई जानकारी मत दीजिए।',
      wherePay: 'बिल पर लिखे सरकारी तरीके से ही भरिए, किसी लिंक या मोबाइल नंबर पर नहीं।',
      amountIs: (amt) => `रकम ${money(amt)} रुपये है।`,
      noAmount: 'रकम साफ़ नहीं दिख रही।',
      noMic: 'इस ब्राउज़र में आवाज़ नहीं सुनी जा सकती। Chrome में खोलिए।',
      followHint: 'और कुछ? "फिर से बोलो", "बेटे को भेजो" या "बंद करो" बोलिए।',
      demoIntro: 'यह एक छोटा डेमो है। ऐप इस्तेमाल करने वाले की बातें दूसरी आवाज़ में सुनाई देंगी।',
      demoEnd: 'डेमो पूरा हुआ। खुद आज़माने के लिए नारंगी बटन दबाइए। लाल बटन से मदद के लिए फ़ोन होता है।',
      demoFamily: 'रमेश',
      demoWhatsApp: (n) => `असली फ़ोन पर अब व्हाट्सऐप खुलेगा, और ${n} के लिए यह संदेश तैयार होगा।`,
    },
    en: {
      speech: 'en-IN',
      greet: 'Namaste. Press the mic and tell me about any SMS or phone call you want to understand.',
      kinds: {
        electricity: 'a message in the name of the electricity board', bank: 'a message in the name of a bank', otp: 'an OTP message',
        government: 'a message in the name of a government office', courier: 'a message in the name of a courier',
        lottery: 'a prize or lottery message', bill: 'a bill message', other: 'a message',
      },
      whatItIs: (k) => `This is ${k}.`,
      payBy: (amt, date) => `You need to pay ${money(amt)} rupees by ${date}.`,
      mentionsAmount: (amt) => `It talks about ${money(amt)} rupees.`,
      otpLine: 'It has an OTP code. Never tell this code to anyone. Banks never ask for it.',
      noAction: 'It does not clearly say what to do.',
      high: 'Careful. This looks like a scam. Do not open the link, and do not give any code or money.',
      highNoLink: 'Careful. This looks like a scam. Do not give any code or money.',
      low: 'This looks real. Still, ask your family before you pay anything.',
      unknown: "I'm not sure. Please show this to someone you trust.",
      reasons: {
        asks_secret: 'It asks for an OTP, PIN or password.',
        link_urgency: 'It has a link and threatens that something will be blocked today.',
        threat: 'It threatens you with police or arrest.',
        lottery: 'It asks for money to release a prize.',
        personal_payment: 'It asks you to send money to a personal number or UPI ID.',
        power_cut_call: 'The electricity board never asks you to call a mobile number.',
        remote_app: 'It asks you to install an app or share your screen.',
        digital_arrest: 'There is no such thing as a digital arrest.',
        secrecy: 'Telling you to keep it secret is a scammer trick.',
        authority_money: 'Police, banks and officers never ask for money on the phone.',
      },
      scamOffer: 'Should I call 1930, the cyber helpline, or your family?',
      confirm1930: 'Call 1930? Say yes or no.',
      confirmFamily: (n) => `Call ${n}? Say yes or no.`,
      calling: 'Calling now.',
      noFamily: 'No family number is set yet. Your family can add it from the top button.',
      sentFamily: 'I opened WhatsApp to send this to your family.',
      ok: 'Okay.',
      didntHear: "I couldn't hear you. Please come a little closer and speak.",
      notUnderstood: "I didn't understand. Share an SMS with me, or tell me about a phone call.",
      noSms: 'There is no SMS yet. Share the SMS with me first.',
      demoLoaded: 'This is a sample SMS.',
      smsIntro: 'You have a message.',
      callIntro: 'Okay, let me understand.',
      callQ: { otp: 'Did they ask for an OTP or any code? Yes or no.', money: 'Did they ask you to send money? Yes or no.', authority: 'Did they say they are from the police, a bank or the government? Yes or no.' },
      callHigh: 'This is a scam.',
      callHangUp: 'Hang up. Do not give any money or code.',
      callLow: 'I did not find strong scam signs. Still, do not share details with unknown callers.',
      wherePay: 'Pay only through the official method written on the bill, never through a link or a mobile number.',
      amountIs: (amt) => `The amount is ${money(amt)} rupees.`,
      noAmount: 'The amount is not clear.',
      noMic: 'This browser cannot listen. Please open it in Chrome.',
      followHint: 'Anything else? Say "repeat", "send to my son" or "stop".',
      demoIntro: 'Here is a short demo. A second voice plays the person using the app.',
      demoEnd: 'That is the demo. Press the orange button to try it yourself. The red button calls for help.',
      demoFamily: 'Ramesh',
      demoWhatsApp: (n) => `On a real phone, WhatsApp opens now with this message ready for ${n}.`,
    },
    ta: {
      speech: 'ta-IN',
      greet: 'வணக்கம். ஏதாவது SMS அல்லது போன் அழைப்பு புரிய வேண்டுமென்றால், மைக்கை அழுத்தி என்னிடம் சொல்லுங்கள்.',
      kinds: {
        electricity: 'மின்சார வாரியத்தின் பெயரில் வந்த செய்தி', bank: 'வங்கியின் பெயரில் வந்த செய்தி', otp: 'OTP செய்தி',
        government: 'அரசுத் துறையின் பெயரில் வந்த செய்தி', courier: 'கூரியர் பெயரில் வந்த செய்தி',
        lottery: 'பரிசு அல்லது லாட்டரி செய்தி', bill: 'பில் செய்தி', other: 'ஒரு செய்தி',
      },
      whatItIs: (k) => `இது ${k}.`,
      payBy: (amt, date) => `${date}க்குள் ${money(amt)} ரூபாய் கட்ட வேண்டும்.`,
      mentionsAmount: (amt) => `இதில் ${money(amt)} ரூபாய் பற்றி சொல்லப்பட்டுள்ளது.`,
      otpLine: 'இதில் OTP குறியீடு உள்ளது. அதை யாரிடமும் சொல்லாதீர்கள். வங்கி ஒருபோதும் கேட்காது.',
      noAction: 'என்ன செய்ய வேண்டும் என்று தெளிவாக இல்லை.',
      high: 'கவனம். இது மோசடி போல் தெரிகிறது. லிங்கைத் திறக்காதீர்கள், குறியீடு அல்லது பணம் கொடுக்காதீர்கள்.',
      highNoLink: 'கவனம். இது மோசடி போல் தெரிகிறது. குறியீடு அல்லது பணம் கொடுக்காதீர்கள்.',
      low: 'இது உண்மையானது போல் தெரிகிறது. இருந்தாலும் பணம் கட்டும் முன் குடும்பத்தினரிடம் கேளுங்கள்.',
      unknown: 'எனக்கு உறுதியாகத் தெரியவில்லை. நம்பகமான ஒருவரிடம் காட்டுங்கள்.',
      reasons: {
        asks_secret: 'இதில் OTP, PIN அல்லது கடவுச்சொல் கேட்கப்படுகிறது.',
        link_urgency: 'இதில் லிங்க் உள்ளது, இன்றே முடக்கப்படும் என்று பயமுறுத்துகிறது.',
        threat: 'இதில் போலீஸ் அல்லது கைது என்று பயமுறுத்துகிறது.',
        lottery: 'பரிசுக்காக பணம் கேட்கிறது.',
        personal_payment: 'தனிப்பட்ட எண் அல்லது UPI-க்கு பணம் அனுப்பச் சொல்கிறது.',
        power_cut_call: 'மின்சார வாரியம் ஒருபோதும் மொபைல் எண்ணுக்கு அழைக்கச் சொல்லாது.',
        remote_app: 'ஒரு ஆப்பை நிறுவ அல்லது திரையைப் பகிரச் சொல்கிறது.',
        digital_arrest: 'டிஜிட்டல் கைது என்று எதுவும் இல்லை.',
        secrecy: 'யாரிடமும் சொல்லாதே என்பது மோசடியாளர்களின் வழி.',
        authority_money: 'போலீஸ், வங்கி அல்லது அதிகாரிகள் போனில் பணம் கேட்க மாட்டார்கள்.',
      },
      scamOffer: '1930 சைபர் உதவி எண்ணுக்கோ உங்கள் குடும்பத்துக்கோ அழைக்கவா?',
      confirm1930: '1930க்கு அழைக்கவா? ஆம் அல்லது இல்லை சொல்லுங்கள்.',
      confirmFamily: (n) => `${n}க்கு அழைக்கவா? ஆம் அல்லது இல்லை சொல்லுங்கள்.`,
      calling: 'அழைக்கிறேன்.',
      noFamily: 'குடும்ப எண் இன்னும் அமைக்கப்படவில்லை.',
      sentFamily: 'குடும்பத்துக்கு அனுப்ப வாட்ஸ்அப்பைத் திறந்துள்ளேன்.',
      ok: 'சரி.',
      didntHear: 'சத்தம் கேட்கவில்லை. கொஞ்சம் அருகில் வந்து பேசுங்கள்.',
      notUnderstood: 'புரியவில்லை. ஒரு SMS-ஐப் பகிருங்கள், அல்லது போன் அழைப்பைப் பற்றிச் சொல்லுங்கள்.',
      noSms: 'இன்னும் SMS இல்லை. முதலில் SMS-ஐ என்னிடம் பகிருங்கள்.',
      demoLoaded: 'இது ஒரு மாதிரி SMS.',
      smsIntro: 'உங்களுக்கு ஒரு செய்தி வந்துள்ளது.',
      callIntro: 'சரி, புரிந்துகொள்கிறேன்.',
      callQ: { otp: 'அவர்கள் OTP அல்லது ஏதாவது குறியீடு கேட்டார்களா? ஆம் அல்லது இல்லை.', money: 'பணம் அனுப்பச் சொன்னார்களா? ஆம் அல்லது இல்லை.', authority: 'போலீஸ், வங்கி அல்லது அரசிலிருந்து என்று சொன்னார்களா? ஆம் அல்லது இல்லை.' },
      callHigh: 'இது மோசடி.',
      callHangUp: 'போனை வைத்துவிடுங்கள். பணமோ குறியீடோ கொடுக்காதீர்கள்.',
      callLow: 'பெரிய மோசடி அறிகுறிகள் தெரியவில்லை. இருந்தாலும் தெரியாத எண்ணுக்கு விவரங்கள் சொல்லாதீர்கள்.',
      wherePay: 'பில்லில் எழுதியுள்ள அதிகாரப்பூர்வ வழியில் மட்டும் கட்டுங்கள், லிங்க் அல்லது மொபைல் எண் மூலம் வேண்டாம்.',
      amountIs: (amt) => `தொகை ${money(amt)} ரூபாய்.`,
      noAmount: 'தொகை தெளிவாக இல்லை.',
      noMic: 'இந்த பிரவுசரில் குரல் வேலை செய்யாது. Chrome-இல் திறக்கவும்.',
      followHint: 'வேறு ஏதாவது? "மறுபடி", "மகனுக்கு அனுப்பு" அல்லது "நிறுத்து" சொல்லுங்கள்.',
      demoIntro: 'இது ஒரு சிறிய டெமோ. ஆப்பைப் பயன்படுத்துபவரின் பேச்சு இரண்டாவது குரலில் கேட்கும்.',
      demoEnd: 'டெமோ முடிந்தது. நீங்களே முயற்சிக்க ஆரஞ்சு பட்டனை அழுத்துங்கள். சிவப்பு பட்டன் உதவிக்கு அழைக்கும்.',
      demoFamily: 'ரமேஷ்',
      demoWhatsApp: (n) => `உண்மையான போனில் இப்போது ${n}க்கான இந்தச் செய்தியுடன் வாட்ஸ்அப் திறக்கும்.`,
    },
    bn: {
      speech: 'bn-IN',
      greet: 'নমস্কার। কোনো SMS বা ফোন কল বুঝতে চাইলে মাইক টিপে আমাকে বলুন।',
      kinds: {
        electricity: 'বিদ্যুৎ দপ্তরের নামে আসা বার্তা', bank: 'ব্যাংকের নামে আসা বার্তা', otp: 'একটি OTP বার্তা',
        government: 'সরকারি দপ্তরের নামে আসা বার্তা', courier: 'কুরিয়ারের নামে আসা বার্তা',
        lottery: 'পুরস্কার বা লটারির বার্তা', bill: 'একটি বিলের বার্তা', other: 'একটি বার্তা',
      },
      whatItIs: (k) => `এটা ${k}।`,
      payBy: (amt, date) => `${date}-এর মধ্যে ${money(amt)} টাকা জমা দিতে হবে।`,
      mentionsAmount: (amt) => `এতে ${money(amt)} টাকার কথা আছে।`,
      otpLine: 'এতে একটি OTP কোড আছে। কাউকে বলবেন না। ব্যাংক কখনো চায় না।',
      noAction: 'কী করতে হবে তা পরিষ্কার লেখা নেই।',
      high: 'সাবধান। এটা প্রতারণা মনে হচ্ছে। লিংক খুলবেন না, কোনো কোড বা টাকা দেবেন না।',
      highNoLink: 'সাবধান। এটা প্রতারণা মনে হচ্ছে। কোনো কোড বা টাকা দেবেন না।',
      low: 'এটা আসল মনে হচ্ছে। তবুও টাকা দেওয়ার আগে পরিবারের কাউকে জিজ্ঞেস করুন।',
      unknown: 'আমি নিশ্চিত নই। বিশ্বস্ত কাউকে দেখান।',
      reasons: {
        asks_secret: 'এতে OTP, PIN বা পাসওয়ার্ড চাওয়া হয়েছে।',
        link_urgency: 'এতে লিংক আছে আর আজই বন্ধ হয়ে যাবে বলে ভয় দেখানো হয়েছে।',
        threat: 'এতে পুলিশ বা গ্রেপ্তারের ভয় দেখানো হয়েছে।',
        lottery: 'পুরস্কারের বদলে টাকা চাওয়া হয়েছে।',
        personal_payment: 'কোনো ব্যক্তিগত নম্বর বা UPI-তে টাকা পাঠাতে বলা হয়েছে।',
        power_cut_call: 'বিদ্যুৎ দপ্তর কখনো মোবাইল নম্বরে ফোন করতে বলে না।',
        remote_app: 'কোনো অ্যাপ ইনস্টল করতে বা স্ক্রিন দেখাতে বলা হয়েছে।',
        digital_arrest: 'ডিজিটাল অ্যারেস্ট বলে কিছু নেই।',
        secrecy: 'কাউকে না বলতে বলা প্রতারকদের কৌশল।',
        authority_money: 'পুলিশ, ব্যাংক বা অফিসার ফোনে টাকা চায় না।',
      },
      scamOffer: 'আমি কি 1930 সাইবার হেল্পলাইনে বা আপনার পরিবারকে ফোন করব?',
      confirm1930: '1930-এ ফোন করব? হ্যাঁ বা না বলুন।',
      confirmFamily: (n) => `${n}-কে ফোন করব? হ্যাঁ বা না বলুন।`,
      calling: 'ফোন করছি।',
      noFamily: 'পরিবারের নম্বর এখনো দেওয়া নেই।',
      sentFamily: 'পরিবারকে পাঠাতে হোয়াটসঅ্যাপ খুলে দিয়েছি।',
      ok: 'ঠিক আছে।',
      didntHear: 'শুনতে পাইনি। একটু কাছে এসে বলুন।',
      notUnderstood: 'বুঝতে পারিনি। একটি SMS শেয়ার করুন, বা ফোন কলের কথা বলুন।',
      noSms: 'এখনো কোনো SMS নেই। আগে SMS টি আমাকে শেয়ার করুন।',
      demoLoaded: 'এটা একটা নমুনা SMS।',
      smsIntro: 'আপনার একটি বার্তা এসেছে।',
      callIntro: 'ঠিক আছে, বুঝে নিচ্ছি।',
      callQ: { otp: 'ওরা কি OTP বা কোনো কোড চেয়েছিল? হ্যাঁ বা না।', money: 'ওরা কি টাকা পাঠাতে বলেছিল? হ্যাঁ বা না।', authority: 'ওরা কি বলেছিল পুলিশ, ব্যাংক বা সরকার থেকে? হ্যাঁ বা না।' },
      callHigh: 'এটা প্রতারণা।',
      callHangUp: 'ফোন কেটে দিন। কোনো টাকা বা কোড দেবেন না।',
      callLow: 'বড় কোনো প্রতারণার লক্ষণ পাইনি। তবুও অচেনা নম্বরে কোনো তথ্য দেবেন না।',
      wherePay: 'বিলে লেখা সরকারি উপায়েই জমা দিন, কোনো লিংক বা মোবাইল নম্বরে নয়।',
      amountIs: (amt) => `টাকার পরিমাণ ${money(amt)}।`,
      noAmount: 'টাকার পরিমাণ পরিষ্কার নয়।',
      noMic: 'এই ব্রাউজারে কথা শোনা যায় না। Chrome-এ খুলুন।',
      followHint: 'আর কিছু? "আবার বলো", "ছেলেকে পাঠাও" বা "থামো" বলুন।',
      demoIntro: 'এটা একটা ছোট ডেমো। অ্যাপ ব্যবহারকারীর কথা দ্বিতীয় একটি কণ্ঠে শোনা যাবে।',
      demoEnd: 'ডেমো শেষ। নিজে চেষ্টা করতে কমলা বোতাম টিপুন। লাল বোতাম সাহায্যের জন্য ফোন করে।',
      demoFamily: 'রমেশ',
      demoWhatsApp: (n) => `আসল ফোনে এখন ${n}-এর জন্য এই বার্তা সহ হোয়াটসঅ্যাপ খুলবে।`,
    },
  };

  // Spoken command words, in all four languages plus romanised Hindi.
  const WORDS = {
    yes: /(^|\s)(haan|ha|han|haa|ji|ji haan|yes|yeah|yep|ok|okay|theek|sahi|हाँ|हां|हा|जी|ठीक|ஆம்|ஆமா|ஆமாம்|சரி|হ্যাঁ|হা|হুম|ঠিক)(\s|$|[.!,?।])/,
    no: /(^|\s)(nahi|nahin|na|naa|no|nope|mat|नहीं|ना|மத|இல்லை|வேண்டாம்|না|নাহ)(\s|$|[.!,?।])/,
    repeat: /(phir se|fir se|phirse|firse|dobara|repeat|again|once more|फिर से|फिरसे|दोबारा|மறுபடி|திரும்ப|আবার)/,
    stop: /(band karo|band kar|bas karo|^bas$|stop|ruko|रुको|बंद करो|बस करो|நிறுத்து|போதும்|থামো|বন্ধ কর)/,
    helpline: /(1930|helpline|help line|cyber|हेल्पलाइन|साइबर|உதவி எண்|ஹெல்ப்லைன்|হেল্পলাইন|সাইবার)/,
    family: /(beta|bete|beti|betey|son|daughter|family|ghar wal|parivar|बेटा|बेटे|बेटी|परिवार|घर वाल|மகன்|மகள்|குடும்ப|ছেলে|মেয়ে|পরিবার)/,
    send: /(bhejo|bhej do|send|share|भेजो|भेज दो|அனுப்பு|পাঠাও|পাঠান)/,
    sms: /(sms|s m s|message|padho|padhiye|read|एसएमएस|पढ़ो|पढो|पढ़िए|पढिए|संदेश|மெசேஜ்|படி|செய்தி|পড়ো|পড়ুন|বার্তা)/,
    next: /(agla|next|doosra|dusra|another|अगला|दूसरा|அடுத்த|পরের)/,
    amount: /(kitna|kitne|amount|how much|कितना|कितने|எவ்வளவு|কত)/,
    where: /(kahan|kaha bhar|where|कहाँ|कहां|எங்கே|কোথায়)/,
  };

  // Speech engines write some letters with or without a nukta dot (फ़ोन or फोन, पढ़ो or पढो).
  // Remove it from what was heard and from the command words, so both spellings match.
  const stripNukta = (s) => String(s || '').normalize('NFD').replace(/[़়]/g, '').normalize('NFC');
  const clean = (s) => stripNukta(s).toLowerCase();
  for (const k of Object.keys(WORDS)) WORDS[k] = new RegExp(stripNukta(WORDS[k].source), WORDS[k].flags);

  function detectLang(text, fallback) {
    const t = String(text || '');
    if (/[஀-௿]/.test(t)) return 'ta';
    if (/[ঀ-৿]/.test(t)) return 'bn';
    if (/[ऀ-ॿ]/.test(t)) return 'hi';
    if (/[a-z]/i.test(t)) {
      // Romanised Hindi ("SMS padho", "kitna paisa hai") should still get a Hindi reply.
      const hinglish = new RegExp('\\b(' + [
        'hai', 'hain', 'hoon', 'ho', 'tha', 'thi', 'kya', 'kaise', 'kaun', 'kab', 'kahan', 'kyun', 'kyon', 'kitna', 'kitne',
        'mujhe', 'mujhse', 'mera', 'meri', 'mere', 'aap', 'aapka', 'nahi', 'nahin', 'na', 'naa', 'haan', 'han', 'ji',
        'bola', 'boli', 'bolo', 'batao', 'bataiye', 'padho', 'padhiye', 'padh', 'suno', 'sunao', 'ruko', 'dobara', 'phir', 'fir',
        'kiya', 'kar', 'karo', 'karna', 'raha', 'rahi', 'diya', 'liya', 'paise', 'paisa', 'rupaye', 'bhejo', 'bhej',
        'beta', 'beti', 'accha', 'acha', 'theek', 'thik', 'abhi', 'kuch', 'koi', 'kisi', 'aur', 'bhi', 'mein', 'ko', 'se', 'wala', 'wali',
      ].join('|') + ')\\b', 'i');
      return hinglish.test(t) ? 'hi' : 'en';
    }
    return fallback || 'en';
  }

  function formatDate(date, lang) {
    if (!date) return null;
    const months = MONTHS[lang] || MONTHS.en;
    return `${date.day} ${months[date.month - 1]}`;
  }

  root.PKB_I18N = { T, WORDS, detectLang, formatDate, clean, LANGS: Object.keys(T) };
})(typeof self !== 'undefined' ? self : this);
