/* Reads a model written by scripts/blender/kit.py: { part: [{ g, skin }] }, each a geometry in metres with normals and colours (its
   soft shade in them) and the kind of surface it wants. booths.js has a reader of its own. */
import * as THREE from './three.module.min.js';
const TOLIN = new Uint16Array(256).map((_, i) => { const c = i / 255; return Math.round(65535 * (c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4))); });
export const loadModel = src => fetch(new URL(src, import.meta.url)).then(r => { if(!r.ok) throw new Error(src + ' ' + r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }).then(b => {
  const n = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), B = new Uint8Array(b), out = {}; let at = 4 + n;
  // each channel is kept as the step from the point before: low bytes then high bytes, or single bytes
  const two = (c, f) => { for(let i = 0; i < c; i++) f(B[at + i] | B[at + c + i] << 8, i); at += c * 2; }, ones = (v, T, f) => { const a = new T(v * 3); for(let k = 0; k < 3; k++){ let q = 0; for(let i = 0; i < v; i++) a[i * 3 + k] = f((q = q + B[at++] & 255) << 24 >> 24); } return a; };
  for(const k in head.parts) out[k] = head.parts[k].map(({ g:skin, v, t }) => { const P = new Int16Array(v * 3), I = new Uint16Array(t * 3), g = new THREE.BufferGeometry(); let top = 0;
    for(let c = 0; c < 3; c++){ let q = 0; two(v, (d, i) => { P[i * 3 + c] = q += d & 1 ? -(d + 1 >> 1) : d >> 1; }); } two(t * 3, (d, i) => { if((I[i] = top - d) === top) top++; });
    const N = ones(v, Int8Array, q => q * 5), C = ones(v, Uint16Array, q => TOLIN[Math.min(255, Math.round(q * 255 / 127))]), F = new Float32Array(v * 3); for(let i = 0; i < v * 3; i++) F[i] = P[i] / head.s;
    g.setAttribute('position', new THREE.BufferAttribute(F, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3, true)); g.setAttribute('color', new THREE.BufferAttribute(C, 3, true));
    return { g, skin }; });
  return out; });
