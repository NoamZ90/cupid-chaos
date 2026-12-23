// מנוע המשחק: לוגיקה טהורה, בלי רשת ובלי שעון פנימי. השרת הוא היחיד שמריץ אותו.
import { TYPES, HOWTO_MS } from '../public/js/types.js';
export { TYPES, HOWTO_MS };
// רק בסוגים האלה מותר לגלות לפני הזמן על מי השאלה. באחרים זה עלול להסגיר את התשובה.
const SUBJECT_IS_PUBLIC = new Set(['truth', 'choice', 'adopted', 'live']);
export const REVEAL_MS = 2000, VOTES_MS = 1500, SUSPENSE_MS = 1500, STEAL = 200, FAMILY_BONUS = 250, LIVE_BONUS = 500;
export const BETS = [100, 250, 500];
const STREAKS = { 3: 150, 5: 300, 10: 500 };
const CARD_PHASES = {
  double: ['round', 'intro', 'reveal', 'board', 'summary'],
  steal: ['round', 'intro', 'reveal', 'board', 'summary'],
};
// ההסבר בתחילת המשחק: כמה זמן מוצג כל צעד. המסך הגדול והטלפונים מתקדמים יחד
export const CARD_USES = 3; // כמה פעמים אפשר להשתמש בכל קלף במשחק
export class GameError extends Error {}
const fail = m => { throw new GameError(m); };
const stats = () => ({ answered: 0, correct: 0, ms: 0, maxStreak: 0, bet: 0, betWins: 0, gold: 0, own: 0, surprise: 0, worst: 0, know: {} });

export function createRoom({ code, bank, hostKey, communeKey, now, rehearsal = false }) {
  const s = { code, hostKey, communeKey, created: now, rehearsal, players: {}, order: [], log: [], seq: 0,
    settings: { board: 'top5', autoClose: true, autoReveal: true, howto: true, locked: false } };
  loadBank(s, bank);
  resetGame(s);
  return s;
}
export function loadBank(s, bank) {
  s.members = bank.members;
  s.questions = Object.fromEntries(bank.questions.map(q => [q.id, q]));
  s.plan = bank.rounds.filter(r => r.enabled).map(r => ({
    id: r.id, name: r.name, desc: r.desc, qids: bank.questions.filter(q => q.round === r.id && q.enabled).map(q => q.id),
  }));
}
export function resetGame(s) {
  Object.assign(s, { phase: 'lobby', ri: -1, qi: -1, cur: null, asked: 0, step: 0, alerts: [], nextMod: {}, summary: null, titles: null, pausedAll: false });
  for (const p of Object.values(s.players)) Object.assign(p, freshPlayer());
}
const freshPlayer = () => ({ score: 0, streak: 0, rank: 0, delta: 0, last: null, st: stats(),
  cards: { double: CARD_USES, steal: CARD_USES }, armed: false, stoleAt: null });
// חדר שנפתח בגרסה קודמת, כשלכל קלף היה שימוש אחד
export function migrate(s) {
  for (const p of Object.values(s?.players || {})) if (typeof p.cards?.double !== 'number') {
    p.armed = p.cards?.double === 'armed'; p.stoleAt = null; p.cards = { double: CARD_USES - (p.armed ? 1 : 0), steal: CARD_USES };
  }
  if (s?.players) setRanks(s);
  return s;
}

// ---------- דירוג ----------
// הגרעינרים יודעים את התשובות, אז הם בטבלה נפרדת ולא משפיעים על הניקוד של המשפחות.
// אם אין בחדר אף משפחה (חזרה של הקומונה), כולם בטבלה אחת.
const hasFamilies = s => Object.values(s.players).some(p => !p.self);
export const inCrew = (s, p) => !!p.self && hasFamilies(s);
const sorted = (s, crew) => s.order.map(id => s.players[id]).filter(p => p && inCrew(s, p) === crew).sort((a, b) =>
  b.score - a.score || b.st.correct - a.st.correct || a.st.ms - b.st.ms || a.joined - b.joined);
export const ranking = s => sorted(s, false);
export const crewRanking = s => sorted(s, true);
const groupOf = (s, p) => sorted(s, inCrew(s, p));
const setRanks = s => [ranking(s), crewRanking(s)].forEach(list => list.forEach((p, i) => { p.rank = i + 1; }));
// הטקס מסתיים בתארים, ואם יש גרעינרים אז בטבלה שלהם
export const lastStep = s => (crewRanking(s).length ? 6 : 5);
const memberOfFamily = (s, p) => s.members.find(m => m.id === p.family);

// ---------- שחקנים ----------
export const takenSelves = s => Object.values(s.players).map(p => p.self).filter(Boolean);
// שחקן הוא או בן משפחה מאמצת (family), או גרעינר שמשחק בתור עצמו (self)
export function join(s, { name, avatar, family, self }, ids, now) {
  name = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 16);
  if (!name) fail('צריך לבחור שם');
  if (self) family = null; else self = null;
  if (!s.members.some(m => m.id === (self || family))) fail('צריך לבחור משפחה או גרעינר');
  const same = Object.values(s.players).find(p => p.name === name);
  if (same) return { taken: same };
  if (self && takenSelves(s).includes(self)) fail(`כבר יש מי שמשחק בתור ${s.members.find(m => m.id === self).name}`);
  if (s.settings.locked) fail('ההצטרפות לחדר נעולה. בקשו מהמנחה לפתוח');
  if (s.order.length >= 80) fail('החדר מלא');
  if (s.phase === 'ceremony') fail('המשחק כבר הסתיים');
  const p = { id: ids.id, token: ids.token, name, avatar: Math.max(0, Math.min(11, avatar | 0)), family, self, joined: now, online: true, ...freshPlayer() };
  s.players[p.id] = p; s.order.push(p.id);
  setRanks(s);
  return { player: p };
}
export function kick(s, pid) {
  delete s.players[pid]; s.order = s.order.filter(x => x !== pid);
  s.alerts = s.alerts.filter(a => a.pid !== pid);
  if (s.cur) for (const k of ['answers', 'bets', 'doubles']) delete s.cur[k][pid];
  setRanks(s);
}

// גרעינר לא מתחרה בשאלה על עצמו: הוא יודע את התשובה. בשאלה חיה הוא זה שעונה עליה.
export const isSubject = (s, p) => !!(p.self && s.cur && s.questions[s.cur.qid].memberId === p.self);

// ---------- מהלך המשחק ----------
const remainingRounds = s => s.plan.slice(s.ri + 1).findIndex(r => r.qids.length);
export const stageKey = s => [s.phase, s.ri, s.qi, s.step].join(':');

function toCeremony(s) {
  s.cur = null; s.alerts = []; s.phase = 'ceremony'; s.step = 0; s.stepAt = null; setRanks(s);
  s.titles = titles(s);
}
function enterIntro(s) {
  const r = s.plan[s.ri], q = s.questions[r.qids[s.qi]];
  s.asked++;
  s.cur = { qid: q.id, gold: q.type === 'gold' || !!s.nextMod.gold, bet: q.type === 'bet' || !!s.nextMod.bet,
    answers: {}, bets: {}, doubles: {}, live: null, scored: false, result: null };
  s.nextMod = {}; s.phase = 'intro';
  for (const p of Object.values(s.players)) p.last = null;
}
function nextQuestion(s) {
  const r = s.plan[s.ri];
  if (r && s.qi + 1 < r.qids.length) { s.qi++; return enterIntro(s); }
  if (r && !r.summed) {
    r.summed = true;
    const list = experts(s, r);
    if (list) { s.summary = list; s.cur = null; s.phase = 'summary'; return; }
  }
  const skip = remainingRounds(s);
  if (skip < 0) return toCeremony(s);
  s.ri += skip + 1; s.qi = -1; s.cur = null; s.phase = 'round';
}
function experts(s, r) {
  const mids = new Set(r.qids.map(id => s.questions[id]).filter(q => q.type === 'adopted' && q.memberId && q.done).map(q => q.memberId));
  if (!mids.size) return null;
  return s.members.filter(m => mids.has(m.id)).map(m => {
    const top = Object.values(s.players).filter(p => !inCrew(s, p) && p.st.know[m.id]?.c)
      .sort((a, b) => b.st.know[m.id].c - a.st.know[m.id].c || a.st.know[m.id].ms - b.st.know[m.id].ms)[0];
    return { memberId: m.id, pid: top?.id || null, name: top?.name || null, avatar: top?.avatar ?? null,
      c: top ? top.st.know[m.id].c : 0, of: r.qids.filter(id => s.questions[id].memberId === m.id && s.questions[id].done).length };
  });
}
function endHowto(s) { s.step = 0; s.stepAt = null; nextQuestion(s); }
function openQuestion(s, now) {
  const c = s.cur, q = s.questions[c.qid];
  c.total = q.time * 1000; c.opensAt = now + REVEAL_MS; c.endsAt = c.opensAt + c.total; c.left = null;
  for (const p of Object.values(s.players)) if (p.armed) { p.armed = false; c.doubles[p.id] = true; }
  s.phase = 'question';
}
export function closeQuestion(s, now) {
  if (s.phase !== 'question') return;
  const c = s.cur, q = s.questions[c.qid];
  c.left = null;
  // בשאלת הרוב נספרות רק המשפחות, כדי שהגרעינרים לא יקבעו מה התשובה הנכונה
  const counted = Object.entries(c.answers).filter(([pid]) => q.type !== 'majority' || !inCrew(s, s.players[pid])).map(([, a]) => a);
  c.counts = q.options.map((_, i) => counted.filter(a => a.i === i).length);
  s.phase = 'votes'; armReveal(s, now);
}
// אחרי סגירת ההצבעה החשיפה מגיעה לבד, אלא אם עוד מחכים לתשובת הגרעינר
function armReveal(s, now) {
  const c = s.cur;
  c.votesEnd = s.phase === 'votes' && s.settings.autoReveal && !(s.questions[c.qid].type === 'live' && c.live == null) ? now + VOTES_MS : null;
}
function startSuspense(s, now) {
  const c = s.cur, q = s.questions[c.qid];
  if (q.type === 'live' && c.live == null && !c.void) fail('הגרעינר עוד לא ענה. בחרו בשבילו תשובה או בטלו את השאלה');
  s.phase = 'suspense'; c.revealAt = now + SUSPENSE_MS;
}
export function correctSet(s) {
  const c = s.cur, q = s.questions[c.qid];
  if (c.void) return [];
  if (q.type === 'live') return c.live == null ? [] : [c.live];
  if (q.type === 'majority') { // תיקו: כל התשובות שהגיעו למקסימום נחשבות נכונות
    const max = Math.max(0, ...c.counts); return max ? c.counts.flatMap((n, i) => (n === max ? [i] : [])) : [];
  }
  return q.correct == null ? [] : [q.correct];
}
function score(s) {
  const c = s.cur, q = s.questions[c.qid];
  if (c.scored) return; // הגנה מפני ניקוד כפול
  c.scored = true; q.done = true;
  const right = c.correct = correctSet(s), before = {};
  setRanks(s);
  for (const p of Object.values(s.players)) before[p.id] = p.rank;
  const fam = Object.entries(c.answers).filter(([pid]) => !inCrew(s, s.players[pid])), n = fam.length, hits = fam.filter(([, a]) => right.includes(a.i)).length;
  const voided = c.void || (q.type === 'majority' && !right.length);
  for (const p of Object.values(s.players)) {
    const a = c.answers[p.id], bet = Math.min(c.bets[p.id] || 0, p.score), parts = [];
    if (isSubject(s, p)) { p.last = { ok: null, gained: 0, parts, subject: true }; if (c.doubles[p.id]) p.cards.double++; continue; }
    if (voided) { p.last = { ok: null, gained: 0, parts, voided: true }; if (c.doubles[p.id]) p.cards.double++; continue; }
    const ok = !!a && right.includes(a.i), start = p.score, old = p.streak;
    let broke = false;
    if (a) p.st.answered++;
    if (ok) {
      const base = q.points * q.mult, speed = Math.round(base * Math.max(0, 1 - a.ms / c.total));
      parts.push(['תשובה נכונה', base], ['מהירות', speed]);
      let sum = base + speed;
      if (q.type === 'adopted' && p.family === q.memberId) { parts.push(['הגרעינר שלך', FAMILY_BONUS]); sum += FAMILY_BONUS; }
      if (q.type === 'live') { parts.push(['ניחשת בול', LIVE_BONUS]); sum += LIVE_BONUS; }
      let k = 1;
      if (c.gold) { parts.push(['שאלת זהב', '×2']); k *= 2; }
      if (c.doubles[p.id]) { parts.push(['כפול או כלום', '×2']); k *= 2; }
      sum *= k;
      p.score += sum; p.streak++;
      if (STREAKS[p.streak]) { parts.push([`רצף ${p.streak}`, STREAKS[p.streak]]); p.score += STREAKS[p.streak]; }
      if (bet) { parts.push(['הימור', bet]); p.score += bet; p.st.bet += bet; p.st.betWins++; }
      p.st.correct++; p.st.ms += a.ms; p.st.maxStreak = Math.max(p.st.maxStreak, p.streak);
      if (c.gold) p.st.gold += sum;
      if (q.memberId && q.memberId === p.family) p.st.own++;
      if (n >= 3 && hits / n <= 0.4) p.st.surprise++;
      if (q.type === 'adopted') { const k2 = p.st.know[q.memberId] ||= { c: 0, ms: 0 }; k2.c++; k2.ms += a.ms; }
    } else {
      if (bet) { parts.push(['הימור', -bet]); p.score -= bet; p.st.bet -= bet; }
      if (c.doubles[p.id]) parts.push(['כפול או כלום', 'כלום']);
      broke = p.streak >= 2; p.streak = 0;
    }
    p.score = Math.max(0, p.score);
    p.last = { ok, answered: !!a, gained: p.score - start, parts, broke, was: old };
  }
  setRanks(s);
  for (const p of Object.values(s.players)) {
    p.delta = before[p.id] - p.rank;
    if (s.asked >= 3) p.st.worst = Math.max(p.st.worst, p.rank);
  }
}
export function titles(s) {
  const ps = ranking(s).filter(p => p.st.answered || p.score), out = [];
  if (!ps.length) return out;
  const best = (name, f, why, ok = v => v > 0) => {
    const p = [...ps].sort((a, b) => f(b) - f(a))[0], v = f(p);
    if (ok(v)) out.push({ title: name, pid: p.id, name: p.name, avatar: p.avatar, why: why(v, p) });
  };
  best('מלך/מלכת הקומונה', p => p.score, v => `${v.toLocaleString('en')} נקודות`);
  best('המוח של הקומונה', p => p.st.correct, v => (v === 1 ? 'תשובה נכונה אחת' : `${v} תשובות נכונות`));
  best('המהיר במערב', p => (p.st.correct >= Math.min(3, Math.ceil(s.asked / 2)) && p.st.correct ? 1e6 - p.st.ms / p.st.correct : -1),
    (v, p) => `${(p.st.ms / p.st.correct / 1000).toFixed(1)} שניות בממוצע לתשובה נכונה`);
  best('אלוף הרצפים', p => p.st.maxStreak, v => `${v} נכונות ברצף`, v => v >= 2);
  best('אלוף ההימורים', p => p.st.bet, v => `הרוויח ${v.toLocaleString('en')} נקודות מהימורים`);
  best('מי שבאמת מכיר את הגרעינר שלו', p => p.st.own, (v, p) => `${v === 1 ? 'תשובה נכונה אחת' : v + ' תשובות נכונות'} על ${memberOfFamily(s, p)?.name}`);
  best('מלך ההפתעות', p => p.st.surprise, v => (v === 1 ? 'צדק בשאלה שרוב השולחן פספס' : `צדק ב-${v} שאלות שרוב השולחן פספס`));
  best('הקאמבק הגדול', p => p.st.worst - p.rank, (v, p) => `ממקום ${p.st.worst} למקום ${p.rank}`);
  best('אלוף שאלות הזהב', p => p.st.gold, v => `${v.toLocaleString('en')} נקודות זהב`);
  return out;
}
// שלבי הטקס: 0 פתיחה, 1 שלישי, 2 שני, 3 מתח, 4 מנצח, 5 תארים, 6 הטבלה של הגרעינרים
function ceremonyNext(s, now) {
  const n = ranking(s).length;
  if (s.step >= lastStep(s)) return;
  s.step++;
  if (s.step === 1 && n < 3) s.step++;
  if (s.step === 2 && n < 2) s.step++;
  s.stepAt = s.step === 3 ? now + 3000 : null;
}

// ---------- שעון ----------
export function deadline(s) {
  if (s.phase === 'question' && s.cur.left == null) return s.cur.endsAt;
  if (s.phase === 'votes') return s.cur.votesEnd ?? null;
  if (s.phase === 'suspense') return s.cur.revealAt;
  if ((s.phase === 'ceremony' || s.phase === 'howto') && s.stepAt) return s.stepAt;
  return null;
}
export function tick(s, now) {
  const d = deadline(s);
  if (d == null || now < d) return false;
  if (s.phase === 'question') closeQuestion(s, now);
  else if (s.phase === 'votes') startSuspense(s, now);
  else if (s.phase === 'suspense') { score(s); s.phase = 'reveal'; }
  else if (s.phase === 'howto') { if (s.step + 1 < HOWTO_MS.length) s.stepAt = now + HOWTO_MS[++s.step]; else endHowto(s); }
  else ceremonyNext(s, now);
  return true;
}
const pause = (s, now) => { const c = s.cur; if (c.left == null) c.left = c.endsAt - Math.max(now, c.opensAt); };
const resume = (s, now) => { const c = s.cur; if (c.left != null) { c.opensAt = Math.min(c.opensAt, now); c.endsAt = now + c.left; c.left = null; } };
function maybeAutoClose(s, now) {
  if (!s.settings.autoClose || s.phase !== 'question') return;
  const on = Object.values(s.players).filter(p => p.online);
  const q = s.questions[s.cur.qid];
  if (on.length && on.every(p => s.cur.answers[p.id] || isSubject(s, p)) && (q.type !== 'live' || s.cur.live != null)) closeQuestion(s, now);
}

// ---------- פעולות שחקן ----------
export function playerAction(s, pid, m, now) {
  tick(s, now);
  const p = s.players[pid] || fail('השחקן לא נמצא'), c = s.cur;
  if (m.t === 'answer') {
    if (isSubject(s, p)) {
      if (s.questions[c.qid].type !== 'live') fail('השאלה הזו עליך, אז הפעם רק מסתכלים');
      communeAnswer(s, p.self, m.i, now); return [];
    }
    if (s.phase !== 'question') fail('ההצבעה נסגרה');
    if (c.left != null) fail('המשחק בהשהיה');
    if (now < c.opensAt) fail('רגע, השאלה עוד נחשפת');
    if (c.answers[pid]) fail('כבר ענית על השאלה הזו');
    if (!Number.isInteger(m.i) || !s.questions[c.qid].options[m.i]) fail('תשובה לא תקינה');
    c.answers[pid] = { i: m.i, ms: Math.max(0, c.total - (c.endsAt - now)) };
    maybeAutoClose(s, now);
    return [];
  }
  if (m.t === 'bet') {
    if (s.phase !== 'intro' || !c.bet) fail('אי אפשר להמר עכשיו');
    if (m.n !== 0 && !BETS.includes(m.n)) fail('סכום לא תקין');
    if (m.n > p.score) fail('אין לך מספיק נקודות להימור הזה');
    c.bets[pid] = m.n;
    return [];
  }
  if (m.t === 'card') return useCard(s, p, m.card, now);
  fail('פעולה לא מוכרת');
}
export function cardBlock(s, p, card) {
  if (!CARD_PHASES[card]) return 'קלף לא מוכר';
  if (card === 'double' && p.armed) return 'הקלף כבר דרוך לשאלה הבאה';
  if (!p.cards[card]) return `ניצלת את כל ${CARD_USES} הקלפים`;
  if (!CARD_PHASES[card].includes(s.phase)) return { double: 'מפעילים לפני שהשאלה נחשפת', steal: 'זמין בין שאלות' }[card];
  if (card === 'steal') {
    if (p.stoleAt === s.asked) return 'כבר גנבת. אפשר שוב אחרי השאלה הבאה';
    const top = Math.max(0, ...groupOf(s, p).map(x => x.score)); // גונבים רק בתוך הטבלה שלך
    if (!top) return 'עוד אין נקודות לגנוב';
    if (p.score === top) return 'אי אפשר לגנוב מהמקום הראשון';
  }
  return null;
}
function useCard(s, p, card, now) {
  const why = cardBlock(s, p, card);
  if (why) fail(why);
  if (card === 'double') { p.cards.double--; p.armed = true; return [{ kind: 'card', card, name: p.name, avatar: p.avatar }]; }
  const victim = groupOf(s, p)[0], amount = Math.min(STEAL, victim.score);
  victim.score -= amount; p.score += amount; p.cards.steal--; p.stoleAt = s.asked;
  setRanks(s);
  return [{ kind: 'steal', name: p.name, avatar: p.avatar, from: victim.name, fromAvatar: victim.avatar, amount }];
}
export function communeAnswer(s, memberId, i, now) {
  tick(s, now);
  const c = s.cur, q = c && s.questions[c.qid];
  if (!q || q.type !== 'live' || q.memberId !== memberId || !['question', 'votes'].includes(s.phase)) fail('אין כרגע שאלה בשבילך');
  if (c.live != null) fail('כבר ענית');
  if (!q.options[i]) fail('תשובה לא תקינה');
  c.live = i; if (s.phase === 'votes') armReveal(s, now); else maybeAutoClose(s, now);
}

// ---------- פעולות מנחה ----------
export function hostAction(s, m, now) {
  tick(s, now);
  const c = s.cur, q = c && s.questions[c.qid];
  const between = ['lobby', 'round', 'intro', 'reveal', 'board', 'summary'].includes(s.phase);
  switch (m.t) {
    case 'next': {
      if (m.key !== stageKey(s) && !(s.phase === 'howto' && String(m.key).startsWith('howto'))) return []; // לחיצה כפולה לא מדלגת על שלב
      if (s.phase === 'lobby') {
        if (!s.order.length) fail('עוד לא הצטרפו שחקנים');
        if (!s.plan.some(r => r.qids.length)) fail('אין שאלות פעילות במאגר');
        if (s.settings.howto) { s.phase = 'howto'; s.step = 0; s.stepAt = now + HOWTO_MS[0]; } else nextQuestion(s);
      } else if (s.phase === 'howto') endHowto(s);
      else if (s.phase === 'round' || s.phase === 'summary' || s.phase === 'board') nextQuestion(s);
      else if (s.phase === 'intro') openQuestion(s, now);
      else if (s.phase === 'question') closeQuestion(s, now);
      else if (s.phase === 'votes') startSuspense(s, now);
      else if (s.phase === 'reveal') { if (s.settings.board === 'hidden') nextQuestion(s); else s.phase = 'board'; }
      else if (s.phase === 'ceremony') ceremonyNext(s, now);
      return [];
    }
    case 'pause': if (s.phase !== 'question') fail('אפשר לעצור רק בזמן שאלה'); pause(s, now); return [];
    case 'resume': if (s.phase === 'question') resume(s, now); return [];
    case 'skip': {
      if (!['intro', 'question', 'votes'].includes(s.phase)) fail('אין שאלה לדלג עליה');
      for (const pid in c.doubles) if (s.players[pid]) s.players[pid].cards.double++;
      s.asked--;
      nextQuestion(s); return [{ kind: 'skip' }];
    }
    case 'live': if (q?.type !== 'live' || !['question', 'votes'].includes(s.phase) || !q.options[m.i]) fail('אי אפשר כרגע'); c.live = m.i; if (s.phase === 'votes') armReveal(s, now); return [];
    case 'void': if (s.phase !== 'votes') fail('אי אפשר כרגע'); c.void = true; startSuspense(s, now); return [];
    case 'adjust': {
      const p = s.players[m.pid] || fail('השחקן לא נמצא'), n = Math.trunc(+m.n) || 0;
      if (['question', 'votes', 'suspense'].includes(s.phase)) fail('אפשר לשנות ניקוד אחרי חשיפת התשובה');
      if (Math.abs(n) > 5000) fail('עד 5,000 נקודות בכל פעם');
      const was = p.score; p.score = Math.max(0, p.score + n); setRanks(s);
      if (s.phase === 'ceremony') s.titles = titles(s);
      return [{ kind: 'adjust', name: p.name, avatar: p.avatar, amount: p.score - was }];
    }
    case 'settings': {
      if (['top5', 'full', 'hidden'].includes(m.board)) s.settings.board = m.board;
      if (typeof m.autoClose === 'boolean') s.settings.autoClose = m.autoClose;
      if (typeof m.autoReveal === 'boolean') { s.settings.autoReveal = m.autoReveal; if (s.phase === 'votes') armReveal(s, now); }
      if (typeof m.howto === 'boolean') s.settings.howto = m.howto;
      if (typeof m.locked === 'boolean') s.settings.locked = m.locked;
      return [];
    }
    case 'mod': { // הפיכת השאלה הבאה לזהב או להימור
      if (!['gold', 'bet'].includes(m.kind)) fail('לא מוכר');
      if (s.phase === 'intro') { if (m.kind === 'gold' && q.type === 'gold' || m.kind === 'bet' && q.type === 'bet') return []; c[m.kind] = !c[m.kind]; if (!c.bet) c.bets = {}; }
      else s.nextMod[m.kind] = !s.nextMod[m.kind];
      return [];
    }
    case 'insert': { // הקפצת שאלה מהמאגר להיות הבאה בתור
      const x = s.questions[m.qid] || fail('השאלה לא נמצאה');
      if (['ceremony', 'lobby', 'howto'].includes(s.phase)) fail('אפשר להקפיץ שאלה אחרי שהמשחק התחיל');
      if (x.done || c?.qid === x.id) fail('השאלה כבר שוחקה');
      s.plan.forEach((r, i) => { const at = r.qids.indexOf(x.id); if (at >= 0) { r.qids.splice(at, 1); if (i === s.ri && at <= s.qi) s.qi--; } });
      s.plan[s.ri].qids.splice(s.qi + 1, 0, x.id);
      return [];
    }
    case 'moveRound': {
      const i = m.i | 0, j = i + (m.d < 0 ? -1 : 1);
      if (i <= s.ri || j <= s.ri || !s.plan[i] || !s.plan[j]) fail('אפשר להזיז רק סבבים שעוד לא התחילו');
      [s.plan[i], s.plan[j]] = [s.plan[j], s.plan[i]]; return [];
    }
    case 'kick': kick(s, m.pid); maybeAutoClose(s, now); return [];
    case 'finish': if (!between || s.phase === 'lobby') fail('אפשר לסיים בין שאלות'); toCeremony(s); return [];
    case 'reset': for (const x of Object.values(s.questions)) delete x.done; s.plan.forEach(r => delete r.summed); resetGame(s); setRanks(s); return [];
  }
  fail('פעולה לא מוכרת');
}

// ---------- מה כל אחד רואה ----------
const pubMember = (s, id) => { const m = s.members.find(x => x.id === id); return m ? { id: m.id, name: m.name, family: m.family, photo: m.photo } : null; };
function pubQuestion(s, role) {
  const c = s.cur; if (!c) return null;
  const q = s.questions[c.qid], open = s.phase !== 'intro', shown = s.phase === 'reveal' || s.phase === 'board';
  const v = { n: s.asked, inRound: s.qi + 1, ofRound: s.plan[s.ri].qids.length, type: q.type, label: TYPES[q.type], gold: c.gold, bet: c.bet,
    member: SUBJECT_IS_PUBLIC.has(q.type) || shown ? pubMember(s, q.memberId) : null, time: q.time, difficulty: q.difficulty, mult: q.mult };
  if (open) Object.assign(v, { text: q.text, image: q.image, options: q.options.map(o => ({ text: o.text, member: o.memberId ? pubMember(s, o.memberId) : null, image: o.image || null })),
    opensAt: c.opensAt, endsAt: c.endsAt, left: c.left, total: c.total, answered: Object.keys(c.answers).length, liveDone: q.type === 'live' ? c.live != null : null });
  v.revealAt = s.phase === 'question' ? (s.settings.autoReveal && c.left == null ? c.endsAt + VOTES_MS + SUSPENSE_MS : null) : s.phase === 'votes' ? (c.votesEnd ? c.votesEnd + SUSPENSE_MS : null) : s.phase === 'suspense' ? c.revealAt : null;
  if (['votes', 'suspense', 'reveal', 'board'].includes(s.phase)) v.counts = c.counts;
  if (shown) Object.assign(v, { correct: c.correct, explain: q.explain, voided: !!c.void });
  if (s.phase === 'intro' && c.bet) v.betsIn = Object.keys(c.bets).length;
  return v;
}
const row = p => ({ id: p.id, name: p.name, avatar: p.avatar, family: p.family, self: p.self || null, online: p.online });
function boardRow(p) { return { ...row(p), score: p.score, rank: p.rank, delta: p.delta, streak: p.streak, gained: p.last?.gained ?? 0 }; }

export function view(s, role, id, now) {
  const r = s.plan[s.ri], v = { t: 'state', role, now, code: s.code, phase: s.phase, key: stageKey(s), rehearsal: s.rehearsal,
    round: r ? { n: s.plan.slice(0, s.ri + 1).filter(x => x.qids.length).length, of: s.plan.filter(x => x.qids.length).length, name: r.name, desc: r.desc } : null,
    q: pubQuestion(s, role), players: s.order.length, step: s.step, board: s.settings.board };
  const hidden = s.settings.board === 'hidden';
  if (role === 'player') {
    const p = s.players[id]; if (!p) return { t: 'gone' };
    const c = s.cur, m = memberOfFamily(s, p), end = s.phase === 'ceremony', crew = inCrew(s, p), endAt = crew ? 6 : 4, showRank = end ? s.step >= endAt : !hidden && s.phase !== 'lobby' && s.phase !== 'howto';
    const top = Math.max(0, ...groupOf(s, p).map(x => x.score));
    v.me = { ...row(p), crew, member: pubMember(s, p.self || m?.id), subject: s.phase !== 'intro' && isSubject(s, p), score: end && s.step < endAt ? null : p.score, streak: p.streak, last: ['reveal', 'board'].includes(s.phase) ? p.last : null,
      rank: showRank ? p.rank : null, gap: showRank ? top - p.score : null, delta: p.delta,
      cards: Object.fromEntries(Object.keys(p.cards).map(k => [k, { left: p.cards[k], state: k === 'double' && p.armed ? 'armed' : p.cards[k] ? 'ready' : 'used', why: cardBlock(s, p, k) }])),
      answer: (c && isSubject(s, p) ? c.live : c?.answers[id]?.i) ?? null, bet: c?.bets[id] ?? null, doubled: !!c?.doubles[id],
      mine: !!(c && s.questions[c.qid].type === 'adopted' && s.questions[c.qid].memberId === p.family),
      titles: end && s.step >= 5 ? s.titles.filter(t => t.pid === id) : [] };
    if (s.phase === 'summary') v.summary = s.summary;
    return v;
  }
  if (role === 'commune') {
    const c = s.cur, q = c && s.questions[c.qid], mine = q?.type === 'live' && q.memberId === id;
    v.me = { member: pubMember(s, id), mine: !!mine, answer: mine ? c.live : null };
    return v;
  }
  // מסך גדול ומנחה
  v.members = s.members.map(m => ({ ...pubMember(s, m.id), count: s.order.filter(x => [s.players[x].family, s.players[x].self].includes(m.id)).length }));
  v.list = s.order.map(x => row(s.players[x]));
  if (s.phase === 'board' && !hidden) { const all = ranking(s).map(boardRow); v.ranks = s.settings.board === 'top5' ? all.slice(0, 5) : all; }
  if (s.phase === 'reveal') v.fire = Object.values(s.players).filter(p => !inCrew(s, p) && p.last && (p.last.ok && p.streak >= 3 || p.last.broke && p.last.was >= 3)).sort((a, b) => b.streak - a.streak).slice(0, 4)
    .map(p => ({ ...row(p), streak: p.last.ok ? p.streak : p.last.was, out: !p.last.ok }));
  if (s.phase === 'summary') v.summary = s.summary;
  if (s.phase === 'ceremony') {
    const R = ranking(s).map(boardRow);
    v.podium = [s.step >= 4 ? R[0] : null, s.step >= 2 ? R[1] || null : null, s.step >= 1 ? R[2] || null : null];
    v.stepAt = s.stepAt; v.lastStep = lastStep(s);
    if (s.step >= 6) v.crew = crewRanking(s).map(boardRow);
    if (s.step >= 5) { v.titles = s.titles; v.ranks = R; }
  }
  if (role === 'host') {
    const c = s.cur, q = c && s.questions[c.qid];
    v.host = { settings: s.settings, alerts: s.alerts, communeKey: s.communeKey, nextMod: s.phase === 'intro' ? { gold: c.gold, bet: c.bet } : s.nextMod, ri: s.ri,
      all: ranking(s).map(boardRow), crew: crewRanking(s).map(boardRow),
      secret: q ? { text: q.text, options: q.options.map(o => o.text), correct: q.type === 'live' ? c.live : q.correct, type: q.type, explain: q.explain, member: pubMember(s, q.memberId)?.name } : null,
      plan: s.plan.map((r2, i) => ({ id: r2.id, name: r2.name, n: r2.qids.length, state: i < s.ri ? 'done' : i === s.ri ? 'now' : 'next' })),
      pool: Object.values(s.questions).filter(x => !x.done && x.id !== c?.qid).map(x => ({ id: x.id, text: x.text, type: x.type, label: TYPES[x.type] })) };
  }
  return v;
}
