/*
 * Padh Ke Batao: the answer, always in three parts and always in the same order.
 *   1. What it is.            "This is a message in the name of the electricity board."
 *   2. What to do, by when.   "You need to pay 1,840 rupees by 5 December."
 *   3. Is it safe?            "This looks real. Still, ask your family before you pay anything."
 * Built from the fixed rules (rules.js) and the spoken lines (i18n.js). Runs in the browser
 * (window.PKB_ANSWER) and in Node tests.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PKB_ANSWER = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const rupees = (n) => '₹' + Number(n).toLocaleString('en-IN');

  // The optional AI can only make the answer more careful, never less.
  const aiWorried = (f) => !!(f && ((f.scam_signals && f.scam_signals.length) || f.confidence === 'low'));

  // Messages with a date the person must act by can become a reminder.
  const DATED = ['pay', 'life_certificate', 'appointment', 'expiry'];

  // a = analyzeSms(text); tt = the language's lines; fmt = { date(d), time(t) } in that language;
  // fields = the optional AI summary, or null.
  function sms(a, tt, fmt, fields) {
    const f = a.facts;
    const high = a.risk === 'high';
    const date = f.date ? fmt.date(f.date) : null;
    const time = f.time ? fmt.time(f.time) : null;
    const what = (fields && fields.summary_one_line) || tt.whatItIs(tt.kinds[f.kind] || tt.kinds.other);

    let todo = null, big = null, sub = null, bigTone = '';
    if (high) {
      // Never repeat a scammer's instructions: say what not to do.
      todo = f.hasLink ? tt.highTodo : tt.highTodoNoLink;
    } else {
      switch (f.event) {
        case 'otp': todo = tt.otpLine; big = tt.ui.dontShare; bigTone = 'warn'; break;
        case 'pay':
          todo = date ? tt.payBy(f.amount, date) : tt.mentionsAmount(f.amount);
          big = rupees(f.amount); sub = date ? tt.ui.by(date) : null; break;
        case 'paid': todo = tt.paidDone(f.amount); big = f.amount ? rupees(f.amount) : null; bigTone = 'ok'; break;
        case 'credited': todo = tt.credited(f.amount); big = '+ ' + rupees(f.amount); bigTone = 'ok'; break;
        case 'debited': todo = tt.debited(f.amount); big = '− ' + rupees(f.amount); break;
        case 'life_certificate': todo = tt.lifeCert(date); big = date ? tt.ui.by(date) : null; break;
        case 'appointment': todo = tt.appointmentAt(date, time); big = date; sub = time; break;
        case 'booked': todo = tt.gasBooked; big = f.amount ? rupees(f.amount) : null; break;
        case 'expiry': todo = tt.planEnds(date); big = date; break;
        default:
          if (fields && fields.action_needed) todo = fields.action_needed;
          else if (f.amount && date) { todo = tt.payBy(f.amount, date); big = rupees(f.amount); sub = tt.ui.by(date); }
          else if (f.amount) { todo = tt.mentionsAmount(f.amount); big = rupees(f.amount); }
          else todo = tt.noAction;
      }
    }

    let tone, safe;
    if (high) {
      tone = 'scam';
      safe = [tt.highSafe, tt.reasons[a.signals[0]]].filter(Boolean).join(' ');
    } else if (a.risk === 'low' && !aiWorried(fields)) {
      tone = 'real';
      safe = (f.event === 'pay' || (!f.event && f.amount)) ? tt.low : tt.lowNoPay;
    } else {
      tone = 'unsure';
      safe = tt.unknown;
    }

    const remind = !high && !!f.date && (DATED.includes(f.event) || (!f.event && !!f.amount));
    return { what, todo, safe, tone, big, sub, bigTone, remind, lines: [what, todo, safe] };
  }

  // a = analyzeCall(story, answers)
  function call(a, tt, fields) {
    const high = a.risk === 'high';
    const what = (fields && fields.summary_one_line) || tt.callWhat;
    const todo = high ? tt.callHangUp : tt.callTodoSafe;
    let tone, safe;
    if (high) { tone = 'scam'; safe = [tt.callHigh, tt.reasons[a.signals[0]]].filter(Boolean).join(' '); }
    else if (a.risk === 'low' && !aiWorried(fields)) { tone = 'real'; safe = tt.callLow; }
    else { tone = 'unsure'; safe = tt.unknown; }
    return { what, todo, safe, tone, big: null, sub: null, bigTone: '', remind: false, lines: [what, todo, safe] };
  }

  return { sms, call, aiWorried };
});
