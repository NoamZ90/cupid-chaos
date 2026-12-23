// בדיקת תקינות לכל מה שנכנס למאגר, גם מהממשק וגם מייבוא.
import { TYPES } from './engine.js';
const str = (v, n) => String(v ?? '').trim().slice(0, n);
const num = (v, lo, hi, d) => { const x = Number(v); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d; };
const imgId = v => (/^[a-z0-9]{16,40}$/.test(v || '') ? v : null);

export function cleanQuestion(x, bank, id) {
  const type = TYPES[x.type] ? x.type : 'trivia', noKey = type === 'majority' || type === 'live';
  const raw = (Array.isArray(x.options) ? x.options : []).map(o => (typeof o === 'string' ? { text: o } : o || {}));
  const keep = raw.map((o, i) => ({ o, i })).filter(({ o }) => str(o.text, 90)).slice(0, 6);
  const correct = noKey ? null : keep.findIndex(k => k.i === Number(x.correct ?? -1));
  const q = {
    id, type, round: bank.rounds.some(r => r.id === x.round) ? x.round : bank.rounds[0]?.id,
    text: str(x.text, 240), options: keep.map(({ o }) => ({ text: str(o.text, 90), ...(bank.members.some(m => m.id === o.memberId) ? { memberId: o.memberId } : {}), ...(imgId(o.image) ? { image: o.image } : {}) })),
    correct: correct === -1 ? null : correct, memberId: bank.members.some(m => m.id === x.memberId) ? x.memberId : null,
    difficulty: ['קלה', 'בינונית', 'קשה'].includes(x.difficulty) ? x.difficulty : 'בינונית',
    explain: str(x.explain, 400), hint: str(x.hint, 140), image: imgId(x.image),
    time: Math.round(num(x.time, 5, 180, 20)), points: Math.round(num(x.points, 0, 5000, 500)), mult: num(x.mult, 0.5, 5, 1), enabled: x.enabled !== false,
  };
  const problem = !q.text ? 'חסר נוסח שאלה' : q.options.length < 2 ? 'צריך לפחות שתי תשובות'
    : !noKey && q.correct == null ? 'צריך לסמן תשובה נכונה' : (type === 'live' || type === 'adopted') && !q.memberId ? 'בסוג הזה צריך לבחור על איזה גרעינר השאלה' : null;
  return { q, problem };
}
export function cleanMember(m, id) { return { id, name: str(m.name, 24), family: str(m.family, 40), photo: imgId(m.photo) }; }
export function cleanRound(r, id) { return { id, name: str(r.name, 60) || 'סבב', desc: str(r.desc, 120), enabled: r.enabled !== false }; }
