/* การ์ดเมมเบอร์ in 3D (cardpack.js loads this when a card is held up or a pack is opened; the owner's word, 23 Dec 2026).
   A card is a real slab with a metal edge. Its face is one shader with depth: the backdrop lies deep inside the card, the
   member's cut-out stands in front of it and drops a shadow on it, the frame and her name are raised metal that mirrors a
   small photo studio. Holo is cracked-ice foil, Gold an engraved sunburst, Common satin in her group's colour.
   The foil is on the backdrop and the plate below her only: it never covers her (the owner's rule).
   mountCard: one card to turn with a finger. mountPack: a foil pack torn open with a finger, then its cards as a pile, face up. */
import * as THREE from './three.module.min.js';
const GIFT = './gift3d.js?v=6';      // raise with every change to that file

const H = 1.42, THICK = .009, R = .07, TAU = Math.PI * 2;
const STILL = matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const eOut = t => 1 - Math.pow(1 - t, 3), eInOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const eBack = t => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
const LOOK = {
  c: { bnk: ['#ff9cc2', '#4a1436', '#14050f'], cgm: ['#86e6d6', '#0d4a42', '#031512'] },
  h: { bnk: ['#ff9cc2', '#3a1a5e', '#0d061b'], cgm: ['#86e6d6', '#15465a', '#04131c'] },
  g: { bnk: ['#f5d27a', '#4a350a', '#0c0803'], cgm: ['#f5d27a', '#4a350a', '#0c0803'] },
  x: { bnk: ['#c2185b', '#fff3f7', '#f3cfdd'], cgm: ['#0f7a6c', '#f2fffb', '#c3ebe1'] } };   /* Center: silk white above, enamel in her group's jewel colour below, champagne gold (the owner's choice, 27 Dec 2026) */
LOOK.l = { bnk: ['#8e2460', '#3a0f2b', '#080207'], cgm: ['#14786c', '#0c3b36', '#02090a'] };      /* Legend: mother-of-pearl in black lacquer, for those who have graduated (scripts/cards/legend-art.js) */
const GOLD_X = '#f3d49a';
/* the New Year cards (the owner, 31 Dec 2026), four looks: how each prints her name and the small lines. What is drawn is in bg/ny/ (scripts/cards/ny-art.js) */
const FEST = {
  1: { plate: 'rgba(8,6,34,.72)', rim: 'rgba(240,200,120,.85)', text: '#fff', lv: '#ffdf9a', ac: { bnk: '#ffb3d4', cgm: '#a4f2de' }, name: 'gold', th: 'rgba(255,255,255,.86)', facts: { bnk: '#ffc4de', cgm: '#b6f5e4' }, song: 'rgba(255,255,255,.72)', look: { bnk: ['#5a2f9a', '#12124a', '#05061f'], cgm: ['#1a7f86', '#07284a', '#020d1f'] } },
  2: { plate: 'rgba(255,250,241,.94)', rim: '#dba848', text: { bnk: '#5b1d3d', cgm: '#0d4f4a' }, lv: '#b06f10', ac: { bnk: '#d23b78', cgm: '#12867a' }, name: 'gold', th: 'rgba(255,250,240,.94)', facts: { bnk: '#ffdca6', cgm: '#ffe9ae' }, song: 'rgba(255,250,240,.82)', look: { bnk: ['#c84a80', '#ffd2c8', '#f3b3bf'], cgm: ['#249083', '#e2f3d6', '#b7dccb'] } },
  3: { plate: '#fffdf8', rim: '#2f2436', text: '#2f2436', lv: { bnk: '#e4457e', cgm: '#1f8577' }, ac: { bnk: '#e4457e', cgm: '#1f8577' }, name: 'ink', nameCol: { bnk: '#e4457e', cgm: '#1f8577' }, th: '#4a3b52', facts: { bnk: '#b32a60', cgm: '#15695e' }, song: 'rgba(47,36,54,.72)', look: { bnk: ['#e4457e', '#ffe3ee', '#ffc3dc'], cgm: ['#1f8577', '#dcf7ef', '#b4ecdd'] } },
  4: { plate: '#f7ead0', rim: '#b98a35', text: { bnk: '#4a1230', cgm: '#093a38' }, lv: { bnk: '#7a1c48', cgm: '#0f5f56' }, ac: { bnk: '#c2356a', cgm: '#12867a' }, name: 'gold', th: 'rgba(255,246,226,.92)', facts: { bnk: '#f6cf86', cgm: '#f6d894' }, song: 'rgba(255,246,226,.76)', look: { bnk: ['#7a1c48', '#6d1640', '#2a0a2c'], cgm: ['#0f5f56', '#0c4d47', '#04211f'] } } };
const lookOf = o => o.f === 'n' ? FEST[o.look].look[o.g] : LOOK[o.f][o.g];

/* ---------- the shaders ---------- */
const VERT = `varying vec3 vP, vV, vN; uniform vec3 uCam;
void main(){ vP = position; vV = uCam - position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const LIB = `precision highp float;
varying vec3 vP, vV, vN; uniform mat3 uR; uniform float uFin, uDim, uFlash; uniform vec3 uAc, uBg1, uBg2;
float sat(float x){ return clamp(x, 0., 1.); }
float lum(vec3 c){ return dot(c, vec3(.3, .59, .11)); }
/* the studio the card mirrors: a dark room, a tall window on the left, a thin strip on the right, a bank overhead */
float soft(vec3 d, vec3 c, float w, float h){ vec3 r = normalize(cross(vec3(0., 1., 0.), c)), u = cross(c, r); float k = dot(d, c);
  vec2 q = abs(vec2(dot(d, r), dot(d, u)) / max(k, .05)); vec2 e = smoothstep(vec2(w, h) + .14, vec2(w, h) - .1, q); return k > 0. ? e.x * e.y : 0.; }
vec3 env(vec3 d){ vec3 c = mix(vec3(.07, .06, .085), vec3(.36, .37, .42), smoothstep(-.35, 1., d.y));
  c += vec3(1., .98, .95) * 1.55 * soft(d, normalize(vec3(-.52, .34, .78)), .17, .85);
  c += vec3(.92, .96, 1.) * 1.15 * soft(d, normalize(vec3(.66, .1, .74)), .07, .9);
  c += vec3(1.) * .8 * soft(d, normalize(vec3(.05, .86, .5)), .9, .13);
  c += vec3(.9, .8, 1.) * .35 * soft(d, normalize(vec3(.1, -.75, .6)), .7, .16); return c; }
vec3 rainbow(float x){ vec3 c = .5 + .5 * cos(6.28318 * (x + vec3(0., .33, .67))); return mix(c, vec3(1.), .2) * vec3(1., .94, 1.06); }   /* a printed foil's pastel, not a lamp's */
vec2 h22(vec2 p){ vec3 a = fract(p.xyx * vec3(.1031, .1030, .0973)); a += dot(a, a.yzx + 33.33); return fract((a.xx + a.yz) * a.zy); }
/* cracked ice: which shard, and how far from its edge */
vec3 shards(vec2 x){ vec2 n = floor(x), f = fract(x), mg = vec2(0.), mr = vec2(0.); float md = 8.;
  for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){ vec2 g = vec2(float(i), float(j)), r = g + h22(n + g) - f; float d = dot(r, r); if(d < md){ md = d; mr = r; mg = g; } }
  float e = 8.; for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){ vec2 g = mg + vec2(float(i), float(j)), r = g + h22(n + g) - f; if(dot(mr - r, mr - r) > .00001) e = min(e, dot(.5 * (mr + r), normalize(r - mr))); }
  return vec3(h22(n + mg + 7.), e); }
float rbox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
/* metal: silver, prism, gold or champagne gold, by finish */
vec3 metal(vec3 n, vec3 V, vec2 p, float fin){ vec3 w = uR * reflect(-V, n), e = env(w); float f = pow(1. - sat(dot(n, V)), 4.);
  vec3 base = fin > 2.5 ? vec3(1.06, .80, .47) : fin > 1.5 ? vec3(1.08, .77, .32) : fin > .5 ? mix(vec3(1.), rainbow(p.x * .55 + p.y * .75 + w.x * .5 + w.y * .35), .62) * 1.12 : vec3(.93, .95, 1.);
  vec3 c = base * (.3 + e * .92); return mix(c, e * 1.1, f * .5) + base * pow(lum(e), 3.) * .12; }
/* Everything that asks how big a pixel is (dFdx, fwidth) is asked once, at the top of main, never inside a branch, and the frame is worked out once for
   whichever card it is: called from three places with a fwidth inside, an iPhone gave the party card another card's gold frame and dark rim, and
   coloured lines along the seam of the two triangles it is made of, over her face (the owner's picture, 1 Jan 2027). It gives what is put on (rgb)
   and how much of what is under stays (a). */
/* the raised frame, two lines of metal. Drawn small its bevel would be finer than a pixel and break into dashes, so there it lies flat */
vec4 frame(vec2 p, vec3 V, float fin, float shade, vec4 dp){ vec2 hb = vec2(.468, .678); float sd = rbox(p, hb, .052);
  vec2 g = normalize(vec2(rbox(p + vec2(.002, 0.), hb, .052) - rbox(p - vec2(.002, 0.), hb, .052), rbox(p + vec2(0., .002), hb, .052) - rbox(p - vec2(0., .002), hb, .052)) + 1e-6);
  float fw = clamp(abs(dot(g, dp.xy)) + abs(dot(g, dp.zw)), 1e-5, .03), aa = fw * .8 + .0003, w = max(fin > 2.5 ? .0088 : .0066, fw * .95), bv = smoothstep(.8, 3.2, w / fw);
  float keep = (1. - shade * smoothstep(.03, .0, abs(sd + w + .003) - w) * step(sd, 0.)) * (1. - shade * 1.1 * (1. - step(sd, 0.)));
  vec3 lift = (fin > 2.5 ? vec3(1., .8, .5) : fin > 1.5 ? vec3(1., .74, .32) : vec3(.9)) * .22 * (1. - bv);
  float a = smoothstep(w + aa, w - aa, abs(sd + w)), b = smoothstep(.0013 + aa, .0013 - aa * .5, abs(sd + .0235)) * mix(.45, .75, bv);
  return vec4(mix((metal(normalize(vec3(g * clamp((sd + w) / w, -1., 1.) * .95 * bv, 1.)), V, p, fin) + lift) * a, metal(normalize(vec3(g * .3 * bv, 1.)), V, p, fin) + lift, b), keep * (1. - a) * (1. - b)); }
/* raised metal lettering */
vec3 letters(vec3 col, sampler2D s, vec2 u, vec2 px, vec3 V, vec2 p, float fin, float fx){ float m = texture2D(s, u, -.6).r; vec2 e = px * 2.4; float k = sat(px.x * 1.6 / max(fx, 1e-6));
  vec2 gg = vec2(texture2D(s, u + vec2(e.x, 0.), 2.).r - texture2D(s, u - vec2(e.x, 0.), 2.).r, texture2D(s, u + vec2(0., e.y), 2.).r - texture2D(s, u - vec2(0., e.y), 2.).r);
  vec3 mt = metal(normalize(vec3(-gg * .95 * k, 1.)), V, p, fin); 
  if(fin > 2.5){ vec2 o = e * 1.5; vec2 h = vec2(texture2D(s, u + vec2(o.x, 0.), 3.).r - texture2D(s, u - vec2(o.x, 0.), 3.).r, texture2D(s, u + vec2(0., o.y), 3.).r - texture2D(s, u - vec2(0., o.y), 3.).r), nn = -(h * .3 + gg * .22) * k;      /* polished, not hammered */
    float lit = dot(nn, vec2(-.6, .8)); vec3 g = mix(vec3(.84, .61, .30), metal(normalize(vec3(nn, 1.)), V, p, fin) * 1.1 + vec3(.22, .15, .06), k * .55) * (1. + lit * 1.5) + vec3(.16, .13, .08) * smoothstep(.15, .5, lit); g = g / (1. + max(g - .72, 0.) * vec3(.75, .85, 1.1)); return mix(col, g, smoothstep(0., .9, m)); }
  mt = fin < 1.5 ? mix(vec3(1.), mt, fin > .5 ? .5 : .42) * 1.02 : mix(vec3(.98, .8, .45), mt * 1.12 + vec3(.2, .14, .04) * (2. - k), mix(.3, 1., smoothstep(.55, 1., k))); return mix(col, mt, m); }
/* enamel: metal turned on a lathe, under a clear colour */
vec3 enamel(vec2 p, vec3 V){ vec2 q = p - vec2(0., .2); float d = length(q), a = atan(q.y, q.x); vec3 n = normalize(vec3(q / max(d, .001) * cos(d * 175. + sin(a * 48.) * .8) * .085, 1.)); float e = lum(env(uR * reflect(-V, n)));
  vec2 g = p - vec2(0., -.3); return (uAc * vec3(.50, .42, .55) * (.62 + e * .55) + uAc * (e * e * .05 + .30 * exp(-dot(g, g) * 9.))) * mix(1., .72, smoothstep(-.25, -.7, p.y)); }
/* New Year: ink that is foil. c its colour, g the slope at its edge, rb how much of the rainbow is in it */
vec3 foil(vec3 c, vec2 g, vec3 V, vec2 p, float rb){ vec3 n = normalize(vec3(-g * .8 + vec2(sin(p.y * 31. + p.x * 9.), cos(p.x * 27. - p.y * 7.)) * .035, 1.)), w = uR * reflect(-V, n), e = env(w); float l = lum(e); if(rb > .5) return mix(vec3(1.), rainbow(w.x * 1.1 + w.y * .9 + p.y * .8 + p.x * .5), .62) * mix(c, vec3(1.), .5) * (.93 + l * .22) + pow(l, 3.) * .06;      /* on pale paper: a pastel foil, never dark */
  vec3 k = mix(c, (c * .55 + .45) * rainbow(w.x * .9 + w.y * .7 + p.y * .8 + p.x * .4), rb); return k * (.50 + e * .92) + k * pow(l, 3.) * .22 + vec3(1., .97, .9) * pow(l, 4.) * .05; }
vec2 slope(sampler2D s, vec2 u, vec3 ch){ vec2 e = vec2(.0022, .0016); return vec2(dot(texture2D(s, u + vec2(e.x, 0.), 1.).rgb - texture2D(s, u - vec2(e.x, 0.), 1.).rgb, ch), dot(texture2D(s, u + vec2(0., e.y), 1.).rgb - texture2D(s, u - vec2(0., e.y), 1.).rgb, ch)); }
/* mother-of-pearl: each piece lies its own way (t: its tilt and its own hue) and is grown in fine layers, so it goes from silver to rose, green and blue as it is turned */
vec3 shell(vec3 t, vec3 V, vec2 p){ vec2 d = t.rg - .5; float gr = sin(dot(p, d) * 260. + sin(p.x * 23. + p.y * 31. + t.b * 9.) * 1.6); vec3 n = normalize(vec3(d * .62 + d * gr * .10, 1.)), w = uR * reflect(-V, n); float e = lum(env(w));
  vec3 hue = .5 + .5 * cos(6.28318 * (w.x * .75 + w.y * .6 + t.b * .55 + gr * .05 + vec3(0., .36, .70))); vec3 c = mix(vec3(.80, .86, .90), hue, .50); return c * (.46 + e * .70) + pow(e, 3.) * .07; }
vec3 done(vec3 c){ c = mix(c, vec3(1.), uFlash); return c * uDim; }`;
const FRONT = `${LIB}
uniform sampler2D tCut, tInk, tMet, tBk, tFr, tMd, tMk; uniform vec4 uFit; uniform float uCut, uT, uSpin; uniform vec2 uPx;
vec4 her(vec2 p, float b){ if(uFit.w > .5){ vec2 q = clamp(vec2(p.x + .5, p.y / 1.42 + .5), .002, .998); return texture2D(tCut, q, b); }      /* a picture drawn for the whole card, its scene and all */
  vec2 u = vec2((p.x) * uFit.x + .5, 1. - (.71 - uFit.z - p.y) * uFit.y);      /* the photo's top at the card's top */
  float y = (.71 - uFit.z - p.y) / 1.136, on = step(0., u.y) * step(u.y, 1.) * step(0., u.x) * step(u.x, 1.);
  return on * texture2D(tCut, u, b) * (1. - (uFin > 7.5 ? smoothstep(.64, .765, y) : uFin > 3.5 ? smoothstep(.9, 1., y) : smoothstep(.6, .97, y))); }
void main(){
  vec4 dp = vec4(dFdx(vP.xy), dFdy(vP.xy)); float fx = abs(dp.x) + abs(dp.z);      /* a pixel, in the card's own measure */
  vec3 V = normalize(vV); vec2 p = vP.xy, par = V.xy / max(V.z, .25); vec3 N = vec3(0., 0., 1.);
  vec3 L = normalize(vec3(-.45, .55, .8) * uR);                        /* the key light, seen from the card */
  vec3 Hv = normalize(L + V);
  /* the backdrop, deep inside the card */
  vec2 b = p - par * .17; float r = length((b - vec2(0., .2)) * vec2(1., .82));
  vec3 col = mix(uBg1, uBg2, smoothstep(.05, .95, r)); col += uAc * .42 * exp(-r * r * 7.);
  bool leg = uFin > 7.5, fest = uFin > 3.5, pearl = uFin > 2.5 && !fest; float day = fest && uFin > 4.5 && uFin < 6.5 ? 1. : 0., rb = uFin > 5.5 && uFin < 6.5 ? .8 : uFin < 4.5 ? .16 : .06;
  bool party = uFin > 5.5 && uFin < 6.5, rim = !fest || party || uFin < 4.5;      /* whether it has a raised frame: two of the New Year looks have theirs on the sheet */
  vec4 fr = frame(p, V, fest ? (party ? 1. : 3.) : uFin, fest ? (party ? 0. : .4) : pearl ? .16 : .5, dp); if(!rim) fr = vec4(0., 0., 0., 1.);
  if(leg){                                                      /* Legend: the lotus of shell, set in lacquer behind her */
    vec2 a = p - par * .13, fu = vec2(a.x / 1.12 + .5, a.y / (1.42 * 1.12) + .5); vec3 t = texture2D(tBk, fu, -.6).rgb; vec4 k = texture2D(tMk, fu, -.5); col = t;
    col = mix(col, shell(t, V, a), smoothstep(.15, .85, k.r)); col = mix(col, foil(vec3(.95, .70, .34), slope(tMk, fu, vec3(0., 1., 0.)), V, p, 0.), k.g);
  } else if(fest){                                                     /* New Year: the far sheet deep in the card, the mid one in the air behind her */
    vec2 a = p - par * .16, fu = vec2(a.x / 1.12 + .5, a.y / (1.42 * 1.12) + .5); col = texture2D(tBk, fu, -.5).rgb; vec4 k = texture2D(tMk, fu, -.4); vec3 f = foil(col, slope(tMk, fu, vec3(1., 0., 0.)) * (rb > .5 ? .28 : 1.), V, p, rb);
    if(uFin < 4.5) f *= mix(1.12, .62 + 1.25 * pow(.5 + .5 * cos(6.28318 * (k.g * 1.02 - uT * .28571)), 3.), uSpin);      /* the light runs out along the sparks, twice in the clip's seven seconds */
    col = mix(col, f, k.r);
    vec2 m = p - par * .085, mu = vec2(m.x / 1.12 + .5, m.y / (1.42 * 1.12) + .5); vec4 q = texture2D(tMd, mu, -.5); col *= 1. - .3 * texture2D(tMd, mu + vec2(.008, .008), 3.2).a * (1. - q.a);
    float mk = uFin < 4.5 ? 0. : texture2D(tMk, mu, -.4).g; col = col * (1. - q.a) + mix(q.rgb, foil(q.rgb, slope(tMk, mu, vec3(0., 1., 0.)), V, p, rb), mk);
  } else if(pearl){                                                    /* Center: silk-white pearl, engraved as fine as a banknote, and a gold laurel behind her */
    vec2 q = b - vec2(0., .2), b0 = p - par * .1; float d = length(q), a = atan(q.y, q.x); vec2 rad = q / max(d, .001);
    float g1 = abs(sin(d * 88. + sin(a * 24.) * 2.)), g2 = abs(sin(d * 88. - sin(a * 24.) * 2.)), gl = max(smoothstep(.2, 0., g1), smoothstep(.2, 0., g2)) * smoothstep(.1, .3, d);
    vec3 n = normalize(vec3(sin(b.y * 5. + sin(b.x * 4.) * 1.3) * .12, sin(b.x * 5. + b.y * 3.) * .12, 1.)), w = uR * reflect(-V, n); float e = lum(env(w));
    col = mix(mix(vec3(1., .972, .925), uBg1, .45), mix(vec3(.93, .865, .77), uBg2, .4), smoothstep(.12, .95, d)) * (.84 + e * .17); col = mix(col, rainbow(w.x * .7 + w.y * .6 + b.y * .5), .07); col = mix(col, vec3(.80, .62, .36), gl * .30);
    float along = dot(Hv, vec3(rad, 0.)); col += vec3(1., .93, .80) * pow(sqrt(sat(1. - along * along)), 10.) * .10 * smoothstep(.05, .3, d);
    vec2 bu = vec2(b0.x + .5, b0.y / 1.42 + .5); col *= 1. - .30 * texture2D(tBk, bu + vec2(-.008, .008), 3.).r; col = letters(col, tBk, bu, uPx, V, p, uFin, fx);
  } else if(uFin > 1.5){                                                      /* Gold: a sunburst cut into metal */
    vec2 q = b - vec2(0., .2); float a = atan(q.y, q.x) - uSpin * uT * .1122, d = length(q); vec2 rad = q / max(d, .001), tan_ = vec2(-rad.y, rad.x);
    float k = a / 6.28318 * 72., tri = abs(fract(k) - .5) * 2.; vec3 n = normalize(vec3(tan_ * (tri - .5) * .85 * sign(fract(k) - .5), 1.));
    vec3 e = env(uR * reflect(-V, n)); float along = dot(Hv, vec3(rad, 0.)), an = pow(sqrt(sat(1. - along * along)), 26.);
    float ring = .5 + .5 * sin(d * 150.); vec3 g = vec3(1., .71, .27);
    col += g * (lum(e) * .4 + an * .42) * mix(.75, 1., ring) * smoothstep(1.15, .1, d) * smoothstep(.0, .16, d);
    /* eight broad rays going round behind her while the card moves (the owner, 29 Dec 2026), an eighth of a turn in the clip's seven seconds, so it loops; a still has none */
    if(uSpin > 0.){ float ba = pow(.5 + .5 * cos(a * 8.), 3.), bb_ = pow(.5 + .5 * cos((a + uT * .2244) * 8. + 1.6), 5.), fall = smoothstep(.95, .15, d) * smoothstep(.02, .22, d);
      col *= 1. + uSpin * (ba * .55 + bb_ * .22 - .26) * smoothstep(.02, .22, d); col += vec3(1., .80, .40) * uSpin * (ba * .20 + bb_ * .07) * fall; }
    col += vec3(1., .9, .6) * pow(tri, 14.) * .16 * lum(e);
  } else if(uFin > .5){                                                /* Holo: cracked-ice foil, each shard at its own angle */
    for(int i = 0; i < 2; i++){ float s = i == 0 ? 7.5 : 17.; vec2 bb = p - par * (i == 0 ? .2 : .12); vec3 c = shards(bb * s + float(i) * 9.);
      vec3 n = normalize(vec3((c.xy - .5) * (i == 0 ? .62 : .8), 1.)), w = uR * reflect(-V, n); float e = lum(env(w));
      vec3 hue = rainbow(c.x * .7 + w.x * 1.1 + w.y * .8 + bb.y * .5); float edge = smoothstep(.0, .035, c.z);
      col += mix(vec3(e), hue * e * 1.35, .85) * (i == 0 ? .4 : .36 * step(.4, c.y)) * mix(.6, 1., edge); 
      col += hue * (1. - smoothstep(.0, .03, c.z)) * .12 * (.4 + e); }
  } else {                                                             /* Common: satin, fine slanted lines */
    float ln = abs(fract((b.x * .82 + b.y * .57) * 40.) - .5) * 2.; vec3 n = normalize(vec3(vec2(.82, .57) * (ln - .5) * .34, 1.));
    col += uAc * .24 * lum(env(uR * reflect(-V, n))) * (.4 + .6 * exp(-r * r * 2.)) ; col += vec3(1.) * smoothstep(.8, 1., ln) * .025; }
  col *= 1. - (pearl ? .1 : fest ? mix(.3, .04, day) : .55) * smoothstep(.45, 1., r);
  /* glints hanging in the air between the backdrop and her */
  if(uFin > .5 && !pearl && !leg && day < .5) for(int i = 0; i < 2; i++){ vec2 q = (p - par * (.12 - float(i) * .05)) * (9. + float(i) * 5.), id = floor(q); vec2 rn = h22(id + float(i) * 31.); vec2 f = fract(q) - .25 - rn * .5;
    float tw = pow(.5 + .5 * sin(rn.x * 40. + uT * (1. + rn.y) + (V.x + V.y) * 26.), 8.), st = .0028 / (abs(f.x * f.y) * 9. + dot(f, f) * 1.6 + .0016);
    col += (uFin > 1.5 ? vec3(1., .86, .5) : mix(vec3(1.), rainbow(rn.x), .5)) * min(st, 1.4) * tw * step(.66, rn.y) * .8 * smoothstep(.46, .3, abs(p.x)); }
  /* she stands in front: her shadow on the backdrop, then herself; no light is drawn along her edge, it read as a badly cut rim */
  if(uCut > .5){ float pg = step(.5, uFit.w), sh = her(p - par * mix(.1, .06, pg) + mix(vec2(.035, .03), vec2(.022, .02), pg), 4.6).a; col *= 1. - (pearl ? .26 : fest ? mix(.55, .3, day) : mix(.62, .5, pg)) * sh; }
  vec2 hp = p - par * (uFit.w > .5 ? .02 : .035); vec4 c = her(hp, -.4); col = col * (1. - c.a) + c.rgb;
  /* the plate her name stands on: dark, with the foil's sheen well below her face */
  float low = uFit.w > .5 ? smoothstep(-.17, -.36, p.y) : smoothstep(-.02, -.62, p.y); if(fest) low = 0.; if(uFit.w > .5 && !pearl) col = mix(col, mix(uBg1, uBg2, .45) * .9, low * .9); else col = pearl ? mix(col, mix(vec3(1., .975, .94), uBg1, .5) * .97, low * .92) : mix(col, uBg2 * .55, low * .8); if(!pearl && !fest && uFit.w < .5) col *= 1. - .3 * smoothstep(.5, .71, p.y);
  float pl = smoothstep(-.2, -.6, p.y);
  if(uFin > .5 && !fest){ vec3 n = normalize(vec3(sin(p.x * 9. + p.y * 15.) * .1, cos(p.y * 12.) * .1, 1.)), w = uR * reflect(-V, n); float e = lum(env(w));
    if(!pearl) col += (uFin > 1.5 ? vec3(1., .74, .3) : rainbow(p.x * .5 - p.y * .3 + w.x * 1.1 + w.y * .6)) * pl * (.035 + e * .15); }
  /* the raised frame */
  if(pearl){                                                    /* the enamel plate, with a gold edge */
    float sd = p.y + .222 + .022 * (1. - 4. * p.x * p.x), aa = abs(dp.y - .176 * p.x * dp.x) + abs(dp.w - .176 * p.x * dp.z); col *= 1. - .35 * smoothstep(.05, 0., sd) * step(0., sd); col = mix(col, enamel(p, V), smoothstep(aa, -aa, sd));
    float eg = max(.0052, aa * .8); col = mix(col, metal(normalize(vec3(0., clamp(sd / eg, -1., 1.) * .9, 1.)), V, p, uFin) + vec3(.10, .07, .03), smoothstep(eg + aa * .6, eg - aa * .4, abs(sd)));
    col = mix(col, metal(vec3(0., 0., 1.), V, p, uFin), smoothstep(.0014 + aa, .0014 - aa * .5, abs(sd + .0145)) * .8); }
  if(party) col = col * fr.a + fr.rgb;      /* the stickers lie over the edge */
  if(leg){ vec2 fu = vec2(p.x + .5, p.y / 1.42 + .5); vec4 q = texture2D(tFr, fu, -.6), k = texture2D(tMd, fu, -.5); vec3 t = q.rgb / max(q.a, .01);
    t = mix(t, shell(t, V, p), smoothstep(.15, .85, k.r)); t = mix(t, foil(vec3(.95, .70, .34), slope(tMd, fu, vec3(0., 1., 0.)), V, p, 0.), k.g); col = mix(col, t, q.a); }
  else if(fest){ vec2 fu = vec2(p.x + .5, p.y / 1.42 + .5); vec4 q = texture2D(tFr, fu, -.6); col *= 1. - .34 * texture2D(tFr, fu + vec2(-.004, -.006), 3.4).a * (1. - q.a); float mk = texture2D(tMk, fu, -.4).b;      /* the plate and all that stands before her */
    col = col * (1. - q.a) + mix(q.rgb, foil(q.rgb, slope(tMk, fu, vec3(0., 0., 1.)), V, p, rb), mk); }
  if(!party) col = col * fr.a + fr.rgb;
  if(pearl){ vec2 fu = vec2(p.x + .5, p.y / 1.42 + .5); col *= 1. - .28 * texture2D(tFr, fu + vec2(-.005, .005), 2.6).r; col = letters(col, tFr, fu, uPx, V, p, uFin, fx); }      /* the crown and the seal */
  /* print and raised metal lettering */
  vec2 u = vec2(p.x + .5, p.y / 1.42 + .5); vec4 k = texture2D(tInk, u, -.6); float ks = max(texture2D(tInk, u + vec2(-.004, .004), 2.4).a, texture2D(tMet, u + vec2(-.006, .006), 2.6).r); col *= 1. - (pearl ? .3 : fest ? mix(.5, .26, day) : .6) * ks;
  col = col * (1. - k.a) + k.rgb;
  col = letters(col, tMet, u, uPx, V, p, min(uFin, 3.), fx);
  /* a clear coat over everything, lighter where she is */
  vec3 wn = uR * reflect(-V, normalize(vec3(sin(p.y * 5.) * .012, sin(p.x * 4.) * .012, 1.))); float F = .03 + .75 * pow(1. - V.z, 4.);
  col += env(wn) * F * (1. - .55 * c.a) + pow(lum(env(wn)), 2.) * .035 * (1. - .6 * c.a);
  gl_FragColor = vec4(done(col), 1.); }`;
const BACK = `${LIB}
uniform sampler2D tInk, tMet, tBk, tMk, tFr, tMd; uniform vec2 uPx;
void main(){ vec3 V = normalize(vV); vec2 p = vP.xy, u = vec2(p.x + .5, p.y / 1.42 + .5), par = V.xy / max(V.z, .25); vec4 dp = vec4(dFdx(vP.xy), dFdy(vP.xy));
  vec2 q = p - par * .03; vec2 k = vec2(q.x + q.y, q.x - q.y) * 11., f = abs(fract(k) - .5) * 2.;      /* a quilted diamond weave, each stitch catching the light */
  vec2 s = -sin(6.28318 * k) * .2; vec3 n = normalize(vec3((s.x + s.y) * .7, (s.x - s.y) * .7, 1.)); float e = lum(env(uR * reflect(-V, n)));
  vec4 ink = texture2D(tInk, u, -.5); vec3 col = ink.rgb; float a = 1. - ink.a; vec3 bg = mix(uBg1, uBg2, smoothstep(.0, 1.3, length(p - vec2(0., .7))));
  bg += uAc * .3 * exp(-pow(length((p - vec2(0., .8)) * vec2(.8, 1.)), 2.) * 2.4);
  bg += uAc * e * .09 + (smoothstep(.9, 1., f.x) + smoothstep(.9, 1., f.y)) * .04; if(uFin > 2.5) bg = enamel(q * vec2(1., .8) - vec2(0., .1), V); col += bg * a;
  vec4 fr = frame(p, V, uFin, 0., dp);
  if(uFin > 7.5){                                                /* Legend: the same lacquer and border, the lotus gone quiet under her facts */
    vec2 a = p - par * .05, fu = vec2(a.x / 1.12 + .5, a.y / (1.42 * 1.12) + .5); vec3 t = texture2D(tBk, fu, -.6).rgb, gold = vec3(.95, .70, .34); vec4 m = texture2D(tMk, fu, -.5); vec3 lac = mix(uBg1, uBg2, smoothstep(.0, 1., length(p - vec2(0., .25))));
    vec3 c = mix(lac, mix(lac, shell(t, V, a), .17), smoothstep(.15, .85, m.r)); c = mix(c, mix(lac, foil(gold, slope(tMk, fu, vec3(0., 1., 0.)), V, p, 0.), .2), m.g);
    vec4 q = texture2D(tFr, u, -.6), g = texture2D(tMd, u, -.5); vec2 cn = abs(p) - vec2(.446, .656); float edge = rbox(p, vec2(.45, .66), .036) > 0. || length(cn) < .044 ? q.a : 0.; t = q.rgb / max(q.a, .01);
    t = mix(t, shell(t, V, p), smoothstep(.15, .85, g.r)); t = mix(t, foil(gold, slope(tMd, u, vec3(0., 1., 0.)), V, p, 0.), g.g); c = mix(c, t, edge); col = ink.rgb + c * (1. - ink.a); fr = vec4(0., 0., 0., 1.); }
  col = letters(col * fr.a + fr.rgb, tMet, u, uPx, V, p, uFin, abs(dp.x) + abs(dp.z));
  vec3 wn = uR * reflect(-V, vec3(0., 0., 1.)); col += env(wn) * (.03 + .75 * pow(1. - V.z, 4.)) + pow(lum(env(wn)), 2.) * .05;
  gl_FragColor = vec4(done(col), 1.); }`;
const SIDE = `${LIB}
void main(){ vec3 V = normalize(vV), n = normalize(vN); vec3 c = metal(n, V, vP.xy, uFin); float l = abs(vP.z) / ${(THICK / 2).toFixed(4)};
  c = c * 1.25 + (uFin > 1.5 ? vec3(.2, .13, .04) : vec3(.12, .12, .14)); c *= mix(.7, 1., smoothstep(.1, .45, l)); gl_FragColor = vec4(done(c), 1.); }`;

/* ---------- the shapes, shared by every card ---------- */
function outline(w, h, r){ const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s; }
function shapes(){ const bv = .0024, face = new THREE.ShapeGeometry(outline(1, H, R), 14);
  const side = new THREE.ExtrudeGeometry(outline(1 - bv * 2, H - bv * 2, R - bv), { depth:THICK - bv * 2, bevelEnabled:true, bevelThickness:bv, bevelSize:bv, bevelSegments:3, curveSegments:14 });
  side.translate(0, 0, -THICK / 2 + bv); const rim = side.groups[1]; side.setDrawRange(rim.start, rim.count); side.clearGroups();   /* the edge alone: its flat lids lay in the same place as the printed faces and tore them */ return { face, side, z:THICK / 2 + .0004, dispose(){ face.dispose(); side.dispose(); } }; }

/* ---------- what is printed on a card: colours on one sheet, raised metal (white on black) on another ---------- */
const pads = (W) => { const c = document.createElement('canvas'); c.width = W; c.height = Math.round(W * H); const g = c.getContext('2d'); g.scale(W / 100, W / 100); return [c, g]; };   // drawn in hundredths of the card's width
function pill(g, x, y, w, h){ const r = h / 2; g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
const space = (g, v) => { try{ g.letterSpacing = v + 'px'; }catch(e){ /* an older Safari sets it solid */ } };
/* how wide a line is. Safari on some phones answers 0 for a line with Thai in it: her birthday and hometown then began where they should
   have ended and ran off the back of the card (a reader's card, 28 Dec 2026). An answer that small is asked of the page itself, and a line
   set to the right or the middle is placed by it, never by textAlign. The same as `wide` in cardpack.js. */
function wide(g, text){ text = String(text ?? ''); const w = g.measureText(text).width, z = parseFloat((/([\d.]+)px/.exec(g.font) || [0, 16])[1]); if(w > z * text.length * .15 || !text) return w;
  const e = document.createElement('span'); e.textContent = text; e.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;white-space:pre'; e.style.font = g.font; e.style.letterSpacing = (parseFloat(g.letterSpacing) || 0) + 'px';   // at the very size it is drawn: the system's letters are set wider when small
  document.body.append(e); const d = e.getBoundingClientRect().width; e.remove(); return Math.max(w || 0, d); }
const put = (g, text, x, y, k) => { const was = g.textAlign; g.textAlign = 'left'; g.fillText(text, x - wide(g, text) * k, y); g.textAlign = was; };   // k: 1 ends at x, .5 has its middle there
/* one line made as small as its room asks: a long single's name beside the finish */
function shrink(g, text, max, size, style, fam){ g.font = `${style} ${size}px ${fam}`; const w = wide(g, text); if(w > max) g.font = `${style} ${(size * max / w).toFixed(2)}px ${fam}`; }
function fit(g, text, max, size, style, fam){ let s = size; do { g.font = `${style} ${s}px ${fam}`; if(wide(g, text) <= max) break; s -= .5; } while(s > 4); return s; }
/* New Year: her name in gold, or in ink on the torn paper; the level says ปีใหม่ in the site's own words */
function printFest(o, W){ const [ink, g] = pads(W), [met, m] = pads(W), F = o.font, L = FEST[o.look], c = v => typeof v === 'string' ? v : v[o.g], grp = o.g === 'cgm' ? 'CGM' : 'BNK'; m.fillStyle = '#000'; m.fillRect(0, 0, 100, 142); m.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
  g.font = `800 6px ${F}`; space(g, .3); const a = g.measureText(grp).width, b = g.measureText('48').width; g.fillStyle = L.plate; pill(g, 7.6, 7.2, a + b + 8, 10); g.fill(); g.lineWidth = .4; g.strokeStyle = L.rim; g.stroke(); g.fillStyle = c(L.text); g.fillText(grp, 11.6, 14.35); g.fillStyle = c(L.ac); g.fillText('48', 11.6 + a, 14.35);
  g.font = `800 4.2px ${F}`; space(g, .42); const lv = 'NEW YEAR', w = g.measureText(lv).width + 7.2; g.fillStyle = L.plate; pill(g, 92.4 - w, 7.2, w, 10); g.fill(); g.strokeStyle = L.rim; g.stroke(); g.fillStyle = c(L.lv); g.fillText(lv, 92.4 - w + 3.8, 13.7);
  const x = o.look === 4 ? 11 : 8, max = o.look === 4 ? 77 : o.look === 3 ? 70 : 83, up = o.name.toUpperCase(), z = o.look === 4 ? 13.6 : 15.5, y = o.look === 4 ? 110.4 : 112, t = L.name === 'gold' ? m : g; space(t, 0); fit(t, up, max, z, 'italic 800', F);
  if(L.name === 'ink'){ t.lineJoin = 'round'; t.lineWidth = 3; t.strokeStyle = '#fff'; t.strokeText(up, x - .4, y); t.fillStyle = c(L.nameCol); } t.fillText(up, x - .4, y);
  const dy = o.look === 4 ? -2 : 0; g.font = `500 6.2px ${F}`; space(g, 0); g.fillStyle = c(L.th); g.fillText(o.th, x, 119.8 + dy); space(g, .15); g.fillStyle = c(L.facts); fit(g, o.facts.join('  ·  '), o.look === 3 ? 70 : max, 4.9, '700', F); g.fillText(o.facts.join('  ·  '), x, 127.2 + dy);
  space(g, .05); g.fillStyle = c(L.song); shrink(g, o.series, o.look === 3 ? 70 : max, 3.9, '600', F); g.fillText(o.series, x, 134.2 + dy); return [ink, met]; }
function printFront(o, W){ if(o.f === 'n') return printFest(o, W);
  const [ink, g] = pads(W), [met, m] = pads(W), F = o.font, ac = lookOf(o)[0], B = 142, X = o.f === 'x', E = o.f === 'l', x0 = E ? 2.6 : 0, dim = X ? 'rgba(255,248,236,' : 'rgba(255,255,255,', plate = X ? 'rgba(255,255,255,.86)' : E ? 'rgba(8,2,7,.86)' : 'rgba(0,0,0,.6)', rim = X || E ? '#c9a05a' : o.f === 'g' ? 'rgba(245,210,122,.75)' : 'rgba(255,255,255,.4)'; m.fillStyle = '#000'; m.fillRect(0, 0, 100, B);
  g.textBaseline = 'alphabetic';
  const grp = o.g === 'cgm' ? 'CGM' : 'BNK'; g.font = `800 6px ${F}`; space(g, .3); const a = g.measureText(grp).width, b = g.measureText('48').width;
  g.fillStyle = plate; pill(g, 7.6 + x0, 7.2 + x0, a + b + 8, 10); g.fill(); g.lineWidth = .35; g.strokeStyle = rim; g.stroke();
  g.fillStyle = X ? '#2b1420' : '#fff'; g.fillText(grp, 11.6 + x0, 14.35 + x0); g.fillStyle = E ? GOLD_X : ac; g.fillText('48', 11.6 + a + x0, 14.35 + x0);
  space(m, 0); m.fillStyle = '#fff'; if(!X && !E) m.fillRect(8, 97.4, 26, .75); m.textBaseline = 'alphabetic'; fit(m, o.name.toUpperCase(), 83 - x0 * 1.8, E ? 13.6 : 15.5, 'italic 800', F); m.fillText(o.name.toUpperCase(), 7.6 + x0, 112);
  g.font = `500 6.2px ${F}`; space(g, 0); g.fillStyle = dim + '.84)'; g.fillText(o.th, 8 + x0, 119.8);
  space(g, .15); g.fillStyle = X || E ? GOLD_X : ac; fit(g, o.facts.join('  ·  '), X ? 69 : 84, 4.9, '700', F); g.fillText(o.facts.join('  ·  '), 8 + x0, 127);
  g.font = `800 4.2px ${F}`; space(g, .42); const lv = X ? 'CENTER' : E ? 'LEGEND' : o.fin.toUpperCase(), cw = X ? 6.4 : 0, fw = g.measureText(lv).width + 7.2 + cw;   /* the level, across from the group */
  g.fillStyle = X ? ac : plate; pill(g, 92.4 - fw - x0, 7.2 + x0, fw, 10); g.fill(); g.lineWidth = .35; g.strokeStyle = X || E ? '#e2bd78' : o.f === 'g' ? 'rgba(245,210,122,.75)' : o.f === 'h' ? 'rgba(234,219,255,.6)' : 'rgba(255,255,255,.4)'; g.stroke();
  g.fillStyle = X ? '#fff' : o.f === 'g' || E ? '#f5d27a' : o.f === 'h' ? '#eadbff' : 'rgba(255,255,255,.88)'; g.fillText(lv, 92.4 - fw + 3.8 + cw - x0, 13.7 + x0);
  if(X){ const x = 92.4 - fw + 3.6, y = 9.9; g.beginPath(); g.moveTo(x, y + .6); g.lineTo(x + 1.25, y + 2.1); g.lineTo(x + 2.4, y - .3); g.lineTo(x + 3.55, y + 2.1); g.lineTo(x + 4.8, y + .6); g.lineTo(x + 4.3, y + 4.3); g.lineTo(x + .5, y + 4.3); g.closePath(); g.fill(); }   /* a crown of our own: not every phone has the letter */
  g.textAlign = 'left'; space(g, .05); g.fillStyle = dim + '.74)'; shrink(g, o.series, 84, 3.9, '600', F); g.fillText(o.series, 8 + x0, E ? 133.4 : 135);   /* the single it is from */
  return [ink, met]; }
/* the goldsmith's part: a laurel behind her, a crown on the frame and a seal at the foot */
const leaf = (g, x, y, a, l, w) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * .45, -w, l, 0); g.quadraticCurveTo(l * .45, w, 0, 0); g.fill(); g.restore(); };
const crown = (g, x, y, s) => { g.save(); g.translate(x, y); g.scale(s, s); g.beginPath(); g.moveTo(-5, 3); g.lineTo(-6, -2.4); g.quadraticCurveTo(-4, .6, -2.9, -.6); g.quadraticCurveTo(-1.6, -2, 0, -5); g.quadraticCurveTo(1.6, -2, 2.9, -.6); g.quadraticCurveTo(4, .6, 6, -2.4); g.lineTo(5, 3); g.closePath(); g.fill(); g.fillRect(-5, 3.7, 10, 1.1); for(const [a, b, r] of [[-6.1, -3.3, .85], [0, -6, 1.05], [6.1, -3.3, .85]]){ g.beginPath(); g.arc(a, b, r, 0, 7); g.fill(); } g.restore(); };
const branch = (g, cx, cy, R, a0, a1, n, l, w, side) => { g.lineWidth = w * .22; g.beginPath(); for(let i = 0; i <= 40; i++){ const a = a0 + (a1 - a0) * i / 40; g.lineTo(cx + side * Math.cos(a) * R, cy - Math.sin(a) * R); } g.stroke(); for(let i = 0; i < n; i++){ const t = i / (n - 1), a = a0 + (a1 - a0) * t, x = cx + side * Math.cos(a) * R, y = cy - Math.sin(a) * R, k = .72 + .28 * Math.sin(Math.PI * Math.min(1, t * 1.15)), dir = side > 0 ? -a - Math.PI / 2 : a - Math.PI / 2; for(const s of [-1, 1]) leaf(g, x, y, dir + s * .55, l * k, w * k); if(i === n - 1) leaf(g, x, y, dir, l * k, w * k); } };
let gw = null;
function goldwork(){ if(gw) return gw; const W = 1024, [bk, b] = pads(W), [fr, f] = pads(W); for(const g of [b, f]){ g.fillStyle = '#000'; g.fillRect(0, 0, 100, 142); g.fillStyle = g.strokeStyle = '#fff'; }
  for(const s of [-1, 1]) branch(b, 50, 51, 36, -.62, 1.12, 13, 7.2, 1.9, s); b.lineWidth = .5; b.beginPath(); b.arc(50, 51, 31, Math.PI * .86, Math.PI * 2.14); b.stroke();
  crown(f, 50, 5.6, .92); f.lineWidth = .6; f.beginPath(); f.arc(85.6, 127.4, 5.7, 0, 7); f.stroke(); crown(f, 85.6, 127.7, .56); return gw = [bk, fr]; }
function printFacts(o, W){                                                /* the back of a card one owns: her facts */
  const [ink, g] = pads(W), [met, m] = pads(W), F = o.font, ac = o.f === 'x' || o.f === 'l' ? GOLD_X : lookOf(o)[0], dim = 'rgba(255,255,255,'; m.fillStyle = '#000'; m.fillRect(0, 0, 100, 142); m.fillStyle = '#fff';
  fit(m, o.name.toUpperCase(), 78, 13, 'italic 800', F); m.fillText(o.name.toUpperCase(), 11, 26); g.font = `500 6px ${F}`; g.fillStyle = dim + '.82)'; g.fillText(o.th, 11.4, 34.4); m.fillRect(11.4, 40.6, 77, .35);
  o.rows.forEach(([t, v], i) => { const y = 51.4 + i * 11.4; g.textAlign = 'left'; g.font = `500 4.6px ${F}`; g.fillStyle = dim + '.66)'; g.fillText(t, 11.4, y);
    g.fillStyle = ac; fit(g, v, 52, 5.6, '700', F); put(g, v, 88.6, y, 1); g.fillStyle = dim + '.12)'; g.fillRect(11.4, y + 3.9, 77.2, .2); });
  space(g, .6); shrink(g, o.foot.toUpperCase(), o.f === 'l' ? 74 : 82, 3.8, '600', F); g.fillStyle = dim + '.62)'; put(g, o.foot.toUpperCase(), 50, 129, .5); return [ink, met]; }
/* only while it is on its way: kept for good, every card looked at left a 1000 x 1000 picture in the phone's memory (four of them, larger, for a New Year card) and Safari ended the page (1 Jan 2027). The browser's own cache has the file the next time */
const pictures = new Map();
const picture = src => { if(!src) return Promise.resolve(null); if(!pictures.has(src)) pictures.set(src, new Promise(ok => { const im = new Image(); im.decoding = 'async'; im.onload = () => { pictures.delete(src); ok(im); }; im.onerror = () => { pictures.delete(src); ok(null); }; im.src = src; })); return pictures.get(src); };
/* the four sheets of a New Year look: far, mid, front and the mask that says where the ink is foil. All of them or none: without one the drawn card is shown */
const sheets = async o => { if(o.f === 'l'){ const l = await Promise.all(['far', 'front-mask', 'front', 'far-mask'].map(n => picture(`/bg/legend/${o.g}-${n}-1.webp`))); if(l.some(x => !x)) throw new Error('no sheet'); return { far:l[0], mid:l[1], front:l[2], mask:l[3] }; } if(o.f !== 'n') return null; const l = await Promise.all(['far', 'mid', 'front', 'mask'].map(n => picture(`/bg/ny/${o.look}-${o.g}-${n}-1.webp`))); if(l.some(x => !x)) throw new Error('no sheet'); return { far:l[0], mid:l[1], front:l[2], mask:l[3] }; };

/* ---------- one card ---------- */
class Card {
  constructor(kit, o, faces){ this.kit = kit; this.o = o; this.tex = []; this.mats = []; this.group = new THREE.Group();
    const [ac, b1, b2] = lookOf(o).map(c => new THREE.Vector3(...new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace).toArray())), fin = o.f === 'n' ? 3 + o.look : { c:0, h:1, g:2, x:3, l:8 }[o.f], art = faces.art;
    const share = { uDim:{ value:1 }, uFlash:{ value:0 } }; this.u = share;
    const make = (frag, extra) => { const m = new THREE.ShaderMaterial({ vertexShader:VERT, fragmentShader:frag, uniforms:{ uCam:{ value:new THREE.Vector3() }, uR:{ value:new THREE.Matrix3() }, uFin:{ value:fin }, uAc:{ value:ac }, uBg1:{ value:b1 }, uBg2:{ value:b2 }, ...share, ...extra } }); this.mats.push(m); return m; };
    const mesh = (geo, mat, back) => { const x = new THREE.Mesh(geo, mat); x.frustumCulled = false; if(back) x.rotation.y = Math.PI;
      const inv = new THREE.Matrix4(); x.onBeforeRender = (r, s, cam) => { inv.copy(x.matrixWorld).invert(); mat.uniforms.uCam.value.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(inv); const e = x.matrixWorld.elements, k = 1 / Math.hypot(e[0], e[1], e[2]);
        mat.uniforms.uR.value.set(e[0] * k, e[4] * k, e[8] * k, e[1] * k, e[5] * k, e[9] * k, e[2] * k, e[6] * k, e[10] * k); mat.uniformsNeedUpdate = true; }; this.group.add(x); return x; };
    const px = c => new THREE.Vector2(1 / c.width, 1 / c.height), { front, back, cut } = faces;
    const ph = cut || faces.photo, iw = ph ? ph.naturalWidth : 1, ih = ph ? ph.naturalHeight : 1, L = o.f === 'l', top = L ? .095 : cut ? .037 : 0, sc = L ? Math.max(.93 / iw, .895 / ih) : Math.max(1 / iw, 1.136 / ih);      // cover a box as wide as the card and 80% of its height
    this.uT = { value:0 }; this.uSpin = { value:STILL ? 0 : 1 };
    const own = { tBk:{ value:this.map(art ? art.far : o.f === 'x' ? goldwork()[0] : null) }, tFr:{ value:this.map(art ? art.front : o.f === 'x' ? goldwork()[1] : null, !!art) }, tMd:{ value:this.map(art && art.mid, true) }, tMk:{ value:this.map(art && art.mask) } }, leg = o.f === 'l' ? own : {};
    mesh(kit.geo.face, make(FRONT, { ...own, uSpin:this.uSpin, tCut:{ value:this.map(ph, true) }, tInk:{ value:this.map(front[0], true) }, tMet:{ value:this.map(front[1]) }, uFit:{ value:new THREE.Vector4(1 / (iw * sc), 1 / (ih * sc), top, cut && o.page ? 1 : 0) }, uCut:{ value:cut ? 1 : 0 }, uT:this.uT, uPx:{ value:px(front[0]) } })).position.z = kit.geo.z;
    mesh(kit.geo.face, make(BACK, { ...leg, tInk:{ value:this.map(back[0], true) }, tMet:{ value:this.map(back[1]) }, uPx:{ value:px(back[0]) } }), true).position.z = -kit.geo.z;
    mesh(kit.geo.side, make(SIDE, {}));
  }
  map(img, pre){ const t = kitTex(this.kit, img, pre); this.tex.push(t); if(img && !(gw && gw.includes(img))) t.onUpdate = () => { t.onUpdate = null; t.source.data = null; if(img.getContext) img.width = img.height = 0; }; return t; }      /* once the graphics chip has it, the page's own copy goes; the gold of a Center is drawn once for all and stays */
  dispose(){ this.group.removeFromParent(); this.tex.forEach(t => t.dispose()); this.mats.forEach(m => m.dispose()); } }
function kitTex(kit, img, pre){ if(!img){ const c = document.createElement('canvas'); c.width = c.height = 2; img = c; }
  const t = new THREE.Texture(img); t.colorSpace = THREE.NoColorSpace; t.premultiplyAlpha = !!pre; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = kit.aniso; t.needsUpdate = true; return t; }

function open3d(canvas){ const renderer = new THREE.WebGLRenderer({ canvas, antialias:true, alpha:true, powerPreference:'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.setClearColor(0, 0); renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  const kit = { renderer, geo:shapes(), aniso:Math.min(8, renderer.capabilities.getMaxAnisotropy()), 
    close(){ this.geo.dispose(); renderer.dispose(); renderer.forceContextLoss(); canvas.width = canvas.height = 0; } }; return kit; }
const fonts = F => document.fonts ? Promise.all(['italic 800', '800', '700', '600', '500'].map(w => document.fonts.load(`${w} 40px ${F}`, 'AAกขที่'))).catch(() => {}) : Promise.resolve();
export const can3d = () => { try{ const c = document.createElement('canvas'), g = c.getContext('webgl2'); if(!g) return false; const x = g.getExtension('WEBGL_lose_context'); if(x) x.loseContext(); return true; }catch(e){ return false; } };

/* gold dust or coloured glints in the air round a held card */
function dust(kit, f){ if(f === 'c' || STILL) return null; const n = 46, p = new Float32Array(n * 3), s = new Float32Array(n), g = new THREE.BufferGeometry();
  for(let i = 0; i < n; i++){ const a = Math.random() * TAU, r = .55 + Math.random() * .55; p.set([Math.cos(a) * r, (Math.random() - .5) * 2, Math.sin(a) * r], i * 3); s[i] = Math.random(); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 1));
  const m = new THREE.ShaderMaterial({ transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, uniforms:{ uT:{ value:0 }, uG:{ value:f === 'g' || f === 'x' || f === 'n' || f === 'l' ? 1 : 0 }, uD:{ value:kit.renderer.getPixelRatio() } },
    vertexShader:`attribute float aS; uniform float uT, uD; varying float vS, vA; void main(){ vec3 p = position; float t = uT * (.05 + aS * .06); p.y = mod(p.y + 1. + t, 2.) - 1.; p.x += sin(uT * .5 + aS * 20.) * .05; vS = aS; vA = smoothstep(1., .6, abs(p.y)) * (.35 + .65 * pow(.5 + .5 * sin(uT * (1.5 + aS * 2.) + aS * 50.), 3.)); vec4 q = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q; gl_PointSize = (2. + aS * 6.) * uD * 3.4 / -q.z; }`,
    fragmentShader:`precision highp float; uniform float uG; varying float vS, vA; void main(){ vec2 q = gl_PointCoord - .5; float d = max(0., .06 / (length(q) + .06) - .115); vec3 c = uG > .5 ? vec3(1., .8, .4) : .6 + .4 * cos(6.283 * (vS * 3. + vec3(0., .33, .67))); gl_FragColor = vec4(c * d * vA, d * vA); }` });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; return { pts, tick:t => { m.uniforms.uT.value = t; }, dispose(){ g.dispose(); m.dispose(); } }; }

/* ---------- a card held up: drag to turn it all the way round, tap to turn it over ---------- */
export async function mountCard(host, o){
  await fonts(o.font); const [cut, photo, art] = await Promise.all([picture(o.cut), o.cut ? null : picture(o.photo), sheets(o)]);
  if(!host.isConnected) return null;
  const canvas = document.createElement('canvas'); canvas.className = 'cp-gl'; canvas.setAttribute('aria-hidden', 'true');
  const kit = open3d(canvas), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, .1, 30);
  const card = new Card(kit, o, { front:printFront(o, 1024), back:printFacts(o, 1024), cut, photo, art }), air = dust(kit, o.f); scene.add(card.group); if(air) scene.add(air.pts);
  host.appendChild(canvas);
  let W = 0, HH = 0, yaw = 0, pitch = 0, goal = 0, vy = 0, drag = null, live = true, last = 0, born = performance.now(), ox = 0, oy = 0, gx = 0, gy = 0, raf = 0;
  const size = () => { const w = host.clientWidth, h = host.clientHeight; if(!w || !h || (w === W && h === HH)) return; W = w; HH = h; kit.renderer.setSize(w, h, false); cam.aspect = w / h; const t = Math.tan(cam.fov * Math.PI / 360);
    cam.position.z = Math.max(H * .5 / (t * .84), .5 / (t * cam.aspect * .84)); cam.updateProjectionMatrix(); };
  const ro = new ResizeObserver(() => { size(); kick(); }); ro.observe(host); size();
  const frame = now => { raf = 0; if(!live || !canvas.isConnected){ stop(); return; } const dt = Math.min(.05, last ? (now - last) / 1000 : .016), t = (now - born) / 1000; last = now;
    if(!drag){ if(Math.abs(vy) > 2.2){ yaw += vy * dt; vy *= Math.pow(.12, dt); goal = Math.round(yaw / Math.PI) * Math.PI; } else { const k = 120, c = 17; vy += ((goal - yaw) * k - vy * c) * dt; yaw += vy * dt; } pitch *= Math.pow(.004, dt); }
    ox = lerp(ox, gx, 1 - Math.pow(.01, dt)); oy = lerp(oy, gy, 1 - Math.pow(.01, dt));
    const sway = STILL || drag ? 0 : eOut(clamp((t - .8) / 1.2, 0, 1)), inn = STILL ? 1 : clamp(t / 1.05, 0, 1);
    card.group.rotation.set(pitch + oy + Math.sin(t * .83 + 1) * .1 * sway, yaw + ox + Math.sin(t * .61) * .26 * sway + (1 - eOut(inn)) * -TAU * .8, Math.sin(t * .47) * .012 * sway);
    card.group.position.set(0, Math.sin(t * 1.1) * .012 * sway - (1 - eOut(inn)) * .35, 0); card.group.scale.setScalar(lerp(.35, 1, eBack(inn)));
    card.uT.value = t; if(air){ air.tick(t); air.pts.material.opacity = 1; }
    kit.renderer.render(scene, cam); if(!STILL || drag || Math.abs(goal - yaw) > .001 || Math.abs(vy) > .01 || Math.abs(pitch) > .002) kick(); };
  const kick = () => { if(!raf && live) raf = requestAnimationFrame(frame); };
  const flip = () => { goal += Math.PI; vy = 0; if(STILL) yaw = goal; last = 0; kick(); };
  const down = e => { if(drag || (e.button && e.button > 0)) return; drag = { x:e.clientX, y:e.clientY, px:e.clientX, py:e.clientY, t:e.timeStamp, far:0, id:e.pointerId }; vy = 0; try{ host.setPointerCapture(e.pointerId); }catch(x){} kick(); };
  const move = e => { if(!drag){ if(e.pointerType === 'mouse'){ const r = host.getBoundingClientRect(); gx = ((e.clientX - r.left) / r.width - .5) * .7; gy = ((e.clientY - r.top) / r.height - .5) * .45; } return; } if(e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.px, dy = e.clientY - drag.py, dt = Math.max(4, e.timeStamp - drag.t); drag.far = Math.max(drag.far, Math.hypot(e.clientX - drag.x, e.clientY - drag.y));
    if(drag.far > 5){ yaw += dx * .0105; pitch = clamp(pitch + dy * .007, -.7, .7); vy = lerp(vy, dx * .0105 / dt * 1000, .5); } drag.px = e.clientX; drag.py = e.clientY; drag.t = e.timeStamp; kick(); };
  const up = e => { if(!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; if(e.type === 'pointerup' && d.far <= 5) { flip(); return; } if(e.timeStamp - d.t > 90) vy = 0; vy = clamp(vy, -14, 14); goal = Math.round((yaw + vy * .12) / Math.PI) * Math.PI; kick(); };
  host.addEventListener('pointerdown', down); host.addEventListener('pointermove', move); host.addEventListener('pointerup', up); host.addEventListener('pointercancel', up); host.addEventListener('pointerleave', () => { gx = gy = 0; });
  const lost = e => { e.preventDefault(); stop(); if(o.onLost) o.onLost(); }; canvas.addEventListener('webglcontextlost', lost);
  function stop(){ if(!live) return; live = false; cancelAnimationFrame(raf); ro.disconnect(); canvas.removeEventListener('webglcontextlost', lost); card.dispose(); if(air) air.dispose(); kit.close(); canvas.remove(); }
  kick(); return { flip, stop, pose:(y, p) => { born = performance.now() - 1e5; yaw = goal = y; pitch = p; drag = { id:-1 }; kick(); } }; }

/* the same card as a still, turned a little so the light catches it, for the picture to share (the owner, 27 Dec 2026: the drawn one looked
   plain beside it). Handed back on a clear ground W by HH, its middle at cy and h tall */
export async function stillCard(o, { W, HH, cy, h, flat, rot = [.05, -.2, .012] }){      /* flat: straight on, alone, for the small cards' pictures (scripts/cards/make-grounds.mjs) */
 
  await fonts(o.font); const [cut, photo, art] = await Promise.all([picture(o.cut), o.cut ? null : picture(o.photo), sheets(o)]); if(!cut && !photo) throw new Error('no photo');
  const gl = document.createElement('canvas'), kit = open3d(gl); let card = null, air = null, gone = false; gl.addEventListener('webglcontextlost', e => { e.preventDefault(); gone = true; });
  try{ const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, W / HH, .1, 30); kit.renderer.setPixelRatio(1); kit.renderer.setSize(W, HH, false);
    card = new Card(kit, o, { front:printFront(o, 1024), back:printFacts(o, 1024), cut, photo, art }); air = flat ? null : dust(kit, o.f); scene.add(card.group); if(air){ scene.add(air.pts); air.tick(3); }
    cam.position.z = H * .5 / (Math.tan(cam.fov * Math.PI / 360) * h / HH); cam.setViewOffset(W, HH, 0, HH / 2 - cy, W, HH); cam.updateProjectionMatrix();
    card.group.rotation.set(...(flat ? [0, 0, 0] : rot)); card.uT.value = 1.6; card.uSpin.value = 0; kit.renderer.render(scene, cam);
    const c = document.createElement('canvas'); c.width = W; c.height = HH; const g = c.getContext('2d'), w = h / H; if(flat){ g.drawImage(gl, 0, 0); if(gone) throw new Error('lost'); return c; } g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 60; g.shadowOffsetX = 4000; g.shadowOffsetY = 26; g.fillStyle = '#000'; const sw = w * .96 * Math.max(.06, Math.abs(Math.cos(rot[1]))); g.fillRect(W / 2 - sw / 2 - 4000, cy - h * .49, sw, h * .98); g.restore();
    g.drawImage(gl, 0, 0); if(gone) throw new Error('lost'); return c;
  } finally { if(card) card.dispose(); if(air) air.dispose(); kit.close(); } }

/* ---------- a clip of the card to share (the owner's word, 27 Dec 2026) ----------
   The same card on the share picture's own ground: it sways, turns over to its back, turns on to its face and ends as it began, so it
   loops. Drawn frame by frame and given to the browser's encoder, so a slow phone takes longer over it and drops nothing; a browser
   with no encoder records it as it plays. */
const CLIP = { fps:30, sec:7 };
const recType = () => { if(typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) return ''; return ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => { try{ return MediaRecorder.isTypeSupported(t); }catch(e){ return false; } }) || ''; };
/* a browser may say it can write a kind of H.264 and then hand nothing back (Safari in the iOS Simulator does with High): each is made to
   write a dozen frames before it is trusted (that one writes the first and then stops), once for the visit */
const late = (p, ms) => Promise.race([p, new Promise((y, n) => setTimeout(n, ms, new Error('late')))]);
let trusted; const encoder = (W, H, fps) => trusted || (trusted = (async () => { if(typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null;
  for(const [codec, latencyMode] of [['avc1.640028', 'quality'], ['avc1.42e028', 'realtime']]){ const c = { codec, latencyMode, width:W, height:H, bitrate:9e6, framerate:fps, avc:{ format:'avc' } }; let enc = null, n = 0;
    try{ if(!(await VideoEncoder.isConfigSupported(c)).supported) continue; const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
      enc = new VideoEncoder({ output:() => n++, error:() => {} }); enc.configure(c);
      for(let i = 0; i < 12; i++){ g.fillStyle = i % 2 ? '#402' : '#024'; g.fillRect(0, 0, W, H); const f = new VideoFrame(cv, { timestamp:Math.round(i * 1e6 / fps), duration:33333 }); enc.encode(f, { keyFrame:!i }); f.close(); }
      await late(enc.flush(), 1500); if(n === 12) return c;
    }catch(e){ /* the next one, then */ } finally { try{ if(enc && enc.state !== 'closed') enc.close(); }catch(e){} } } return null; })());
export const canClip = () => typeof VideoEncoder !== 'undefined' || !!recType();
/* o: the card, as for mountCard. bg: the ground, already drawn at the clip's size. cy, h: where the card's middle lies and how tall it is, in pixels. live() false gives it up */
export async function clipCard(o, { bg, cy, h, live = () => true, step = () => {} }){
  const W = bg.width, HH = bg.height, { fps, sec } = CLIP, N = fps * sec; await fonts(o.font); const [cut, photo, art] = await Promise.all([picture(o.cut), o.cut ? null : picture(o.photo), sheets(o)]);
  const conf = await encoder(W, HH, fps), type = recType(); if(!conf && !type) throw new Error('no encoder'); if(!live()) throw new Error('left');
  const gl = document.createElement('canvas'), kit = open3d(gl), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, W / HH, .1, 30); kit.renderer.setPixelRatio(1); kit.renderer.setSize(W, HH, false);
  const card = new Card(kit, o, { front:printFront(o, 1024), back:printFacts(o, 1024), cut, photo, art }), air = dust(kit, o.f); scene.add(card.group); if(air) scene.add(air.pts);
  cam.position.z = H * .5 / (Math.tan(cam.fov * Math.PI / 360) * h / HH); cam.setViewOffset(W, HH, 0, HH / 2 - cy, W, HH); cam.updateProjectionMatrix();
  let gone = false; gl.addEventListener('webglcontextlost', e => { e.preventDefault(); gone = true; });
  const cv = document.createElement('canvas'); cv.width = W; cv.height = HH; const g = cv.getContext('2d', { alpha:false });
  /* her shadow on the ground behind, as wide as the card looks from here */
  const pad = 90, w = h / H, sh = document.createElement('canvas'); sh.width = w + pad * 2; sh.height = h + pad * 2; const s = sh.getContext('2d'); s.shadowColor = 'rgba(0,0,0,.6)'; s.shadowBlur = 60; s.shadowOffsetX = 4000; s.fillStyle = '#000'; s.beginPath(); s.roundRect ? s.roundRect(pad - 4000, pad, w, h, w * R) : s.rect(pad - 4000, pad, w, h); s.fill();
  const ease = x => { x = clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
  const draw = t => { const q = t / sec * TAU, yaw = Math.PI * (ease((t - 2.2) / 1.3) + ease((t - 4.5) / 1.3)) + Math.sin(q * 2) * .3, up = Math.sin(q) * .012;
    card.group.rotation.set(Math.sin(q * 2 + 1) * .09, yaw, Math.sin(q) * .012); card.group.position.y = up; card.uT.value = t; if(air) air.tick(t);
    kit.renderer.render(scene, cam); g.drawImage(bg, 0, 0); const c = Math.max(.06, Math.abs(Math.cos(yaw))), sw = sh.width * c; g.drawImage(sh, W / 2 - sw / 2, cy - sh.height / 2 + 26, sw, sh.height); g.drawImage(gl, 0, 0); };
  const end = () => { card.dispose(); if(air) air.dispose(); kit.close(); }, ok = () => { if(!live()) throw new Error('left'); if(gone) throw new Error('lost'); };
  const door = new MessageChannel(), breathe = () => new Promise(r => { door.port1.onmessage = r; door.port2.postMessage(0); });      /* lets the page answer a finger between frames; a timer would crawl in a tab behind */
  try{
    if(conf) try{ const got = []; let info = null, bad = null; const { mp4 } = await import('./mp4.js');
      const enc = new VideoEncoder({ output:(c, m) => { const data = new Uint8Array(c.byteLength); c.copyTo(data); got.push({ data, key:c.type === 'key', ts:c.timestamp }); if(m && m.decoderConfig && m.decoderConfig.description) info = m.decoderConfig; }, error:e => { bad = e; } }); enc.configure(conf);
      try{ for(let i = 0; i < N; i++){ ok(); if(bad) throw bad; draw(i / fps); const f = new VideoFrame(cv, { timestamp:Math.round(i * 1e6 / fps), duration:Math.round(1e6 / fps) }); enc.encode(f, { keyFrame:i % (fps * 2) === 0 }); f.close(); step(i / N); const t0 = performance.now(); do { await breathe(); if(performance.now() - t0 > 6000) throw new Error('stuck'); } while(enc.encodeQueueSize > 3 && !bad && live()); }
        await late(enc.flush(), 15000); if(bad) throw bad; } finally { if(enc.state !== 'closed') enc.close(); }
      if(!info || got.length !== N) throw new Error('no picture'); const d = info.description, avcC = d instanceof ArrayBuffer ? new Uint8Array(d) : new Uint8Array(d.buffer, d.byteOffset, d.byteLength);
      return { blob:mp4(got, { W, H:HH, fps, avcC, color:info.colorSpace }), ext:'mp4' }; } catch(e){ ok(); if(!type) throw e; }      /* the encoder gave up half way: record it instead */
    draw(0); const stream = cv.captureStream(fps), rec = new MediaRecorder(stream, { mimeType:type, videoBitsPerSecond:9e6 }), parts = []; rec.ondataavailable = e => { if(e.data && e.data.size) parts.push(e.data); };
    const done = new Promise((y, n) => { rec.onstop = y; rec.onerror = n; }); rec.start(250); const t0 = performance.now();
    try{ await new Promise((y, n) => { const go = () => { try{ ok(); }catch(e){ n(e); return; } const t = (performance.now() - t0) / 1000; draw(Math.min(t, sec)); step(Math.min(1, t / sec)); if(t < sec) requestAnimationFrame(go); else y(); }; requestAnimationFrame(go); }); } finally { rec.stop(); }
    await done; stream.getTracks().forEach(x => x.stop()); const base = type.split(';')[0]; return { blob:new Blob(parts, { type:base }), ext:base === 'video/mp4' ? 'mp4' : 'webm' };
  } finally { end(); cv.width = cv.height = 0; } }

/* ---------- a pack torn open with a finger, then its cards as a pile, face up ----------
   The pack is two sheets of foil sealed round the edge, about a pixel of the page to a unit. The tear runs across the top just
   behind the finger, along the height the finger is at, in small slips as foil does; the strip already torn is a ribbon that
   curls towards the reader with its loose end under the finger, and the mouth behind it opens. */
const PLIB = `${LIB}
uniform float uW, uH, uTh, uFront, uDir, uOpen, uTime, uPull; uniform sampler2D tLine;
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h22(i).x, h22(i + vec2(1., 0.)).x, f.x), mix(h22(i + vec2(0., 1.)).x, h22(i + vec2(1., 1.)).x, f.x), f.y); }
float mm(float x){ return uDir * x + uW * .5; }                         /* how far along the tear a point lies */
float cut(float x){ return texture2D(tLine, vec2(mm(x) / uW, .5)).r * 80.; }      /* the torn line, down from the top */`;
const PVERT = `varying vec3 vP, vV, vN; uniform float uW, uH, uTh, uFront, uDir, uOpen, uSide, uTime, uGape;
#ifdef BL
uniform sampler2D tNet; vec3 net(vec2 p){ vec2 q = clamp(vec2(p.x / uW + .5, .5 - p.y / uH), 0., 1.); return texture2D(tNet, (q * vec2(48., 68.) + .5) / vec2(49., 69.)).xyz * uW; }      /* where the simulated foil lies (scripts/blender/pack.py) */
#define E1 (uW / 48.)
#else
#define E1 1.
#endif
float mm(float x){ return uDir * x + uW * .5; }
vec3 surf(vec2 p){ float u = min(1., abs(p.x) / (uW * .412)), t = uH * .5 - p.y, b = uH * .5 + p.y, torn = smoothstep(0., uW * .3, uFront - mm(p.x)) * uOpen, gape = torn * uGape * (1. - smoothstep(0., uH * .34, t));
  float top = smoothstep(uW * .1, uW * .5, t); top = mix(top, .86 + .14 * top, torn);
#ifdef BL
  vec3 q = net(p); float o = uTh * pow(1. - pow(u, 3.2), .7) * .9; return vec3(p + q.xy, uSide * (mix(q.z, max(q.z, o), torn * (1. - smoothstep(uW * .1, uW * .5, t))) + .3 + gape * uW * .07 * (1. - pow(u, 2.4))));
#endif
  return vec3(p.x * (1. - .018 * smoothstep(.0, .4, b / uH) * smoothstep(.0, .4, t / uH)), p.y, uSide * (uTh * pow(1. - pow(u, 3.2), .7) * top * smoothstep(uW * .06, uW * .3, b) + .3 + gape * uW * .07 * (1. - pow(u, 2.4)))); }
void main(){ vP = position; vec3 a = surf(position.xy), dx = surf(position.xy + vec2(E1, 0.)) - surf(position.xy - vec2(E1, 0.)), dy = surf(position.xy + vec2(0., E1)) - surf(position.xy - vec2(0., E1));
  vN = mat3(modelMatrix) * cross(dx, dy); vec4 w = modelMatrix * vec4(a, 1.); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const SVERT = `varying vec3 vP, vV, vN; uniform float uW, uH, uFront, uDir, uBend, uLift, uTime, uFlap;
#ifdef BL
uniform sampler2D tNet; vec3 net(vec2 p){ vec2 q = clamp(vec2(p.x / uW + .5, .5 - p.y / uH), 0., 1.); return texture2D(tNet, (q * vec2(48., 68.) + .5) / vec2(49., 69.)).xyz * uW; }      /* where the simulated foil lies (scripts/blender/pack.py) */
#define E1 (uW / 48.)
#else
#define E1 1.
#endif
vec3 surf(vec2 p){ float m = uDir * p.x + uW * .5, s = max(0., uFront - m), L = max(uFront, 1.), k = uBend / L, a = k * s, q = s / L; vec2 c = abs(k) < .0002 ? vec2(s, 0.) : vec2(sin(a), 1. - cos(a)) / k;
  float mx = s > 0. ? uFront - c.x : m; vec3 n0 = vec3(0.);
#ifdef BL
  n0 = net(p) * vec3(1. - min(1., q * 2.), 1., 1. - .6 * q);
#endif
  return n0 + vec3(uDir * (mx - uW * .5), p.y + c.y * .5 + uLift * pow(q, 1.5) + sin(s * .09 - uTime * 9.) * uFlap * q, c.y + .5 + sin(p.y * .25 + s * .12) * .5 * q); }
void main(){ vP = position; vec3 a = surf(position.xy), dx = surf(position.xy + vec2(E1, 0.)) - surf(position.xy - vec2(E1, 0.)), dy = surf(position.xy + vec2(0., E1)) - surf(position.xy - vec2(0., E1));
  vN = mat3(modelMatrix) * cross(dx, dy); vec4 w = modelMatrix * vec4(a, 1.); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const PFRAG = `${PLIB}
uniform sampler2D tArt; uniform vec3 uA, uB; uniform float uSide, uStrip, uBend;
#ifdef BL
uniform sampler2D tFold, tRoom;
vec3 fold(vec2 p){ vec2 q = clamp(vec2(p.x / uW + .5, .5 - p.y / uH), vec2(.002), vec2(.998)); vec3 r; for(int i = 0; i < 3; i++) r[i] = texture2D(tFold, vec2(q.x, 1. - (q.y + float(i)) / 3.)).r; vec2 k = r.xy * 2. - 1.; return vec3(k * abs(k) * 1.1, r.z); }
vec3 room(vec3 d, float lod){ vec3 c = textureLod(tRoom, vec2(.5 + atan(-d.x, d.z) / 6.28318, .5 + asin(clamp(d.y, -1., 1.)) / 3.14159), lod).rgb; return c / max(vec3(.06), 1. - c); }
#endif
float hgt(vec2 p){ vec2 q = p / uW; float a = vn(q * vec2(5., 11.) + 3.), b = vn(q * vec2(13., 21.) + a * 2.); return (1. - abs(a * 2. - 1.)) * 3.2 + (1. - abs(b * 2. - 1.)) * 1.1; }
void main(){ vec2 p = vP.xy; float t = uH * .5 - p.y, b = uH * .5 + p.y, m = mm(p.x), ln = cut(p.x), d = t - ln, px = fwidth(p.x) + fwidth(p.y), cov = 1.;
  float side = uW * .5 - abs(p.x); cov *= smoothstep(-.5, .5, t / px) * smoothstep(-.5, .5, b / px) * smoothstep(-.5, .5, (side - max(0., 6. - abs(t - uH * .127) * 1.1)) / px);      /* cut straight all round like a sachet, a notch each side where the tear starts */
  bool torn = m < uFront; if(uStrip > .5){ if(!torn) discard; cov *= smoothstep(.5, -.5, d / px); } else if(torn) cov *= smoothstep(-.5, .5, d / px);
  if(cov < .02) discard;
  bool outer = gl_FrontFacing == (uSide > 0.); vec3 V = normalize(vV), n = normalize(vN); if(!gl_FrontFacing) n = -n;
  /* crinkles, the crimped seals, and the foil drawn tight round the point where it is tearing */
  float e = uW * .006, h = hgt(p), ao = 1.; vec2 g = vec2(hgt(p + vec2(e, 0.)) - h, hgt(p + vec2(0., e)) - h) / e * .34;
#ifdef BL
  vec3 fd = fold(p); vec2 c = abs(p / vec2(uW, uH)) - vec2(.27, .3); g = g * .12 + fd.xy * mix(.5, 1., smoothstep(-.06, .12, max(c.x, c.y))); ao = fd.z;      /* the cards inside hold the middle flatter, and the lettering stays readable */
#endif
 
  /* the flat seal all the way round, pressed in a fine weave; the weave fades before it is too fine to draw */
  float sd = min(min(t, b) - uW * .085, side - uW * .088), seal = smoothstep(0., -uW * .008, sd), wv = uW * .0135; g *= 1. - .6 * seal; g += cos(p * 6.28318 / wv) * .5 * seal * smoothstep(wv * .7, wv * .3, px);
  if(uFront > 1.){ vec2 o = vec2(uDir * (m - uFront), d); float r = length(o); g += o / max(r, 1.) * cos(r * .42) * .5 * uPull * exp(-r / 26.); }
  n = normalize(n - vec3(g, 0.) * (outer ? 1. : .6)); vec3 w = reflect(-V, n), E;
#ifdef BL
  E = room(w, max(1.9 + 1.4 * seal, log2(81. * length(fwidth(w)) + .001)));
#else
  E = env(w);
#endif
#ifdef BL
  E /= 1. + .78 * lum(E);
#else
  E /= 1. + .5 * lum(E);
#endif
  float l = lum(E), dif = sat(dot(n, normalize(vec3(-.4, .5, .8))));
  float f = p.x / uW + .5, v = t / uH, k = (f + v) * .5; vec3 base = k < .55 ? mix(uA, uB, k / .55) : mix(uB, uA, (k - .55) / .45), col;
  if(outer){ col = base * (.32 + .52 * dif + .85 * l) + E * mix(.24, .3, seal) + rainbow(f * .5 + v * .4 + w.x * .8 + w.y * .5) * l * .08; col += vec3(1.) * pow(l, 3.) * .22;
    vec4 art = texture2D(tArt, vec2(f, 1. - v)); if(uSide > 0.) col = col * (1. - art.a) + art.rgb * (.78 + .3 * dif + .1 * l);
    col *= 1. - .1 * seal; }
  else { col = vec3(.84, .83, .89) * (.3 + .42 * dif + .62 * l) + base * .14; if(uStrip < .5) col *= mix(1., .16, smoothstep(0., uH * .22, d)); }
  col *= mix(.45, 1., ao);
  /* the torn edge: the pale film under the ink, stretched thin */
  if(torn){ float ed = abs(d); col = mix(col, vec3(.97, .95, .98) * (.62 + .4 * dif), smoothstep(1.7, .7, ed)); col += vec3(.1) * exp(-ed / 6.); }
  if(uStrip < .5 && outer && uFront > 1. && uBend > .1){ float r = uFront / uBend; vec2 q = vec2((m - uFront) / (r + 6.), (d - 6.) / 42.); col *= 1. - .42 * exp(-dot(q, q)); }      /* the shadow of the curled strip */
  gl_FragColor = vec4(done(col), cov); }`;
const RAYS = `precision highp float; varying vec2 vU; uniform float uGold, uGlow, uBurst, uTime;
void main(){ vec2 q = vU; float r = length(q), a = atan(q.y, q.x); float st = pow(.5 + .5 * cos(a * 16. + uTime * .5), 5.) * .7 + pow(.5 + .5 * cos(a * 9. - uTime * .35 + 1.), 7.) * .6;
  vec3 c = uGold > .5 ? vec3(1., .78, .34) : .62 + .38 * cos(a * 2. + uTime * .4 + vec3(0., 2.1, 4.2)); float fall = smoothstep(1., .12, r);
  float k = uGlow * (exp(-r * r * 5.5) * .75 + st * fall * fall * .3) + uBurst * (st * fall * 1.1 + exp(-r * r * 4.) * .7); gl_FragColor = vec4(c * k, k * .55); }`;
function packArt(o, W){ const c = document.createElement('canvas'), S = W / 210; c.width = W; c.height = Math.round(W * 300 / 210); const g = c.getContext('2d'), F = o.font; g.scale(S, S); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.3)'; g.shadowOffsetY = S;
  g.font = `700 11px ${F}`; space(g, 1.4); const lw = wide(g, o.label) + 22; g.save(); g.shadowColor = 'transparent'; g.fillStyle = 'rgba(255,255,255,.18)'; pill(g, 105 - lw / 2, 50, lw, 21); g.fill(); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1; g.stroke(); g.restore(); put(g, o.label, 105.7, 61, .5);
  const x = 105, y = 151, r = 60; g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 16 * S; g.shadowOffsetY = 9 * S; let q = g.createRadialGradient(x - 20, y - 26, 4, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.55)'); q.addColorStop(.6, 'rgba(255,255,255,.16)'); q.addColorStop(1, 'rgba(255,255,255,.1)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.restore();
  g.save(); g.shadowColor = 'transparent'; g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.arc(x, y, r - 1, 0, TAU); g.stroke(); g.lineWidth = 6; g.strokeStyle = 'rgba(255,255,255,.14)'; g.beginPath(); g.arc(x, y, r - 5, 0, TAU); g.stroke();
  const hue = ['#ff6fa1', '#ffd36b', '#7dffb2', '#6bd8ff', '#b48cff', '#ff6fa1']; if(g.createConicGradient){ q = g.createConicGradient(-Math.PI / 2, x, y); hue.forEach((h, i) => q.addColorStop(i / 5, h)); g.strokeStyle = q; } else g.strokeStyle = '#ffd3ee'; g.lineWidth = 3.4; g.beginPath(); g.arc(x, y, r + 4.4, 0, TAU); g.stroke(); g.restore();
  /* the logo goes on a canvas of its own first, and its shadow is a black copy of that: an SVG drawn straight under a canvas shadow came out on a reader's iPhone with dark boxes behind the 8 and "atabase" */
  if(o.logo){ const w = 94, h = w * 90.06 / 153.43, one = dark => { const k = document.createElement('canvas'), q = k.getContext('2d'); k.width = Math.ceil(w * S); k.height = Math.ceil(h * S); q.drawImage(o.logo, 0, 0, k.width, k.height); if(dark){ q.globalCompositeOperation = 'source-in'; q.fillStyle = '#000'; q.fillRect(0, 0, k.width, k.height); } return k; };
    g.save(); g.shadowColor = 'transparent'; g.globalAlpha = .3; g.drawImage(one(1), x - 47, y - 27, w, h); g.globalAlpha = 1; g.drawImage(one(0), x - 47, y - 28, w, h); g.restore(); }
  /* the reader's own stickers, stuck on round the badge a little askew (o.stick, from ten badges on; cardpack.js, packStick) */
  if(o.stick && o.stick.length){ g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 5 * S; g.shadowOffsetY = 2 * S; o.stick.forEach((im, i) => { const [sx, sy, r, z] = [[42, 92, -.2, 44], [166, 206, .16, 46], [168, 92, .2, 40], [42, 210, -.12, 42], [28, 150, .1, 34], [182, 150, -.14, 34]][i]; g.save(); g.translate(sx, sy); g.rotate(r); g.drawImage(im, -z / 2, -z / 2, z, z); g.restore(); }); g.restore(); }
  const star = (sx, sy, s) => { g.save(); g.shadowColor = '#fff'; g.shadowBlur = 7 * S; g.shadowOffsetY = 0; g.beginPath(); for(let i = 0; i < 8; i++){ const a = i * Math.PI / 4, k = i % 2 ? s * .24 : s; g.lineTo(sx + Math.sin(a) * k, sy - Math.cos(a) * k); } g.fill(); g.restore(); };
  if(!(o.stick && o.stick.length)){ star(158, 98, 9); star(44, 199, 6); star(39, 117, 4.5); }
  space(g, 2.6); g.font = `800 12.5px ${F}`; g.fillText('MEMBER CARDS', 106.3, 240); space(g, .8); shrink(g, o.set, 140, 9.6, '500', F); g.globalAlpha = .88; put(g, o.set, 105.4, 256, .5); return c; }

/* what Blender made of the foil: its creases, its shape and the room it mirrors. Without them the pack is drawn as it was before */
let foilAt = null;
const pic = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = new URL(src, import.meta.url); });
export const foilFiles = () => foilAt || (foilAt = Promise.all([pic('pack-2.webp'), pic('pack-1-room.webp'), fetch(new URL('pack-2.bin', import.meta.url)).then(r => { if(!r.ok) throw new Error('pack ' + r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); })])
  .then(([fold, room, b]) => { const q = new Int16Array(b), n = 49 * 69, net = new Uint16Array(n * 4); for(let i = 0; i < n; i++) for(let c = 0; c < 3; c++) net[i * 4 + c] = THREE.DataUtils.toHalfFloat(q[c * n + i] / 32767 * .25); return { fold, room, net }; }).catch(() => { foilAt = null; return null; }));
export async function mountPack(root, stage, o){
  const [bl] = await Promise.all([Promise.race([foilFiles(), new Promise(ok => setTimeout(() => ok(null), 1800))]), fonts(o.font)]); if(!root.isConnected) return null;
  const canvas = document.createElement('canvas'); canvas.className = 'cp-gl3'; canvas.setAttribute('aria-hidden', 'true'); root.appendChild(canvas);
  const kit = open3d(canvas), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 10, 6000), V3 = c => new THREE.Vector3(...new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace).toArray());
  let W = 0, HH = 0, X0 = 0, Y0 = 0, SH = 0;
  const size = () => { const r = root.getBoundingClientRect(), s = stage.getBoundingClientRect(); X0 = s.left + s.width / 2 - r.left - r.width / 2; Y0 = r.height / 2 - (s.top - r.top) - s.height / 2; SH = s.height; if(r.width === W && r.height === HH) return; W = r.width; HH = r.height; kit.renderer.setSize(W, HH, false);
    cam.aspect = W / HH; cam.position.z = HH / 2 / Math.tan(cam.fov * Math.PI / 360); cam.far = cam.position.z + 2500; if(o.box) cam.near = cam.position.z * .45; cam.updateProjectionMatrix(); };      /* a box is made of thin things lying on each other: with the near plane at 10 an iPhone lost the ribbon under the lid's paper */
  let at = ''; const moved = () => { const k = X0 + ' ' + Y0 + ' ' + W + ' ' + HH; if(k !== at){ at = k; if(o.on.moved) o.on.moved(mouth()); } };      // Safari's bars come and go
  size(); const pw = Math.round(Math.min(W < 640 ? W * .6 : 250, SH * .62)), ph = Math.round(pw * 1.43), LINE = ph * .127;
  /* the line of the tear, a byte a sample: written as the tear passes */
  const N = 128, bytes = new Uint8Array(N).fill(Math.round(LINE / 80 * 255)), line = new THREE.DataTexture(bytes, N, 1, THREE.RedFormat); line.minFilter = line.magFilter = THREE.LinearFilter; line.unpackAlignment = 1; line.needsUpdate = true;
  const art = kitTex(kit, packArt(o, 720), true), u = { uW:{ value:pw }, uH:{ value:ph }, uTh:{ value:pw * .09 }, uFront:{ value:0 }, uDir:{ value:1 }, uOpen:{ value:0 }, uTime:{ value:0 }, uPull:{ value:0 }, uGape:{ value:0 }, uBend:{ value:0 }, uLift:{ value:0 }, uFlap:{ value:0 }, tLine:{ value:line }, tArt:{ value:art }, uA:{ value:V3(o.colors[0]) }, uB:{ value:V3(o.colors[1]) }, uDim:{ value:1 }, uFlash:{ value:0 } };
  const own = []; if(bl){ const net = new THREE.DataTexture(bl.net, 49, 69, THREE.RGBAFormat, THREE.HalfFloatType); net.minFilter = net.magFilter = THREE.LinearFilter; net.needsUpdate = true; const fold = kitTex(kit, bl.fold), room = kitTex(kit, bl.room); room.wrapS = THREE.RepeatWrapping; own.push(net, fold, room); u.tNet = { value:net }; u.tFold = { value:fold }; u.tRoom = { value:room }; }
  const foil = (vs, side, strip) => new THREE.ShaderMaterial({ defines:bl ? { BL:1 } : {}, vertexShader:vs, fragmentShader:PFRAG, side:THREE.DoubleSide, alphaToCoverage:true, uniforms:{ ...u, uSide:{ value:side }, uStrip:{ value:strip } } });
  const gBody = new THREE.PlaneGeometry(pw, ph, 48, 68), gStrip = new THREE.PlaneGeometry(pw, 84, 120, 10); gStrip.translate(0, ph / 2 - 42, 0);
  const mats = [foil(PVERT, 1, 0), foil(PVERT, -1, 0), foil(SVERT, 1, 1)], pack = new THREE.Group(), body = [new THREE.Mesh(gBody, mats[0]), new THREE.Mesh(gBody, mats[1])], strip = new THREE.Mesh(gStrip, mats[2]);
  [...body, strip].forEach(m => { m.frustumCulled = false; pack.add(m); }); strip.visible = false; scene.add(pack); let box = null; if(o.box){ pack.visible = false; box = (await import(GIFT)).gift(kit.renderer, o.box); if(!root.isConnected || !canvas.isConnected){ box.dispose(); kit.close(); canvas.remove(); return null; } box.root.scale.setScalar(pw * .84); scene.add(box.root); }      /* the New Year boxes: a gift box in place of the pack */
  /* the light behind a rare card */
  const gRay = new THREE.PlaneGeometry(2, 2), mRay = new THREE.ShaderMaterial({ transparent:true, depthWrite:false, blending:THREE.CustomBlending, blendSrc:THREE.OneFactor, blendDst:THREE.OneMinusSrcAlphaFactor, uniforms:{ uGold:{ value:0 }, uGlow:{ value:0 }, uBurst:{ value:0 }, uTime:u.uTime }, vertexShader:`varying vec2 vU; void main(){ vU = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader:RAYS }), rays = new THREE.Mesh(gRay, mRay); rays.renderOrder = -1; rays.visible = false; scene.add(rays);
  const tag = (() => { const c = document.createElement('canvas'); c.width = 192; c.height = 80; const g = c.getContext('2d'); g.fillStyle = '#ff3b30'; pill(g, 4, 4, 184, 72); g.fill(); g.fillStyle = '#fff'; g.font = `800 42px ${o.font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('NEW', 96, 42); return kitTex(kit, c, true); })();
  const tagM = new THREE.MeshBasicMaterial({ map:tag, transparent:true, premultipliedAlpha:true, toneMapped:false }), tagG = new THREE.PlaneGeometry(.3, .125);
  const spring = (s, k, to, stiff, damp, dt) => { const v = 'v' + k; for(let i = 0; i < 2; i++){ s[v] = (s[v] || 0) + ((to - s[k]) * stiff - (s[v] || 0) * damp) * dt / 2; s[k] += s[v] * dt / 2; } };
  /* how far the ribbon must curl for its loose end to lie `r` of its length past the tear */
  const bendFor = r => { let a = 0, b = 4.49; for(let i = 0; i < 16; i++){ const m = (a + b) / 2, f = m < 1e-4 ? -1 : -Math.sin(m) / m; if(f < r) a = m; else b = m; } return (a + b) / 2; };
  let phase = 'pack', live = true, raf = 0, last = 0, t0 = performance.now(), front = 0, dir = 0, grain = 3, wasAt = 0, lineY = LINE, held = null, over = null, torn = 0, auto = 0, off = null, drop = null;
  const P = { x:0, y:0, rx:0, ry:0, rz:0 }, S = { bend:0, lift:0 };
  const in3 = new THREE.Vector3(), eu = new THREE.Euler();
  let cs = [], top = 0, dealt = 0, focus = -1, spin = null, hover = null, burst = 0, cardS = 0;
  const local = e => { const r = root.getBoundingClientRect(); return [e.clientX - r.left - W / 2 - X0, HH / 2 - (e.clientY - r.top) - Y0]; };      // the finger, from the pack's middle

  /* --- the tear --- */
  const rip = (dt, now) => { const m = held && held.tear ? (dir > 0 ? held.x + pw / 2 : pw / 2 - held.x) : auto ? (now - auto) / 620 * pw : 0; if(!dir || torn) return; const want = Math.min(pw, m / 1.15), pull = want - front;
    S.pull = lerp(S.pull || 0, clamp(pull / 9, 0, 1.4), .35);
    if(pull > grain){ const step = Math.min(pull, Math.max(grain, 1500 * dt)); const from = front; front += step; const to = held ? clamp((held.y0 - held.y) * .3, -LINE * .16, 8) : 0;      /* foil parts in one clean line, leaning a little with the finger */
      lineY += (LINE + to - lineY) * (1 - Math.exp(-step / 80)); for(let i = Math.max(0, Math.floor(from / pw * N)); i < N; i++) bytes[i] = clamp(Math.round(lineY / 80 * 255), 20, 250); line.needsUpdate = true;
      grain = 1 + Math.random() * Math.random() * 5; if(front - wasAt > 5){ o.on.slip(clamp((front - wasAt) / 16, .25, 1)); wasAt = front; P.vx = (P.vx || 0) + dir * 26 * (.4 + Math.random()); P.vrz = (P.vrz || 0) - dir * (.12 + Math.random() * .2); } }
    if(front > pw * .82 || m > pw * 1.02) { torn = now; auto = 0; o.on.torn(mouth()); } };
  const mouth = () => { const r = root.getBoundingClientRect(); return { left:r.left + W / 2 + X0 - pw / 2, top:r.top + HH / 2 - Y0 - ph / 2 + LINE, width:pw }; };
  const packFrame = (dt, now, t) => { const g = held && held.tear; rip(dt, now); if(torn && front < pw) front = Math.min(pw, front + 1500 * dt);
    const loose = torn && front >= pw; if(loose && !off) off = { x:0, y:0, r:0, vx:0, vy:0, at:now, hx:held ? held.x : 0, hy:held ? held.y : 0, go:!held };
    /* the ribbon: its end under the finger, or left to spring back */
    if(g && dir && !off){ const m = dir > 0 ? held.x + pw / 2 : pw / 2 - held.x; S.bend = lerp(S.bend, bendFor(clamp((m - front) / Math.max(front, 8), -.95, .212)), 1 - Math.pow(.00001, dt)); S.vbend = 0; const zEnd = S.bend > .01 ? front * (1 - Math.cos(S.bend)) / S.bend : 0; S.lift = lerp(S.lift, clamp(held.y - (ph / 2 - LINE * .5) - zEnd * .5, -110, 150), 1 - Math.pow(.0001, dt)); S.vlift = 0; }
    else if(auto || (torn && !off)){ spring(S, 'bend', 3.7, 200, 20, dt); spring(S, 'lift', 10, 160, 18, dt); }
    else { spring(S, 'bend', off ? 2.5 : 2.1, 90, 7, dt); spring(S, 'lift', off ? 0 : -14, 90, 8, dt); }
    if(off){ if(!off.go){ if(held){ off.vx = lerp(off.vx, (held.x - off.hx - off.x) / Math.max(dt, .008), .3); off.vy = lerp(off.vy, (held.y - off.hy - off.y) / Math.max(dt, .008), .3); off.x = held.x - off.hx; off.y = held.y - off.hy; } if(!held || now - off.at > 420) off.go = true; if(off.go){ off.vx = clamp(off.vx, -500, 500) + dir * 190; off.vy = clamp(off.vy, -100, 500) + 330; } }
      else { if(!off.set){ off.set = 1; if(!off.vy){ off.vx = dir * 210; off.vy = 380; } } off.vy -= 1500 * dt; off.vx *= Math.pow(.5, dt); off.x += off.vx * dt; off.y += off.vy * dt; off.r += dir * -2.6 * dt; }
      strip.position.set(off.x, off.y, off.go ? 40 : 8); strip.rotation.set(off.r * .8, 0, off.r * .6); if(off.y < -HH) strip.visible = false; }
    if(!off) strip.visible = front > 0; S.pull = torn ? lerp(S.pull || 0, 0, .1) : S.pull || 0;
    const idle = phase === 'pack' && !dir && !over, rx = torn ? .34 : dir ? .2 : over ? over[1] : Math.sin(t * .9) * .11, ry = dir || torn ? -.05 * (dir || 1) : over ? over[0] : Math.sin(t * 1.3 + 1) * .19;
    spring(P, 'x', dir * S.pull * 5, 260, 16, dt); spring(P, 'rx', rx, 60, 12, dt); spring(P, 'ry', ry, 60, 12, dt); spring(P, 'rz', -dir * S.pull * .035, 200, 15, dt); spring(P, 'y', idle || torn ? Math.sin(t * 1.8) * 5 : 0, 60, 12, dt);
    if(drop){ drop.v += 2600 * dt; drop.y -= drop.v * dt; drop.r += dt * .5; drop.z = lerp(drop.z, -110, 1 - Math.pow(.00001, dt)); if(drop.y < -HH) pack.visible = false; }
    pack.position.set(X0 + P.x, Y0 + P.y + (drop ? drop.y : 0), drop ? drop.z : 0); pack.rotation.set(P.rx + (drop ? -drop.r * .6 : 0), P.ry, P.rz + (drop ? drop.r * .5 : 0));
    u.uGape.value += ((torn ? 1 : 0) - u.uGape.value) * Math.min(1, dt * 7); u.uFront.value = front; u.uDir.value = dir || 1; u.uBend.value = S.bend; u.uLift.value = S.lift; u.uPull.value = S.pull; u.uFlap.value = off && off.go ? 5 : 1.2; u.uOpen.value = torn ? 1 + .12 * Math.exp(-(now - torn) / 180) * Math.sin((now - torn) / 45) : .75; };

  /* --- the cards --- */
  const slot = i => { if(cs.length === 1) return rest(0); if(W < 640){ const w = Math.min(122, (W - 62) / 3), row = i < 3 ? 0 : 1, n = row ? 2 : 3, c = row ? i - 3 : i; return { x:X0 + (c - (n - 1) / 2) * (w + 11), y:Y0 + (row ? -.5 : .5) * (w * H + 20) + 4, s:w }; } const w = Math.min(168, (W - 150) / 5); return { x:X0 + (i - 2) * (w + 20), y:Y0 + 10 - (i - 2) * (i - 2) * 5, s:w }; };
  const rest = i => ({ x:X0, y:Y0 + 8, s:Math.min(W * .72, (SH - 40) / H, 330) });
  const arrive = i => { const c = cs[i]; c.topAt = performance.now(); if(c.o.f !== 'c'){ burst = c.topAt; mRay.uniforms.uGold.value = c.o.f === 'g' || c.o.f === 'x' ? 1 : 0; } o.on.top(i, c.o.f); };
  const toss = (vx, vy) => { const c = cs[top]; if(!c || phase !== 'pile' || cs.length === 1) return; const l = Math.hypot(vx, vy) || 1, sp = clamp(l, 1500, 3200); Object.assign(c, { st:'gone', vx:vx / l * sp, vy:vy / l * sp, spin:clamp(-vx * .0014, -3.4, 3.4) }); held = null; o.on.toss(); top++; if(top < cs.length) arrive(top); else spread(); };
  const spread = () => { if(phase === 'grid') return; phase = 'grid'; cs.forEach((c, i) => { if(c.st === 'gone'){ c.x = clamp(c.x, -W * .9, W * .9); c.y = clamp(c.y, -HH * .7, HH * .7); c.rz = clamp(c.rz, -.5, .5); c.ry = c.rx = 0; } c.st = 'grid'; c.wait = performance.now() + i * 70; c.vx = c.vy = 0; c.deep = 1; }); /* they come back in layers, or they would cut through each other */ o.on.grid(); look(); };
  /* where the cards lie once they are laid out, or the one held up, for what twinkles round them */
  const look = () => { if(!o.on.look) return; size(); const r = root.getBoundingClientRect(), at = (g, i) => ({ i, f:cs[i].o.f, left:r.left + W / 2 + g.x - g.s / 2, top:r.top + HH / 2 - g.y - g.s * H / 2, width:g.s, height:g.s * H });
    if(focus >= 0){ const b = rest(0); o.on.look([at({ ...b, s:b.s * 1.04 }, focus)], true); } else o.on.look(cs.map((c, i) => at(slot(i), i)), false); };
  const cardFrame = (dt, now, t) => { const age = (now - dealt) / (o.box ? 820 : 900), r = clamp(age, 0, 1), e = eInOut(r), R = rest(0), cw = pw * .74;
    if(phase === 'rise'){ if(age > (o.box ? .6 : .86) && !drop) drop = { y:0, v:0, r:0, z:0 }; if(age >= 1){ phase = 'pile'; arrive(0); o.on.pile(); } }
    /* a pack of one (the check-in pack): she stays up close, a tap turns her over */
    if(cs.length === 1 && phase === 'pile' && now - cs[0].topAt > 900 && !held){ phase = 'grid'; focus = 0; spin = { x:0, y:0, to:0, on:false }; cs[0].st = 'grid'; cs[0].wait = 0; cs[0].deep = 0; o.on.grid(); look(); }
    cs.forEach((c, i) => { const j = i - top; let z = 0, lift = 0;
      if(phase === 'rise'){ /* along the pack's own axis, so the pile stays between its front and back sheets */ in3.set(0, o.box ? lerp(-pw * .1, Math.min(pw * .46, SH / 2 - 14 - cw * H / 2), eOut(r)) : lerp(-ph * .025, ph / 2 - LINE + cw * H / 2 + 6, e), (2 - i) * .9).applyEuler(eu.set(P.rx, P.ry, P.rz)); z = in3.z; const q = 1 - z / cam.position.z; c.x = (X0 + P.x + in3.x) / q; c.y = (Y0 + P.y + in3.y) / q; c.s = cw * (o.box ? lerp(.56, 1, e) : 1) / q; c.rx = P.rx; c.ry = P.ry; c.rz = P.rz; }
      else if(c.st === 'gone'){ c.x += c.vx * dt; c.y += c.vy * dt; c.vy -= 900 * dt; c.rz += c.spin * dt; c.ry += c.spin * .8 * dt; z = 120; }
      else if(c.st === 'grid'){ if(now > c.wait){ const g = slot(i), f = focus === i ? 1 : 0; const B = rest(0); spring(c, 'x', f ? B.x : g.x, 90, 15, dt); spring(c, 'y', f ? B.y : g.y, 90, 15, dt); spring(c, 's', f ? B.s * 1.04 : g.s, 90, 16, dt); spring(c, 'rz', f ? 0 : c.jr * 1.6, 90, 14, dt); c.big = lerp(c.big || 0, f, 1 - Math.pow(.001, dt));
          if(f && spin){ if(!spin.on) spring(spin, 'y', spin.to, 110, 15, dt); spin.x *= spin.on ? 1 : Math.pow(.004, dt); c.ry = spin.y + Math.sin(t * .8) * .16; c.rx = spin.x + Math.sin(t) * .06; } else { c.ry = lerp(c.ry - Math.round(c.ry / TAU) * TAU, Math.sin(t * .7 + c.ph) * .22 + (over ? over[0] * .8 : 0), 1 - Math.pow(.002, dt)); c.rx = lerp(c.rx, Math.sin(t * .9 + c.ph) * .08 + (over ? over[1] * .6 : 0), 1 - Math.pow(.002, dt)); } } if(now > c.wait + 260) c.deep *= Math.pow(.004, dt); z = (c.big || 0) * 160 + i - (c.deep || 0) * (cs.length - 1 - i) * 34; }
      else { const h = j === 0 && held && held.card, tx = R.x + (j ? c.jx * 7 : 0), ty = R.y - j * 6, ts = R.s * (1 - j * .014);
        if(h){ c.x = lerp(c.x, tx + held.dx, .55); c.y = lerp(c.y, ty + held.dy * .8, .55); c.vx = c.vy = 0; } else { spring(c, 'x', tx, 150, 17, dt); spring(c, 'y', ty, 150, 17, dt); }
        spring(c, 's', ts, 130, 17, dt); const dx = h ? held.dx : 0, far = Math.min(1, Math.hypot(c.x - tx, c.y - ty) / 40); lift = j === 0 ? far : 0; const wob = c.topAt && j === 0 ? Math.exp(-(now - c.topAt) / 520) * Math.sin((now - c.topAt) / 150) * (c.o.f === 'c' ? .1 : .42) : 0;
        const sy = Math.sin(t * .75) * .17 + (over ? over[0] * .9 : 0), sx = Math.sin(t * 1.02 + 1) * .07 + (over ? over[1] * .7 : 0);      /* the pile sways as one, or its cards would cut through each other */
        spring(c, 'rz', (j ? c.jr : 0) - dx * .0011, 160, 16, dt); c.ry = lerp(c.ry, sy + clamp(dx * .0026, -.5, .5), 1 - Math.pow(.0001, dt)); c.rx = lerp(c.rx, sx - (h ? clamp(held.dy * .002, -.3, .3) : 0), 1 - Math.pow(.0001, dt)); c.wob = wob; z = 40 - j * 5 + lift * 95 + Math.abs(wob) * 150; }
      const G = c.group, k = 1 - z / cam.position.z; G.visible = !(c.st === 'gone' && (Math.abs(c.x) > W || Math.abs(c.y) > HH * 1.1)); G.position.set(c.x * k, c.y * k, z); G.scale.setScalar(c.s * k); G.rotation.set(c.rx, c.ry + (c.wob || 0), c.rz, phase === 'rise' ? 'XYZ' : 'ZXY'); if(j !== 0) c.wob = 0;
      const show = phase === 'grid' || (phase === 'pile' && j <= 0); if(c.tag){ c.ts = lerp(c.ts || 0, show && now - (c.topAt || 0) > 140 ? 1 : 0, 1 - Math.pow(.0004, dt)); c.tag.scale.setScalar(Math.max(.001, c.ts)); c.tag.visible = c.ts > .02; }
      c.uT.value = t; const dim = phase === 'grid' ? (focus >= 0 && focus !== i ? .28 : 1) : phase === 'pile' ? (j <= 0 ? 1 : lerp(.42, 1, cs[top] && held && held.card ? Math.min(1, Math.hypot(held.dx, held.dy) / 160) * (j === 1 ? 1 : .2) : 0)) : 1; c.u.uDim.value += (dim - c.u.uDim.value) * .2;
      c.u.uFlash.value = !o.box && c.o.f !== 'c' && j === 0 && phase === 'pile' ? Math.exp(-(now - c.topAt) / 170) * .7 : 0; });
    const c = focus >= 0 ? cs[focus] : phase === 'pile' ? cs[top] : null, rare = c && c.o.f !== 'c'; rays.visible = !o.box; mRay.uniforms.uGlow.value = lerp(mRay.uniforms.uGlow.value, rare ? .8 : 0, .08); if(rare) mRay.uniforms.uGold.value = c.o.f === 'g' || c.o.f === 'x' ? 1 : 0; const b = (now - burst) / 1300; mRay.uniforms.uBurst.value = burst && b < 1 ? Math.pow(1 - b, 1.6) : 0; rays.position.set(X0, Y0 + 8, -90); rays.scale.setScalar(R.s * (1.25 + (burst && b < 1 ? eOut(b) * .5 : .5))); };

  const frame = now => { raf = 0; if(!live) return; if(!canvas.isConnected){ stop(); return; } size(); if(phase === 'pack' && !o.box) moved(); const dt = Math.min(.034, last ? (now - last) / 1000 : .016), t = (now - t0) / 1000; last = now; u.uTime.value = t;
    if(pack.visible) packFrame(dt, now, t);
    if(box && box.root.visible){ [P.rx, P.ry] = box.tick(now, over); if(drop){ drop.v += 2600 * dt; drop.y -= drop.v * dt; drop.z = lerp(drop.z, -160, 1 - Math.pow(.00001, dt)); if(drop.y < -HH) box.root.visible = false; } box.root.position.set(X0, Y0 - pw * .1 + (drop ? drop.y : 0), drop ? drop.z : 0); } if(cs.length) cardFrame(dt, now, t); kit.renderer.render(scene, cam); raf = requestAnimationFrame(frame); };

  /* --- fingers: the whole screen is theirs but for the buttons --- */
  const btn = e => e.target.closest && e.target.closest('button'); let quiet = false;
  const down = e => { if(held || (e.button && e.button > 0) || btn(e)) return; const [x, y] = local(e); quiet = false;
    if(phase === 'pack' && !torn){ if(o.box) return; const near = Math.abs(x) < pw / 2 + 34 && Math.abs(y - (ph / 2 - LINE)) < (front ? 130 : 62), on = Math.abs(x) < pw / 2 + 10 && Math.abs(y) < ph / 2 + 10; if(!near && !on) return; held = { id:e.pointerId, x, y, x0:x, y0:y, tear:near }; o.on.hold(near); }
    else if(phase === 'pile') held = { id:e.pointerId, card:true, x0:e.clientX, y0:e.clientY, dx:0, dy:0, vx:0, vy:0, t:e.timeStamp, far:0 };
    else if(phase === 'grid'){ held = { id:e.pointerId, x0:e.clientX, y0:e.clientY, px:e.clientX, py:e.clientY, far:0, vx:0, t:e.timeStamp, grid:true }; if(spin) spin.on = true; } else return;
    over = null; quiet = true; try{ root.setPointerCapture(e.pointerId); }catch(x){} };
  const move = e => { if(!held){ if(e.pointerType === 'mouse'){ const [x, y] = local(e); over = [clamp(x / 420, -.5, .5), clamp(-y / 520, -.35, .35)]; } return; } if(e.pointerId !== held.id) return;
    if(held.card || held.grid){ const dt = Math.max(4, e.timeStamp - held.t), nx = e.clientX - held.x0, ny = held.y0 - e.clientY; held.far = Math.max(held.far, Math.hypot(nx, ny)); if(held.card){ held.vx = lerp(held.vx, (nx - held.dx) / dt * 1000, .5); held.vy = lerp(held.vy, (ny - held.dy) / dt * 1000, .5); held.dx = nx; held.dy = ny; }
      else if(spin && held.far > 5){ const d = e.clientX - held.px; spin.y += d * .0105; held.vx = lerp(held.vx, d * .0105 / dt * 1000, .5); spin.x = clamp(spin.x + (e.clientY - held.py) * .007, -.7, .7); } held.px = e.clientX; held.py = e.clientY; held.t = e.timeStamp; return; }
    [held.x, held.y] = local(e); if(!held.tear){ over = [clamp((held.x - held.x0) / 160, -.8, .8), clamp((held.y0 - held.y) / 220, -.5, .5)]; return; }
    if(!dir && Math.abs(held.x - held.x0) > 6) dir = held.x > held.x0 ? 1 : -1; };
  const up = e => { if(!held || e.pointerId !== held.id) return; const h = held; held = null; over = null; if(h.tear) o.on.free(front > 0);
    if(h.card){ if(e.timeStamp - h.t > 90) h.vx = h.vy = 0; const tap = e.type === 'pointerup' && h.far < 7, sp = Math.hypot(h.vx, h.vy), d = Math.hypot(h.dx, h.dy); if(tap) toss(1500, 420); else if(d > Math.min(120, W * .22) || (sp > 480 && d > 18)) toss(h.dx + h.vx * .25, h.dy + h.vy * .25); return; }
    if(h.grid){ if(focus >= 0){ if(h.far < 7 && cs.length === 1){ spin.on = false; spin.vy = 0; spin.to = Math.round(spin.to / Math.PI) * Math.PI + Math.PI; } else if(h.far < 7) { focus = -1; spin = null; look(); } else { spin.on = false; spin.vy = 0; spin.to = Math.round((spin.y + clamp(h.vx, -14, 14) * .18) / Math.PI) * Math.PI; } return; }
      if(h.far < 9){ const [x, y] = local(e); const i = cs.findIndex((c, k) => { const g = slot(k); return Math.abs(x + X0 - g.x) < g.s / 2 + 4 && Math.abs(y + Y0 - g.y) < g.s * H / 2 + 6; }); if(i >= 0){ focus = i; spin = { x:0, y:0, to:0, on:false }; look(); } } } };
  const click = e => { if(o.box && phase === 'pack') return; if(!btn(e) && (quiet || phase !== 'pack' || torn || front)) e.stopPropagation(); };      // a finger lifted off the pack must not close the screen
  root.addEventListener('pointerdown', down); root.addEventListener('pointermove', move); root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up); root.addEventListener('click', click, true);
  const lost = e => { e.preventDefault(); const at = phase === 'pack' && !torn ? 'pack' : 'cards'; stop(); o.on.lost(at); }; canvas.addEventListener('webglcontextlost', lost);
  function stop(){ if(!live) return; live = false; cancelAnimationFrame(raf); root.removeEventListener('pointerdown', down); root.removeEventListener('pointermove', move); root.removeEventListener('pointerup', up); root.removeEventListener('pointercancel', up); root.removeEventListener('click', click, true); canvas.removeEventListener('webglcontextlost', lost);
    cs.forEach(c => c.dispose()); [...own, gBody, gStrip, gRay, tagG, line, art, tag, tagM, mRay, ...mats].forEach(x => x.dispose()); if(box) box.dispose(); kit.close(); canvas.remove(); }
  kit.renderer.compile(scene, cam); raf = requestAnimationFrame(frame); canvas.classList.add('is-on');
  return { stop, mouth, shake:on => box && box.shake(on), box:{ get x(){ return X0; }, pw, ph, line:LINE },
    tear:() => { if(phase === 'pack' && !dir){ dir = 1; auto = performance.now(); } },
    next:() => toss(1500, 420), all:() => { if(phase === 'pile'){ top = cs.length; spread(); } },
    async deal(list){ const [pics, arts] = await Promise.all([Promise.all(list.map(c => picture(c.cut || c.photo))), Promise.all(list.map(sheets))]); if(!live) return;
      const made = [];
      for(const [i, c] of list.entries()){ await new Promise(requestAnimationFrame); if(!live) return;      // one a frame, so the pack in hand never stops moving
        const k = new Card(kit, c, { front:printFront(c, 768), back:printFacts(c, 768), cut:c.cut ? pics[i] : null, photo:pics[i], art:arts[i] }); Object.assign(k, { x:0, y:0, s:1, rx:0, ry:0, rz:0, st:'pile', ph:Math.random() * 9, jr:(Math.random() - .5) * .05, jx:Math.random() - .5 });
        if(c.fresh){ k.tag = new THREE.Mesh(tagG, tagM); k.tag.position.set(0, H / 2, .02); k.tag.visible = false; k.group.add(k.tag); } k.group.visible = false; scene.add(k.group); if(!i) kit.renderer.compile(scene, cam); k.tex.forEach(x => kit.renderer.initTexture(x)); made.push(k); }
      if(box) await box.open(o.on.box); if(!live) return; cs = made; dealt = performance.now(); phase = 'rise'; } }; }
