import { useState, useEffect, useRef } from '/vendor/preact.js';
export const store = {
  get(k) { try { return localStorage.getItem('komuna:' + k); } catch { return null; } },
  set(k, v) { try { v == null ? localStorage.removeItem('komuna:' + k) : localStorage.setItem('komuna:' + k, v); } catch { /* גלישה פרטית */ } },
};
let offset = null;
export const serverNow = () => Date.now() + (offset || 0);

// חיבור חי עם התחברות מחדש אוטומטית
export function openRoom(code, hello, onMsg, onLink) {
  let ws, dead = false, tries = 0, timer, beat, lastPong = 0;
  const go = () => {
    clearTimeout(timer);
    if (dead) return;
    const me = ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?code=${code}`);
    me.onopen = () => { tries = 0; lastPong = Date.now(); onLink(true); for (let i = 0; i < 3; i++) setTimeout(() => send({ t: 'sync', c: Date.now() }), i * 400); send({ t: 'hello', ...hello() }); };
    me.onmessage = e => {
      lastPong = Date.now();
      if (e.data === 'pong') return;
      const m = JSON.parse(e.data);
      if (m.t === 'sync') { const o = m.s - (m.c + Date.now()) / 2, rtt = Date.now() - m.c; if (offset == null || rtt < best) { best = rtt; offset = o; } return; }
      if (m.t === 'noroom') dead = true;
      onMsg(m);
    };
    me.onclose = () => { if (ws !== me || dead) return; onLink(false); timer = setTimeout(go, Math.min(4000, 300 * 2 ** tries++)); };
  };
  let best = 1e9;
  const send = o => { if (ws?.readyState === 1) { ws.send(JSON.stringify(o)); return true; } return false; };
  const wake = () => { if (document.visibilityState !== 'visible' || dead) return; if (!ws || ws.readyState > 1) { tries = 0; go(); } else if (ws.readyState === 1) { const t = Date.now(); ws.send('ping'); setTimeout(() => { if (lastPong < t && ws?.readyState === 1) { const old = ws; ws = null; old.close(); onLink(false); go(); } }, 2500); } };
  document.addEventListener('visibilitychange', wake); addEventListener('online', wake); addEventListener('pageshow', wake);
  beat = setInterval(() => { if (document.visibilityState === 'visible') wake(); }, 20000);
  go();
  return { send, close() { dead = true; clearInterval(beat); clearTimeout(timer); ws?.close(); document.removeEventListener('visibilitychange', wake); removeEventListener('online', wake); removeEventListener('pageshow', wake); } };
}
export function useRoom(code, hello, handlers = {}) {
  const [v, setV] = useState(null), [online, setOnline] = useState(true), [note, setNote] = useState(null), ref = useRef(null), h = useRef(handlers);
  h.current = handlers;
  useEffect(() => {
    if (!code) return;
    setV(null);
    ref.current = openRoom(code, hello, m => {
      if (m.t === 'state') setV(m);
      else if (m.t === 'err' || m.t === 'ok') setNote({ text: m.m, bad: m.t === 'err', at: Date.now() });
      else h.current[m.t] ? h.current[m.t](m) : setV(m);
    }, setOnline);
    return () => ref.current.close();
  }, [code]);
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(null), 3200); return () => clearTimeout(t); }, [note]);
  return { v, setV, online, note, setNote, send: o => ref.current?.send(o) || (setNote({ text: 'אין חיבור כרגע, מנסים שוב…', bad: true }), false) };
}
export async function api(op, body = {}) {
  const r = await fetch('/api/admin', { method: 'POST', headers: { 'content-type': 'application/json', authorization: store.get('admin') || '' }, body: JSON.stringify({ op, ...body }) }).catch(() => null);
  if (!r) return { error: 'אין חיבור לשרת' };
  return r.json().catch(() => ({ error: 'תשובה לא תקינה מהשרת' }));
}
export function keepAwake() {
  const ask = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').catch(() => {}); };
  ask(); document.addEventListener('visibilitychange', ask); document.addEventListener('click', ask, { once: true });
}
