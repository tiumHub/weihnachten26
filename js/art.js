// Bildwelt "Festlich klar": Baum, Symbole, Joker, Icons als SVG- bzw. HTML-Strings.
// Übernommen aus design/stil_runde6.html (Baum p1b), stil_runde5.html (Symbole, Joker), stil_runde4.html (Stempel).
// Farben nur über CSS-Variablen aus tokens.css.

// ================= Werkzeuge =================
let U = 0;
const uid = p => p + (++U);
const f1 = n => n.toFixed(1), f2 = n => n.toFixed(2);
const mix = (a, p, b) => `color-mix(in srgb, ${a} ${p}%, ${b})`;
const halo = (id, color, a) => `<radialGradient id="${id}"><stop offset="0" style="stop-color:${color};stop-opacity:${a}"/><stop offset="1" style="stop-color:${color};stop-opacity:0"/></radialGradient>`;
const lin = (id, stops, x2 = 1, y2 = 0) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c]) => `<stop offset="${o}" style="stop-color:${c}"/>`).join("")}</linearGradient>`;
const sparkle = (x, y, s, col = "var(--mark)", extra = "") => `<path d="M${x} ${y - s}Q${x} ${y} ${x + s} ${y}Q${x} ${y} ${x} ${y + s}Q${x} ${y} ${x - s} ${y}Q${x} ${y} ${x} ${y - s}Z" style="fill:${col}" ${extra}/>`;
const GOLD = id => lin(id, [[0, mix("var(--mark)", 45, "white")], [.35, "var(--mark)"], [.55, mix("var(--mark)", 70, "black")], [.8, mix("var(--mark)", 60, "white")], [1, "var(--mark)"]], 1, 1);

// ================= Stern =================
function starPts(cx, cy, R) {
  const P = [], Q = [];
  for (let k = 0; k < 5; k++) {
    const a = (-90 + 72 * k) * Math.PI / 180, b = (-54 + 72 * k) * Math.PI / 180;
    P.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]);
    Q.push([cx + R * .42 * Math.cos(b), cy + R * .42 * Math.sin(b)]);
  }
  return { P, Q };
}
function facetStar(cx, cy, R, on, hid) {
  const L = on ? mix("var(--mark)", 55, "white") : mix(mix("var(--mark)", 70, "#a9a59b"), 80, "white");
  const D = on ? mix("var(--mark)", 80, "black") : mix(mix("var(--mark)", 70, "#a9a59b"), 80, "black");
  const { P, Q } = starPts(cx, cy, R);
  const haloC = on && hid ? `<circle class="star-halo" cx="${cx}" cy="${cy}" r="${R * 1.75}" fill="url(#${hid})"/>` : "";
  let s = "";
  for (let k = 0; k < 5; k++) {
    const q0 = Q[(k + 4) % 5];
    s += `<path d="M${cx} ${cy}L${f2(P[k][0])} ${f2(P[k][1])}L${f2(Q[k][0])} ${f2(Q[k][1])}Z" style="fill:${L}"/><path d="M${cx} ${cy}L${f2(q0[0])} ${f2(q0[1])}L${f2(P[k][0])} ${f2(P[k][1])}Z" style="fill:${D}"/>`;
  }
  // Drehpunkt = Sternmitte (sonst skaliert eine Animation vom Ursprung der Zeichnung aus, oben links)
  return `<g class="tree-star${on ? " on" : ""}" style="transform-origin:${f2(cx)}px ${f2(cy)}px">${haloC}<g style="opacity:${on ? 1 : .85}">${s}</g></g>`;
}

// ================= Baum: Proportion P1+ (Referenz Runde 6, p1b) =================
const PHI = (1 + Math.sqrt(5)) / 2, Y0 = 32, H = 186;
const P1B = { ratio: 1.42, bandR: Math.pow(PHI, .25), p: .86, flat: 1.6, bend: .08 };
function geo() {
  const P = P1B;
  const Wfull = H / P.ratio, bands = [1, P.bandR, P.bandR ** 2, P.bandR ** 3], sum = bands.reduce((a, b) => a + b);
  const B = [], T = [], W = []; let acc = 0;
  bands.forEach(h => { acc += h / sum; B.push(Y0 + H * acc); });
  B.forEach(b => { const rel = (b - Y0) / H; W.push(Wfull / 2 * Math.pow(rel, P.p)); });
  const c = P.flat * (Wfull / 2) / H;
  B.forEach((b, i) => T.push(i === 0 ? Y0 : Math.max(Y0, b - W[i] / c)));
  const bF = B[3], tw = Wfull * .17;
  return { T, B, W, Wfull, bend: P.bend, trunk: { w: tw, top: bF - 10, bot: bF + H * .095 }, star: { y: Y0 - 5, R: Wfull * .1 }, orn: Wfull * .042, arcW: Wfull * .24, apex: Y0 };
}
const outline = (g, i, bottom) => {
  const t = g.T[i], b = g.B[i], w = g.W[i], k = g.bend;
  return `M100 ${f1(t)}C${f1(100 + w * (.18 + k))} ${f1(t + (b - t) * (.35 + k))} ${f1(100 + w * (.62 + k * .6))} ${f1(t + (b - t) * (.8 + k * .4))} ${f1(100 + w)} ${f1(b - 2)}` + bottom +
    `C${f1(100 - w * (.62 + k * .6))} ${f1(t + (b - t) * (.8 + k * .4))} ${f1(100 - w * (.18 + k))} ${f1(t + (b - t) * (.35 + k))} 100 ${f1(t)}Z`;
};
const oddRound = x => { const n = Math.max(3, Math.round(x)); return n % 2 ? n : (x > n ? n + 1 : n - 1 < 3 ? 3 : n - 1); };
function bigArcs(g, i) {
  const n = oddRound(2 * g.W[i] / g.arcW), b = g.B[i], w = g.W[i], dip = Math.min(10, 2 * w / n * .4); let d = "";
  for (let k = 1; k <= n; k++) {
    const x0 = 100 + w - 2 * w * (k - 1) / n, x1 = 100 + w - 2 * w * k / n, u = ((x0 + x1) / 2 - 100) / w;
    d += `Q${f1((x0 + x1) / 2)} ${f1(b + dip * (1.2 - .3 * u * u))} ${f1(x1)} ${f1(b - 2 + (k === n ? 0 : 1))}`;
  }
  return d;
}
function slotsFor(g) {
  const S = [];
  g.W.forEach((w, i) => {
    const t = g.T[i], b = g.B[i];
    const m = Math.max(2, Math.round(w / (g.Wfull * .065)));
    for (let k = 0; k < m; k++) { const u = -.82 + 1.64 * k / (m - 1); S.push({ x: 100 + u * w * .84, y: b - 7 + 3 * (1 - u * u) }); }
    const ym = t + (b - t) * .6, wm = w * (ym - t) / (b - t), m2 = Math.max(1, Math.round(wm / (g.Wfull * .075)));
    for (let k = 0; k < m2; k++) { const u = m2 === 1 ? 0 : -.7 + 1.4 * k / (m2 - 1); S.push({ x: 100 + u * wm * .8, y: ym + 3 * (1 - u * u) }); }
  });
  return S;
}
// Zusätzliche Reihen (Abweichung von der Referenz): erst wenn die Referenz-Plätze voll sind (ab ca. 30), damit bis dahin alles wie im Entwurf aussieht.
function extraSlotsFor(g) {
  const S = [];
  g.W.forEach((w, i) => {
    const t = g.T[i], b = g.B[i];
    for (const f of [.3, .44, .74, .9]) {
      const ym = t + (b - t) * f, wm = w * (ym - t) / (b - t), m = Math.max(1, Math.round(wm / (g.Wfull * .075)));
      for (let k = 0; k < m; k++) { const u = m === 1 ? 0 : -.7 + 1.4 * k / (m - 1); S.push({ x: 100 + u * wm * .8, y: ym + 3 * (1 - u * u) }); }
    }
  });
  return S;
}
// Der i-te Schmuck bekommt immer denselben Platz (goldener-Schnitt-Sprung, bei Belegung weiter zum nächsten freien).
// Nur anhängen verschiebt nichts. Reichen die Hauptplätze nicht, kommen die Zusatzplätze; danach hängt nichts mehr.
function assign(n, S, S2) {
  const used = new Set(), out = [];
  for (let i = 0; i < n; i++) {
    if (i < S.length) {
      let s = Math.floor(((i * 0.6180339887 + .37) % 1) * S.length);
      while (used.has(s)) s = (s + 1) % S.length;
      used.add(s); out.push(S[s]);
    } else out.push(S2[i - S.length] || null);
  }
  return out;
}

// ================= Schmuck (nur Rot, Gold, Silber) =================
const OC = ["var(--festive)", "var(--mark)", "var(--silver)"];
const STAGE = { matt: 0, shine: 1, radiant: 2 };
function hashId(id) { let h = 2166136261; const s = String(id); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0); }
function ornament(o, p, r, ID) {
  const st = STAGE[o.state] ?? 0, x = p.x, y = p.y, cy = y + 3 + r;
  let s = `<path d="M${f1(x)} ${f1(y)}V${f1(cy - r - 1)}" style="stroke:${mix("var(--mark)", 70, "transparent")}" stroke-width=".45"/>`;
  if (st === 2) s += `<circle class="tw" style="animation-delay:-${f1((x * .13) % 3)}s" cx="${f1(x)}" cy="${f1(cy)}" r="${f1(r * 1.9)}" fill="url(#${ID}hl)" opacity=".75"/>`;
  if (o.kind === "straw") {
    const c = st === 0 ? mix("var(--mark)", 45, "#a8a49a") : "var(--mark)", L = r * 1.2, D = r * .85;
    s += `<g filter="url(#${ID}p)"><path d="M${f1(x)} ${f1(cy - L)}V${f1(cy + L)}M${f1(x - L)} ${f1(cy)}H${f1(x + L)}M${f1(x - D)} ${f1(cy - D)}L${f1(x + D)} ${f1(cy + D)}M${f1(x + D)} ${f1(cy - D)}L${f1(x - D)} ${f1(cy + D)}" style="stroke:${c}" stroke-width="1.3" stroke-linecap="round"/><circle cx="${f1(x)}" cy="${f1(cy)}" r="${f1(r * .25)}" style="fill:${c}"/></g>`;
  } else {
    const col = OC[hashId(o.id) % 3];
    s += `<rect x="${f1(x - r * .3)}" y="${f1(cy - r - 1.6)}" width="${f1(r * .6)}" height="2.1" rx=".4" fill="url(#${ID}cap)"/>`;
    s += `<circle cx="${f1(x)}" cy="${f1(cy)}" r="${f1(r)}" style="fill:${st === 0 ? mix(col, 55, "#a3a099") : col}" filter="url(#${ID}p)"/>`;
    if (st > 0) s += `<circle cx="${f1(x - r * .38)}" cy="${f1(cy - r * .38)}" r="${f1(r * .22)}" fill="#fff" opacity=".85"/>`;
  }
  if (st === 2) s += sparkle(+f1(x + r + 1.4), +f1(cy - r), Math.max(1.3, r * .32), "var(--glow)", 'class="tw"');
  return s;
}

const G = geo(), SLOTS = slotsFor(G), SLOTS2 = extraSlotsFor(G);

/** Papierschnitt-Baum. ornaments = [{id, kind:'ball'|'straw', state:'matt'|'shine'|'radiant', pop?}] in Erstellungsreihenfolge. */
export function treeSVG({ width = 220, ornaments = [], starLit = false } = {}) {
  const ID = uid("T"), n = ornaments.length;
  const R0 = G.orn * (n > 40 ? .55 : n > 14 ? .72 : 1);
  const height = Math.round(width * 252 / 200);
  let s = `<svg class="tree" viewBox="0 0 200 252" width="${width}" height="${height}" role="img" aria-hidden="true"><defs>${GOLD(ID + "cap")}${halo(ID + "hl", "var(--glow)", .7)}${halo(ID + "st", "var(--glow)", .7)}
    <filter id="${ID}p" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="2" stdDeviation="1.8" flood-color="#000" flood-opacity=".32"/></filter>
    <filter id="${ID}g" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="3" seed="3" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 -.16 .09" result="w"/><feComposite in="w" in2="SourceGraphic" operator="in" result="wi"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="wi"/></feMerge></filter>
    <filter id="${ID}b"><feGaussianBlur stdDeviation="2.4"/></filter></defs>`;
  const tk = G.trunk;
  s += `<ellipse cx="100" cy="${f1(tk.bot + 1)}" rx="${f1(G.Wfull * .36)}" ry="3.6" style="fill:${mix("var(--ink)", 16, "transparent")}" filter="url(#${ID}b)"/>`;
  s += `<path d="M${f1(100 - tk.w / 2)} ${f1(tk.top)}H${f1(100 + tk.w / 2)}L${f1(100 + tk.w * .56)} ${f1(tk.bot - 1.5)}Q100 ${f1(tk.bot + 1)} ${f1(100 - tk.w * .56)} ${f1(tk.bot - 1.5)}Z" style="fill:var(--trunk)" filter="url(#${ID}p)"/>`;
  const N = 4;
  for (let i = N - 1; i >= 0; i--) {
    const o = outline(G, i, bigArcs(G, i)), t = G.T[i];
    const front = mix("var(--tree-1)", 52 + i * (30 / N), "var(--tree-2)"), inner = mix("var(--tree-1)", 78, "#e6eec4");
    const sc = (k, dy) => `transform="translate(100 ${f1(t)}) scale(${k}) translate(-100 ${f1(-t)}) translate(0 ${dy})"`;
    s += `<g filter="url(#${ID}p)"><path d="${o}" fill="#fff" ${sc(1, 1.8)}/><path d="${o}" style="fill:${front}" filter="url(#${ID}g)"/></g>`;
    const clip = i > 0 ? `<clipPath id="${ID}k${i}"><rect x="0" y="${f1(G.B[i - 1] - 1)}" width="200" height="260"/></clipPath>` : "";
    s += `${clip}<g ${i > 0 ? `clip-path="url(#${ID}k${i})"` : ""}><g filter="url(#${ID}p)"><path d="${o}" style="fill:${mix(inner, 55, front)}" ${sc(.74, -1)} filter="url(#${ID}g)"/></g></g>`;
  }
  const pos = assign(n, SLOTS, SLOTS2);
  ornaments.forEach((o, i) => {
    const p = pos[i]; if (!p) return;
    const r = R0 * (.85 + .25 * (p.y - G.apex) / H);
    s += `<g class="it${o.pop ? " pop" : ""}" data-id="${String(o.id).replace(/"/g, "&quot;")}">${ornament(o, p, r, ID)}</g>`;
  });
  s += facetStar(100, G.star.y, G.star.R, !!starLit, ID + "st");
  if (starLit) s += `<g class="tw">${sparkle(100 - G.star.R * 1.5, G.star.y - G.star.R * .6, 2, "var(--glow)")}${sparkle(100 + G.star.R * 1.4, G.star.y - G.star.R * .8, 1.6, "var(--glow)")}</g>`;
  return s + `</svg>`;
}

// ================= Symbole (Referenz Runde 5) =================
function flake() {
  let s = "";
  for (let k = 0; k < 6; k++) {
    const a = (k * 60 - 90) * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a), p = (r, o = 0) => [16 + r * c - o * sn, 16 + r * sn + o * c];
    const [x1, y1] = p(12.5), [a1, b1] = p(6.5), [a2, b2] = p(9.4, 3), [a3, b3] = p(9.4, -3), [c1, d1] = p(9.8), [c2, d2] = p(11.6, 1.8), [c3, d3] = p(11.6, -1.8);
    s += `<path d="M${f2(16 + 3 * c)} ${f2(16 + 3 * sn)}L${f2(x1)} ${f2(y1)}M${f2(a1)} ${f2(b1)}L${f2(a2)} ${f2(b2)}M${f2(a1)} ${f2(b1)}L${f2(a3)} ${f2(b3)}M${f2(c1)} ${f2(d1)}L${f2(c2)} ${f2(d2)}M${f2(c1)} ${f2(d1)}L${f2(c3)} ${f2(d3)}"/>`;
  }
  return `<g style="stroke:var(--silver)" stroke-width="1.25" stroke-linecap="round" fill="none">${s}<circle cx="16" cy="16" r="3"/></g>`;
}
// kind: 'cold' = neutral grau, aus · 'red' = rot, aus · 'lit' = rot mit Flamme
function candle(kind) {
  const lit = kind === "lit", red = kind !== "cold";
  const h = uid("h");
  // „egal“ (aus) neutral in Silber/Grau, „gern“ (an) festlich rot mit Gold
  // Wachs hell, Kante und Schatten etwas dunkler, Fuß als Metall: mehrere Töne, damit sie echt wirkt
  // Töne relativ zum Hintergrund gemischt, damit die Kerze im Dunkeln gedämpft bleibt statt weiß zu leuchten
  const wax = mix("var(--silver)", 55, "var(--surface-base)");
  const body = red ? "var(--festive)" : wax;
  const edge = red ? "var(--festive)" : mix("var(--silver)", 80, "var(--surface-base)");
  const foot = red ? "var(--mark)" : mix("var(--silver)", 70, "black");
  const shade = mix(body, 72, "black"), shine = mix("var(--silver)", 55, "white");
  return `<defs>${halo(h, "var(--flame)", .45)}</defs>${lit ? `<circle cx="16" cy="8.5" r="7" fill="url(#${h})"/>` : ""}
  <path d="M7.5 28.2h17" style="stroke:${foot}" stroke-width="1.4" stroke-linecap="round"/><path d="M10 28.2c.6 1.6 11.4 1.6 12 0" style="stroke:${foot}" stroke-width="1.1" fill="none"/>
  <rect x="12.2" y="14" width="7.6" height="14.2" rx="1.2" style="fill:${body};stroke:${edge}" stroke-width="1.3"/>
  ${lit ? "" : `<rect x="17.6" y="14.6" width="1.6" height="13" rx=".7" style="fill:${shade}"/>`}
  <path d="M14.3 15.2v3.4" style="stroke:${red ? mix(body, 55, "white") : shine}" stroke-width="1.1" stroke-linecap="round"/>
  <path d="M16 14v-2.4" style="stroke:var(--ink)" stroke-width="1" stroke-linecap="round"/>
  ${lit ? `<g class="flame"><path d="M16 3.8c2.1 2.7 3 4.5 2.3 6.3-.5 1.3-1.3 1.9-2.3 1.9s-1.8-.6-2.3-1.9c-.7-1.8.2-3.6 2.3-6.3z" style="fill:var(--flame)"/><path d="M16 7.4c1 1.4 1.3 2.4.9 3.2-.2.4-.5.6-.9.6s-.7-.2-.9-.6c-.4-.8-.1-1.8.9-3.2z" style="fill:var(--flame-core)"/></g>` : ""}`;
}
function star() {
  const { P, Q } = starPts(16, 16.5, 12), h = uid("h");
  const d = "M" + P.map((p, k) => `${f2(p[0])} ${f2(p[1])}L${f2(Q[k][0])} ${f2(Q[k][1])}`).join("L") + "Z", inner = P.map(p => `M16 16.5L${f2(p[0])} ${f2(p[1])}`).join("");
  return `<defs>${halo(h, "var(--glow)", .5)}</defs><circle cx="16" cy="16.5" r="15" fill="url(#${h})"/>
  <path d="${d}" style="stroke:var(--mark);fill:${mix("var(--mark)", 22, "transparent")}" stroke-width="1.3" stroke-linejoin="round"/><path d="${inner}" style="stroke:var(--mark)" stroke-width=".6"/>${sparkle(4.5, 6, 1.9)}${sparkle(27.6, 5, 1.5)}`;
}

/** Bewertungssymbol: -1 Schneeflocke (silber), 0 Kerze aus (silbergrau, neutral), 1 Kerze mit Flamme, 2 Stern mit Lichthof (gold).
 *  Nur fürs Ergebnis zusätzlich "red": rote Kerze ohne Flamme. */
const SYM = { "-1": "flake", 0: "cold", 1: "lit", 2: "star" };
export function symbolSVG(value, size = 44) {
  const k = SYM[value] ?? value, cndl = k === "cold" || k === "red" || k === "lit";
  const vb = cndl ? "3.5 1 25 30.5" : "0 0 32 32";
  const body = cndl ? candle(k) : k === "flake" ? flake() : star();
  return `<svg class="sym-svg" viewBox="${vb}" width="${size}" height="${size}" style="overflow:visible" aria-hidden="true">${body}</svg>`;
}

// ================= Joker (Referenz Runde 5: HTML + CSS, Stempel Runde 4) =================
/** Joker-Karte als HTML. size 44 = Hand (Standard), 88 = gross; skaliert über font-size/width via CSS-Klasse. */
export function jokerSVG(size = 44) {
  const w = Math.round(size), h = Math.round(size * 1.4), f = (size * .24).toFixed(1);
  return `<span class="joker${size >= 70 ? " big" : ""}" style="width:${w}px;height:${h}px" aria-hidden="true"><span style="font-size:${f}px">VETO</span></span>`;
}
/** Kleiner Joker, der auf einer Karte oder Zeile landet (animiert mit @keyframes land). */
export function stampHTML() {
  return `<span class="stamp" aria-hidden="true"><span>VETO</span></span>`;
}

// ================= Schnee =================
/** Ca. n langsame Flocken in einem Container .snow. */
export function snowHTML(n = 15) {
  let s = "";
  for (let i = 0; i < n; i++) {
    const sz = 1.5 + (i % 4) * .8;
    s += `<i class="flake" style="left:${(i * 37 + 11) % 100}%;width:${sz}px;height:${sz}px;opacity:${(.35 + (i % 5) * .12).toFixed(2)};animation-duration:${7 + (i % 6) * 1.6 + 8}s;animation-delay:-${(i * 1.7) % 11}s"></i>`;
  }
  return `<div class="snow" aria-hidden="true">${s}</div>`;
}

// ================= Icons: feine Linien, 1,5 px, currentColor =================
const ICONS = {
  pin: `<path d="M9 3.5h6l-.8 5.2 2.8 3v1.3H7v-1.3l2.8-3z"/><path d="M12 13v7.5"/>`,
  lock: `<rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/><circle cx="12" cy="15.5" r="1" fill="currentColor" stroke="none"/>`,
  plate: `<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5"/>`,
  straw: `<path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4"/><circle cx="12" cy="12" r="1.6"/>`,
  out: `<path d="M2.5 19.5L9.5 7l4 7 2-3 6 8.5z"/><path d="M7.7 10.2l1.8 1.6 1.7-1.7"/>`,
  home: `<rect x="3.5" y="5" width="17" height="11.5" rx="2"/><path d="M10.3 8.4v4.7l4-2.35z"/><path d="M8.5 20h7"/>`,
  side: `<path d="M5 9.5h11v5.5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z"/><path d="M16 11h1.7a2.3 2.3 0 0 1 0 4.6H16"/><path d="M8.7 6.8c-.9-1 .9-1.7 0-2.8M12.3 6.8c-.9-1 .9-1.7 0-2.8"/>`,
  poll: `<path d="M4 5.5h16v10.5h-9l-4 3.5V16H4z"/><path d="M9.2 10.7l2 2 3.6-3.9"/>`,
  back: `<path d="M19 12H5.5M11 6l-6 6 6 6"/>`,
  chevron: `<path d="M9 6l6 6-6 6"/>`,
  close: `<path d="M6 6l12 12M18 6L6 18"/>`,
  plus: `<path d="M12 5v14M5 12h14"/>`,
  votes: `<path d="M4 20l1-4.2L16.2 4.6a1.6 1.6 0 0 1 2.2 0l1 1a1.6 1.6 0 0 1 0 2.2L8.2 19z"/><path d="M14.5 6.4l3.1 3.1M4 20l4.2-1"/>`,
  kitchen: `<path d="M5 10h14v7a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z"/><path d="M5 12.5H3M19 12.5h2"/><path d="M7 10c0-1.8 2.2-3 5-3s5 1.2 5 3"/><path d="M12 7V5"/>`,
  undo: `<path d="M9 14L4 9l5-5"/><path d="M4 9h9.5a6 6 0 0 1 0 12H10"/>`,
  board: `<rect x="3.5" y="4.5" width="7.5" height="6.5" rx="1.8"/><rect x="13" y="4.5" width="7.5" height="6.5" rx="1.8"/><rect x="3.5" y="13" width="7.5" height="6.5" rx="1.8"/><rect x="13" y="13" width="7.5" height="6.5" rx="1.8"/>`,
  more: `<circle cx="5.5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="18.5" cy="12" r="1.3" fill="currentColor"/>`,
  check: `<path d="M5 12.5l4.2 4.2L19 7"/>`,
  minus: `<path d="M5 12h14"/>`,
  trash: `<path d="M4.5 7h15"/><path d="M9.5 7V5.2c0-.7.5-1.2 1.2-1.2h2.6c.7 0 1.2.5 1.2 1.2V7"/><path d="M6.5 7l.9 11.6c.1 1 .9 1.9 2 1.9h5.2c1.1 0 1.9-.9 2-1.9L17.5 7"/><path d="M10.2 10.8v5.6M13.8 10.8v5.6"/>`,
};
export const iconNames = Object.keys(ICONS);
export function icon(name, size = 24) {
  return `<svg class="icon" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`;
}
