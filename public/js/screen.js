import { html, render, useState } from '/vendor/preact.js';
import { useRoom, keepAwake } from './net.js';
import { Stage, useEvents } from './stage.js';
import { unlock } from './sound.js';
const code = new URLSearchParams(location.search).get('code');
keepAwake();
function App() {
  const [on, setOn] = useState(false), [ev, push] = useEvents(() => on);
  const { v, online, send } = useRoom(code, () => ({ role: 'screen' }), { ev: push });
  if (!code || v?.t === 'noroom') return html`<div class="solo"><h1>החדר לא נמצא</h1><p>פתחו את מסך ההקרנה מתוך מסך המנחה.</p><a class="btn" href="/host">למסך המנחה</a></div>`;
  if (!v) return html`<p class="boot">מתחברים…</p>`;
  return html`<div class="full" onDblClick=${() => document.documentElement.requestFullscreen?.()}><${Stage} v=${v} sound=${on} ev=${ev} onZero=${() => send({ t: 'tick' })}/>${!on && html`<button class="btn snd" onClick=${() => { unlock(); setOn(true); document.documentElement.requestFullscreen?.().catch(() => {}); }}>הפעלת סאונד ומסך מלא</button>`}${!online && html`<div class="off">מתחברים מחדש…</div>`}</div>`;
}
render(html`<${App}/>`, document.getElementById('app'));
