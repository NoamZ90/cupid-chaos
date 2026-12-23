// ההסבר המונפש שפותח את המשחק. כל צעד מוצג יחד על המסך הגדול ובטלפונים.
import { html, useState, useEffect } from '/vendor/preact.js';
import { PowerCard, Flame, Avatar, LETTERS, fmt } from './art.js';
import { play, speak, hush } from './sound.js';
import { HOWTO_MS, HOWTO_K as K, NARRATED } from './types.js';

export const STEPS = [
  { h: 'המסך שואל, הטלפון עונה', p: 'השאלה מופיעה על המסך הגדול ובטלפון. לוחצים על התשובה, ואי אפשר להתחרט.', ph: 'נסו ללחוץ, זה רק תרגיל' },
  { h: 'מהר שווה יותר', p: 'תשובה נכונה שווה 500, ועוד עד 500 על מהירות. טעיתם? לא קרה כלום, 0 נקודות.', ph: 'כל נורה שנכבית מורידה מהבונוס' },
  { h: 'לא לשבור את הרצף', p: 'כמה תשובות נכונות ברצף מדליקות אש ונותנות בונוס. טעות אחת מכבה אותה.', ph: '3 ברצף: 150+\n5 ברצף: 300+\n10 ברצף: 500+' },
  { h: 'קלף: כפול או כלום', p: 'מפעילים לפני שהשאלה נחשפת. צדקתם, הניקוד כפול. טעיתם, לא קיבלתם כלום.', ph: 'יש לכם 3 כאלה. בוחרים שאלות טובות' },
  { h: 'קלף: גניבת נקודות', p: 'בין השאלות אפשר לקחת 200 נקודות ממי שבמקום הראשון. יש לכם 3 גניבות.', ph: 'גניבה אחת בין שאלה לשאלה, ורק אם אתם לא במקום הראשון' },
  { h: 'ויש גם הפתעות', p: 'לפני כל שאלה תראו על המסך איזה סוג היא. בהצלחה!', ph: 'מוכנים? מתחילים!' },
];
const T = ({ i, hit }) => html`<span class=${`mt c${i}${hit ? ' hit' : ''}`}>${LETTERS[i]}</span>`;
function Num({ from, to, at, ms }) {
  const [n, set] = useState(from);
  useEffect(() => { const t0 = performance.now(); let id; const f = t => { const k = Math.min(1, Math.max(0, (t - t0 - at * K) / (ms * K))); set(Math.round((from + (to - from) * k) / 10) * 10); if (k < 1) id = requestAnimationFrame(f); }; id = requestAnimationFrame(f); return () => cancelAnimationFrame(id); }, []);
  return fmt(n);
}
// הזמנים (בשניות) מכוונים למילים של הקריין
const FIRE = [2.8, 3.7, 4.6, 7.3, 7.9, 9.5, 9.8, 10.1, 10.4, 10.7], BONUS = { 2: ['+150', 5.7], 4: ['+300', 8.5], 9: ['+500', 10.95] };
const VIZ = [
  () => html`<div class="hv-tv"><b>איזו תשובה נכונה?</b>${[0, 1, 2, 3].map(i => html`<${T} key=${i} i=${i} hit=${i === 1}/>`)}</div><div class="hv-ph">${[0, 1, 2, 3].map(i => html`<${T} key=${i} i=${i} hit=${i === 1}/>`)}<span class="tap"/></div>`,
  () => html`<div class="hv-sp"><strong>+<${Num} from=${1000} to=${500} at=${7500} ms=${3800}/></strong><div class="bulbs"><div class="row">${Array.from({ length: 20 }, (_, i) => html`<i key=${i} class="on" style=${`--i:${19 - i}`}/>`)}</div></div></div>`,
  () => html`<ul class="hv-st">${Array.from({ length: 10 }, (_, i) => html`<li key=${i} style=${`--at:${FIRE[i]}s`}><${Flame}/>${BONUS[i] && html`<b style=${`--at:${BONUS[i][1]}s`}>${BONUS[i][0]}</b>`}</li>`)}</ul>`,
  () => html`<div class="hv-card"><${PowerCard} id="double"/><div class="outs"><p class="y">צדקתם<b>800 ×2 = 1,600</b></p><p class="n">טעיתם<b>0</b></p></div></div>`,
  () => html`<div class="hv-card"><${PowerCard} id="steal"/><div class="rob"><div><${Avatar} i=${8}/>מקום ראשון <b><${Num} from=${1200} to=${1000} at=${5000} ms=${1100}/></b></div><div><${Avatar} i=${2}/>אתם <b><${Num} from=${600} to=${800} at=${5500} ms=${1100}/></b></div>${[0, 1, 2, 3, 4].map(i => html`<i key=${i} style=${`--i:${i}`}/>`)}</div></div>`,
  () => html`<ul class="hv-sq">${[['זהב', 'כל הניקוד כפול'], ['הימור', 'שמים 100, 250 או 500 נקודות על הקו'], ['הגרעינר שלך', 'בונוס 250 על הגרעינר של המשפחה שלך'], ['הרוב קובע', 'מנחשים מה רוב השחקנים יבחרו']].map(([b, t], i) => html`<li key=${i} class=${'c' + [1, 0, 2, 3][i]} style=${`--at:${[1.9, 3.8, 4.9, 6.6][i]}s`}><b>${b}</b>${t}</li>`)}</ul>`,
];
export function Howto({ step }) {
  const s = STEPS[step] || STEPS[0];
  return html`<section class="scene howto" style=${`--k:${K}`}><div class="txt"><h2>${s.h}</h2><p>${s.p}</p></div><div class="viz">${VIZ[step]?.()}</div>
    <div class="dots" aria-hidden="true">${STEPS.map((x, i) => html`<i key=${i} class=${i < step ? 'done' : i === step ? 'now' : ''} style=${`--t:${HOWTO_MS[i]}ms`}/>`)}</div></section>`;
}
export function PhoneHowto({ step }) {
  const [pick, set] = useState(null), s = STEPS[step] || STEPS[0];
  return html`<div class="phow"><p class="eyebrow">איך משחקים</p><h2>${s.h}</h2>
    ${step === 0 && html`<div class=${'pad n4' + (pick != null ? ' done' : '')}>${[0, 1, 2, 3].map(i => html`<button key=${i} class=${`tile c${i}${pick === i ? ' picked' : ''}`} onClick=${() => { set(i); play('tap'); navigator.vibrate?.(20); }}><span class="lt">${LETTERS[i]}</span><span class="tx">${pick === i ? 'ככה עונים!' : 'לחצו עליי'}</span></button>`)}</div>`}
    ${step === 2 && html`<div class="stk">${[0, 1, 2].map(i => html`<${Flame} key=${i}/>`)}</div>`}${step === 3 && html`<${PowerCard} id="double" big/>`}${step === 4 && html`<${PowerCard} id="steal" big/>`}
    ${s.ph.split('\n').map(x => html`<p key=${x}>${x}</p>`)}</div>`;
}
let timers = [];
export function howtoStop() { timers.forEach(clearTimeout); timers = []; hush(); }
export function howtoSound(step) { // אפקט שמתאים לרגע באנימציה
  timers.forEach(clearTimeout); if (NARRATED) speak(step);
  timers = [[0, 'whoosh'], ...[[[8000, 'tap'], [9900, 'right']], [], [[2800, 'fire'], [5700, 'join'], [8500, 'join'], [10950, 'right'], [13900, 'close']], [[2600, 'card']], [[1900, 'card'], [5000, 'steal']], [[13000, 'gold']]][step] || []].map(([t, n]) => setTimeout(() => play(n), t * K));
}
