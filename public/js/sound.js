// כל הצלילים והמוזיקה מיוצרים כאן בקוד, בלי קבצים ובלי זכויות יוצרים של אחרים.
let ac, out, mus, dest, loop, held = false, muted = false;
export function unlock() { if (held) return; if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C(); out = ac.createGain(); mus = ac.createGain(); mus.connect(out); const c = ac.createDynamicsCompressor(); out.connect(c).connect(ac.destination); out.gain.value = muted ? 0 : .7; } if (ac.state !== 'running') ac.resume(); }
addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
export function setMuted(m) { muted = m; if (out) out.gain.value = m ? 0 : .7; }
const hz = n => 440 * 2 ** ((n - 69) / 12);
function tone(n, at = 0, len = .15, { type = 'triangle', vol = .3, to, cut } = {}) {
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(hz(n), t); if (to) o.frequency.exponentialRampToValueAtTime(hz(to), t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.001, t + len);
  let x = o; if (cut) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; o.connect(f); x = f; }
  x.connect(g).connect(dest || out); o.start(t); o.stop(t + len + .02);
}
let nb;
function noise(at = 0, len = .1, { vol = .2, f = 2000, to, type = 'bandpass', q = 1 } = {}) {
  if (!nb) { nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = nb; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(b).connect(g).connect(dest || out); s.start(t); s.stop(t + len + .02);
}
const chord = (ns, at, len, o) => ns.forEach(n => tone(n, at, len, o));
const kick = at => tone(45, at, .18, { type: 'sine', vol: .55, to: 28 });
const FX = {
  join() { tone(67, 0, .1); tone(74, .08, .16); },
  tap() { tone(76, 0, .06, { vol: .2 }); },
  tick() { tone(84, 0, .04, { type: 'square', vol: .1 }); },
  whoosh() { noise(0, .45, { f: 400, to: 5000, vol: .22 }); },
  open() { [60, 64, 67].forEach((n, i) => tone(n, i * .06, .18, { type: 'sawtooth', vol: .15, cut: 2600 })); },
  close() { chord([48, 54], 0, .5, { type: 'sawtooth', vol: .2, cut: 1200 }); kick(0); },
  drum() { for (let i = 0; i < 29; i++) noise(i * .05, .06, { f: 900, vol: .04 + i * .005, q: .6 }); },
  reveal() { kick(0); noise(0, .35, { type: 'highpass', f: 5000, vol: .07 }); },
  // צדקת: ארפג'ו עולה, אקורד מנצח ונצנוץ
  right() { [67, 72, 76, 79].forEach((n, i) => tone(n, i * .08, .16, { type: 'square', vol: .16, cut: 4000 })); chord([72, 76, 79, 84], .33, .75, { vol: .2 }); [91, 96, 100].forEach((n, i) => tone(n, .4 + i * .07, .3, { type: 'sine', vol: .14 })); noise(.33, .5, { type: 'highpass', f: 6500, vol: .1 }); },
  // טעית: באזר ואחריו טרומבון עצוב
  wrong() { chord([43, 44], 0, .28, { type: 'square', vol: .16, cut: 1400 }); [[58, .32, .2, 57], [56, .54, .2, 55], [54, .76, .75, 48]].forEach(([n, t, l, to]) => tone(n, t, l, { type: 'sawtooth', vol: .3, cut: 1500, to })); },
  gold() { [67, 72, 76, 79, 84, 88].forEach((n, i) => tone(n, i * .09, .5, { vol: .22 })); chord([60, 64, 67, 72], .55, 1.2, { type: 'sawtooth', vol: .1, cut: 3000 }); noise(.55, 1.2, { type: 'highpass', f: 6000, vol: .12 }); },
  card() { noise(0, .25, { f: 800, to: 6000, vol: .25 }); [72, 79, 84].forEach((n, i) => tone(n, .15 + i * .06, .3, { vol: .22 })); },
  steal() { [79, 76, 72, 67].forEach((n, i) => tone(n, i * .07, .1, { type: 'square', vol: .12 })); tone(60, .3, .35, { type: 'sine', vol: .4, to: 84 }); },
  fire() { noise(0, .6, { f: 300, to: 1800, vol: .1, q: .5 }); },
  board() { [60, 67, 72].forEach((n, i) => tone(n, i * .1, .16, { type: 'square', vol: .1 })); },
  place() { chord([55, 59, 62, 67], 0, 1, { type: 'sawtooth', vol: .13, cut: 2600 }); kick(0); noise(0, .8, { type: 'highpass', f: 5000, vol: .14 }); },
  win() { [[60, 0], [60, .16], [60, .32], [67, .48], [65, .8], [67, 1], [72, 1.2]].forEach(([n, t]) => chord([n, n + 4, n + 7], t, t > 1.1 ? 1.8 : .3, { type: 'sawtooth', vol: .12, cut: 3400 })); [0, .48, 1.2].forEach(kick); noise(1.2, 1.8, { type: 'highpass', f: 5000, vol: .2 }); },
};
export function play(name) { if (ac?.state === 'running' && !muted) FX[name]?.(); }
const LOOPS = {
  lobby: { step: .19, f(i) { const b = [43, 43, 46, 48][i >> 3 & 3]; if (i % 4 === 0) kick(0); if (i % 4 === 2) noise(0, .05, { type: 'highpass', f: 7000, vol: .07 }); if ([0, 3, 6].includes(i % 8)) tone(b, 0, .2, { type: 'sawtooth', vol: .16, cut: 500 }); if ([2, 5, 7].includes(i % 8)) tone([67, 70, 74, 72][i * 5 % 4], 0, .14, { vol: .07 }); } },
  think: { step: .25, f(i) { const b = [40, 40, 43, 41][i >> 3 & 3]; if (i % 2 === 0) tone(b, 0, .2, { type: 'sawtooth', vol: .15, cut: 420 }); if (i % 4 === 0) kick(0); tone([64, 71, 67, 71][i % 4], 0, .09, { vol: .045 }); } },
  tense: { step: .5, f(i) { if (i % 2 === 0) { kick(0); kick(.18); } if (i % 8 === 0) chord([38, 45, 53], 0, 4, { type: 'sawtooth', vol: .06, cut: 500 }); if (i % 4 === 3) tone(65 - i % 3, 0, .8, { type: 'sine', vol: .06 }); } },
};
export function music(name, vol = 1) {
  if (mus) mus.gain.value = vol;
  if (loop?.name === name) return; clearInterval(loop?.id); loop = null;
  if (!name) return; const L = LOOPS[name]; let i = 0, next = 0;
  loop = { name, id: setInterval(() => { if (ac?.state !== 'running' || muted) { next = 0; return; } if (ac.currentTime >= next) { dest = mus; L.f(i++); dest = null; next = Math.max(next + L.step, ac.currentTime + L.step - .06); } }, 20) };
}

// השהיה מלאה של כל הצלילים, כולל הקריין
export function hold(on) { held = on; if (ac) on ? ac.suspend() : ac.resume(); }
// ---------- קריין ----------
const clips = {}; let speaking = null, turn = 0;
const clip = i => (clips[i] ||= fetch(voUrl(i)).then(r => (r.ok ? r.arrayBuffer() : Promise.reject())).then(b => ac.decodeAudioData(b)).catch(() => null));
const voUrl = i => '/vo/' + i + '.mp3';
export function hush() { turn++; try { speaking?.stop(); } catch { /* כבר נגמר */ } speaking = null; }
export async function speak(i, delay = .4) {
  hush(); if (!ac) return; const me = turn, t = ac.currentTime + delay, buf = await clip(i); clip(i + 1);
  if (me !== turn || !buf) return;
  speaking = ac.createBufferSource(); const g = ac.createGain(); g.gain.value = 1.5; speaking.buffer = buf; speaking.connect(g).connect(out);
  const late = Math.max(0, ac.currentTime - t); speaking.start(Math.max(t, ac.currentTime), late); // נשארים מסונכרנים גם אם הטעינה התעכבה
}
