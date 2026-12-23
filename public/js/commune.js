import { html, render, useState } from '/vendor/preact.js';
import { useRoom, store, keepAwake } from './net.js';
import { Logo, Face, LETTERS } from './art.js';
import { play } from './sound.js';
const P = new URLSearchParams(location.search), code = P.get('code'), key = P.get('key'); keepAwake();
function App() {
  const [member, setM] = useState(store.get('cm:' + code));
  const { v, send, online, note } = useRoom(code, () => ({ role: 'commune', key, member: store.get('cm:' + code) }), { ev() {} });
  const pick = id => { store.set('cm:' + code, id); setM(id); send({ t: 'hello', role: 'commune', key, member: id }); };
  if (!code || v?.t === 'noroom' || v?.t === 'denied') return html`<main class="phone center"><${Logo}/><h2>${v?.m || 'צריך קישור מהמנחה'}</h2><p>המנחה יכול להציג ברקוד לגרעינרים מתוך תפריט ההגדרות.</p></main>`;
  if (!v) return html`<p class="boot">מתחברים…</p>`;
  if (v.t === 'pick') return html`<main class="phone center"><h1 class="disp">איזה גרעינר את/ה?</h1><div class="fams">${v.members.map(m => html`<button key=${m.id} onClick=${() => pick(m.id)}><${Face} m=${m}/><b>${m.name}</b></button>`)}</div></main>`;
  const { me, q } = v, act = me.mine && ['question', 'votes'].includes(v.phase);
  return html`<main class="phone play"><header class="me"><${Face} m=${me.member}/><div><b>${me.member?.name}</b><small>גרעינר/ית על הקו</small></div><button class="link" onClick=${() => { store.set('cm:' + code, null); location.reload(); }}>זה לא אני</button></header><section class="body">
    ${act ? html`<div class="padw"><p class="mine">השאלה הזו עליך. כולם מנחשים מה תבחר/י, אז לענות בכנות ובשקט</p><h2 class="pq">${q.text}</h2><div class=${'pad n' + q.options.length + (me.answer != null ? ' done' : '')}>${q.options.map((o, i) => html`<button key=${i} class=${`tile c${i}${me.answer === i ? ' picked' : ''}`} disabled=${me.answer != null} onClick=${() => { play('tap'); send({ t: 'answer', i }); }}><span class="lt">${LETTERS[i]}</span><span class="tx">${o.text}</span></button>`)}</div>${me.answer != null && html`<p class="st">ננעל. לא לגלות לאף אחד</p>`}</div>`
    : html`<div class="wait"><h2>${me.mine && v.phase === 'intro' ? 'תתכוננו, השאלה הבאה עליך!' : 'בהיכון'}</h2><p>כשתגיע שאלה בשבילך היא תופיע כאן. להשאיר את המסך פתוח.</p></div>`}</section>${note && html`<div class="toast bad" role="alert">${note.text}</div>`}${!online && html`<div class="off">מתחברים מחדש…</div>`}</main>`;
}
render(html`<${App}/>`, document.getElementById('app'));
