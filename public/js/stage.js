import { html, useState, useEffect, useRef } from '/vendor/preact.js';
import qrcode from '/vendor/qrcode.js';
import { Logo, House, Avatar, Face, LETTERS, fmt, Flame, PowerCard, CARDS, confetti } from './art.js';
import { serverNow } from './net.js';
import { play, music } from './sound.js';
import { Howto, howtoSound, howtoStop } from './howto.js';

export function QR({ text }) {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(); let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return html`<svg class="qr" viewBox=${`-2 -2 ${n + 4} ${n + 4}`} role="img" aria-label="ברקוד להצטרפות" shape-rendering="crispEdges"><rect x="-2" y="-2" width=${n + 4} height=${n + 4} fill="#fff"/><path d=${d} fill="#120b07"/></svg>`;
}
export function useNow(ms = 200) { const [, f] = useState(0); useEffect(() => { const t = setInterval(() => f(x => x + 1), ms); return () => clearInterval(t); }, [ms]); return serverNow(); }
export const leftMs = (q, now) => (q.left != null ? q.left : Math.max(0, q.endsAt - Math.max(now, q.opensAt)));

// הטיימר: שורת נורות במה שנכבות אחת אחרי השנייה
export function Bulbs({ q, sound, onZero }) {
  const now = useNow(100), left = leftMs(q, now), sec = Math.ceil(left / 1000), n = 24, on = Math.ceil(left / q.total * n), was = useRef(sec), z = useRef(false);
  useEffect(() => { if (sound && sec !== was.current && sec <= 5 && sec > 0) play('tick'); was.current = sec; if (!left && !z.current) { z.current = true; onZero?.(); } }, [sec]);
  return html`<div class=${'bulbs' + (sec <= 5 ? ' hot' : '')} role="timer" aria-label=${`${sec} שניות`}><div class="row">${Array.from({ length: n }, (_, i) => html`<i key=${i} class=${i < on ? 'on' : ''}/>`)}</div><b>${sec}</b></div>`;
}
// טיימר עד חשיפת התשובה
export function RevealIn({ q, max }) {
  const now = useNow(100); if (!q.revealAt) return null;
  const ms = Math.max(0, q.revealAt - now), s = Math.ceil(ms / 1000);
  return max ? html`<span class="ri-line" role="timer"><b>${s}</b> שניות לכל היותר עד החשיפה</span>` : html`<div class="ring" role="timer" aria-label=${`${s} שניות לחשיפה`} style=${`--p:${Math.min(100, ms / 30)}%`}><b>${s}</b></div>`;
}
const Marquee = ({ children, cls = '' }) => html`<div class=${'marquee ' + cls}><div class="mq">${children}</div></div>`;

function CountUp({ to, from }) {
  const [n, set] = useState(from);
  useEffect(() => { const t0 = performance.now(); let id; const f = t => { const k = Math.min(1, (t - t0 - 150) / 650); if (k > 0) set(Math.round(from + (to - from) * (1 - (1 - k) ** 3))); if (k < 1) id = requestAnimationFrame(f); }; id = requestAnimationFrame(f); return () => cancelAnimationFrame(id); }, [to]);
  return fmt(n);
}
export const Delta = ({ d }) => (d > 0 ? html`<span class="up" aria-label=${`עלייה של ${d}`}>▲${d}</span>` : d < 0 ? html`<span class="down" aria-label=${`ירידה של ${-d}`}>▼${-d}</span>` : html`<span class="same">–</span>`);
export function Board({ rows, final }) {
  return html`<ol class=${'board' + (rows.length > 8 ? ' many' : '')}>${rows.map(p => { const shift = Math.max(-6, Math.min(6, p.delta || 0)); return html`<li key=${p.id} class=${`r${p.rank}${p.streak >= 3 ? ' lit' : ''}${shift > 0 && !final ? ' climb' : ''}`} style=${`--shift:${final ? 0 : shift}`}>
    <span class="rk">${p.rank}</span><${Avatar} i=${p.avatar}/><span class="nm">${p.name}</span>${p.streak >= 3 && html`<span class="stk"><${Flame}/>${p.streak}</span>`}
    ${!final && html`<${Delta} d=${p.delta}/><span class="gain">${p.gained > 0 ? '+' : ''}${p.gained ? fmt(p.gained) : ''}</span>`}<b class="sc"><${CountUp} to=${p.score} from=${final ? p.score : Math.max(0, p.score - (p.gained || 0))}/></b></li>`; })}</ol>`;
}
export function Tiles({ q, phase }) {
  const total = q.counts?.reduce((a, b) => a + b, 0) || 0, pct = i => (total ? Math.round(q.counts[i] / total * 100) : 0);
  const shown = !!q.correct;
  return html`<div class=${`tiles n${q.options.length}`}>${q.options.map((o, i) => html`<div key=${i} class=${`tile c${i}${shown ? (q.correct.includes(i) ? ' good' : ' bad') : ''}`} style=${`--i:${i};--p:${q.counts ? pct(i) : 0}%`}>
    ${q.counts && html`<div class="fill"/>`}<span class="lt">${LETTERS[i]}</span>${(o.image || o.member?.photo) && html`<img class="ti" src=${'/img/' + (o.image || o.member.photo)} alt=""/>`}<span class="tx">${o.text}</span>${q.counts && html`<b class="pc">${pct(i)}%</b>`}</div>`)}</div>`;
}
function Question({ v, sound, onZero }) {
  const { q, phase } = v, now = useNow(phase === 'question' ? 150 : 5000), open = v.preview || phase !== 'question' || now >= q.opensAt || q.left != null;
  return html`<section class=${`scene q ${phase}${open ? ' open' : ''}${q.gold ? ' isgold' : ''}${q.image ? ' hasimg' : ''}`}>
    <header><span class="tag">${q.label}</span>${q.gold && html`<span class="tag g">זהב ×2</span>`}${q.bet && html`<span class="tag g">הימור</span>`}<span class="qn">שאלה ${q.n}</span>
      <span class="ans">${phase === 'question' ? html`ענו <b>${q.answered}</b> מתוך ${v.players}` : ''}</span></header>
    ${q.member && phase !== 'reveal' && html`<div class="about"><${Face} m=${q.member}/>${q.type === 'live' ? html`${q.member.name} ${q.liveDone ? 'כבר ענה/תה. מה הבחירה?' : 'עונה עכשיו בסתר'}` : html`על ${q.member.name}${q.type === 'adopted' ? html` · בונוס ל${q.member.family}` : ''}`}</div>`}
    <div class="qmid">${q.image && html`<img class="qimg" src=${'/img/' + q.image} alt="תמונת השאלה"/>`}<h2 class=${q.text.length > 90 ? 'long' : ''}>${q.text}</h2></div>
    ${open && html`<${Tiles} q=${q} phase=${phase}/>`}
    <footer>${phase === 'question' && open && !v.preview ? html`<${Bulbs} q=${q} sound=${sound} onZero=${onZero}/>` : phase === 'suspense' ? html`<div class="ri"><p class="drum">והתשובה היא</p><${RevealIn} q=${q}/></div>`
      : phase === 'reveal' ? html`<${Reveal} v=${v}/>` : phase === 'votes' ? html`<div class="ri"><p class="drum still">ככה הצבעתם. מי צודק?</p><${RevealIn} q=${q}/></div>` : null}</footer>
    ${q.left != null && phase === 'question' && !v.preview && html`<div class="veil"><b>הפסקה קצרה</b><span>השעון עצור</span></div>`}
  </section>`;
}
function Reveal({ v }) {
  const q = v.q;
  return html`<div class="rev">${q.voided ? html`<p>השאלה בוטלה. אף אחד לא הרוויח ולא הפסיד.</p>` : q.explain ? html`<p>${q.explain}</p>` : q.type === 'majority' && q.correct.length > 1 ? html`<p>תיקו! כל התשובות המובילות מקבלות ניקוד.</p>` : null}
    ${v.fire?.length ? html`<ul class="fires">${v.fire.map(p => html`<li key=${p.id} class=${p.out ? 'off' : ''}><${Flame} out=${p.out}/><${Avatar} i=${p.avatar}/><span>${p.name}<small>${p.out ? `הרצף של ${p.streak} נגמר` : `${p.streak} ברצף`}</small></span></li>`)}</ul>` : null}</div>`;
}
function Lobby({ v }) {
  const url = `${location.origin}/?code=${v.code}`;
  return html`<section class="scene lobby"><div class="lb-main"><${Logo}/><div class="join"><${QR} text=${url}/><div><p>סורקים, או נכנסים אל</p><b class="url" dir="ltr">${location.host}</b><p>קוד החדר</p><strong class="code" dir="ltr">${v.code}</strong></div></div></div>
    <div class="lb-house"><${House} members=${v.members} labels lit=${m => m?.count > 0}/></div>
    <div class="lb-players"><b class="cnt">${v.players ? html`<span>${v.players}</span> בפנים` : 'מחכים לראשונים'}</b><ul class=${v.players > 32 ? 'dense xx' : v.players > 18 ? 'dense' : ''}>${v.list.map(p => html`<li key=${p.id} class=${p.online ? '' : 'away'}><${Avatar} i=${p.avatar}/>${p.name}</li>`)}</ul></div>${v.rehearsal && html`<span class="reh">משחק חזרה</span>`}</section>`;
}
function Intro({ v }) {
  const q = v.q;
  return html`<section class=${'scene intro' + (q.gold ? ' isgold' : '')}>${q.gold && html`<div class="burst"/>`}<p class="eyebrow">שאלה ${q.n}</p>
    <${Marquee}><h2>${q.gold ? 'שאלת זהב' : q.bet ? 'שאלת הימור' : q.label}</h2></${Marquee}>
    ${q.gold && html`<p class="sub">כל הניקוד כפול</p>`}${q.bet && html`<p class="sub">כמה נקודות אתם מוכנים לסכן? <b>${q.betsIn}</b> מתוך ${v.players} כבר בחרו</p>`}
    ${q.member && html`<div class="about lg"><${Face} m=${q.member}/><span>${q.type === 'live' ? html`${q.member.name} נגד כולם` : html`הפעם על ${q.member.name}`}${q.type === 'adopted' && html`<small>${q.member.family}, זו השאלה שלכם</small>`}</span></div>`}
    ${!q.bet && !q.member && !q.gold && html`<p class="sub">זה הרגע להפעיל קלף כוח</p>`}</section>`;
}
const Summary = ({ v }) => html`<section class="scene sum"><h2>מי באמת מכיר את הגרעינר?</h2><ul>${v.summary.map((x, i) => { const m = v.members.find(y => y.id === x.memberId); return html`<li key=${i} style=${`--i:${i}`}><${Face} m=${m}/><span>${m?.name}</span><b>${x.name ? html`<${Avatar} i=${x.avatar}/>${x.name}<small>${x.c} מתוך ${x.of}</small>` : 'אף אחד, הפעם'}</b></li>`; })}</ul></section>`;
function Ceremony({ v }) {
  const P = v.podium, names = ['', 'מקום שלישי', 'מקום שני', '', '', ''];
  if (v.step >= 6) return html`<section class="scene bd" key="crew"><p class="eyebrow">ומה עם מי שכבר ידע את התשובות?</p><h2>הטבלה של הגרעינרים</h2><${Board} rows=${v.crew} final/></section>`;
  if (v.step === 5) return html`<section class="scene titles"><h2>התארים של הערב</h2><ul>${v.titles.map((t, i) => html`<li key=${i} style=${`--i:${i}`}><${Avatar} i=${t.avatar}/><div><b>${t.title}</b><span>${t.name}</span><small>${t.why}</small></div></li>`)}</ul></section>`;
  return html`<section class=${`scene cer st${v.step}`}>${v.step === 0 && html`<div class="cer0"><p class="eyebrow">נגמרו השאלות</p><h2>הרגע שחיכיתם לו</h2></div>`}
    ${v.step === 3 && html`<p class="drum big">אלוף הקומונה הוא<i>.</i><i>.</i><i>.</i></p>`}${(v.step === 1 || v.step === 2) && html`<p class="eyebrow">${names[v.step]}</p>`}${v.step === 4 && html`<p class="eyebrow win">אלוף הקומונה!</p>`}
    ${v.step > 0 && html`<div class="podium">${[1, 0, 2].map(k => html`<div key=${k} class=${`pd p${k + 1}${P[k] ? ' in' : ''}`}>${P[k] && html`<div class="who"><${Avatar} i=${P[k].avatar}/><b>${P[k].name}</b><span>${fmt(P[k].score)}</span></div>`}<div class="block">${k + 1}</div></div>`)}</div>`}</section>`;
}
export function Stage({ v, sound, onZero, ev }) {
  useEffect(() => {
    if (!sound || v.preview) return;
    const p = v.phase;
    music(p === 'lobby' || p === 'howto' ? 'lobby' : p === 'question' ? 'think' : p === 'ceremony' && v.step < 4 ? 'tense' : null, p === 'howto' ? .28 : 1);
    if (p === 'howto') howtoSound(v.step); else howtoStop();
    if (p === 'round') play('place'); else if (p === 'intro') play(v.q.gold ? 'gold' : 'whoosh'); else if (p === 'question') play('open'); else if (p === 'votes') play('close');
    else if (p === 'suspense') play('drum'); else if (p === 'reveal') { play('reveal'); if (v.fire?.length) setTimeout(() => play('fire'), 700); } else if (p === 'board' || p === 'summary') play('board');
    else if (p === 'ceremony') { if (v.step === 4) { play('win'); confetti(9000); } else if (v.step >= 5) play('gold'); else if (v.step === 3) play('drum'); else play('place'); }
  }, [v.key]);
  const scene = v.phase === 'lobby' ? html`<${Lobby} v=${v}/>` : v.phase === 'howto' ? html`<${Howto} key=${v.key} step=${v.step}/>` : v.phase === 'round' ? html`<section class="scene round" key=${v.key}><p class="eyebrow">סבב ${v.round.n} מתוך ${v.round.of}</p><${Marquee} cls="xl"><h2>${v.round.name}</h2></${Marquee}><p class="sub">${v.round.desc}</p></section>`
    : v.phase === 'intro' ? html`<${Intro} key=${v.key} v=${v}/>` : ['question', 'votes', 'suspense', 'reveal'].includes(v.phase) ? html`<${Question} key=${'q' + v.q.n} v=${v} sound=${sound} onZero=${onZero}/>`
    : v.phase === 'board' ? html`<section class="scene bd" key=${v.key}><h2>${v.board === 'top5' ? 'חמשת המובילים' : 'הדירוג המלא'}</h2>${v.ranks ? html`<${Board} rows=${v.ranks}/>` : html`<p class="sub">הדירוג מוסתר. שומרים על המתח.</p>`}</section>`
    : v.phase === 'summary' ? html`<${Summary} v=${v}/>` : html`<${Ceremony} v=${v}/>`;
  return html`<div class=${`stage ph-${v.phase}`}><div class="lights"><i/><i/><i/></div>${scene}${ev && html`<${EventPop} key=${ev.id} e=${ev}/>`}</div>`;
}
function EventPop({ e }) {
  if (e.kind === 'card') return html`<div class="pop"><${PowerCard} id=${e.card}/><p><b>${e.name}</b>${{ double: 'הולך/ת על כפול או כלום' }[e.card]}</p></div>`;
  if (e.kind === 'steal') return html`<div class="pop"><${PowerCard} id="steal"/><p><b>${e.name}</b>לקח/ה ${e.amount} נקודות מ${e.from}</p></div>`;
  if (e.kind === 'adjust') return html`<div class="pop sm"><${Avatar} i=${e.avatar}/><p><b>${e.name}</b>${e.amount >= 0 ? 'קיבל/ה' : 'איבד/ה'} ${fmt(Math.abs(e.amount))} נקודות מהמנחה</p></div>`;
  return null;
}
// תור אירועים כדי שכמה קלפים ברצף לא ידרסו זה את זה
export function useEvents(sound) {
  const [cur, set] = useState(null), qd = useRef([]), busy = useRef(false), n = useRef(0);
  const run = () => { const e = qd.current.shift(); if (!e) { busy.current = false; return set(null); } busy.current = true; set({ ...e, id: ++n.current }); if (sound()) play(e.kind === 'steal' ? 'steal' : 'card'); setTimeout(run, 2600); };
  return [cur, e => { if (e.kind === 'join') { if (sound()) play('join'); return; } if (e.kind === 'skip') return; qd.current.push(e); if (!busy.current) run(); }];
}
