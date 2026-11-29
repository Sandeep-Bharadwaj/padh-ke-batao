const test = require('node:test');
const assert = require('node:assert/strict');
const { detectLang, T, WORDS, clean } = require('../public/i18n.js').PKB_I18N;

test('English is the default when nothing gives the language away', () => {
  assert.equal(detectLang('1930'), 'en');
});

test('nukta spellings match either way (फ़ोन or फोन, पढ़ो or पढो)', () => {
  assert.ok(WORDS.sms.test(clean(' एसएमएस पढ़ो ')));
  assert.ok(WORDS.sms.test(clean(' पढो ')));
  assert.equal(clean('फ़ोन'), clean('फोन'));
  assert.ok(WORDS.family.test(clean(' বেটে ')) === false && WORDS.family.test(clean(' बेटे को भेजो ')));
});

test('reply language follows the script of what was said', () => {
  assert.equal(detectLang('एसएमएस पढ़ो', 'en'), 'hi');
  assert.equal(detectLang('இந்த SMS படி', 'hi'), 'ta');
  assert.equal(detectLang('এই SMS পড়ো', 'hi'), 'bn');
});

test('romanised Hindi gets a Hindi reply, plain English gets English', () => {
  for (const s of ['SMS padho', 'kitna paisa hai', 'beta ko bhejo', 'phir se bolo', 'na', 'ruko']) {
    assert.equal(detectLang(s, 'en'), 'hi', s);
  }
  for (const s of ['read the SMS', 'how much is it', 'send it to my son', 'repeat', 'yes', 'stop']) {
    assert.equal(detectLang(s, 'hi'), 'en', s);
  }
});

test('every language has every spoken line', () => {
  const keys = Object.keys(T.hi).sort();
  for (const lang of Object.keys(T)) {
    assert.deepEqual(Object.keys(T[lang]).sort(), keys, lang);
    assert.deepEqual(Object.keys(T[lang].reasons).sort(), Object.keys(T.hi.reasons).sort(), lang + ' reasons');
  }
});

test('command words', () => {
  assert.ok(WORDS.yes.test(' haan '));
  assert.ok(WORDS.no.test(' nahi '));
  assert.ok(WORDS.helpline.test(' 1930 ko phone karo '));
  assert.ok(WORDS.family.test(' beta ko bhejo ') && WORDS.send.test(' beta ko bhejo '));
});
