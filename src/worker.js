import { DurableObject } from 'cloudflare:workers';
import * as G from './engine.js';
import { MEMBERS, ROUNDS, QUESTIONS, REHEARSAL } from './seed.js';
import { cleanQuestion, cleanMember, cleanRound } from './bank.js';

const rid = (n = 20) => [...crypto.getRandomValues(new Uint8Array(n))].map(b => (b % 36).toString(36)).join('');
const json = (o, status = 200) => Response.json(o, { status, headers: { 'cache-control': 'no-store' } });
const lib = env => env.LIBRARY.get(env.LIBRARY.idFromName('main'));
const room = (env, code) => env.ROOMS.get(env.ROOMS.idFromName('room-' + code));

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    try {
      if (url.pathname === '/ws') {
        const code = url.searchParams.get('code') || '';
        if (!/^\d{4}$/.test(code)) return json({ error: 'קוד חדר לא תקין' }, 400);
        return room(env, code).fetch(req);
      }
      if (url.pathname.startsWith('/img/')) return lib(env).fetch(req);
      if (url.pathname === '/api/image' && req.method === 'POST') return lib(env).fetch(req);
      if (url.pathname === '/api/room-exists') {
        const code = url.searchParams.get('code') || '';
        return json({ ok: /^\d{4}$/.test(code) && await room(env, code).exists() });
      }
      if (url.pathname === '/api/admin' && req.method === 'POST') {
        const body = await req.json(), token = req.headers.get('authorization') || '';
        if (body.op === 'createRoom') {
          if (!await lib(env).check(token)) return json({ error: 'צריך להתחבר מחדש', auth: true }, 401);
          const bank = body.rehearsal ? { members: (await lib(env).bank()).members, ...REHEARSAL } : await lib(env).bank();
          for (let i = 0; i < 30; i++) {
            const code = String(1000 + crypto.getRandomValues(new Uint32Array(1))[0] % 9000), key = rid(24);
            if (await room(env, code).create(code, key, rid(12), bank, !!body.rehearsal)) {
              await lib(env).rememberRoom({ code, key, at: Date.now(), rehearsal: !!body.rehearsal });
              return json({ code, key });
            }
          }
          return json({ error: 'לא נמצא קוד פנוי, נסו שוב' }, 503);
        }
        const r = await lib(env).admin(body, token);
        return json(r, r.auth ? 401 : r.error ? 400 : 200);
      }
      return json({ error: 'לא נמצא' }, 404);
    } catch (e) {
      console.error(e);
      return json({ error: 'משהו השתבש בשרת, נסו שוב' }, 500);
    }
  },
};

// ===================== חדר משחק =====================
export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => { this.s = G.migrate(await ctx.storage.get('state') || null); });
  }
  exists() { return !!this.s; }
  async create(code, key, communeKey, bank, rehearsal) {
    if (this.s) return false;
    this.s = G.createRoom({ code, bank, hostKey: key, communeKey, now: Date.now(), rehearsal });
    await this.save();
    return true;
  }
  async save() {
    await this.ctx.storage.put('state', this.s);
    await this.ctx.storage.setAlarm(G.deadline(this.s) ?? Date.now() + 48 * 3600e3);
  }
  async alarm() {
    if (!this.s) return;
    if (G.deadline(this.s) != null) {
      // האזעקה עלולה להקדים בכמה מילישניות
      const wait = G.deadline(this.s) - Date.now();
      if (wait > 0) await new Promise(r => setTimeout(r, wait));
      if (G.tick(this.s, Date.now())) this.broadcast();
      return this.save();
    }
    if (this.ctx.getWebSockets().length) return this.save();
    await this.ctx.storage.deleteAll(); this.s = null; // חדר נטוש נמחק אחרי 48 שעות
  }
  async fetch(req) {
    if (req.headers.get('upgrade') !== 'websocket') return json({ error: 'websocket בלבד' }, 426);
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    if (!this.s) { server.send(JSON.stringify({ t: 'noroom' })); server.close(4004, 'no room'); }
    return new Response(null, { status: 101, webSocket: client });
  }
  socks() { return this.ctx.getWebSockets().map(ws => ({ ws, a: ws.deserializeAttachment() || {} })).filter(x => x.ws.readyState === 1); }
  send(ws, o) { try { ws.send(JSON.stringify(o)); } catch { /* נסגר */ } }
  syncOnline(except) {
    const on = new Set(this.socks().filter(x => x.ws !== except && x.a.role === 'player').map(x => x.a.id));
    let changed = false;
    for (const p of Object.values(this.s.players)) { if (p.online !== on.has(p.id)) changed = true; p.online = on.has(p.id); }
    return changed;
  }
  push({ ws, a }) { if (['player', 'host', 'screen', 'commune'].includes(a.role)) this.send(ws, G.view(this.s, a.role, a.id, Date.now())); }
  broadcast(events = [], only) {
    const list = this.socks();
    for (const e of events) for (const x of list) if (x.a.role) this.send(x.ws, { t: 'ev', ...e });
    for (const x of list) if (!only || only(x.a)) this.push(x);
  }
  async webSocketMessage(ws, raw) {
    if (!this.s) return this.send(ws, { t: 'noroom' });
    if (typeof raw !== 'string' || raw.length > 4000) return;
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    const now = Date.now(), a = ws.deserializeAttachment() || {}, s = this.s;
    try {
      if (m.t === 'sync') return this.send(ws, { t: 'sync', c: m.c, s: now });
      if (m.t === 'hello') return await this.hello(ws, m);
      if (m.t === 'join') return await this.join(ws, m, now);
      if (m.t === 'tick') { if (G.tick(s, now)) { this.broadcast(); await this.save(); } return; }
      if (a.role === 'player') {
        const before = G.stageKey(s), ev = G.playerAction(s, a.id, m, now), same = G.stageKey(s) === before;
        // תשובה בודדת מעדכנת רק את השולח ואת המסכים, כדי לא להציף את כל הטלפונים
        this.broadcast(ev, same && m.t !== 'card' ? x => x.id === a.id || x.role === 'host' || x.role === 'screen' : null);
        return await this.save();
      }
      if (a.role === 'commune') { G.communeAnswer(s, a.id, m.i, now); this.broadcast(); return await this.save(); }
      if (a.role === 'host') {
        if (m.t === 'reloadBank') {
          if (s.phase !== 'lobby') throw new G.GameError('אפשר לרענן שאלות רק בחדר ההמתנה');
          if (!s.rehearsal) G.loadBank(s, await lib(this.env).bank());
          this.send(ws, { t: 'ok', m: 'השאלות עודכנו מהמאגר' });
        } else if (m.t === 'reclaim') this.reclaim(m);
        else {
          const ev = G.hostAction(s, m, now);
          if (m.t === 'kick') for (const x of this.socks()) if (x.a.id === m.pid) { this.send(x.ws, { t: 'gone', kicked: true }); x.ws.serializeAttachment({}); }
          this.broadcast(ev); return await this.save();
        }
        this.broadcast(); return await this.save();
      }
    } catch (e) {
      if (!(e instanceof G.GameError)) console.error(e);
      this.send(ws, { t: 'err', m: e instanceof G.GameError ? e.message : 'משהו השתבש, נסו שוב' });
      this.push({ ws, a: ws.deserializeAttachment() || {} });
    }
  }
  attach(ws, a) { ws.serializeAttachment(a); this.syncOnline(); }
  needJoin(ws) { this.send(ws, { t: 'needJoin', code: this.s.code, members: this.s.members.map(({ id, name, family, photo }) => ({ id, name, family, photo })), taken: G.takenSelves(this.s), locked: this.s.settings.locked, over: this.s.phase === 'ceremony' }); }
  async hello(ws, m) {
    const s = this.s;
    if (m.role === 'host') {
      if (m.key !== s.hostKey) return this.send(ws, { t: 'denied', m: 'אין הרשאת מנחה לחדר הזה' });
      this.attach(ws, { role: 'host' });
    } else if (m.role === 'screen') this.attach(ws, { role: 'screen' });
    else if (m.role === 'commune') {
      if (m.key !== s.communeKey) return this.send(ws, { t: 'denied', m: 'הקישור לא תקין. בקשו מהמנחה קישור חדש' });
      if (!s.members.some(x => x.id === m.member)) return this.send(ws, { t: 'pick', members: s.members.map(({ id, name, photo }) => ({ id, name, photo })) });
      this.attach(ws, { role: 'commune', id: m.member });
    } else {
      const p = m.token && Object.values(s.players).find(x => x.token === m.token);
      if (!p) return this.needJoin(ws);
      this.attach(ws, { role: 'player', id: p.id });
      this.broadcast([], x => x.role === 'host' || x.role === 'screen');
      this.push({ ws, a: { role: 'player', id: p.id } });
      return this.save();
    }
    this.push({ ws, a: ws.deserializeAttachment() });
  }
  async join(ws, m, now) {
    const a = ws.deserializeAttachment() || {};
    if (a.role === 'player') return;
    this.syncOnline();
    const r = G.join(this.s, m, { id: rid(8), token: rid(28) }, now);
    if (r.taken) {
      if (r.taken.online) throw new G.GameError('השם הזה כבר תפוס. נסו שם אחר');
      const s = this.s;
      if (!s.alerts.some(x => x.kind === 'reclaim' && x.pid === r.taken.id)) s.alerts.push({ id: ++s.seq, kind: 'reclaim', pid: r.taken.id, name: r.taken.name, avatar: r.taken.avatar });
      ws.serializeAttachment({ pending: r.taken.id });
      this.send(ws, { t: 'waiting', name: r.taken.name });
    } else {
      const p = r.player;
      this.attach(ws, { role: 'player', id: p.id });
      this.send(ws, { t: 'joined', token: p.token });
      const fam = this.s.members.find(x => x.id === p.family);
      return this.broadcast([{ kind: 'join', name: p.name, avatar: p.avatar, family: fam?.family }]), this.save();
    }
    this.broadcast([], x => x.role === 'host'); await this.save();
  }
  // חזרה למשחק מטלפון אחר או אחרי ניקוי דפדפן, באישור המנחה
  reclaim({ id, ok }) {
    const s = this.s, al = s.alerts.find(x => x.id === id && x.kind === 'reclaim');
    if (!al) return;
    s.alerts = s.alerts.filter(x => x !== al);
    const p = s.players[al.pid];
    for (const x of this.socks()) if (x.a.pending === al.pid) {
      if (ok && p) { ok = false; p.token = rid(28); this.attach(x.ws, { role: 'player', id: p.id }); this.send(x.ws, { t: 'joined', token: p.token }); }
      else { x.ws.serializeAttachment({}); this.send(x.ws, { t: 'err', m: 'המנחה לא אישר. נסו שם אחר' }); this.needJoin(x.ws); }
    }
  }
  async webSocketClose(ws) { await this.left(ws); }
  async webSocketError(ws) { await this.left(ws); }
  async left(ws) {
    if (!this.s) return;
    const a = ws.deserializeAttachment() || {};
    if (a.role === 'player' && this.syncOnline(ws)) { this.broadcast([], x => x.role === 'host' || x.role === 'screen'); await this.save(); }
  }
}

// ===================== מאגר קבוע =====================
const enc = new TextEncoder();
async function hash(pw, salt) {
  const k = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 60000 }, k, 256);
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
export class Library extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.fails = [];
    ctx.blockConcurrencyWhile(async () => {
      const st = ctx.storage;
      if (!await st.get('members')) {
        await st.put({ members: MEMBERS, rounds: ROUNDS, order: QUESTIONS.map(q => q.id) });
        for (const q of QUESTIONS) await st.put('q:' + q.id, q);
      }
    });
  }
  async bank() {
    const st = this.ctx.storage, [members, rounds, order, map] = await Promise.all([st.get('members'), st.get('rounds'), st.get('order'), st.list({ prefix: 'q:' })]);
    return { members, rounds, questions: order.map(id => map.get('q:' + id)).filter(Boolean) };
  }
  async check(token) { return !!token && (await this.ctx.storage.get('tokens') || []).includes(token); }
  async rememberRoom(r) { const l = await this.ctx.storage.get('rooms') || []; await this.ctx.storage.put('rooms', [r, ...l].slice(0, 5)); }
  async login() {
    const token = rid(40), l = await this.ctx.storage.get('tokens') || [];
    await this.ctx.storage.put('tokens', [token, ...l].slice(0, 20));
    return { token };
  }
  async admin(b, token) {
    const st = this.ctx.storage, auth = await st.get('auth');
    if (b.op === 'status') return { setup: !auth, ok: await this.check(token) };
    if (b.op === 'setup') {
      if (auth) return { error: 'כבר הוגדרה סיסמה' };
      if (String(b.password || '').length < 6) return { error: 'לפחות 6 תווים' };
      const salt = rid(16); await st.put('auth', { salt, hash: await hash(b.password, salt) });
      return this.login();
    }
    if (b.op === 'login') {
      const now = Date.now(); this.fails = this.fails.filter(t => now - t < 60000);
      if (this.fails.length >= 8) return { error: 'יותר מדי ניסיונות. המתינו דקה' };
      if (!auth || await hash(String(b.password || ''), auth.salt) !== auth.hash) { this.fails.push(now); return { error: 'סיסמה שגויה' }; }
      return this.login();
    }
    if (!await this.check(token)) return { error: 'צריך להתחבר מחדש', auth: true };
    const bank = await this.bank();
    switch (b.op) {
      case 'get': return { ...bank, rooms: await this.liveRooms() };
      case 'saveQuestion': {
        const isNew = !bank.questions.some(q => q.id === b.q?.id), { q, problem } = cleanQuestion(b.q || {}, bank, isNew ? rid(10) : b.q.id);
        if (problem) return { error: problem };
        await st.put('q:' + q.id, q); if (isNew) await st.put('order', [...bank.questions.map(x => x.id), q.id]);
        return { q };
      }
      case 'import': {
        const good = [], bad = [];
        for (const [i, x] of (Array.isArray(b.list) ? b.list : []).slice(0, 300).entries()) {
          const { q, problem } = cleanQuestion(x || {}, bank, rid(10));
          if (problem) bad.push({ row: i + 1, why: problem }); else good.push(q);
        }
        if (b.dry) return { good: good.length, bad };
        for (const q of good) await st.put('q:' + q.id, q);
        await st.put('order', [...(b.replace ? [] : bank.questions.map(q => q.id)), ...good.map(q => q.id)]);
        if (b.replace) for (const q of bank.questions) await st.delete('q:' + q.id);
        return { good: good.length, bad };
      }
      case 'deleteQuestion': await st.delete('q:' + b.id); await st.put('order', bank.questions.map(q => q.id).filter(x => x !== b.id)); return { ok: true };
      case 'toggle': { const q = bank.questions.find(x => x.id === b.id); if (!q) return { error: 'לא נמצא' }; q.enabled = !!b.on; await st.put('q:' + q.id, q); return { ok: true }; }
      case 'order': { const ids = bank.questions.map(q => q.id), w = (b.ids || []).filter(x => ids.includes(x)); await st.put('order', [...new Set([...w, ...ids])]); return { ok: true }; }
      case 'members': {
        const list = (b.list || []).slice(0, 12).map(m => cleanMember(m, bank.members.some(x => x.id === m.id) ? m.id : rid(8)));
        if (!list.length || list.some(m => !m.name || !m.family)) return { error: 'לכל גרעינר צריך שם ומשפחה' };
        const gone = bank.members.filter(m => !list.some(x => x.id === m.id));
        const used = gone.find(m => bank.questions.some(q => q.memberId === m.id || q.options.some(o => o.memberId === m.id)));
        if (used) return { error: `יש שאלות שקשורות ל${used.name}. צריך לשנות או למחוק אותן קודם` };
        // שם שהשתנה מתעדכן גם בתשובות
        for (const m of list) { const old = bank.members.find(x => x.id === m.id); if (old && old.name !== m.name) for (const q of bank.questions) { let hit = false; for (const o of q.options) if (o.memberId === m.id && o.text === old.name) { o.text = m.name; hit = true; } if (hit) await st.put('q:' + q.id, q); } }
        await st.put('members', list); return { members: list };
      }
      case 'rounds': {
        const list = (b.list || []).slice(0, 20).map(r => cleanRound(r, bank.rounds.some(x => x.id === r.id) ? r.id : rid(8)));
        if (!list.length) return { error: 'צריך לפחות סבב אחד' };
        const gone = bank.rounds.find(r => !list.some(x => x.id === r.id) && bank.questions.some(q => q.round === r.id));
        if (gone) return { error: `בסבב "${gone.name}" יש עדיין שאלות. העבירו אותן קודם` };
        await st.put('rounds', list); return { rounds: list };
      }
      case 'exportPack': {
        const images = {}, ids = new Set([...bank.members.map(m => m.photo), ...bank.questions.flatMap(q => [q.image, ...q.options.map(o => o.image)])].filter(Boolean));
        for (const id of ids) { const x = await st.get('img:' + id); if (x) { let s = ''; const u = new Uint8Array(x.buf); for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); images[id] = `data:${x.type};base64,${btoa(s)}`; } }
        return { pack: 1, ...bank, images };
      }
      case 'restorePack': { // טעינת חבילת תוכן מלאה: מחליפה את כל המאגר
        const okId = (v, i, p) => (/^[a-z0-9]{1,24}$/i.test(v || '') ? v : p + i), pk = b.pack || {}, uniq = l => new Set(l.map(x => x.id)).size === l.length;
        const members = (pk.members || []).slice(0, 12).map((m, i) => cleanMember(m, okId(m.id, i, 'm'))), rounds = (pk.rounds || []).slice(0, 20).map((r, i) => cleanRound(r, okId(r.id, i, 'r')));
        if (!members.length || !rounds.length || members.some(m => !m.name || !m.family) || !uniq(members) || !uniq(rounds)) return { error: 'זו לא חבילת תוכן תקינה' };
        const next = { members, rounds }, qs = [];
        for (const [i, x] of (pk.questions || []).slice(0, 300).entries()) { const { q, problem } = cleanQuestion(x || {}, next, okId(x?.id, i, 'q')); if (problem) return { error: `שאלה ${i + 1}: ${problem}` }; qs.push(q); }
        if (!uniq(qs)) return { error: 'יש שאלות כפולות בחבילה' };
        for (const [id, url] of Object.entries(pk.images || {}).slice(0, 80)) {
          const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(url); if (!m || !/^[a-z0-9]{16,40}$/.test(id) || m[2].length > 2.2e6) return { error: 'יש בחבילה תמונה לא תקינה' };
          await st.put('img:' + id, { type: m[1], buf: Uint8Array.from(atob(m[2]), c => c.charCodeAt(0)).buffer });
        }
        for (const q of bank.questions) await st.delete('q:' + q.id);
        for (const q of qs) await st.put('q:' + q.id, q);
        await st.put({ members, rounds, order: qs.map(q => q.id) });
        return { good: qs.length, images: Object.keys(pk.images || {}).length };
      }
      case 'password': {
        if (String(b.password || '').length < 6) return { error: 'לפחות 6 תווים' };
        const salt = rid(16); await st.put('auth', { salt, hash: await hash(b.password, salt) }); await st.put('tokens', []);
        return this.login();
      }
    }
    return { error: 'פעולה לא מוכרת' };
  }
  async liveRooms() {
    const l = await this.ctx.storage.get('rooms') || [], out = [];
    for (const r of l) if (await room(this.env, r.code).exists()) out.push(r);
    return out;
  }
  async fetch(req) {
    const url = new URL(req.url), st = this.ctx.storage;
    if (req.method === 'POST') {
      if (!await this.check(req.headers.get('authorization'))) return json({ error: 'צריך להתחבר מחדש', auth: true }, 401);
      const buf = await req.arrayBuffer(), b = new Uint8Array(buf);
      const type = b[0] === 0xff && b[1] === 0xd8 ? 'image/jpeg' : b[0] === 0x89 && b[1] === 0x50 ? 'image/png' : b[8] === 0x57 && b[9] === 0x45 ? 'image/webp' : null;
      if (!type) return json({ error: 'אפשר להעלות JPG, PNG או WebP' }, 400);
      if (buf.byteLength > 1.6e6) return json({ error: 'התמונה גדולה מדי' }, 400);
      const id = rid(24); await st.put('img:' + id, { type, buf });
      return json({ id });
    }
    const x = await st.get('img:' + url.pathname.slice(5));
    return x ? new Response(x.buf, { headers: { 'content-type': x.type, 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex' } }) : new Response('not found', { status: 404 });
  }
}
