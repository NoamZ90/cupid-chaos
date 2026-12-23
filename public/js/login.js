import { html, useState, useEffect } from '/vendor/preact.js';
import { api, store } from './net.js';
import { Logo } from './art.js';
export function Gate({ children }) {
  const [st, set] = useState(null), [pw, setPw] = useState(''), [err, setErr] = useState(''), [show, setShow] = useState(false);
  useEffect(() => { api('status').then(r => set(r)); }, []);
  if (!st) return html`<p class="boot">טוען…</p>`;
  if (st.ok) return children;
  if (st.error) return html`<div class="solo"><h1>${st.error}</h1><button class="btn" onClick=${() => location.reload()}>לנסות שוב</button></div>`;
  return html`<div class="solo"><${Logo}/><form onSubmit=${async e => { e.preventDefault(); const r = await api(st.setup ? 'setup' : 'login', { password: pw }); if (r.token) { store.set('admin', r.token); set({ ok: true }); } else setErr(r.error); }}>
    <label for="pw">${st.setup ? 'בחירת סיסמת מנחה (לפחות 6 תווים)' : 'סיסמת מנחה'}</label><input id="pw" type=${show ? 'text' : 'password'} dir="ltr" autocapitalize="off" autocorrect="off" spellcheck="false" autocomplete=${st.setup ? 'new-password' : 'current-password'} value=${pw} onInput=${e => { setPw(e.target.value); setErr(''); }}/><label class="chk"><input type="checkbox" checked=${show} onChange=${e => setShow(e.target.checked)}/>להציג את הסיסמה</label>${/[א-ת]/.test(pw) && html`<p class="dimt">שימו לב, המקלדת בעברית</p>`}<p class="err" role="alert">${err}</p><button class="btn big" disabled=${pw.length < 6}>${st.setup ? 'שמירה וכניסה' : 'כניסה'}</button></form>${st.setup && html`<p class="dimt">הסיסמה הזו פותחת את מסך המנחה ואת מערכת הניהול. לשמור אותה במקום בטוח.</p>`}</div>`;
}
