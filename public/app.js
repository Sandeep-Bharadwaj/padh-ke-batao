/* Padh Ke Batao: the voice flow. Phase 1 = SMS, Phase 2 = phone calls. */
(() => {
  'use strict';
  const R = window.PKB_RULES, I = window.PKB_I18N, SAMPLES = window.PKB_SAMPLES;
  const W = I.WORDS;
  const $ = (id) => document.getElementById(id);

  // ---------- Settings (per device, set up by the family) ----------
  const store = {
    get(k, d) { try { const v = localStorage.getItem('pkb.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('pkb.' + k, JSON.stringify(v)); } catch { /* private mode */ } },
  };
  const settings = Object.assign({ lang: 'en', familyName: '', familyNumber: '', captions: true, demo: true }, store.get('settings', {}));

  const S = {
    lang: settings.lang,
    gen: 0,            // bumps on every new action; older async steps stop
    current: null,     // { mode, text, analysis, fields, lines }
    awaiting: null,    // 'followup' | 'scamChoice' | 'confirm' | 'callq'
    confirm: null,     // '1930' | 'family'
    call: null,        // { story, answers, questions, q, asked }
    pendingShared: null,
    sampleIdx: 0,
    callIdx: 0,
    llm: false,
    hintGiven: false,
    rec: null,
  };
  const t = () => I.T[S.lang] || I.T.en;

  // ---------- Screen ----------
  function setState(s) { document.body.dataset.state = s; }
  function setCaption(text) { $('caption').textContent = text || ''; }
  function setHeard(text) { $('heard').textContent = text ? `“${text}”` : ''; }
  function setKey(main, sub, tone) {
    const k = $('key');
    k.textContent = main || '';
    k.className = 'key' + (tone ? ' ' + tone : '');
    $('keySub').textContent = sub || '';
  }
  function showPending(on) { $('pending').hidden = !on; }
  function applySettings() {
    document.body.classList.toggle('no-captions', !settings.captions);
    document.documentElement.lang = settings.lang;
    $('callFamily').textContent = settings.familyName ? '👪 ' + settings.familyName : '👪';
    $('callFamily').href = settings.familyNumber ? 'tel:' + digits(settings.familyNumber) : '#';
  }
  const digits = (s) => String(s || '').replace(/[^\d+]/g, '');

  // ---------- Speaking ----------
  let voices = [];
  const loadVoices = () => { try { voices = speechSynthesis.getVoices(); } catch { voices = []; } };
  if ('speechSynthesis' in window) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
  function pickVoice(code) {
    const c = code.toLowerCase(), base = c.split('-')[0];
    return voices.find((v) => v.lang.toLowerCase() === c) ||
      voices.find((v) => v.lang.toLowerCase().replace('_', '-').startsWith(base)) || null;
  }
  function speakOne(text, rate) {
    return new Promise((resolve) => {
      if (!('speechSynthesis' in window)) return setTimeout(resolve, Math.min(5000, 55 * text.length));
      const u = new SpeechSynthesisUtterance(text);
      u.lang = t().speech;
      const v = pickVoice(u.lang);
      if (v) u.voice = v;
      u.rate = rate;
      let done = false;
      const guard = setTimeout(() => finish(), 3000 + 140 * text.length);
      function finish() { if (!done) { done = true; clearTimeout(guard); resolve(); } }
      u.onend = finish; u.onerror = finish;
      speechSynthesis.speak(u);
    });
  }
  // Speaks sentence by sentence (Chrome cuts long utterances). Resolves false if interrupted.
  async function speak(lines, opts = {}) {
    const g = S.gen;
    const text = [].concat(lines).filter(Boolean).join(' ');
    setCaption(text);
    setState('speaking');
    try { speechSynthesis.cancel(); } catch { /* none */ }
    const parts = text.split(/(?<=[.!?।])\s+/).filter(Boolean);
    for (const p of parts) {
      if (g !== S.gen) return false;
      await speakOne(p, opts.rate || 0.85);
    }
    if (g === S.gen) setState('idle');
    return g === S.gen;
  }

  // ---------- Listening ----------
  // Looked up on every use, so tests and the demo can swap in a stand-in recogniser.
  const getSR = () => (demo.on ? DemoRecognizer : (window.SpeechRecognition || window.webkitSpeechRecognition));
  function listen(ms = 8000) {
    return new Promise((resolve) => {
      const SR = getSR();
      if (!SR) return resolve(null);
      const rec = new SR();
      rec.lang = (I.T[settings.lang] || I.T.en).speech;
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.continuous = false;
      let heard = null;
      const stopTimer = setTimeout(() => { try { rec.stop(); } catch { /* ended */ } }, ms);
      rec.onresult = (e) => { heard = e.results[0][0].transcript; };
      rec.onerror = () => {};
      rec.onend = () => { clearTimeout(stopTimer); S.rec = null; if (document.body.dataset.state === 'listening') setState('idle'); resolve(heard); };
      S.rec = rec;
      setState('listening');
      try { rec.start(); } catch { clearTimeout(stopTimer); setState('idle'); resolve(null); }
    });
  }

  function stopAll() {
    S.gen++;
    S.awaiting = null;
    try { speechSynthesis.cancel(); } catch { /* none */ }
    try { S.rec && S.rec.abort(); } catch { /* none */ }
    setState('idle');
  }

  // Ask a question out loud, then listen once and handle the answer.
  async function sayThenListen(lines, awaiting, ms = 10000) {
    S.awaiting = awaiting;
    const g = S.gen;
    if (!(await speak(lines))) return;
    if (!getSR() || g !== S.gen) return;
    const heard = await listen(ms);
    if (g !== S.gen) return;
    if (heard) return handle(heard);
    if (awaiting !== 'followup') S.awaiting = awaiting; // keep state; the mic button continues it
  }

  // ---------- Optional AI summary ----------
  async function understand(body) {
    if (!S.llm) return null;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    try {
      setState('thinking');
      const r = await fetch('api/understand', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body), signal: ctrl.signal,
      });
      const j = await r.json();
      return j.ok ? j.fields : null;
    } catch { return null; } finally { clearTimeout(timer); setState('idle'); }
  }

  // ---------- Phase 1: SMS ----------
  // The AI can only make the app more careful, never less.
  const aiWorried = (f) => !!(f && ((f.scam_signals && f.scam_signals.length) || f.confidence === 'low'));

  function smsLines(a, f) {
    const tt = t(), facts = a.facts;
    const what = (f && f.summary_one_line) || tt.whatItIs(tt.kinds[facts.kind] || tt.kinds.other);
    let todo;
    if (a.risk === 'high') todo = facts.amount ? tt.mentionsAmount(facts.amount) : null; // never repeat a scammer's instructions
    else if (facts.kind === 'otp') todo = tt.otpLine;
    else if (f && f.action_needed) todo = f.action_needed;
    else if (facts.amount && facts.date) todo = tt.payBy(facts.amount, I.formatDate(facts.date, S.lang));
    else if (facts.amount) todo = tt.mentionsAmount(facts.amount);
    else todo = tt.noAction;

    let risk;
    if (a.risk === 'high') risk = [facts.hasLink ? tt.high : tt.highNoLink, tt.reasons[a.signals[0]]].filter(Boolean).join(' ');
    else if (a.risk === 'low' && !aiWorried(f)) risk = tt.low;
    else risk = tt.unknown;
    return [what, todo, risk].filter(Boolean);
  }

  function showVerdict(a) {
    const f = a.facts || {};
    if (a.risk === 'high') return setKey('⚠ 1930', '', 'danger');
    const sub = f.date ? I.formatDate(f.date, S.lang) : '';
    if (f.amount) return setKey('₹' + Number(f.amount).toLocaleString('en-IN'), sub, a.risk === 'low' ? 'ok' : '');
    setKey(a.risk === 'low' ? '✓' : '?', sub, a.risk === 'low' ? 'ok' : '');
  }

  async function checkSms(text, opts = {}) {
    const g = ++S.gen;
    showPending(false);
    const analysis = R.analyzeSms(text);
    showVerdict(analysis);
    const fields = await understand({ mode: 'sms', text, lang: S.lang, question: opts.question || '' });
    if (g !== S.gen) return;
    const lines = smsLines(analysis, fields);
    // If the AI saw warning signs the rules missed, the screen must not stay green.
    if (analysis.risk === 'low' && aiWorried(fields)) showVerdict(Object.assign({}, analysis, { risk: 'unknown' }));
    S.current = { mode: 'sms', text, analysis, fields, lines };
    const intro = opts.question ? [] : [opts.demo ? t().demoLoaded : t().smsIntro];
    if (analysis.risk === 'high') return sayThenListen(intro.concat(lines, t().scamOffer), 'scamChoice');
    return followUp(intro.concat(lines));
  }

  function loadSample() {
    if (!settings.demo) return speak(t().noSms);
    const s = SAMPLES.sms[S.sampleIdx % SAMPLES.sms.length];
    S.sampleIdx++;
    return checkSms(s.text, { demo: true });
  }

  // ---------- Phase 2: phone calls ----------
  async function startCall(story) {
    const g = ++S.gen;
    S.call = { story, answers: {}, asked: 0 };
    setKey('?', '');
    const analysis = R.analyzeCall(story);
    if (analysis.risk === 'high') return callVerdict(analysis, g);
    S.call.questions = analysis.questions;
    if (!(await speak(t().callIntro))) return;
    return nextCallQuestion();
  }

  function nextCallQuestion() {
    const c = S.call;
    const a = R.analyzeCall(c.story, c.answers);
    if (a.risk === 'high' || !c.questions.length || c.asked >= 3) return callVerdict(a, S.gen);
    c.q = c.questions.shift();
    c.asked++;
    c.retried = false;
    return sayThenListen(t().callQ[c.q], 'callq');
  }

  function onCallAnswer(low) {
    const c = S.call;
    if (!c || !c.q) { S.awaiting = null; return speak(t().notUnderstood); }
    if (W.yes.test(' ' + low + ' ')) c.answers[c.q] = true;
    else if (W.no.test(' ' + low + ' ')) c.answers[c.q] = false;
    else if (!c.retried) { c.retried = true; return sayThenListen(t().callQ[c.q], 'callq'); }
    c.q = null;
    return nextCallQuestion();
  }

  async function callVerdict(a, g) {
    S.awaiting = null;
    const fields = await understand({ mode: 'call', text: S.call.story, lang: S.lang });
    if (g !== S.gen) return;
    const tt = t();
    let lines;
    if (a.risk === 'high') {
      setKey('⚠ 1930', '', 'danger');
      lines = [tt.callHigh, tt.reasons[a.signals[0]], tt.callHangUp];
    } else if (a.risk === 'low') {
      setKey('✓', '', 'ok');
      lines = [fields && fields.summary_one_line, tt.callLow];
    } else {
      setKey('?', '');
      lines = [fields && fields.summary_one_line, tt.unknown];
    }
    lines = lines.filter(Boolean);
    S.current = { mode: 'call', text: S.call.story, analysis: a, fields, lines };
    if (a.risk === 'high') return sayThenListen(lines.concat(tt.scamOffer), 'scamChoice');
    return followUp(lines);
  }

  // ---------- Both phases: follow-ups, calls for help, family ----------
  function followUp(lines) {
    const extra = S.hintGiven ? [] : [t().followHint];
    S.hintGiven = true;
    return sayThenListen([].concat(lines, extra), 'followup');
  }

  function askConfirm(target) {
    if (target === 'family' && !settings.familyNumber) { S.awaiting = null; return speak(t().noFamily); }
    S.confirm = target;
    S.confirmRetried = false;
    const line = target === '1930' ? t().confirm1930 : t().confirmFamily(settings.familyName || 'family');
    return sayThenListen(line, 'confirm');
  }

  async function onConfirm(low) {
    const target = S.confirm;
    if (W.yes.test(' ' + low + ' ')) {
      S.awaiting = null;
      await speak(t().calling);
      const num = target === '1930' ? '1930' : digits(settings.familyNumber);
      if (!demo.on) window.location.href = 'tel:' + num; // the demo never dials
      return;
    }
    if (W.no.test(' ' + low + ' ') || S.confirmRetried) { S.awaiting = null; return speak(t().ok); }
    S.confirmRetried = true;
    return sayThenListen(target === '1930' ? t().confirm1930 : t().confirmFamily(settings.familyName || 'family'), 'confirm');
  }

  function sendToFamily() {
    S.awaiting = null;
    if (!settings.familyNumber) return speak(t().noFamily);
    const summary = S.current ? S.current.lines.join(' ') : '';
    const high = !!(S.current && S.current.analysis && S.current.analysis.risk === 'high');
    const msg = 'Padh Ke Batao: ' + summary +
      (S.current && S.current.mode === 'sms' ? '\n\nSMS: ' + S.current.text : '') +
      (high ? '\n\n' + t().reportTip : ''); // where to report a scam (Chakshu, 1930, cybercrime.gov.in)
    const num = digits(settings.familyNumber).replace(/^\+/, '');
    const to = num.length === 10 ? '91' + num : num;
    if (demo.on) return speak(t().demoWhatsApp(settings.familyName)); // the demo never sends anything
    window.open('https://wa.me/' + to + '?text=' + encodeURIComponent(msg), '_blank', 'noopener');
    return speak(t().sentFamily);
  }

  function repeat() {
    if (!S.current) return speak(t().notUnderstood);
    const amt = S.current.analysis.facts && S.current.analysis.facts.amount;
    const spelled = amt ? String(Math.round(amt)).split('').join(' ') : null;
    const lines = S.current.lines.concat(spelled ? [spelled + '.'] : []);
    return sayThenListen(lines, S.current.analysis.risk === 'high' ? 'scamChoice' : 'followup');
  }

  function answerAmount() {
    const amt = S.current && S.current.analysis.facts && S.current.analysis.facts.amount;
    if (!amt) return followUp([t().noAmount]);
    return followUp([t().amountIs(amt), String(Math.round(amt)).split('').join(' ') + '.']);
  }

  // ---------- The one place every utterance goes ----------
  async function handle(text) {
    setHeard(text);
    S.lang = I.detectLang(text, settings.lang);
    const low = ' ' + I.clean(text).trim() + ' ';
    const awaiting = S.awaiting;
    const isStory = R.looksLikeCallStory(text);

    if (W.stop.test(low)) { S.awaiting = null; S.call = null; setKey(''); return speak(t().ok); }
    if (awaiting === 'confirm' && !isStory) return onConfirm(low);
    if (awaiting === 'callq' && !isStory) return onCallAnswer(low);
    if (awaiting === 'scamChoice') {
      if (W.helpline.test(low)) return askConfirm('1930');
      if (W.family.test(low) && W.send.test(low)) return sendToFamily();
      if (W.family.test(low)) return askConfirm('family');
      if (W.no.test(low) || W.stop.test(low)) { S.awaiting = null; return speak(t().ok); }
      if (W.yes.test(low)) return askConfirm('1930');
    }
    S.awaiting = null;
    if (W.helpline.test(low)) return askConfirm('1930');
    if (W.family.test(low) && W.send.test(low)) return sendToFamily();
    if (W.repeat.test(low)) return repeat();
    if (isStory) return startCall(text);
    if (W.amount.test(low) && S.current) return answerAmount();
    if (W.where.test(low) && S.current) return followUp([t().wherePay]);
    if (W.family.test(low)) return askConfirm('family');
    if (W.sms.test(low) || W.next.test(low)) {
      if (S.pendingShared) { const s = S.pendingShared; S.pendingShared = null; return checkSms(s); }
      return loadSample();
    }
    if (S.current && S.current.mode === 'sms' && S.llm) return checkSms(S.current.text, { question: text });
    return speak(t().notUnderstood);
  }

  // ---------- Buttons ----------
  // The orange button always means "I want to talk now".
  async function micPressed() {
    const st = document.body.dataset.state;
    if (st === 'listening' || st === 'thinking') return; // already listening, or an answer is on its way
    const context = S.awaiting;                           // keep the question being asked, if any
    const interrupted = st === 'speaking';
    if (interrupted) stopAll();                           // tap while it talks = interrupt and answer
    if (S.pendingShared && !context) { const s = S.pendingShared; S.pendingShared = null; setHeard(''); return checkSms(s); }
    if (!getSR()) return speak(t().noMic);
    S.awaiting = context;
    const g = ++S.gen;
    const heard = await listen(8000);
    if (g !== S.gen) return;
    if (!heard) return interrupted ? undefined : speak(t().didntHear);
    return handle(heard);
  }

  function helpPressed() {
    if (demo.on) stopDemo();
    stopAll();
    $('helpSheet').hidden = false;
    applySettings();
    speak(t().scamOffer);
  }

  // ---------- Self-running demo ----------
  // A short scripted conversation for judges and the demo video. A second voice speaks
  // the person's lines, which reach the app through a stand-in recogniser, so the real
  // flow runs end to end. Nothing is dialled or sent, and saved settings are not changed.
  const DEMO_LINES = {
    en: [
      'Read my SMS.', 'How much is it?', 'Next SMS.', 'Call 1930.', 'No.',
      'Someone called me. He said he is from the CBI, a parcel in my name has drugs, stay on video call and pay a fine or you will be arrested.',
      'Send it to my son.',
    ],
    hi: [
      'एसएमएस पढ़ो।', 'कितना पैसा है?', 'अगला एसएमएस।', '1930 को फ़ोन करो।', 'नहीं।',
      'एक आदमी ने फ़ोन किया, बोला सीबीआई से हूँ, आपके पार्सल में ड्रग्स मिले हैं, वीडियो कॉल पे रहो और पैसे भेजो वरना गिरफ़्तार होगे।',
      'बेटे को भेजो।',
    ],
  };
  const demo = { on: false, lines: [], saved: null };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function userVoice() {
    const appVoice = pickVoice(t().speech);
    const base = t().speech.toLowerCase().split('-')[0];
    return voices.find((v) => v !== appVoice && v.lang.toLowerCase().replace('_', '-').startsWith(base)) || null;
  }

  // The person's line: shown on screen and spoken in a second voice.
  function sayAsUser(text) {
    setHeard(text);
    return new Promise((resolve) => {
      if (!('speechSynthesis' in window)) return setTimeout(resolve, 600 + 45 * text.length);
      const u = new SpeechSynthesisUtterance(text);
      u.lang = t().speech;
      const v = userVoice();
      if (v) u.voice = v;
      u.rate = 1;
      u.pitch = 0.8;
      u.pkbRole = 'user';
      const guard = setTimeout(resolve, 3000 + 120 * text.length);
      u.onend = u.onerror = () => { clearTimeout(guard); resolve(); };
      speechSynthesis.speak(u);
    });
  }

  class DemoRecognizer {
    start() {
      const text = demo.lines.shift();
      setTimeout(async () => {
        if (text && demo.on && !this.aborted) {
          await sayAsUser(text);
          if (!this.aborted && this.onresult) this.onresult({ results: [[{ transcript: text }]] });
        }
        if (this.onend) this.onend();
      }, 500);
    }
    stop() {}
    abort() { this.aborted = true; }
  }

  async function playDemo() {
    if (demo.on) return stopDemo();
    stopAll();
    $('helpSheet').hidden = true;
    const lang = settings.lang === 'hi' ? 'hi' : 'en';
    S.lang = lang;
    demo.on = true;
    demo.lines = DEMO_LINES[lang].slice();
    demo.saved = { familyName: settings.familyName, familyNumber: settings.familyNumber, demoMode: settings.demo, sampleIdx: S.sampleIdx, hintGiven: S.hintGiven, pending: S.pendingShared };
    if (!settings.familyNumber) { settings.familyName = t().demoFamily; settings.familyNumber = 'demo'; }
    settings.demo = true;
    S.sampleIdx = 0; S.hintGiven = true; S.pendingShared = null; S.current = null;
    showPending(false);
    document.body.classList.add('demo-on');
    $('demoBtn').textContent = '■ Stop demo';
    if (await speak(t().demoIntro)) {
      let left = demo.lines.length;
      while (demo.on && demo.lines.length) {
        await micPressed();
        await sleep(400);
        if (demo.lines.length === left) break; // nothing was taken: do not spin
        left = demo.lines.length;
      }
      if (demo.on) await speak(t().demoEnd);
    }
    endDemo();
  }

  function stopDemo() {
    demo.on = false;
    stopAll();
    endDemo();
  }

  function endDemo() {
    demo.on = false;
    demo.lines = [];
    const s = demo.saved;
    if (!s) return;
    demo.saved = null;
    settings.familyName = s.familyName; settings.familyNumber = s.familyNumber; settings.demo = s.demoMode;
    S.sampleIdx = s.sampleIdx; S.hintGiven = s.hintGiven; S.pendingShared = s.pending;
    showPending(!!s.pending);
    document.body.classList.remove('demo-on');
    $('demoBtn').textContent = '▶ Demo';
    applySettings();
  }

  // ---------- Setup ----------
  function initSettingsDialog() {
    const dlg = $('settings');
    $('settingsBtn').addEventListener('click', () => {
      if (demo.on) stopDemo();
      $('setLang').value = settings.lang;
      $('setFamName').value = settings.familyName;
      $('setFamNum').value = settings.familyNumber;
      $('setCaptions').checked = settings.captions;
      $('setDemo').checked = settings.demo;
      dlg.showModal();
    });
    dlg.addEventListener('close', () => {
      settings.lang = $('setLang').value;
      settings.familyName = $('setFamName').value.trim();
      settings.familyNumber = $('setFamNum').value.trim();
      settings.captions = $('setCaptions').checked;
      settings.demo = $('setDemo').checked;
      store.set('settings', settings);
      S.lang = settings.lang;
      applySettings();
    });
    $('checkPaste').addEventListener('click', () => {
      const v = $('pasteSms').value.trim();
      if (!v) return;
      dlg.close();
      S.lang = settings.lang;
      setHeard('');
      checkSms(v);
    });
    $('sendSay').addEventListener('click', () => {
      const v = $('typeSay').value.trim();
      if (!v) return;
      $('typeSay').value = '';
      dlg.close();
      handle(v);
    });
    const list = $('sampleList');
    SAMPLES.sms.concat(SAMPLES.calls).forEach((s) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = s.label;
      b.addEventListener('click', () => {
        dlg.close();
        S.lang = settings.lang;
        if (SAMPLES.calls.includes(s)) { setHeard(s.text); startCall(s.text); } else { setHeard(''); checkSms(s.text, { demo: true }); }
      });
      list.appendChild(b);
    });
  }

  async function init() {
    applySettings();
    initSettingsDialog();
    $('mic').addEventListener('click', () => (demo.on ? stopDemo() : micPressed()));
    $('help').addEventListener('click', helpPressed);
    $('demoBtn').addEventListener('click', playDemo);
    $('closeHelp').addEventListener('click', () => { $('helpSheet').hidden = true; stopAll(); });
    $('callFamily').addEventListener('click', (e) => { if (!settings.familyNumber) { e.preventDefault(); speak(t().noFamily); } });

    // An SMS shared from the phone's share menu arrives as ?text=...
    const p = new URLSearchParams(location.search);
    const shared = [p.get('title'), p.get('text'), p.get('url')].filter(Boolean).join(' ').trim();
    if (shared) {
      S.pendingShared = shared.slice(0, 2000);
      showPending(true);
      history.replaceState(null, '', location.pathname);
    }
    setCaption(t().greet);

    try {
      const cfg = await (await fetch('api/config')).json();
      S.llm = !!cfg.llm;
      $('status').textContent = (getSR() ? 'Voice input: ready. ' : 'Voice input: not supported in this browser (use Chrome). ') +
        (cfg.llm ? `AI summaries: on (${cfg.model}).` : 'AI summaries: key not set, using fixed rules only.');
    } catch {
      $('status').textContent = 'Server not reachable: fixed rules only.';
    }
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  // For automated checks and the demo video.
  window.PKB = { handle, checkSms, startCall, playDemo, stopDemo, state: S, settings, demo };
  init();
})();
