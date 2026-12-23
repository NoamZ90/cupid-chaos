import { html, render, useState, useEffect, useRef } from '/vendor/preact.js';
import { useRoom, api, store, keepAwake } from './net.js';
import { Logo, Avatar, LETTERS, fmt } from './art.js';
import { Stage, QR, useEvents, Bulbs } from './stage.js';
import { setMuted, unlock } from './sound.js';
import { Gate } from './login.js';
const P = new URLSearchParams(location.search), remote = P.has('remote');
// קישור השלט מהטלפון נושא את מפתח המנחה אחרי הסולמית, ולכן הוא לא נשלח בכתובת לשרת
if (remote && location.hash.length > 5) { store.set('host', JSON.stringify({ code: P.get('code'), key: location.hash.slice(1) })); history.replaceState(null, '', '/host?remote=1&code=' + P.get('code')); }
keepAwake();

const NEXT = v => ({ lobby: 'מתחילים!', howto: 'דילוג על ההסבר', round: 'לשאלה הראשונה', intro: 'חשיפת השאלה', question: 'סגירת ההצבעה', votes: 'חשיפת התשובה', suspense: 'שנייה…', reveal: v.board === 'hidden' ? 'לשאלה הבאה' : 'לטבלת המובילים', board: 'לשאלה הבאה', summary: 'ממשיכים',
  ceremony: ['מקום שלישי', 'מקום שני', 'ועכשיו, המקום הראשון', 'שנייה…', 'התארים של הערב', v.lastStep === 6 ? 'הטבלה של הגרעינרים' : 'סוף המשחק', 'סוף המשחק'][v.step] })[v.phase];

function Rooms({ onOpen }) {
  const [rooms, set] = useState([]), [n, setN] = useState(null), [err, setErr] = useState(''), [busy, setB] = useState(false);
  useEffect(() => { api('get').then(r => { if (r.error) return setErr(r.error); set(r.rooms); setN(r.questions.filter(q => q.enabled).length); }); }, []);
  const make = async rehearsal => { unlock(); setB(true); const r = await api('createRoom', { rehearsal }); setB(false); r.code ? onOpen(r) : setErr(r.error); };
  return html`<div class="solo"><${Logo}/><button class="btn big" disabled=${busy} onClick=${() => make(false)}>פתיחת חדר משחק</button><p class="dimt">${n == null ? '' : `${n} שאלות פעילות במאגר`}</p><button class="btn ghost" disabled=${busy} onClick=${() => make(true)}>משחק חזרה עם שאלות ניסיון</button><p class="err" role="alert">${err}</p>
    ${rooms.length ? html`<h2>חדרים פתוחים</h2><ul class="rooms">${rooms.map(r => html`<li key=${r.code}><button onClick=${() => onOpen(r)}><b dir="ltr">${r.code}</b><span>${r.rehearsal ? 'חזרה' : 'משחק'} · ${new Date(r.at).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' })}</span></button></li>`)}</ul>` : null}<a class="link" href="/admin">ניהול שאלות</a></div>`;
}
function Alert({ a, v, send }) {
  const [t, set] = useState('');
  if (a.kind === 'reclaim') return html`<div class="alert"><${Avatar} i=${a.avatar}/><p><b>${a.name}</b> מבקש/ת לחזור למשחק ממכשיר אחר</p><button class="btn sm" onClick=${() => send({ t: 'reclaim', id: a.id, ok: true })}>אישור</button><button class="btn ghost sm" onClick=${() => send({ t: 'reclaim', id: a.id, ok: false })}>לא</button></div>`;
  return null;
}
const Sure = ({ label, ask, onYes, cls = 'ghost' }) => { const [q, set] = useState(false); useEffect(() => { if (q) { const t = setTimeout(() => set(false), 4000); return () => clearTimeout(t); } }, [q]); return html`<button class=${`btn sm ${q ? 'danger' : cls}`} onClick=${() => { if (q) onYes(); set(!q); }}>${q ? ask : label}</button>`; };
function Drawer({ tab, v, send, close, mute, setMute }) {
  const h = v.host, [flt, setF] = useState(''), base = location.origin;
  const url = { play: `${base}/?code=${v.code}`, commune: `${base}/commune?code=${v.code}&key=${h.communeKey}`, remote: `${base}/host?remote=1&code=${v.code}#${JSON.parse(store.get('host') || '{}').key}` }, [qr, setQr] = useState(null);
  return html`<aside class="drawer" role="dialog" aria-label="שליטה"><button class="x" aria-label="סגירה" onClick=${close}>×</button>
  ${tab === 'players' && html`<h2>שחקנים (${h.all.length + h.crew.length})</h2><ul class="plist">${[...h.all, ...h.crew].map(p => html`<li key=${p.id} class=${p.online ? '' : 'away'}><span class="rk">${p.rank}</span><${Avatar} i=${p.avatar}/><span class="nm">${p.name}<small>${p.self ? 'גרעינר/ית: ' + v.members.find(m => m.id === p.self)?.name : v.members.find(m => m.id === p.family)?.family}${p.online ? '' : ' · מנותק/ת'}</small></span><b>${fmt(p.score)}</b><span class="adj"><button aria-label=${`הורדת 100 ל${p.name}`} onClick=${() => send({ t: 'adjust', pid: p.id, n: -100 })}>−100</button><button aria-label=${`הוספת 100 ל${p.name}`} onClick=${() => send({ t: 'adjust', pid: p.id, n: 100 })}>+100</button><button aria-label="סכום אחר" onClick=${() => { const n = parseInt(prompt(`כמה נקודות להוסיף ל${p.name}? אפשר גם מספר שלילי`), 10); if (n) send({ t: 'adjust', pid: p.id, n }); }}>…</button></span><${Sure} label="הסרה" ask="בטוח?" onYes=${() => send({ t: 'kick', pid: p.id })}/></li>`)}</ul>`}
  ${tab === 'questions' && html`<h2>שאלות</h2><p class="dimt">השאלה הבאה תהיה:</p><div class="seg"><button aria-pressed=${!!h.nextMod.gold} onClick=${() => send({ t: 'mod', kind: 'gold' })}>שאלת זהב</button><button aria-pressed=${!!h.nextMod.bet} onClick=${() => send({ t: 'mod', kind: 'bet' })}>שאלת הימור</button></div><p class="dimt">או להקפיץ שאלה מהמאגר לראש התור:</p><input type="search" placeholder="חיפוש" aria-label="חיפוש שאלה" value=${flt} onInput=${e => setF(e.target.value)}/><ul class="pool">${h.pool.filter(q => (q.text + q.label).includes(flt)).map(q => html`<li key=${q.id}><span><small>${q.label}</small>${q.text}</span><button class="btn sm ghost" disabled=${['lobby', 'howto', 'ceremony'].includes(v.phase)} onClick=${() => { send({ t: 'insert', qid: q.id }); close(); }}>הבאה בתור</button></li>`)}</ul>`}
  ${tab === 'rounds' && html`<h2>סדר הסבבים</h2><ol class="rl">${h.plan.map((r, i) => html`<li key=${r.id} class=${r.state}><span>${r.name}<small>${r.n} שאלות${r.state === 'now' ? ' · עכשיו' : r.state === 'done' ? ' · הסתיים' : ''}</small></span>${r.state === 'next' && html`<button aria-label="הזזה למעלה" disabled=${h.plan[i - 1]?.state !== 'next'} onClick=${() => send({ t: 'moveRound', i, d: -1 })}>▲</button><button aria-label="הזזה למטה" disabled=${i === h.plan.length - 1} onClick=${() => send({ t: 'moveRound', i, d: 1 })}>▼</button>`}</li>`)}</ol>${v.phase === 'lobby' && !v.rehearsal && html`<button class="btn sm ghost" onClick=${() => send({ t: 'reloadBank' })}>רענון שאלות מהמאגר</button>`}<a class="link" href="/admin" target="_blank">עריכה במערכת הניהול</a>`}
  ${tab === 'settings' && html`<h2>הגדרות</h2><p class="dimt">טבלת המובילים</p><div class="seg">${[['top5', 'חמישה ראשונים'], ['full', 'דירוג מלא'], ['hidden', 'מוסתר']].map(([k, t]) => html`<button key=${k} aria-pressed=${h.settings.board === k} onClick=${() => send({ t: 'settings', board: k })}>${t}</button>`)}</div>
    <label class="chk"><input type="checkbox" checked=${h.settings.autoClose} onChange=${e => send({ t: 'settings', autoClose: e.target.checked })}/>לסגור הצבעה כשכולם ענו</label><label class="chk"><input type="checkbox" checked=${h.settings.howto} onChange=${e => send({ t: 'settings', howto: e.target.checked })}/>להציג הסבר קצר בתחילת המשחק</label><label class="chk"><input type="checkbox" checked=${h.settings.autoReveal} onChange=${e => send({ t: 'settings', autoReveal: e.target.checked })}/>לחשוף את התשובה לבד, 3 שניות אחרי סגירת ההצבעה</label><label class="chk"><input type="checkbox" checked=${h.settings.locked} onChange=${e => send({ t: 'settings', locked: e.target.checked })}/>לנעול הצטרפות של חדשים</label><label class="chk"><input type="checkbox" checked=${!mute} onChange=${e => setMute(!e.target.checked)}/>סאונד במסך הזה</label>
    <h3>מסכים נוספים</h3><div class="row2"><button class="btn sm" onClick=${() => { window.open('/screen?code=' + v.code, 'komuna-screen'); setMute(true); }}>מסך הקרנה נפרד</button><button class="btn sm ghost" onClick=${() => setQr(qr === 'commune' ? null : 'commune')}>ברקוד לגרעינרים</button><button class="btn sm ghost" onClick=${() => setQr(qr === 'remote' ? null : 'remote')}>שלט מהטלפון</button></div>
    ${qr && html`<div class="qrbox"><${QR} text=${url[qr]}/><p>${qr === 'commune' ? 'רק לחברי הקומונה: מכאן עונים על שאלות "הגרעינר נגד המשפחה".' : 'רק למנחה! מי שסורק את זה שולט במשחק. לא להציג על המסך הגדול.'}</p></div>`}
    <h3>המשחק</h3><div class="row2">${!['lobby', 'howto', 'ceremony'].includes(v.phase) && html`<${Sure} label="ישר לטקס הסיום" ask="לסיים את המשחק?" onYes=${() => { send({ t: 'finish' }); close(); }}/>`}<${Sure} label="משחק חדש, אותם שחקנים" ask="הניקוד יתאפס. בטוח?" onYes=${() => { send({ t: 'reset' }); close(); }}/><${Sure} label="יציאה מהחדר" ask="לצאת?" onYes=${() => { store.set('host', null); location.href = '/host'; }}/></div>`}</aside>`;
}
const Secret = ({ s }) => html`<div class="secret">${s ? html`<p>${s.text}</p><ol>${s.options.map((o, i) => html`<li key=${i} class=${i === s.correct ? 'yes' : ''}>${LETTERS[i]}. ${o}</li>`)}</ol>${s.correct == null && html`<p>${s.type === 'majority' ? 'הרוב קובע' : 'ממתינים לתשובת הגרעינר'}</p>`}${s.member && html`<p>על: ${s.member}</p>`}${s.explain && html`<p><b>לספר אחרי:</b> ${s.explain}</p>`}` : html`<p>התשובה תופיע כאן כשתתחיל שאלה.</p>`}</div>`;

function Room({ room }) {
  const [tab, setTab] = useState(null), [peek, setPeek] = useState(false), [mute, setM] = useState(remote), m = useRef(mute); m.current = mute;
  const [ev, push] = useEvents(() => !m.current);
  const { v, online, note, send } = useRoom(room.code, () => ({ role: 'host', key: room.key }), { ev: push });
  const setMute = x => { setM(x); setMuted(x); };
  const next = () => v && send({ t: 'next', key: v.key });
  const nx = useRef(next); nx.current = next;
  useEffect(() => { const f = e => { if (/INPUT|TEXTAREA|BUTTON|SELECT/.test(e.target.tagName)) return; if ([' ', 'Enter', 'PageDown'].includes(e.key)) { e.preventDefault(); if (!e.repeat) nx.current(); } if (e.key === 'Escape') setTab(null); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);
  // גיבוי לשעון השרת: אם החשיפה או הטקס מתעכבים, המסך מבקש בדיקה
  useEffect(() => { if (v?.phase === 'howto' || v?.phase === 'votes' || v?.phase === 'suspense' || (v?.phase === 'ceremony' && v.step === 3)) { const t = setInterval(() => send({ t: 'tick' }), 1200); return () => clearInterval(t); } }, [v?.key]);
  if (v?.t === 'noroom' || v?.t === 'denied') return html`<div class="solo"><h1>${v.m || 'החדר כבר לא פעיל'}</h1><button class="btn" onClick=${() => { store.set('host', null); location.href = '/host'; }}>לחדר חדש</button></div>`;
  if (!v) return html`<p class="boot">פותחים את הבמה…</p>`;
  const q = v.q, busy = v.phase === 'suspense' || v.phase === 'ceremony' && (v.step === 3 || v.step === v.lastStep), hints = v.host.alerts, needLive = q?.type === 'live' && !q.liveDone && v.phase === 'votes', paused = v.phase === 'question' && q.left != null;
  return html`<div class=${'hostw' + (remote ? ' rem' : '')}>
    ${remote ? html`<div class="remtop"><p class="eyebrow">${v.phase === 'lobby' ? `חדר ${v.code} · ${v.players} שחקנים` : v.round ? v.round.name : ''}</p>${v.phase === 'question' && html`<${Bulbs} q=${q} onZero=${() => send({ t: 'tick' })}/><p>ענו ${q.answered} מתוך ${v.players}</p>`}<${Secret} s=${v.host.secret}/></div>`
      : html`<${Stage} v=${v} sound=${!mute} ev=${ev} onZero=${() => send({ t: 'tick' })}/>`}
    <div class="dock">${hints.map(a => html`<${Alert} key=${a.id} a=${a} v=${v} send=${send}/>`)}
      ${needLive && html`<div class="alert"><p><b>${q.member.name}</b> עוד לא ענה/תה. אפשר לבחור בשמו/ה:</p>${q.options.map((o, i) => html`<button key=${i} class="btn sm ghost" onClick=${() => send({ t: 'live', i })}>${o.text}</button>`)}<${Sure} label="ביטול השאלה" ask="לבטל?" onYes=${() => send({ t: 'void' })}/></div>`}
      <div class="bar"><button class="btn go" disabled=${busy || needLive || (v.phase === 'lobby' && !v.players)} onClick=${next}>${NEXT(v)}</button>
        ${v.phase === 'question' && html`<button class="btn ghost" onClick=${() => send({ t: paused ? 'resume' : 'pause' })}>${paused ? 'המשך' : 'עצירה'}</button>`}${['intro', 'question', 'votes'].includes(v.phase) && html`<${Sure} label="דילוג" ask="לדלג?" onYes=${() => send({ t: 'skip' })}/>`}
        ${v.phase === 'board' && html`<button class="btn ghost" onClick=${() => send({ t: 'settings', board: v.board === 'full' ? 'top5' : 'full' })}>${v.board === 'full' ? 'רק חמישה' : 'דירוג מלא'}</button>`}
        <span class="sp"/>${q && !remote && html`<button class="btn ghost" aria-pressed=${peek} onPointerDown=${() => setPeek(true)} onPointerUp=${() => setPeek(false)} onPointerLeave=${() => setPeek(false)} onContextMenu=${e => e.preventDefault()}>הצצה (להחזיק)</button>`}
        ${[['players', `שחקנים ${v.players}`], ['questions', 'שאלות'], ['rounds', 'סבבים'], ['settings', 'הגדרות']].map(([k, t]) => html`<button key=${k} class="btn ghost" aria-expanded=${tab === k} onClick=${() => setTab(tab === k ? null : k)}>${t}</button>`)}</div></div>
    ${peek && html`<div class="peek"><${Secret} s=${v.host.secret}/></div>`}${tab && html`<${Drawer} tab=${tab} v=${v} send=${send} close=${() => setTab(null)} mute=${mute} setMute=${setMute}/>`}
    ${note && html`<div class=${'toast' + (note.bad ? ' bad' : '')} role="alert">${note.text}</div>`}${!online && html`<div class="off">מתחברים מחדש…</div>`}</div>`;
}
function App() {
  const [room, set] = useState(() => { try { return JSON.parse(store.get('host')); } catch { return null; } });
  if (room?.code) return html`<${Room} room=${room}/>`;
  return html`<${Gate}><${Rooms} onOpen=${r => { store.set('host', JSON.stringify(r)); set(r); }}/></${Gate}>`;
}
render(html`<${App}/>`, document.getElementById('app'));
