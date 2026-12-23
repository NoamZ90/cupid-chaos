import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/engine.js';
import { cleanQuestion } from '../src/bank.js';
import { MEMBERS, ROUNDS, QUESTIONS } from '../src/seed.js';

const O = n => Array.from({ length: n }, (_, i) => ({ text: 'ת' + i }));
const Q = (id, o = {}) => ({ id, type: 'trivia', round: 'r1', text: id, options: O(4), correct: 1, memberId: null, time: 20, points: 500, mult: 1, enabled: true, explain: '', hint: '', ...o });
function game(questions, names = ['א', 'ב', 'ג'], fams = ['m1', 'm1', 'm2']) {
  const s = G.createRoom({ code: '1234', hostKey: 'h', communeKey: 'c', now: 0, bank: { members: MEMBERS, rounds: ROUNDS, questions } });
  s.settings.autoClose = false; s.settings.howto = false;
  const ids = names.map((name, i) => G.join(s, { name, avatar: i, family: fams[i] || 'm6' }, { id: 'p' + i, token: 't' + i }, i).player.id);
  let now = 1000;
  const g = { s, ids, get now() { return now; }, wait: ms => { now += ms; G.tick(s, now); },
    next: () => G.hostAction(s, { t: 'next', key: G.stageKey(s) }, now), host: m => G.hostAction(s, m, now),
    act: (i, m) => G.playerAction(s, 'p' + i, m, now), P: i => s.players['p' + i],
    toIntro() { while (s.phase !== 'intro') g.next(); }, open() { g.toIntro(); g.next(); now += G.REVEAL_MS; },
    finish() { if (s.phase === 'question') g.next(); g.next(); g.wait(G.SUSPENSE_MS); assert.equal(s.phase, 'reveal'); },
    play(ans) { g.open(); ans.forEach((a, i) => a != null && g.act(i, { t: 'answer', i: a })); g.finish(); } };
  return g;
}
const many = (n, o) => Array.from({ length: n }, (_, i) => Q('q' + i, o));

test('ניקוד אישי: בסיס, מהירות, טעות', () => {
  const g = game(many(2)); g.open();
  g.act(0, { t: 'answer', i: 1 }); g.wait(10000); g.act(1, { t: 'answer', i: 1 }); g.act(2, { t: 'answer', i: 0 }); g.finish();
  assert.deepEqual([0, 1, 2].map(i => g.P(i).score), [1000, 750, 0]); // 0 ו-1 מאותה משפחה, ניקוד נפרד
});
test('תשובה אחת בלבד, ורק בזמן הנכון', () => {
  const g = game(many(1)); g.toIntro(); g.next();
  assert.throws(() => g.act(0, { t: 'answer', i: 1 }), /נחשפת/);
  g.wait(G.REVEAL_MS); g.act(0, { t: 'answer', i: 0 });
  assert.throws(() => g.act(0, { t: 'answer', i: 1 }), /כבר ענית/);
  g.wait(20000); assert.equal(g.s.phase, 'votes');
  assert.throws(() => g.act(1, { t: 'answer', i: 1 }), /נסגרה/);
});
test('בונוסי רצף ניתנים פעם אחת בכל אבן דרך', () => {
  const g = game(many(11)); let sum = 0;
  for (let i = 1; i <= 11; i++) { g.play([1]); sum += 1000 + ({ 3: 150, 5: 300, 10: 500 }[i] || 0); assert.equal(g.P(0).score, sum); }
});
test('רצף נשבר בטעות', () => {
  const g = game(many(4)); g.play([1, 1]); g.play([1, 1]); g.play([0, 1]);
  assert.equal(g.P(0).streak, 0); assert.equal(g.P(0).last.broke, true); assert.equal(g.P(1).streak, 3);
  assert.deepEqual(Object.keys(g.P(0).cards), ['double', 'steal']); assert.throws(() => g.act(0, { t: 'card', card: 'shield' }), /לא מוכר/);
});
test('כפול או כלום: רק לפני החשיפה, שלוש פעמים, מוכפל', () => {
  const g = game(many(5)); g.toIntro(); g.act(0, { t: 'card', card: 'double' }); g.next();
  assert.throws(() => g.act(1, { t: 'card', card: 'double' }), /לפני/);
  g.wait(G.REVEAL_MS); g.act(0, { t: 'answer', i: 1 }); g.finish(); assert.equal(g.P(0).score, 2000);
  g.play([1]); assert.equal(g.P(0).score, 3000);
  g.act(0, { t: 'card', card: 'double' }); assert.throws(() => g.act(0, { t: 'card', card: 'double' }), /דרוך/); g.play([0]); assert.equal(g.P(0).score, 3000);
  g.act(0, { t: 'card', card: 'double' }); g.play([0]); assert.equal(g.P(0).cards.double, 0); assert.throws(() => g.act(0, { t: 'card', card: 'double' }), /ניצלת/);
});
test('זהב מכפיל, וקלף מכפיל אותו שוב', () => {
  const g = game([Q('a', { type: 'gold' })]); g.toIntro(); g.act(0, { t: 'card', card: 'double' }); g.play([1, 1]);
  assert.deepEqual([g.P(0).score, g.P(1).score], [4000, 2000]);
});
test('גניבה: 200 מהמוביל, לא מהמקום הראשון, לא מתחת לאפס', () => {
  const g = game(many(2)); assert.throws(() => g.act(0, { t: 'card', card: 'steal' }));
  g.play([1]); assert.throws(() => g.act(0, { t: 'card', card: 'steal' }), /מהמקום הראשון/);
  g.act(1, { t: 'card', card: 'steal' }); assert.deepEqual([g.P(0).score, g.P(1).score], [800, 200]);
  assert.throws(() => g.act(1, { t: 'card', card: 'steal' }), /כבר גנבת/);
  g.host({ t: 'adjust', pid: 'p0', n: -700 }); g.host({ t: 'adjust', pid: 'p1', n: -200 });
  g.act(2, { t: 'card', card: 'steal' }); assert.deepEqual([g.P(0).score, g.P(2).score], [0, 100]);
});
test('הימור: תוספת, הפסד, ואי אפשר יותר ממה שיש', () => {
  const g = game([Q('a'), Q('b', { type: 'bet' })]); g.play([1, 1]); g.host({ t: 'adjust', pid: 'p1', n: -700 }); g.toIntro();
  g.act(0, { t: 'bet', n: 500 }); assert.throws(() => g.act(1, { t: 'bet', n: 500 }), /מספיק/); g.act(1, { t: 'bet', n: 250 });
  assert.throws(() => g.act(2, { t: 'bet', n: 100 }), /מספיק/); assert.throws(() => g.act(0, { t: 'bet', n: 333 }));
  g.play([1, 0]); assert.equal(g.P(0).score, 2500); assert.equal(g.P(1).score, 50);
});
test('שאלת רוב: כולל תיקו, ובלי הצבעות אין ניקוד', () => {
  const m = { type: 'majority', correct: null };
  const g = game([Q('a', m), Q('b', m), Q('c', m)], ['א', 'ב', 'ג', 'ד']);
  g.play([2, 2, 3, null]); assert.deepEqual([0, 1, 2, 3].map(i => g.P(i).score), [1000, 1000, 0, 0]);
  g.play([0, 0, 1, 1]); assert.deepEqual(g.s.cur.correct, [0, 1]); assert.equal(g.P(3).score, 1000);
  g.play([]); assert.equal(g.P(0).streak, 2);
});
test('גרעינר מאומץ: בונוס רק למשפחה שלו, וסיכום בסוף הסבב', () => {
  const g = game([Q('a', { type: 'adopted', round: 'r4', memberId: 'm1' }), Q('b', { round: 'r5' })]);
  g.play([1, 0, 1]); assert.deepEqual([g.P(0).score, g.P(2).score], [1250, 1000]);
  g.next(); g.next(); assert.equal(g.s.phase, 'summary'); assert.equal(g.s.summary[0].name, 'א'); g.next(); assert.equal(g.s.phase, 'round');
});
test('הגרעינר נגד המשפחה: אין חשיפה בלי תשובה, ובונוס למי שניחש', () => {
  const g = game([Q('a', { type: 'live', memberId: 'm6', correct: null })]); g.open(); g.act(0, { t: 'answer', i: 3 }); g.act(1, { t: 'answer', i: 2 });
  assert.throws(() => G.communeAnswer(g.s, 'm2', 3, g.now)); g.next(); assert.throws(() => g.next(), /עוד לא ענה/);
  G.communeAnswer(g.s, 'm6', 3, g.now); assert.throws(() => G.communeAnswer(g.s, 'm6', 1, g.now), /כבר/);
  g.next(); g.wait(3000); assert.equal(g.P(0).score, 1500); assert.equal(g.P(1).score, 0);
});
test('הסבר פתיחה: מתקדם לבד, אפשר לדלג, ולא נספר כשאלה', () => {
  const g = game(many(1)); g.s.settings.howto = true; g.next(); assert.equal(g.s.phase, 'howto'); const old = G.stageKey(g.s);
  assert.throws(() => g.act(0, { t: 'card', card: 'double' })); assert.throws(() => g.host({ t: 'insert', qid: 'q0' }));
  g.wait(G.HOWTO_MS[0]); assert.equal(g.s.step, 1); g.host({ t: 'next', key: old }); assert.equal(g.s.phase, 'round'); assert.equal(g.s.step, 0);
  g.host({ t: 'reset' }); g.next(); for (const ms of G.HOWTO_MS) g.wait(ms); assert.equal(g.s.phase, 'round'); g.play([1]); assert.equal(g.s.asked, 1);
});
test('התשובה הנכונה לא דולפת לפני החשיפה', () => {
  const g = game([Q('a', { type: 'childhood', memberId: 'm1', explain: 'סוד-הסבר', hint: 'סוד-רמז' })]); g.toIntro();
  const look = () => { for (const [r, id] of [['player', 'p0'], ['screen'], ['commune', 'm6']]) { const v = G.view(g.s, r, id, g.now), t = JSON.stringify(v); assert.equal(v.q.correct, undefined); assert.equal(v.q.member, null); assert.ok(!t.includes('סוד-') && !v.host); } };
  look(); assert.equal(G.view(g.s, 'player', 'p0', 0).q.text, undefined);
  g.next(); look(); g.wait(G.REVEAL_MS); g.next(); look(); g.next(); look(); g.wait(G.SUSPENSE_MS); assert.deepEqual(G.view(g.s, 'player', 'p0', g.now).q.correct, [1]);
});
test('השהיה, דילוג, לחיצה כפולה והקפצת שאלה', () => {
  const g = game([...many(3), Q('x', { round: 'r7' })]); g.toIntro(); g.act(0, { t: 'card', card: 'double' }); const key = G.stageKey(g.s);
  g.host({ t: 'next', key }); g.host({ t: 'next', key }); assert.equal(g.s.phase, 'question');
  g.wait(G.REVEAL_MS + 4000); g.host({ t: 'pause' }); g.wait(99999); g.host({ t: 'resume' }); assert.equal(g.s.cur.endsAt - g.now, 16000);
  g.host({ t: 'skip' }); assert.equal(g.P(0).cards.double, 3); assert.equal(g.s.asked, 1);
  g.host({ t: 'insert', qid: 'x' }); g.play([1]); g.toIntro(); assert.equal(g.s.cur.qid, 'x'); g.host({ t: 'mod', kind: 'gold' }); g.play([1]); assert.equal(g.P(0).score, 3000);
});
test('אחרי סגירת ההצבעה התשובה נחשפת לבד, והטיימר מדויק', () => {
  const g = game(many(2)); g.open(); g.act(0, { t: 'answer', i: 1 }); const at = () => G.view(g.s, 'player', 'p0', g.now).q.revealAt;
  assert.equal(at(), g.s.cur.endsAt + 3000); g.next(); assert.equal(at(), g.now + 3000); g.wait(1500); assert.equal(g.s.phase, 'suspense'); assert.equal(at(), g.now + 1500); g.wait(1500); assert.equal(g.s.phase, 'reveal');
  g.next(); g.host({ t: 'settings', autoReveal: false }); g.open(); g.next(); g.wait(60000); assert.equal(g.s.phase, 'votes'); assert.equal(at(), null);
});
test('גרעינר משחק: לא מתחרה בשאלה על עצמו, ועונה בעצמו בשאלה חיה', () => {
  const g = game([Q('a', { type: 'who', memberId: 'm6' }), Q('b', { type: 'live', memberId: 'm6', correct: null }), Q('c')], ['א', 'ב']); g.s.settings.autoClose = true;
  const add = (id, o) => G.join(g.s, { name: id, avatar: 1, ...o }, { id, token: id }, 9), ans = i => G.playerAction(g.s, 'gg', { t: 'answer', i }, g.now);
  add('gg', { self: 'm6' }); assert.throws(() => add('g2', { self: 'm6' }), /כבר יש/); assert.throws(() => add('g3', {}), /לבחור/);
  g.open(); assert.equal(G.view(g.s, 'player', 'gg', g.now).me.subject, true); assert.throws(() => ans(1), /עליך/);
  g.act(0, { t: 'answer', i: 1 }); g.act(1, { t: 'answer', i: 1 }); assert.equal(g.s.phase, 'votes'); g.finish(); assert.equal(g.s.players.gg.score, 0); assert.equal(g.s.players.gg.last.subject, true);
  g.open(); g.act(0, { t: 'answer', i: 2 }); g.act(1, { t: 'answer', i: 0 }); assert.equal(g.s.phase, 'question'); ans(2); assert.equal(g.s.phase, 'votes'); g.finish(); assert.equal(g.P(0).last.ok, true); assert.equal(g.P(1).last.ok, false);
  g.open(); ans(1); g.finish(); assert.equal(g.s.players.gg.score, 1000);
});
test('חדר מגרסה ישנה עובר לשלושה קלפים', () => {
  const g = game(many(1)); g.P(0).cards = { double: 'armed', steal: 'used' }; G.migrate(g.s); assert.deepEqual(g.P(0).cards, { double: 2, steal: 3 }); assert.equal(g.P(0).armed, true); assert.equal(G.view(g.s, 'player', 'p0', 0).me.cards.double.state, 'armed');
});
test('סיום: טקס בשלבים, תארים לפי נתונים, ואיפוס', () => {
  const g = game([Q('a'), Q('b', { type: 'gold' })]); g.play([1, 0, 1]); g.play([1, 1, 0]); g.next(); g.next();
  assert.equal(g.s.phase, 'ceremony'); assert.deepEqual(G.view(g.s, 'screen', null, 0).podium, [null, null, null]); assert.equal(G.view(g.s, 'player', 'p0', 0).me.rank, null);
  g.next(); g.next(); g.next(); assert.equal(g.s.step, 3); g.wait(3000); assert.equal(g.s.step, 4); assert.equal(G.view(g.s, 'screen', null, 0).podium[0].name, 'א'); g.next();
  const t = g.s.titles.map(x => x.title); assert.ok(t.includes('אלוף שאלות הזהב')); assert.ok(!t.includes('אלוף ההימורים'));
  g.host({ t: 'reset' }); assert.equal(g.s.phase, 'lobby'); assert.equal(g.P(0).score, 0); assert.equal(g.P(0).cards.double, 3); g.toIntro();
});
test('שני שחקנים בלבד לא תוקעים את הטקס; מאגר הפתיחה תקין', () => {
  const g = game([Q('a')], ['א', 'ב']); g.play([1, 0]); g.next(); g.next(); g.next(); assert.equal(g.s.step, 2);
  assert.ok(QUESTIONS.length >= 8); assert.equal(new Set(QUESTIONS.map(q => q.id)).size, QUESTIONS.length); for (const q of QUESTIONS) assert.equal(cleanQuestion(q, { members: MEMBERS, rounds: ROUNDS }, q.id).problem, null);
});

test('גרעינרים: טבלה נפרדת שלא משפיעה על המשפחות', () => {
  const m = Q('m', { type: 'majority', correct: null }), g = game([...many(1), m], ['א', 'ב']); const s = g.s;
  MEMBERS.slice(0, 3).map(m => m.id).forEach((self, i) => G.join(s, { name: 'ג' + i, avatar: 1, self }, { id: 'p' + (i + 2), token: 'x' + i }, 9));
  g.open(); [2, 3, 4].forEach(i => g.act(i, { t: 'answer', i: i === 4 ? 0 : 1 })); g.wait(10000); g.act(0, { t: 'answer', i: 1 }); g.finish();
  assert.deepEqual(G.ranking(s).map(p => p.id), ['p0', 'p1']); assert.equal(g.P(0).rank, 1); assert.equal(g.P(2).rank, 1); assert.ok(g.P(2).score > g.P(0).score);
  g.next(); assert.deepEqual(G.view(s, 'screen', null, 0).ranks.map(r => r.id), ['p0', 'p1']);
  const fam = [g.P(0).score, g.P(1).score]; g.act(4, { t: 'card', card: 'steal' }); assert.equal(g.P(4).score, 200); assert.deepEqual([g.P(0).score, g.P(1).score], fam);
  assert.throws(() => g.act(3, { t: 'card', card: 'steal' }), /מהמקום הראשון/);
  g.open(); [2, 3, 4].forEach(i => g.act(i, { t: 'answer', i: 3 })); g.act(0, { t: 'answer', i: 2 }); g.finish();
  assert.deepEqual(s.cur.correct, [2]); assert.equal(g.P(2).last.ok, false); assert.equal(g.P(0).last.ok, true);
  g.host({ t: 'finish' }); assert.ok(s.titles.every(t => ['p0', 'p1'].includes(t.pid)));
  while (s.step < 4) s.step === 3 ? g.wait(3000) : g.next();
  assert.equal(G.view(s, 'screen', null, 0).podium[0].id, 'p0'); assert.equal(G.view(s, 'player', 'p2', 0).me.score, null);
  g.next(); assert.equal(G.view(s, 'screen', null, 0).crew, undefined); g.next(); assert.equal(s.step, 6);
  assert.equal(G.view(s, 'screen', null, 0).crew.length, 3); assert.equal(G.view(s, 'player', 'p2', 0).me.crew, true); assert.ok(G.view(s, 'player', 'p2', 0).me.rank); g.next(); assert.equal(s.step, 6);
});
test('חדר עם גרעינרים בלבד: טבלה אחת רגילה', () => {
  const g = game(many(1), []); MEMBERS.slice(0, 2).map(m => m.id).forEach((self, i) => G.join(g.s, { name: 'ג' + i, avatar: 1, self }, { id: 'p' + i, token: 'x' + i }, 9));
  g.play([1, 0]); assert.equal(G.ranking(g.s).length, 2); assert.equal(G.lastStep(g.s), 5);
});
