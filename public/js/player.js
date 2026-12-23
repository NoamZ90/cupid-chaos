import { html, render, useState, useEffect, useRef } from '/vendor/preact.js';
import { useRoom, store, keepAwake } from './net.js';
import { Logo, House, Avatar, AVATARS, Face, LETTERS, fmt, Flame, PowerCard, CARDS, confetti } from './art.js';
import { Bulbs, Delta, useNow, RevealIn } from './stage.js';
import { play } from './sound.js';
import { PhoneHowto } from './howto.js';
const param = new URLSearchParams(location.search).get('code');
keepAwake();
const buzz = p => navigator.vibrate?.(p);

function Code({ onGo }) {
  const [c, set] = useState(''), [err, setErr] = useState(''), last = store.get('last');
  const go = async x => { setErr(''); const r = await fetch('/api/room-exists?code=' + x).then(r => r.json()).catch(() => null); r?.ok ? onGo(x) : setErr(r ? 'אין חדר עם הקוד הזה. בדקו את המסך הגדול' : 'אין חיבור לשרת'); };
  return html`<main class="phone center"><${Logo}/><form onSubmit=${e => { e.preventDefault(); if (c.length === 4) go(c); }}><label for="code">קוד החדר</label><input id="code" class="codein" dir="ltr" inputmode="numeric" autocomplete="off" maxlength="4" value=${c} onInput=${e => set(e.target.value = e.target.value.replace(/\D/g, ''))}/><p class="err" role="alert">${err}</p><button class="btn big" disabled=${c.length !== 4}>כניסה</button></form>${last && html`<button class="link" onClick=${() => go(last)}>חזרה לחדר ${last}</button>`}</main>`;
}
// הרשמה בשני מסכים: שם ודמות, ואז משפחה מאמצת או גרעינר
export function Join({ v, send, note }) {
  const [step, setStep] = useState(1), [name, setName] = useState(store.get('name') || ''), [av, setAv] = useState(+(store.get('av') ?? Math.random() * 12 | 0)), [who, setWho] = useState(null), [crew, setCrew] = useState(false);
  if (v.over) return html`<main class="phone center"><${Logo}/><h2>המשחק הזה כבר הסתיים</h2></main>`;
  const taken = v.taken || [], ok = who && !(crew && taken.includes(who));
  if (step === 1) return html`<main class="phone joinf"><h1 class="disp">מי נכנס?</h1><form onSubmit=${e => { e.preventDefault(); if (!name.trim()) return; store.set('name', name.trim()); store.set('av', av); play('tap'); setStep(2); }}>
    <div class="who"><${Avatar} i=${av} cls="xl"/><div><label for="nm">השם שלך</label><input id="nm" maxlength="16" autocomplete="off" value=${name} onInput=${e => setName(e.target.value)}/></div></div>
    <fieldset><legend>דמות</legend><div class="avs">${AVATARS.map((n, i) => html`<button type="button" key=${i} aria-label=${n} aria-pressed=${av === i} onClick=${() => setAv(i)}><${Avatar} i=${i}/></button>`)}</div></fieldset>
    <button class="btn big" disabled=${!name.trim()}>הלאה</button></form></main>`;
  return html`<main class="phone joinf" key="s2"><h1 class="disp">${name.trim()}, מאיפה באת?</h1><form onSubmit=${e => { e.preventDefault(); if (!ok) return; play('tap'); send({ t: 'join', name, avatar: av, ...(crew ? { self: who } : { family: who }) }); }}>
    <div class="seg" role="group" aria-label="משפחה או גרעינר"><button type="button" aria-pressed=${!crew} onClick=${() => { setCrew(false); setWho(null); }}>משפחה מאמצת</button><button type="button" aria-pressed=${crew} onClick=${() => { setCrew(true); setWho(null); }}>אני גרעינר/ית</button></div>
    <p class="dimt">${crew ? 'לגרעינרים יש טבלה משלהם, בנפרד מהמשפחות. בשאלות עליך לא מתחרים.' : 'מאיזו משפחה הגעת?'}</p>
    <div class="fams" key=${crew}>${v.members.map(m => { const t = crew && taken.includes(m.id); return html`<button type="button" key=${m.id} disabled=${t} aria-pressed=${who === m.id} onClick=${() => { setWho(m.id); play('tap'); }}>${crew ? html`<${Face} m=${m}/><b>${m.name}</b><small>${t ? 'כבר במשחק' : 'זה/ו אני'}</small>` : html`<b>${m.family}</b><small>של ${m.name}</small>`}</button>`; })}</div>
    <p class="err" role="alert">${note?.bad ? note.text : v.locked ? 'ההצטרפות נעולה כרגע. בקשו מהמנחה לפתוח' : ''}</p><button class="btn big" disabled=${!ok}>אני בפנים</button><button type="button" class="link" onClick=${() => setStep(1)}>חזרה לשם ולדמות</button></form></main>`;
}
export function Pad({ v, send }) {
  const { q, me } = v, now = useNow(120), [sent, setSent] = useState(null), open = v.preview || now >= q.opensAt, picked = me.answer ?? sent;
  useEffect(() => { if (me.answer == null && sent != null) { const t = setTimeout(() => setSent(null), 2500); return () => clearTimeout(t); } }, [sent, me.answer]);
  if (!open) return html`<div class="ready"><p>השאלה על המסך הגדול</p><b>${Math.max(1, Math.ceil((q.opensAt - now) / 1000))}</b></div>`;
  return html`<div class="padw">${v.preview ? null : picked != null && q.revealAt ? html`<${RevealIn} q=${q} max/>` : html`<${Bulbs} q=${q}/>`}${q.image && html`<img class="qimg" src=${'/img/' + q.image} alt="תמונת השאלה"/>`}<h2 class="pq">${q.text}</h2>
    <div class=${`pad n${q.options.length}${picked != null ? ' done' : ''}`}>${q.options.map((o, i) => html`<button key=${i} class=${`tile c${i}${picked === i ? ' picked' : ''}`} disabled=${picked != null || q.left != null} onClick=${() => { setSent(i); play('tap'); buzz(20); send({ t: 'answer', i }); }}><span class="lt">${LETTERS[i]}</span><span class="tx">${o.text}</span></button>`)}</div>
    <p class="st" role="status">${q.left != null ? 'השעון עצור' : picked != null ? 'התשובה ננעלה. עכשיו תעשו פרצוף של פוקר' : ''}</p></div>`;
}
function Cards({ v, send }) {
  const [open, set] = useState(null), c = v.me.cards;
  useEffect(() => { if (open && c[open].why) set(null); }, [v]);
  if (['lobby', 'howto', 'ceremony', 'question', 'votes', 'suspense'].includes(v.phase)) return null;
  return html`<div class="hand">${Object.keys(CARDS).map(k => html`<button key=${k} class=${c[k].why ? 'dim' : ''} aria-label=${`${CARDS[k].name}, נשארו ${c[k].left}${c[k].why ? ', ' + c[k].why : ''}`} onClick=${() => set(k)}><${PowerCard} id=${k} state=${c[k].state} left=${c[k].left}/></button>`)}</div>
    ${open && html`<div class="sheet" onClick=${e => e.target === e.currentTarget && set(null)}><div role="dialog" aria-modal="true" aria-label=${CARDS[open].name}><${PowerCard} id=${open} state=${c[open].state} left=${c[open].left} big/><p class="when">${c[open].why || CARDS[open].when}</p>${!c[open].why && html`<button class="btn big" onClick=${() => { play(open === 'steal' ? 'steal' : 'card'); buzz([20, 40, 60]); send({ t: 'card', card: open }); set(null); }}>להפעיל עכשיו</button>`}<button class="link" onClick=${() => set(null)}>${c[open].why ? 'סגירה' : 'עוד לא'}</button></div></div>`}`;
}
function Result({ v }) {
  const { me, q } = v, L = me.last;
  useEffect(() => { if (L?.ok) { play('right'); buzz([30, 50, 30]); } else if (L?.ok === false) { play('wrong'); buzz(200); } }, [v.q.n]);
  if (!L) return html`<div class="res"><h2>הצטרפת באמצע</h2><p>מהשאלה הבאה זה כבר נחשב.</p></div>`;
  if (L.subject) return html`<div class="res"><h2>זה היה עליך</h2><p>הניקוד והרצף שלך נשארים כמו שהיו.</p></div>`;
  const right = q.correct.map(i => q.options[i].text).join(' / ');
  return html`<div class=${'res ' + (L.ok ? 'ok' : L.ok === false ? 'no' : '')}><h2>${L.voided ? 'השאלה בוטלה' : L.ok ? 'צדקת!' : L.answered ? 'לא הפעם' : 'נגמר הזמן'}</h2><strong class="plus">${L.gained > 0 ? '+' : ''}${fmt(L.gained)}</strong>
    ${!L.ok && right && html`<p>התשובה: <b>${right}</b></p>`}${L.parts.length ? html`<ul class="parts">${L.parts.map(([k, n], i) => html`<li key=${i}><span>${k}</span><b dir="ltr">${typeof n === 'number' ? (n > 0 ? '+' : '') + fmt(n) : n}</b></li>`)}</ul>` : null}
    ${L.broke && html`<p class="fl"><${Flame} out/>הרצף של ${L.was} כבה</p>`}${L.ok && me.streak >= 2 && html`<p class="fl"><${Flame}/>${me.streak} ברצף</p>`}</div>`;
}
function Body({ v, send }) {
  const { me, q, phase } = v;
  if (phase === 'lobby') return html`<div class="wait"><${Avatar} i=${me.avatar} cls="xl"/><h2>${me.name}, איזה כיף שבאת</h2><p>${me.self ? 'מתחרים רק מול הגרעינרים האחרים. הטבלה שלכם נחשפת בסוף.' : me.member ? html`מייצגים את ${me.member.family}, אבל כל אחד לעצמו.` : ''}</p><p class="dimt">המשחק יתחיל כשהמנחה ילחץ. בינתיים, חפשו את השם שלכם על המסך.</p></div>`;
  if (phase === 'howto') return html`<${PhoneHowto} key=${v.step} step=${v.step}/>`;
  if (phase === 'round') return html`<div class="wait"><p class="eyebrow">סבב ${v.round.n} מתוך ${v.round.of}</p><h2>${v.round.name}</h2><p>${v.round.desc}</p></div>`;
  if (phase === 'intro') return html`<div class=${'wait' + (q.gold ? ' goldy' : '')}><p class="eyebrow">שאלה ${q.n}</p><h2>${q.gold ? 'שאלת זהב! הכול כפול' : q.bet ? 'כמה מסכנים?' : q.label}</h2>${me.mine && html`<p class="mine">זו השאלה שלך! תשובה נכונה על ${q.member.name} שווה בונוס</p>`}${q.bet && html`<div class="bets">${[100, 250, 500].map(n => html`<button key=${n} aria-pressed=${me.bet === n} disabled=${n > me.score} onClick=${() => { play('tap'); send({ t: 'bet', n: me.bet === n ? 0 : n }); }}>${n}</button>`)}</div><p class="dimt">${me.score < 100 ? 'אין לך מספיק נקודות להימור, אבל אפשר לענות כרגיל' : me.bet ? `צדקת? עוד ${me.bet}. טעית? פחות ${me.bet}` : 'אפשר גם לא להמר'}</p>`}</div>`;
  if (me.subject && ['question', 'votes', 'suspense'].includes(phase)) {
    if (q.type === 'live' && me.answer == null && phase !== 'suspense') return html`<p class="mine">השאלה הזו עליך! כולם מנחשים מה תבחר/י. עונים בכנות ובלי לגלות</p><${Pad} key=${'s' + q.n} v=${v} send=${send}/>`;
    return html`<div class="wait"><h2>${q.type === 'live' ? 'ננעל. לא לגלות!' : 'השאלה הזו עליך!'}</h2><p>${q.type === 'live' ? 'עכשיו רואים מי באמת מכיר אותך' : 'הפעם רק יושבים, מחייכים ולא מסגירים כלום'}</p><${RevealIn} q=${q}/></div>`;
  }
  if (phase === 'question') return html`<${Pad} key=${q.n} v=${v} send=${send}/>`;
  if (phase === 'votes' || phase === 'suspense') return html`<div class="wait"><h2>${phase === 'suspense' ? 'והתשובה היא…' : 'ההצבעה נסגרה'}</h2><${RevealIn} q=${q}/>${me.answer != null ? html`<div class=${`tile c${me.answer} mine-t`}><span class="lt">${LETTERS[me.answer]}</span><span class="tx">${q.options[me.answer].text}</span></div>` : html`<p>לא הספקת לענות הפעם</p>`}<p class="dimt">העיניים על המסך הגדול</p></div>`;
  if (phase === 'reveal') return html`<${Result} v=${v}/>`;
  if (phase === 'board') return html`<div class="wait">${me.rank ? html`<p class="eyebrow">${me.crew ? 'המקום שלך בין הגרעינרים' : 'המקום שלך'}</p><strong class="rankbig">${me.rank}</strong><p><${Delta} d=${me.delta}/></p><p>${me.gap ? html`<b>${fmt(me.gap)}</b> נקודות מהמקום הראשון` : me.crew ? 'את/ה במקום הראשון בין הגרעינרים' : 'את/ה במקום הראשון. כולם רוצים לגנוב לך'}</p>` : html`<h2>הדירוג מוסתר</h2><p>אף אחד לא יודע מי מוביל</p>`}</div>`;
  if (phase === 'summary') { const mine = v.summary.filter(x => x.pid === me.id).map(x => x.memberId); return html`<div class="wait"><h2>${mine.length ? 'יש לך תואר!' : 'סוף הסבב'}</h2><p>${mine.length ? 'אף אחד לא מכיר טוב ממך. תסתכלו על המסך' : 'על המסך: מי מכיר הכי טוב כל גרעינר'}</p></div>`; }
  return html`<${End} v=${v}/>`;
}
function End({ v }) {
  const { me, step } = v; useEffect(() => { if (step === (me.crew ? 6 : 4) && me.rank === 1) { confetti(7000); buzz([60, 60, 60, 60, 200]); } }, [step]);
  if (me.rank == null) return html`<div class="wait"><h2>עכשיו מגלים</h2><p>${me.crew ? 'קודם המשפחות. הטבלה של הגרעינרים מיד אחרי התארים' : 'העיניים על המסך הגדול'}</p></div>`;
  return html`<div class="wait">${me.rank === 1 ? html`<h2>${me.crew ? 'מקום ראשון בין הגרעינרים!' : 'אלוף הקומונה זה את/ה!'}</h2>` : html`<p class="eyebrow">${me.crew ? 'סיימת בין הגרעינרים במקום' : 'סיימת במקום'}</p>`}<strong class="rankbig">${me.rank}</strong><p><b>${fmt(me.score)}</b> נקודות</p>${me.titles.map(t => html`<div class="ttl" key=${t.title}><b>${t.title}</b><small>${t.why}</small></div>`)}</div>`;
}
function Game({ code, leave }) {
  const [wait, setWait] = useState(null);
  const { v, setV, online, note, send } = useRoom(code, () => ({ role: 'player', token: store.get('t:' + code) }), {
    joined: m => { store.set('t:' + code, m.token); store.set('last', code); setWait(null); }, ev() {}, waiting: m => setWait(m.name), gone: () => { store.set('t:' + code, null); location.href = '/'; }, needJoin: m => { setWait(null); setV(m); },
  });
  if (v?.t === 'noroom') return html`<main class="phone center"><${Logo}/><h2>החדר הזה כבר לא פעיל</h2><button class="btn" onClick=${() => { store.set('last', null); leave(); }}>קוד אחר</button></main>`;
  if (!v) return html`<p class="boot">${online ? 'נכנסים לחדר…' : 'מתחברים מחדש…'}</p>`;
  if (wait) return html`<main class="phone center"><h2>השם ${wait} כבר במשחק</h2><p>אם זה את/ה מטלפון אחר, המנחה צריך לאשר על המסך שלו.</p><button class="link" onClick=${() => location.reload()}>לבחור שם אחר</button></main>`;
  if (v.t === 'needJoin') return html`<${Join} v=${v} send=${send} note=${note}/>`;
  return html`<${Play} v=${v} send=${send} note=${note} online=${online}/>`;
}
export function Play({ v, send, note, online = true }) {
  const me = v.me;
  return html`<main class=${`phone play ph-${v.phase}`}><header class="me"><${Avatar} i=${me.avatar}/><div><b>${me.name}</b><small>${me.rank ? `מקום ${me.rank}${me.crew ? ' בגרעינרים' : ''}` : ''}${me.rank && me.gap ? ` · ${fmt(me.gap)} מהראשון` : ''}</small></div>${me.streak >= 2 && html`<span class="stk"><${Flame}/>${me.streak}</span>`}<strong>${me.score == null ? '?' : fmt(me.score)}</strong></header>
    ${me.doubled && ['question', 'votes', 'suspense'].includes(v.phase) && html`<p class="ribbon">כפול או כלום על השאלה הזו</p>`}<section class="body"><${Body} v=${v} send=${send}/></section><${Cards} v=${v} send=${send}/>${note && html`<div class=${'toast' + (note.bad ? ' bad' : '')} role="alert">${note.text}</div>`}${!online && html`<div class="off">החיבור נפל. מתחברים מחדש, הניקוד שמור</div>`}</main>`;
}
function App() {
  const [code, set] = useState(/^\d{4}$/.test(param || '') ? param : null);
  const go = c => { history.replaceState(null, '', c ? '/?code=' + c : '/'); set(c); };
  return code ? html`<${Game} key=${code} code=${code} leave=${() => go(null)}/>` : html`<${Code} onGo=${go}/>`;
}
if (document.body.classList.contains('p-player')) render(html`<${App}/>`, document.getElementById('app'));
