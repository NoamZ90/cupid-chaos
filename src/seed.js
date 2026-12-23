// נתוני פתיחה כלליים בלבד. השמות, השאלות והתמונות האמיתיות נטענים כחבילת תוכן במערכת הניהול, ולא נשמרים בקוד.
export const MEMBERS = [1, 2, 3, 4, 5, 6].map(i => ({ id: 'm' + i, name: 'גרעינר ' + i, family: 'משפחה ' + i, photo: null }));

export const ROUNDS = [
  ['r1', 'מתחילים להכיר', 'שאלות קלילות על חברי הקומונה'],
  ['r2', 'ילדות אבודה', 'מי מסתתר בתמונת הילדות?'],
  ['r3', 'מי אמר את זה?', 'ציטוטים, סיפורים ומשפטים מצחיקים'],
  ['r4', 'כמה אתה באמת מכיר את הגרעינר שלך?', 'בונוס למי שמכיר את הגרעינר המאומץ שלו'],
  ['r5', 'אמת או חרטא', 'שתי עובדות נכונות, אחת שקר גמור'],
  ['r6', 'שאלות הפתעה', 'רוב, הימורים וקלפי כוח'],
  ['r7', 'הגמר הגדול', 'שאלות זהב בניקוד כפול. הכול עוד פתוח'],
].map(([id, name, desc]) => ({ id, name, desc, enabled: true }));

const everyone = MEMBERS.map(m => ({ text: m.name, memberId: m.id }));
const q = (id, o) => ({
  id, type: 'trivia', round: 'r1', text: '', options: [], correct: null, memberId: null,
  difficulty: 'קלה', explain: '', hint: '', image: null, time: 20, points: 500, mult: 1, enabled: true, ...o,
});

// שאלות הרוב לקוחות מהבריף עצמו. אין להן תשובה נכונה מראש, ולכן הן לא טוענות דבר על אף אחד.
export const MAJORITY = [
  'שיאחר לחתונה של עצמו', 'שיתפרסם בטלוויזיה', 'שיזכה בתוכנית ריאליטי', 'שיטוס מסביב לעולם',
  'שיאמץ חמישה כלבים', 'שישכח את יום ההולדת של עצמו', 'שיהפוך למיליונר', 'שיחזור לגור בקומונה בגיל 40',
].map((t, i) => q('maj' + (i + 1), {
  type: 'majority', round: 'r6', text: `מי מחברי הקומונה הכי סביר ${t}?`, options: everyone,
}));

export const QUESTIONS = MAJORITY;

// משחק חזרה: ידע כללי בלבד, כדי לנסות את כל סוגי השאלות לפני הערב.
const o = (...a) => a.map(text => ({ text }));
export const REHEARSAL = {
  rounds: [
    { id: 'r1', name: 'חימום', desc: 'שאלות ידע כללי לניסיון בלבד', enabled: true },
    { id: 'r4', name: 'הגרעינר שלי', desc: 'בדיקת סבב הגרעינר המאומץ', enabled: true },
    { id: 'r6', name: 'הפתעות', desc: 'רוב, הימור ותשובה חיה', enabled: true },
    { id: 'r7', name: 'גמר לדוגמה', desc: 'שאלת זהב', enabled: true },
  ],
  questions: [
    q('t1', { text: 'כמה רגליים יש לעכביש?', options: o('6', '8', '10', '12'), correct: 1, explain: 'שמונה. לחרקים יש שש, ולכן עכביש הוא לא חרק.', hint: 'יותר מחרק, פחות מסרטן' }),
    q('t2', { type: 'truth', text: 'איזו מהעובדות על תמנונים היא חרטא?', options: o('יש להם שלושה לבבות', 'הדם שלהם כחול', 'יש להם עצמות בזרועות'), correct: 2, explain: 'לתמנון אין עצמות בכלל.', hint: 'חשבו איך הוא נדחס לחור קטן' }),
    q('t3', { type: 'adopted', round: 'r4', memberId: 'm1', text: 'שאלת ניסיון: מה שם המשפחה שמאמצת את גרעינר 1?', options: MEMBERS.slice(0, 4).map(m => ({ text: m.family })), correct: 0 }),
    q('t4', { type: 'adopted', round: 'r4', memberId: 'm2', text: 'שאלת ניסיון: מה שם המשפחה שמאמצת את גרעינר 2?', options: MEMBERS.slice(0, 4).map(m => ({ text: m.family })), correct: 1 }),
    q('t5', { type: 'majority', round: 'r6', text: 'מה התוספת הכי פופולרית לפיצה?', options: o('זיתים', 'פטריות', 'תירס', 'בצל') }),
    q('t6', { type: 'bet', round: 'r6', text: 'מהו כוכב הלכת הגדול במערכת השמש?', options: o('שבתאי', 'צדק', 'נפטון', 'כדור הארץ'), correct: 1, hint: 'יש לו כתם אדום גדול' }),
    q('t7', { type: 'live', round: 'r6', memberId: 'm6', text: 'מה עדיף עכשיו?', options: o('שינה', 'אוכל', 'ים', 'סדרה'), time: 30 }),
    q('t8', { type: 'gold', round: 'r7', text: 'באיזו שנה הוכרזה מדינת ישראל?', options: o('1945', '1947', '1948', '1950'), correct: 2, hint: 'שנה אחרי החלטת החלוקה' }),
  ],
};
