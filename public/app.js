/*
 * Padh Ke Batao: the voice flow.
 * Phase 1: an SMS is read out loud and explained in three parts (what it is, what to do
 * and by when, is it safe). Phase 2: the person describes a phone call that worried them.
 */
(() => {
  'use strict';
  const R = window.PKB_RULES, I = window.PKB_I18N, A = window.PKB_ANSWER, SAMPLES = window.PKB_SAMPLES;
  const W = I.WORDS;
  const $ = (id) => document.getElementById(id);
  const DAY = 86400000;

  // ---------- Settings and reminders (stored on this phone only) ----------
  const store = {
    get(k, d) { try { const v = localStorage.getItem('pkb.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('pkb.' + k, JSON.stringify(v)); } catch { /* private mode */ } },
  };
  const settings = Object.assign(
    { lang: 'en', familyName: '', familyNumber: '', captions: true, demo: true, accessCode: '', aiSummary: false },
    store.get('settings', {}),
  );

  const S = {
    lang: settings.lang,
    gen: 0,            // bumps on every new action; older async steps stop
    current: null,     // { mode, text, analysis, fields, ans, lines }
    awaiting: null,    // 'followup' | 'scamChoice' | 'confirm' | 'callq' | 'callStory'
    confirm: null,     // '1930' | 'family'
    call: null,        // { story, answers, questions, q, asked }
    pendingShared: null,
    sampleIdx: 0,
    llm: false,
    voice: false,
    cfg: {},           // what the server offers; paid calls also need the access code
    hintGiven: false,
    announced: false,
    rec: null,
    // Reminders keep only the kind, amount and dates: never the message text.
    reminders: (store.get('reminders', []) || []).filter((r) => r && r.due),
  };
  const t = () => I.T[S.lang] || I.T.en;
  const fmt = () => ({ date: (d) => I.formatDate(d, S.lang), time: (x) => I.formatTime(x, S.lang) });
  const money = (n) => Number(n).toLocaleString('en-IN');
  const digits = (s) => String(s || '').replace(/[^\d+]/g, '');
  const familyName = () => settings.familyName || t().ui.family;

  // ---------- Screen ----------
  function setState(s) {
    document.body.dataset.state = s;
    const u = t().ui, live = $('live');
    const text = { listening: u.listening, speaking: u.speaking, thinking: u.thinking }[s] || '';
    live.textContent = text;
    live.hidden = !text;
  }
  function setCaption(text) { $('caption').textContent = text || ''; }
  function setHeard(text) { $('heard').textContent = text ? `“${text}”` : ''; }
  function showPending(on) {
    $('pending').hidden = !on;
    $('tileSms').classList.toggle('has-sms', !!on);
  }
  function toast(text) {
    const el = $('toast');
    el.textContent = text;
    el.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => { el.hidden = true; }, 3500);
  }

  // Every label follows the language the person is speaking.
  function applyLabels() {
    const u = t().ui;
    document.documentElement.lang = S.lang;
    $('hello').textContent = u.hello;
    $('tagline').textContent = u.tagline;
    $('tileSmsLabel').textContent = u.readSms;
    $('tileCallLabel').textContent = u.callWorry;
    $('pending').textContent = u.newSms;
    $('upcomingTitle').textContent = u.comingUp;
    $('lblWhat').textContent = u.what;
    $('lblTodo').textContent = u.todo;
    $('lblSafe').textContent = u.safe;
    $('micLabel').textContent = u.talk;
    $('helpLabel').textContent = `${u.help} · 1930`;
    $('mic').setAttribute('aria-label', u.talk);
    $('help').setAttribute('aria-label', `${u.help}: 1930, ${u.cyber}, ${u.callFamily}`);
    $('cyberLabel').textContent = u.cyber;
    $('famLabel').textContent = u.callFamily;
    $('backLabel').textContent = u.home;
  }
  function applySettings() {
    document.body.classList.toggle('no-captions', !settings.captions);
    $('famName').textContent = settings.familyName ? '👪 ' + settings.familyName : '👪';
    $('callFamily').href = settings.familyNumber && settings.familyNumber !== 'demo' ? 'tel:' + digits(settings.familyNumber) : '#';
    applyLabels();
  }

  function showHome() {
    $('answer').hidden = true;
    $('home').hidden = false;
    document.body.classList.remove('answering');
    renderUpcoming();
  }

  // The answer: three cards, filled from the rules (and the optional AI summary).
  function showAnswer(ans, source) {
    const u = t().ui;
    applyLabels();
    $('home').hidden = true;
    document.body.classList.add('answering');
    const box = $('answer');
    box.hidden = false;
    box.classList.toggle('waiting', !ans);
    $('sourceLabel').textContent = source.mode === 'sms' ? u.message : u.youSaid;
    $('sourcePeek').textContent = source.text;
    $('sourceText').textContent = source.text;
    $('source').open = false;
    document.querySelectorAll('.part.speaking').forEach((e) => e.classList.remove('speaking'));
    if (!ans) return;
    $('txtWhat').textContent = ans.what;
    $('txtTodo').textContent = ans.todo || '';
    const big = $('bigTodo');
    big.textContent = ans.big || '';
    big.hidden = !ans.big;
    big.className = 'big' + (ans.bigTone ? ' ' + ans.bigTone : '');
    const when = $('whenTodo');
    const f = S.current && S.current.analysis && S.current.analysis.facts;
    const rel = ans.remind && f && f.date ? relDay(daysUntil(dueDate(f.date))) : '';
    when.textContent = [ans.sub, rel].filter(Boolean).join(' · ');
    when.hidden = !when.textContent;
    $('verdict').textContent = { real: '✓ ' + u.real, scam: '⚠ ' + u.scam, unsure: '? ' + u.unsure }[ans.tone];
    $('partSafe').dataset.tone = ans.tone;
    $('txtSafe').textContent = ans.safe;
    renderChips(ans);
    $('stage').scrollTop = 0;
  }

  // "You can ask": the questions people really ask about a message, as big buttons.
  // Tapping one is the same as saying it, so they also learn what they can say.
  const CHIPS = new Map();
  function renderChips(ans) {
    const u = t().ui, box = $('chips');
    box.textContent = '';
    CHIPS.clear();
    const title = document.createElement('p');
    title.className = 'ask-title';
    title.textContent = u.youCanAsk;
    box.appendChild(title);
    const add = (key, icon, label, fn, cls) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (cls ? ' ' + cls : '');
      b.dataset.ask = key;
      b.dataset.label = label;
      const i = document.createElement('span');
      i.setAttribute('aria-hidden', 'true');
      i.textContent = icon;
      b.append(i, label);
      const run = () => { stopAll(); setHeard(label); return fn(); };
      CHIPS.set(key, run);
      b.addEventListener('click', () => { if (!demo.on) run(); });
      box.appendChild(b);
    };
    const c = S.current || {};
    const f = (c.analysis && c.analysis.facts) || {};
    const sms = c.mode === 'sms';
    if (ans.tone === 'scam') {
      add('1930', '☎', u.call1930, () => askConfirm('1930'), 'danger');
      add('send', '👪', u.send(familyName()), sendToFamily);
      add('why', '❓', u.qWhy, () => askPart('safe'));
      add('repeat', '🔁', u.repeat, repeat);
      return;
    }
    const pay = sms && (f.event === 'pay' || (!f.event && f.amount && ['electricity', 'bill', 'gas'].includes(f.kind)));
    if (pay) add('amount', '₹', u.qHowMuch, answerAmount);
    if (ans.remind) add('remind', '⏰', u.remind, remindMe);
    if (pay) add('where', '📍', u.qWhere, () => followUp([t().wherePay]));
    else if (sms && f.date) add('when', '📅', u.qWhen, () => askPart('todo'));
    add('safe', '🛡', u.qSafe, () => askPart('safe'));
    add('send', '👪', u.send(familyName()), sendToFamily);
    add('repeat', '🔁', u.repeat, repeat);
  }

  // ---------- Speaking ----------
  let voices = [];
  const loadVoices = () => { try { voices = speechSynthesis.getVoices(); } catch { voices = []; } };
  if ('speechSynthesis' in window) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
  function pickVoice(code) {
    const c = code.toLowerCase(), base = c.split('-')[0];
    return voices.find((v) => v.lang.toLowerCase() === c) ||
      voices.find((v) => v.lang.toLowerCase().replace('_', '-').startsWith(base)) || null;
  }
  let currentAudio = null;
  function stopSpoken() {
    try { speechSynthesis.cancel(); } catch { /* none */ }
    if (currentAudio) {
      try { currentAudio.pause(); } catch { /* already stopped */ }
      currentAudio = null;
    }
  }

  // The phone's own voice. role 'user' is the second voice in the demo.
  function speakBrowser(text, rate, role) {
    return new Promise((resolve) => {
      if (!('speechSynthesis' in window)) return setTimeout(resolve, Math.min(5000, 55 * text.length));
      const u = new SpeechSynthesisUtterance(text);
      u.lang = t().speech;
      const v = role === 'user' ? userVoice() : pickVoice(u.lang);
      if (v) u.voice = v;
      u.rate = rate;
      if (role === 'user') u.pitch = 0.8;
      if (role) u.pkbRole = role;
      let done = false;
      const guard = setTimeout(() => finish(), 3000 + 140 * text.length);
      function finish() { if (!done) { done = true; clearTimeout(guard); resolve(); } }
      u.onend = finish; u.onerror = finish;
      speechSynthesis.speak(u);
    });
  }

  // The paid calls need the access code the family typed in Settings.
  const paidHeaders = () => ({ 'content-type': 'application/json', 'x-access-code': settings.accessCode || '' });
  const STOP_PAID = ['daily_limit', 'bad_key', 'key_not_set', 'access_code', 'access_code_not_set'];
  function applyPaid() {
    const code = !!settings.accessCode;
    S.voice = !!S.cfg.voice && code;
    S.llm = !!S.cfg.llm && code && !!settings.aiSummary;
  }

  // ElevenLabs, one sentence at a time. Returns false when the key is missing or the
  // call fails, so the phone's own voice can take over.
  async function speakEleven(text, rate, role) {
    const gen = S.gen;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20000);
    try {
      const r = await fetch('api/speak', {
        method: 'POST',
        headers: paidHeaders(),
        body: JSON.stringify({ text, role: role || 'app', lang: (t().speech || 'en').slice(0, 2) }),
        signal: ctrl.signal,
      });
      const type = r.headers.get('content-type') || '';
      if (!r.ok || !type.includes('audio')) {
        // No point asking again this session: the phone's voice takes over.
        const j = type.includes('json') ? await r.json().catch(() => ({})) : {};
        if (STOP_PAID.includes(j.reason)) S.voice = false;
        return false;
      }
      const url = URL.createObjectURL(await r.blob());
      if (gen !== S.gen) { URL.revokeObjectURL(url); return true; }
      let failed = false;
      await new Promise((resolve) => {
        const audio = new Audio(url);
        audio.playbackRate = rate || 1;
        currentAudio = audio;
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          clearTimeout(guard);
          URL.revokeObjectURL(url);
          if (currentAudio === audio) currentAudio = null;
          resolve();
        };
        const guard = setTimeout(finish, 4000 + 90 * text.length);
        audio.onended = finish;
        audio.onerror = () => { failed = true; finish(); };
        audio.onpause = () => { if (gen !== S.gen) finish(); };
        audio.play().catch(() => { failed = true; finish(); });
      });
      return !failed;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  async function speakOne(text, rate, role) {
    if (S.voice && await speakEleven(text, rate, role || 'app')) return;
    await speakBrowser(text, rate, role || 'app');
  }

  // Items are plain lines (shown as the caption) or { text, el } for an answer card,
  // which lights up while it is read. Spoken sentence by sentence (Chrome cuts long
  // utterances). Resolves false if something newer interrupted it.
  async function speak(items, opts = {}) {
    const g = S.gen;
    const parts = [];
    for (const it of [].concat(items)) {
      if (!it) continue;
      if (typeof it === 'string') {
        const last = parts[parts.length - 1];
        if (last && !last.el) last.text += ' ' + it; else parts.push({ text: it, el: null });
      } else if (it.text) parts.push(it);
    }
    setState('speaking');
    stopSpoken();
    const unlight = () => document.querySelectorAll('.part.speaking').forEach((e) => e.classList.remove('speaking'));
    const show = (el) => { try { el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch { /* old browser */ } };
    let afterCard = false;
    for (const p of parts) {
      if (g !== S.gen) return false;
      unlight();
      // A lit card is its own caption, so an older line never sits under a new answer.
      if (p.el) { p.el.classList.add('speaking'); show(p.el); setCaption(''); afterCard = true; } else {
        setCaption(p.text);
        if (afterCard && !$('answer').hidden) show($('chips')); // after the answer: the buttons for what next
      }
      for (const s of p.text.split(/(?<=[.!?।])\s+/).filter(Boolean)) {
        if (g !== S.gen) return false;
        await speakOne(s, opts.rate || 0.85, 'app');
      }
    }
    unlight();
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
    stopSpoken();
    try { S.rec && S.rec.abort(); } catch { /* none */ }
    setState('idle');
  }

  // Ask a question out loud, then listen once and handle the answer.
  async function sayThenListen(items, awaiting, ms = 10000) {
    S.awaiting = awaiting;
    const g = S.gen;
    if (!(await speak(items))) return;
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
        method: 'POST', headers: paidHeaders(),
        body: JSON.stringify(body), signal: ctrl.signal,
      });
      const j = await r.json();
      if (STOP_PAID.includes(j.reason)) S.llm = false;
      return j.ok ? j.fields : null;
    } catch { return null; } finally { clearTimeout(timer); setState('idle'); }
  }

  // ---------- Phase 1: SMS ----------
  const cardParts = (ans) => [
    { text: ans.what, el: $('partWhat') },
    { text: ans.todo, el: $('partTodo') },
    { text: ans.safe, el: $('partSafe') },
  ];

  async function checkSms(text, opts = {}) {
    const g = ++S.gen;
    showPending(false);
    const analysis = R.analyzeSms(text);
    const fields = await understand({ mode: 'sms', text, lang: S.lang, question: opts.question || '' });
    if (g !== S.gen) return;
    const ans = A.sms(analysis, t(), fmt(), fields);
    S.current = { mode: 'sms', text, analysis, fields, ans, lines: ans.lines };
    showAnswer(ans, { mode: 'sms', text });
    const intro = opts.question || demo.on ? [] : [opts.demo ? t().demoLoaded : t().smsIntro];
    const body = intro.concat(cardParts(ans));
    if (ans.tone === 'scam') return sayThenListen(body.concat(t().scamOffer), 'scamChoice');
    return followUp(body, ans);
  }

  function readSms() {
    if (S.pendingShared) { const s = S.pendingShared; closeMessages(); S.pendingShared = null; return checkSms(s); }
    if (!settings.demo) return openMessages();
    closeMessages();
    const s = SAMPLES.sms[S.sampleIdx % SAMPLES.sms.length];
    S.sampleIdx++;
    return checkSms(s.text, { demo: true });
  }

  // ---------- The messages pop-up ----------
  // A web page cannot open the phone's SMS inbox, so a message gets here three ways:
  // shared from the SMS app, copied (read from the clipboard only on a tap), or an example.
  const AVATAR = ['#2d5aa8', '#b4531f', '#2e7d32', '#7b3fa0', '#00796b', '#ad1457'];
  function renderMessages() {
    const u = t().ui;
    $('msgTitle').textContent = u.msgsTitle;
    $('readCopiedLabel').textContent = u.readCopied;
    $('shareHint').textContent = u.shareHint;
    $('examplesTitle').textContent = u.examples;
    $('androidNote').textContent = u.androidNote;
    $('closeMsgs').setAttribute('aria-label', u.close);
    const list = $('msgList');
    list.textContent = '';
    for (const s of SAMPLES.sms) {
      const from = s.from || 'SMS';
      const unknown = /unknown/i.test(from);
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'msg';
      b.dataset.msg = s.id;
      const av = document.createElement('span');
      av.className = 'msg-av';
      av.setAttribute('aria-hidden', 'true');
      av.textContent = unknown ? '#' : from.trim().charAt(0).toUpperCase();
      av.style.background = unknown ? '#6b7280' : AVATAR[[...from].reduce((h, ch) => h + ch.codePointAt(0), 0) % AVATAR.length];
      const body = document.createElement('span');
      body.className = 'msg-body';
      const name = document.createElement('b');
      name.textContent = from;
      const peek = document.createElement('span');
      peek.className = 'msg-peek';
      peek.textContent = s.text;
      body.append(name, peek);
      b.append(av, body);
      b.addEventListener('click', () => { if (!demo.on) pickMessage(s); });
      li.appendChild(b);
      list.appendChild(li);
    }
  }
  function openMessages() {
    S.awaiting = null;
    renderMessages();
    $('msgSheet').hidden = false;
    $('msgSheet').querySelector('.pop-card').scrollTop = 0;
    if (S.pickSaid) return;
    S.pickSaid = true;
    return speak(t().pickMsg);
  }
  function closeMessages() { $('msgSheet').hidden = true; }
  function pickMessage(s) {
    closeMessages();
    stopAll();
    setHeard('');
    S.sampleIdx = SAMPLES.sms.indexOf(s) + 1; // "next SMS" carries on from here
    return checkSms(s.text, { demo: true });
  }
  async function readCopied() {
    let text = '';
    try { text = String((await navigator.clipboard.readText()) || '').trim(); } catch { text = ''; }
    if (!text) return speak(t().copyFirst);
    closeMessages();
    stopAll();
    setHeard('');
    return checkSms(text.slice(0, 2000));
  }

  // ---------- Reminders ("what to do, by when") ----------
  function today0() { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }
  // Messages give a day and month; the year is the next one that makes sense.
  function dueDate(date) {
    const now = today0();
    let d = new Date(now.getFullYear(), date.month - 1, date.day);
    if (d < new Date(now.getTime() - 60 * DAY)) d = new Date(now.getFullYear() + 1, date.month - 1, date.day);
    return d;
  }
  const daysUntil = (d) => Math.round((d - today0()) / DAY);
  const dayKey = (d) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
  const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const dm = (d) => ({ day: d.getDate(), month: d.getMonth() + 1 });
  function relDay(n) {
    const u = t().ui;
    return n === 0 ? u.today : n === 1 ? u.tomorrow : n === -1 ? u.yesterday : n > 1 ? u.inDays(n) : u.daysAgo(-n);
  }
  const ICONS = { electricity: '⚡', bill: '🧾', gas: '🔥', recharge: '📱', pension: '🏦', appointment: '🩺', bank: '🏦', government: '🏛', other: '🗓' };

  // The spoken "what to do" for a reminder, rebuilt in today's language from the stored facts.
  function reminderTodo(r) {
    const facts = { kind: r.kind, event: r.event, amount: r.amount, date: dm(fromKey(r.due)), time: r.time || null, hasLink: false };
    return A.sms({ risk: 'low', signals: [], facts }, t(), fmt(), null).todo;
  }
  function saveReminders() { if (!demo.on) store.set('reminders', S.reminders); }

  function remindMe() {
    S.awaiting = null;
    const c = S.current;
    if (!c || c.mode !== 'sms' || !c.analysis.facts.date) return followUp([t().noRemindDate]);
    if (c.analysis.risk === 'high') return speak(t().noRemindScam);
    const f = c.analysis.facts;
    const due = dueDate(f.date);
    if (daysUntil(due) < 0) return followUp([t().datePassed]);
    const on = new Date(Math.max(due.getTime() - DAY, today0().getTime()));
    const item = { id: Date.now(), kind: f.kind, event: f.event, amount: f.amount || null, time: f.time || null, due: dayKey(due) };
    S.reminders = S.reminders.filter((r) => !(r.due === item.due && r.kind === item.kind)).concat(item);
    saveReminders();
    const when = I.formatDate(dm(on), S.lang);
    toast('⏰ ' + t().ui.reminderSet + ': ' + when);
    return followUp([t().reminderSet(when)]);
  }

  function renderUpcoming() {
    S.reminders = S.reminders.filter((r) => daysUntil(fromKey(r.due)) >= -3); // drop old ones
    const list = $('upcomingList');
    list.textContent = '';
    const items = S.reminders.slice().sort((a, b) => a.due.localeCompare(b.due));
    $('upcoming').hidden = !items.length;
    for (const r of items) {
      const d = fromKey(r.due), n = daysUntil(d);
      const title = t().titles[r.kind] || t().titles.other;
      const li = document.createElement('li');
      li.className = 'up' + (n <= 1 ? ' soon' : '');
      const ico = document.createElement('span');
      ico.className = 'up-ico';
      ico.setAttribute('aria-hidden', 'true');
      ico.textContent = ICONS[r.kind] || ICONS.other;
      const body = document.createElement('div');
      body.className = 'up-body';
      const strong = document.createElement('strong');
      strong.textContent = title;
      const meta = document.createElement('span');
      meta.textContent = [r.amount ? '₹' + money(r.amount) : null, I.formatDate(dm(d), S.lang)].filter(Boolean).join(' · ') + ' · ';
      const rel = document.createElement('b');
      rel.className = 'up-when';
      rel.textContent = relDay(n);
      meta.appendChild(rel);
      body.append(strong, meta);
      const round = (icon, label, fn) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'round'; b.textContent = icon; b.setAttribute('aria-label', label + ': ' + title);
        b.addEventListener('click', fn);
        return b;
      };
      li.append(ico, body,
        round('🔊', t().ui.hear, () => { stopAll(); speak(t().reminderDue(title, reminderTodo(r))); }),
        round('✓', t().ui.done, () => { S.reminders = S.reminders.filter((x) => x.id !== r.id); saveReminders(); renderUpcoming(); }));
      list.appendChild(li);
    }
  }

  // On the first tap of the day, anything due today or tomorrow is said out loud first.
  async function announceDue() {
    if (S.announced || demo.on) return;
    S.announced = true;
    const due = S.reminders.filter((r) => { const n = daysUntil(fromKey(r.due)); return n >= 0 && n <= 1; });
    if (!due.length) return;
    await speak(due.map((r) => t().reminderDue(t().titles[r.kind] || t().titles.other, reminderTodo(r))));
  }

  // ---------- Phase 2: phone calls ----------
  function askCallStory() { return sayThenListen(t().askCallStory, 'callStory', 15000); }

  async function startCall(story) {
    const g = ++S.gen;
    S.call = { story, answers: {}, asked: 0 };
    S.current = null;
    showAnswer(null, { mode: 'call', text: story });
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
    const ans = A.call(a, t(), fields);
    S.current = { mode: 'call', text: S.call.story, analysis: a, fields, ans, lines: ans.lines };
    showAnswer(ans, { mode: 'call', text: S.call.story });
    if (ans.tone === 'scam') return sayThenListen(cardParts(ans).concat(t().scamOffer), 'scamChoice');
    return followUp(cardParts(ans), ans);
  }

  // ---------- Both phases: follow-ups, calls for help, family ----------
  function followUp(items, ans) {
    const extra = [];
    if (ans && ans.remind) extra.push(t().remindHint);
    if (!S.hintGiven) { extra.push(t().followHint); S.hintGiven = true; }
    return sayThenListen([].concat(items, extra), 'followup');
  }

  function askConfirm(target) {
    if (target === 'family' && !settings.familyNumber) { S.awaiting = null; return speak(t().noFamily); }
    S.confirm = target;
    S.confirmRetried = false;
    const line = target === '1930' ? t().confirm1930 : t().confirmFamily(familyName());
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
    return sayThenListen(target === '1930' ? t().confirm1930 : t().confirmFamily(familyName()), 'confirm');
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
    const spelled = amt && S.current.ans.tone !== 'scam' ? String(Math.round(amt)).split('').join(' ') + '.' : null;
    const items = cardParts(S.current.ans).concat(spelled ? [spelled] : []);
    if (S.current.ans.tone === 'scam') return sayThenListen(items.concat(t().scamOffer), 'scamChoice');
    return sayThenListen(items, 'followup');
  }

  function answerAmount() {
    const amt = S.current && S.current.analysis.facts && S.current.analysis.facts.amount;
    if (!amt) return followUp([t().noAmount]);
    return followUp([t().amountIs(amt), String(Math.round(amt)).split('').join(' ') + '.']);
  }

  // "Is it safe?", "Why?", "By when?", "What should I do?": one part of the answer again,
  // with its card lit up.
  function askPart(part) {
    const c = S.current;
    if (!c || !c.ans) return speak(t().notUnderstood);
    const el = { what: $('partWhat'), todo: $('partTodo'), safe: $('partSafe') }[part];
    const items = [{ text: c.ans[part], el }];
    const f = c.analysis && c.analysis.facts;
    if (part === 'todo' && c.mode === 'sms' && c.ans.remind && f && f.date) items.push(t().thatIs(relDay(daysUntil(dueDate(f.date)))));
    if (c.ans.tone === 'scam') return sayThenListen(items.concat(t().scamOffer), 'scamChoice');
    return sayThenListen(items, 'followup');
  }

  // ---------- The one place every utterance goes ----------
  async function handle(text) {
    setHeard(text);
    S.lang = I.detectLang(text, settings.lang);
    applyLabels();
    const low = ' ' + I.clean(text).trim() + ' ';
    const awaiting = S.awaiting;
    const isStory = R.looksLikeCallStory(text);

    if (W.stop.test(low)) { S.awaiting = null; S.call = null; return speak(t().ok); }
    if (awaiting === 'callStory') { S.awaiting = null; return startCall(text); }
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
    // "A call worried me" / "phone aaya tha": ask what was said before judging anything.
    if (W.callAbout.test(low) && text.trim().split(/\s+/).length <= 6 && R.analyzeCall(text).risk !== 'high') return askCallStory();
    if (isStory) return startCall(text);
    if (W.remind.test(low)) return remindMe();
    if (W.amount.test(low) && S.current) return answerAmount();
    if (W.where.test(low) && S.current) return followUp([t().wherePay]);
    if ((W.safe.test(low) || W.why.test(low)) && S.current) return askPart('safe');
    if ((W.when.test(low) || W.todo.test(low)) && S.current) return askPart('todo');
    if (W.family.test(low)) return askConfirm('family');
    if (W.sms.test(low) || W.next.test(low)) return readSms();
    if (W.callAbout.test(low)) return askCallStory();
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
    if (!interrupted && !context) await announceDue();
    if (S.pendingShared && !context) { setHeard(''); return readSms(); }
    if (!getSR()) return speak(t().noMic);
    S.awaiting = context;
    const g = ++S.gen;
    const heard = await listen(8000);
    if (g !== S.gen) return;
    if (!heard) return interrupted ? undefined : speak(t().didntHear);
    return handle(heard);
  }

  async function tilePressed(which) {
    if (demo.on) return;
    stopAll();
    S.lang = settings.lang;
    applyLabels();
    setHeard('');
    await announceDue();
    if (which === 'sms') return S.pendingShared ? readSms() : openMessages();
    return askCallStory();
  }

  function helpPressed() {
    if (demo.on) stopDemo();
    stopAll();
    $('helpSheet').hidden = false;
    applySettings();
    speak(t().scamOffer);
  }

  // ---------- Self-running demo ----------
  // A short scripted session for judges and the demo video. It taps the same buttons a
  // person would (a ring shows where), and a second voice speaks the person's lines, which
  // reach the app through a stand-in recogniser, so the real flow runs end to end.
  // Nothing is dialled or sent, and saved settings and reminders are not changed.
  const DEMO_STEPS = {
    en: [
      { tap: 'tileSms' }, { tap: 'msg:bill-real' }, { say: 'Remind me.' }, { tap: 'ask:where' },
      { tap: 'backHome', wait: 1600 }, { tap: 'tileSms', wait: 500 }, { tap: 'msg:pension-credit' },
      { say: 'Next SMS.' }, { say: 'Send it to my son.' }, { tap: 'backHome', wait: 400 }, { tap: 'tileCall' },
      { say: 'He said he is from my bank, and asked for the OTP on my phone.' },
    ],
    hi: [
      { tap: 'tileSms' }, { tap: 'msg:bill-real' }, { say: 'याद दिलाना।' }, { tap: 'ask:where' },
      { tap: 'backHome', wait: 1600 }, { tap: 'tileSms', wait: 500 }, { tap: 'msg:pension-credit' },
      { say: 'अगला एसएमएस।' }, { say: 'बेटे को भेजो।' }, { tap: 'backHome', wait: 400 }, { tap: 'tileCall' },
      { say: 'उसने कहा बैंक से हूँ, और मेरे फ़ोन पर आया OTP माँगा।' },
    ],
  };
  const demo = { on: false, steps: [], saved: null };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function userVoice() {
    const appVoice = pickVoice(t().speech);
    const base = t().speech.toLowerCase().split('-')[0];
    return voices.find((v) => v !== appVoice && v.lang.toLowerCase().replace('_', '-').startsWith(base)) || null;
  }

  // The person's line: shown on screen and spoken in a second voice.
  function sayAsUser(text) {
    setHeard(text);
    return speakOne(text, 0.92, 'user');
  }

  // The stand-in recogniser "hears" the next line of the script, if the script is at one.
  class DemoRecognizer {
    start() {
      const next = demo.steps[0];
      const text = next && next.say ? next.say : null;
      if (text) demo.steps.shift();
      setTimeout(async () => {
        if (text && demo.on && !this.aborted) {
          await sayAsUser(text);
          if (!this.aborted && this.onresult) this.onresult({ results: [[{ transcript: text }]] });
        }
        if (this.onend) this.onend();
      }, text ? 500 : 150);
    }
    stop() {}
    abort() { this.aborted = true; }
  }

  // What each scripted tap presses.
  function tapTarget(name) {
    const [kind, id] = name.split(':');
    if (kind === 'msg') return document.querySelector(`#msgList [data-msg="${id}"]`);
    if (kind === 'ask') return document.querySelector(`#chips [data-ask="${id}"]`);
    return $(name);
  }
  function tapAction(name) {
    const [kind, id] = name.split(':');
    if (kind === 'msg') return pickMessage(SAMPLES.sms.find((s) => s.id === id));
    if (kind === 'ask') return CHIPS.has(id) ? CHIPS.get(id)() : undefined;
    if (name === 'tileSms') { setHeard(''); return openMessages(); }
    if (name === 'tileCall') { setHeard(''); return askCallStory(); }
    if (name === 'backHome') { stopAll(); setCaption(''); setHeard(''); return showHome(); }
  }
  async function demoTap(name) {
    const el = tapTarget(name);
    if (!el) return;
    try { el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch { /* old browser */ }
    await sleep(350);
    if (!demo.on) return;
    const r = el.getBoundingClientRect();
    const mark = document.createElement('span');
    mark.className = 'tapmark';
    mark.style.left = (r.left + r.width / 2) + 'px';
    mark.style.top = (r.top + r.height / 2) + 'px';
    document.body.appendChild(mark);
    el.classList.add('pressed');
    const label = el.dataset.label || (el.querySelector('.tile-label, .msg-body b, #backLabel') || el).textContent.replace(/\s+/g, ' ').trim();
    if (window.__onDemoTap) window.__onDemoTap(name, label); // the demo video captions each tap
    await sleep(450);
    el.classList.remove('pressed');
    setTimeout(() => mark.remove(), 600);
    if (demo.on) await tapAction(name);
  }

  async function playDemo() {
    if (demo.on) return stopDemo();
    stopAll();
    $('helpSheet').hidden = true;
    $('welcome').hidden = true;
    closeMessages();
    store.set('welcomed', true);
    const lang = settings.lang === 'hi' ? 'hi' : 'en';
    S.lang = lang;
    demo.on = true;
    demo.steps = (window.__demoSteps || DEMO_STEPS[lang]).map((s) => ({ ...s })); // the demo video can play a shorter script
    demo.saved = {
      familyName: settings.familyName, familyNumber: settings.familyNumber, demoMode: settings.demo, sampleIdx: S.sampleIdx,
      hintGiven: S.hintGiven, pickSaid: S.pickSaid, pending: S.pendingShared, reminders: S.reminders.slice(),
    };
    if (!settings.familyNumber) { settings.familyName = t().demoFamily; settings.familyNumber = 'demo'; }
    settings.demo = true;
    S.sampleIdx = 0; S.hintGiven = true; S.pickSaid = false; S.pendingShared = null; S.current = null;
    S.reminders = []; // the demo shows only its own reminder, and never saves it
    showPending(false);
    setHeard('');
    applySettings();
    showHome();
    document.body.classList.add('demo-on');
    $('demoBtn').textContent = '■ Stop demo';
    if (await speak(t().demoIntro)) {
      while (demo.on && demo.steps.length) {
        const step = demo.steps[0];
        if (step.say) {
          await micPressed();
          if (demo.steps[0] === step) demo.steps.shift(); // not heard: skip it rather than wait forever
        } else {
          demo.steps.shift();
          await demoTap(step.tap);
          if (step.wait) await sleep(step.wait);
        }
        await sleep(350);
      }
      if (demo.on) {
        closeMessages();
        showHome(); // the reminder set during the demo shows under "Coming up"
        setHeard('');
        await speak(t().demoEnd);
      }
    }
    endDemo();
  }

  function stopDemo() {
    demo.on = false;
    stopAll();
    closeMessages();
    endDemo();
  }

  function endDemo() {
    demo.on = false;
    demo.steps = [];
    document.querySelectorAll('.tapmark').forEach((m) => m.remove());
    const s = demo.saved;
    if (!s) return;
    demo.saved = null;
    settings.familyName = s.familyName; settings.familyNumber = s.familyNumber; settings.demo = s.demoMode;
    S.sampleIdx = s.sampleIdx; S.hintGiven = s.hintGiven; S.pickSaid = s.pickSaid; S.pendingShared = s.pending; S.reminders = s.reminders;
    showPending(!!s.pending);
    document.body.classList.remove('demo-on');
    $('demoBtn').textContent = '▶ Demo';
    applySettings();
    if (!$('home').hidden) renderUpcoming();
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
      $('setCode').value = settings.accessCode;
      $('setAi').checked = settings.aiSummary;
      dlg.showModal();
    });
    dlg.addEventListener('close', () => {
      settings.lang = $('setLang').value;
      settings.familyName = $('setFamName').value.trim();
      settings.familyNumber = $('setFamNum').value.trim();
      settings.captions = $('setCaptions').checked;
      settings.demo = $('setDemo').checked;
      settings.accessCode = $('setCode').value.trim();
      settings.aiSummary = $('setAi').checked;
      store.set('settings', settings);
      S.lang = settings.lang;
      applyPaid();
      applySettings();
      if (!$('home').hidden) renderUpcoming();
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
    const groups = [
      ['Everyday messages', SAMPLES.sms.filter((s) => s.group !== 'scam')],
      ['Scam messages', SAMPLES.sms.filter((s) => s.group === 'scam')],
      ['Phone calls (said out loud)', SAMPLES.calls],
    ];
    for (const [name, items] of groups) {
      const h = document.createElement('h4');
      h.textContent = name;
      h.style.flexBasis = '100%';
      list.appendChild(h);
      for (const s of items) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = s.label;
        b.addEventListener('click', () => {
          dlg.close();
          S.lang = settings.lang;
          if (SAMPLES.calls.includes(s)) { setHeard(s.text); startCall(s.text); } else { setHeard(''); checkSms(s.text, { demo: true }); }
        });
        list.appendChild(b);
      }
    }
  }

  async function init() {
    applySettings();
    initSettingsDialog();
    showHome();
    $('mic').addEventListener('click', () => (demo.on ? stopDemo() : micPressed()));
    $('help').addEventListener('click', helpPressed);
    $('tileSms').addEventListener('click', () => tilePressed('sms'));
    $('tileCall').addEventListener('click', () => tilePressed('call'));
    $('demoBtn').addEventListener('click', playDemo);
    $('closeHelp').addEventListener('click', () => { $('helpSheet').hidden = true; stopAll(); });
    $('callFamily').addEventListener('click', (e) => { if (!settings.familyNumber) { e.preventDefault(); speak(t().noFamily); } });
    $('backHome').addEventListener('click', () => { if (demo.on) return; stopAll(); setCaption(''); setHeard(''); showHome(); });
    $('readCopied').addEventListener('click', () => { if (!demo.on) readCopied(); });
    const dismissMessages = () => { if (demo.on) return; closeMessages(); stopAll(); };
    $('closeMsgs').addEventListener('click', dismissMessages);
    $('msgSheet').addEventListener('click', (e) => { if (e.target === $('msgSheet')) dismissMessages(); });
    const closeWelcome = () => { store.set('welcomed', true); $('welcome').hidden = true; };
    $('welcomeDemo').addEventListener('click', () => { closeWelcome(); playDemo(); });
    $('welcomeTry').addEventListener('click', closeWelcome);

    // An SMS shared from the phone's share menu arrives as ?text=...
    const p = new URLSearchParams(location.search);
    const shared = [p.get('title'), p.get('text'), p.get('url')].filter(Boolean).join(' ').trim();
    if (shared) {
      S.pendingShared = shared.slice(0, 2000);
      showPending(true);
      history.replaceState(null, '', location.pathname);
    } else if (!store.get('welcomed', false)) {
      $('welcome').hidden = false; // first visit: how to try it
    }

    try {
      const cfg = await (await fetch('api/config')).json();
      S.cfg = cfg;
      applyPaid();
      $('paidBox').hidden = !cfg.needsCode;
      $('status').textContent = (getSR() ? 'Voice input: ready. ' : 'Voice input: not supported in this browser (use Chrome). ') +
        (cfg.voice ? 'ElevenLabs voices: on with the access code. ' : 'ElevenLabs voices: key not set, using the phone\'s voice. ') +
        (cfg.llm ? `AI summaries: available (${cfg.model}), off unless ticked above.` : 'AI summaries: key not set, using fixed rules only.');
    } catch {
      $('status').textContent = 'Server not reachable: fixed rules only.';
    }
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  // For automated checks and the demo video.
  window.PKB = { handle, checkSms, startCall, playDemo, stopDemo, showHome, openMessages, askPart, state: S, settings, demo };
  init();
})();
