import { html } from '/vendor/preact.js';
const face = (x, y, k = 1, c = '#1a0f08') => html`<g transform=${`translate(${x} ${y}) scale(${k})`} fill=${c}><circle cx="-6" r="2.4"/><circle cx="6" r="2.4"/><path d="M-5 6q5 5 10 0" fill="none" stroke=${c} stroke-width="2.2" stroke-linecap="round"/></g>`;
// חפצים מהקומונה, כל אחד עם פרצוף
const A = [
  ['קומקום', '#ff6a13', html`<path d="M44 26c8 0 8 12-1 13" fill="none" stroke="#fff1d6" stroke-width="4"/><path d="M18 24h27l4 26H14z" fill="#fff1d6"/><path d="M17 30 7 24" stroke="#fff1d6" stroke-width="5" stroke-linecap="round"/><path d="M22 24c0-9 19-9 19 0z" fill="#d9420b"/><circle cx="31.500" cy="15" r="3" fill="#ffc23d"/>${face(31, 36)}`],
  ['טוסטר', '#ffc23d', html`<rect x="20" y="10" width="24" height="18" rx="6" fill="#c9843c"/><rect x="10" y="22" width="44" height="30" rx="9" fill="#d9420b"/><rect x="54" y="30" width="5" height="8" rx="2" fill="#1a0f08"/>${face(32, 35, 1.050, '#fff1d6')}`],
  ['גרב', '#7a2e10', html`<path d="M22 8h20v26l10 8c6 6 0 14-7 13l-17-5c-5-2-6-5-6-10z" fill="#fff1d6"/><path d="M22 8h20v7H22z" fill="#ff6a13"/><path d="M22 19h20v4H22z" fill="#ffc23d"/>${face(32, 32)}`],
  ['קקטוס', '#fff1d6', html`<path d="M24 46V20a8 8 0 0 1 16 0v26z" fill="#4c8a4a"/><path d="M24 34h-5a5 5 0 0 1-5-5v-4M40 30h5a5 5 0 0 0 5-5v-3" fill="none" stroke="#4c8a4a" stroke-width="6" stroke-linecap="round"/><path d="M19 44h26l-3 12H22z" fill="#ff6a13"/><circle cx="32" cy="11" r="4" fill="#d9420b"/>${face(32, 26, .8)}`],
  ['סיר', '#d9420b', html`<path d="M12 28h40v16a10 10 0 0 1-10 10H22a10 10 0 0 1-10-10z" fill="#ffc23d"/><path d="M6 32h6M52 32h6" stroke="#ffc23d" stroke-width="5" stroke-linecap="round"/><path d="M12 25h40" stroke="#fff1d6" stroke-width="5" stroke-linecap="round"/><path d="M24 18c-3-4 3-5 0-9M36 18c-3-4 3-5 0-9" stroke="#fff1d6" stroke-width="2.500" fill="none"/>${face(32, 38)}`],
  ['פיתה', '#3d2a1e', html`<circle cx="32" cy="34" r="22" fill="#e9b872"/><path d="M12 25c8-9 32-9 40 0" fill="#5f9e4d"/><circle cx="24" cy="21" r="4" fill="#d9420b"/><circle cx="38" cy="19" r="4" fill="#8a5a2b"/>${face(32, 37)}`],
  ['אבוקדו', '#ffc23d', html`<path d="M32 7c9 0 9 13 14 22 7 14-1 28-14 28S11 43 18 29c5-9 5-22 14-22z" fill="#3f6b34"/><path d="M32 13c6 0 6 11 10 18 5 11-1 21-10 21s-15-10-10-21c4-7 4-18 10-18z" fill="#d6e08a"/><circle cx="32" cy="41" r="8" fill="#8a5a2b"/>${face(32, 28, .8)}`],
  ['מגב', '#ff6a13', html`<path d="M32 4v26" stroke="#8a5a2b" stroke-width="5" stroke-linecap="round"/><path d="M16 30h32l5 24-7-4-6 6-8-5-8 5-6-6-7 4z" fill="#fff1d6"/><rect x="18" y="25" width="28" height="8" rx="4" fill="#1a0f08"/>${face(32, 40)}`],
  ['מקרר', '#7a2e10', html`<rect x="16" y="6" width="32" height="50" rx="7" fill="#fff1d6"/><path d="M16 24h32" stroke="#7a2e10" stroke-width="3"/><path d="M42 12v7M42 29v9" stroke="#ff6a13" stroke-width="3.500" stroke-linecap="round"/>${face(30, 36)}`],
  ['מנורה', '#5b2a12', html`<path d="M22 10h20l9 24H13z" fill="#ffc23d"/><path d="M32 34v16" stroke="#fff1d6" stroke-width="4"/><path d="M20 54h24" stroke="#fff1d6" stroke-width="6" stroke-linecap="round"/>${face(32, 23)}`],
  ['כפכף', '#fff1d6', html`<rect x="18" y="5" width="28" height="54" rx="14" fill="#ff6a13"/><path d="M32 14 20 32M32 14l12 18" stroke="#1a0f08" stroke-width="5" stroke-linecap="round"/>${face(32, 42)}`],
  ['ספה', '#d9420b', html`<rect x="12" y="16" width="40" height="28" rx="10" fill="#ffc23d"/><rect x="5" y="28" width="12" height="22" rx="6" fill="#e59a1c"/><rect x="47" y="28" width="12" height="22" rx="6" fill="#e59a1c"/><rect x="14" y="38" width="36" height="12" rx="4" fill="#fff1d6"/><path d="M13 52v4M51 52v4" stroke="#1a0f08" stroke-width="4"/>${face(32, 27)}`],
];
export const AVATARS = A.map(a => a[0]);
export const Avatar = ({ i = 0, cls = '' }) => html`<svg class=${'av ' + cls} viewBox="0 0 64 64" role="img" aria-label=${A[i]?.[0]}><circle cx="32" cy="32" r="32" fill=${A[i]?.[1]}/><g transform="translate(6.400 6.400) scale(.8)">${A[i]?.[2]}</g></svg>`;

// הבית: שישה חלונות, אחד לכל גרעינר
const W = [[70, 122], [150, 122], [230, 122], [70, 212], [150, 212], [230, 212]];
export function House({ members = [], lit = () => true, labels = false, cls = '' }) {
  return html`<svg class=${'house ' + cls} viewBox="0 0 300 290" aria-hidden="true">
    <path d="M4 112 150 8l146 104-13 18L150 36 17 130z" fill="#d9420b"/><path d="M26 118 150 34l124 84v164H26z" fill="#ff6a13"/><path d="M26 118 150 34l124 84v10L150 46 26 128z" fill="#b5360a"/>
    <rect x="222" y="26" width="26" height="54" fill="#b5360a"/>
    ${W.map(([x, y], k) => { const m = members[k], on = lit(m, k); return html`<g key=${k} class=${'win' + (on ? ' on' : '')} style=${`--dl:${k * .07}s`}>
      <rect x=${x - 32} y=${y - 27} width="64" height=${labels ? 62 : 66} rx="8" fill="#3a1606"/><rect class="pane" x=${x - 27} y=${y - 22} width="54" height=${labels ? 52 : 56} rx="5"/>
      ${labels && m ? html`<text x=${x} y=${y + 2} text-anchor="middle" class="wn">${m.name}</text><text x=${x} y=${y + 23} text-anchor="middle" class="wc">${m.count ?? ''}</text>`
      : html`<path d=${`M${x} ${y - 22}v56M${x - 27} ${y + 5}h54`} stroke="#3a1606" stroke-width="5"/>`}</g>`; })}
    <path d="M10 284h280" stroke="#ffc23d" stroke-width="6" stroke-linecap="round"/></svg>`;
}
export const Logo = ({ cls = '' }) => html`<div class=${'logo ' + cls}><${House}/><h1><small>מי מכיר את</small>הקומונה?</h1></div>`;

const ray = html`<g class="rays" stroke="#ffc23d" stroke-width="2" opacity=".55">${Array.from({ length: 12 }, (_, i) => html`<path key=${i} d="M60 8v14" transform=${`rotate(${i * 30} 60 60)`}/>`)}</g>`;
export const CARDS = {
  double: { name: 'כפול או כלום', desc: 'הניקוד בשאלה הבאה מוכפל. טעיתם? לא קיבלתם כלום.', when: 'לפני שהשאלה נחשפת', hue: '#ff6a13', art: html`${ray}<circle cx="46" cy="66" r="25" fill="#b87a12"/><circle cx="46" cy="62" r="25" fill="#ffc23d"/><circle cx="46" cy="62" r="18" fill="none" stroke="#b87a12" stroke-width="3"/><circle cx="76" cy="58" r="25" fill="#b87a12"/><circle cx="76" cy="54" r="25" fill="#ffdd85"/><text x="76" y="65" text-anchor="middle" class="art-n">×2</text>` },
  steal: { name: 'גניבת נקודות', desc: '200 נקודות עוברות מהמקום הראשון אליכם. בלי רגשות אשם.', when: 'בין שאלות, אם אתם לא במקום הראשון', hue: '#7a2e10', art: html`${ray}<path d="M44 40c-14 12-20 26-20 38 0 14 14 20 36 20s36-6 36-20c0-12-6-26-20-38z" fill="#c9843c"/><path d="M42 26c8 6 28 6 36 0l-4 14H46z" fill="#e9b872"/><path d="M44 40h32" stroke="#7a2e10" stroke-width="5" stroke-linecap="round"/><circle cx="60" cy="70" r="16" fill="#ffc23d"/><text x="60" y="77" text-anchor="middle" class="art-n sm">200</text>` },
};
export const PowerCard = ({ id, state = 'ready', big, left }) => { const c = CARDS[id]; return html`<div class=${`pcard s-${state}${big ? ' big' : ''}`} style=${`--hue:${c.hue}`}><div class="pc-in"><svg viewBox="0 0 120 112" aria-hidden="true">${c.art}</svg><b>${c.name}</b>${big && html`<p>${c.desc}</p>`}</div>${left > 0 && html`<span class="pc-left">×${left}</span>`}${state !== 'ready' && html`<span class="pc-tag">${{ used: 'נוצל', armed: 'דרוך', pending: 'ממתין' }[state]}</span>`}</div>`; };
export const Face = ({ m, cls = '' }) => (m?.photo ? html`<img class=${'face ' + cls} src=${'/img/' + m.photo} alt=${m.name}/>` : html`<span class=${'face ltr ' + cls} aria-hidden="true">${m?.name?.[0]}</span>`);
export const LETTERS = ['א', 'ב', 'ג', 'ד', 'ה', 'ו'];
export const fmt = n => (n ?? 0).toLocaleString('en');
export const Flame = ({ out }) => html`<svg class=${'flame' + (out ? ' out' : '')} viewBox="0 0 40 52" aria-hidden="true"><path class="f1" d="M20 2c3 13 17 17 17 33a17 15 0 0 1-34 0c0-9 7-12 8-21 5 2 6 6 6 9 3-6 5-13 3-21z"/><path class="f2" d="M20 26c1 6 8 8 8 14a8 8 0 0 1-16 0c0-6 6-8 8-14z"/>${out && html`<g class="smoke"><circle cx="16" cy="14" r="5"/><circle cx="24" cy="6" r="7"/></g>`}</svg>`;
export function confetti(ms = 6000) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.className = 'confetti'; document.body.append(c);
  const w = c.width = innerWidth, h = c.height = innerHeight, col = ['#ff6a13', '#ffc23d', '#fff1d6', '#d9420b'], n = Math.min(220, w / 5);
  const P = Array.from({ length: n }, () => ({ x: Math.random() * w, y: -Math.random() * h, r: 4 + Math.random() * 7, v: 2 + Math.random() * 3.5, a: Math.random() * 6, s: .04 + Math.random() * .12, c: col[Math.random() * 4 | 0] })), t0 = performance.now();
  (function f(t) { x.clearRect(0, 0, w, h); const end = t - t0 > ms; let live = 0; for (const p of P) { p.y += p.v; p.a += p.s; p.x += Math.sin(p.a) * 1.2; if (p.y > h + 20) { if (end) continue; p.y = -20; } live++; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.scale(1, Math.cos(p.a * 2)); x.fillStyle = p.c; x.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); x.restore(); } live ? requestAnimationFrame(f) : c.remove(); })(t0);
}
