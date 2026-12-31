/* A number of the owner's in this public repo without anyone being able to read it (the owner, 31 Dec 2026: nothing to type on the night, the boxes open by themselves).
   It is locked with the public half of the Worker's own push key (VAPID_PUBLIC); only the secret half, which lives in the Worker and nowhere else, opens it.
   Whoever reads the repo sees noise, always the same length. `seal` is run on a computer to make one, `unseal` in the Worker. */
const b64u = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const EC = { name: 'ECDH', namedCurve: 'P-256' }, S = crypto.subtle;
const lock = async (pub, priv, name) => { const bits = new Uint8Array(await S.deriveBits({ name: 'ECDH', public: pub }, priv, 256)), tag = new TextEncoder().encode(name), all = new Uint8Array(32 + tag.length); all.set(bits); all.set(tag, 32); return S.importKey('raw', await S.digest('SHA-256', all), 'AES-GCM', false, ['encrypt', 'decrypt']); };
const open = (raw) => S.importKey('raw', raw, EC, false, []);
export async function seal(n, name, pub) {
  const e = await S.generateKey(EC, true, ['deriveBits']), iv = crypto.getRandomValues(new Uint8Array(12)), k = await lock(await open(unb64u(pub)), e.privateKey, name);
  return [await S.exportKey('raw', e.publicKey), iv, await S.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(String(n).padStart(12, '0')))].map(b64u).join('.');
}
/* the number, or 0 when it can't be opened: then nothing is given out and the owner's page says so */
export async function unseal(s, name, env) {
  try {
    const [e, iv, box] = String(s).split('.').map(unb64u), p = unb64u(env.VAPID_PUBLIC), priv = await S.importKey('jwk', { kty: 'EC', crv: 'P-256', x: b64u(p.slice(1, 33)), y: b64u(p.slice(33, 65)), d: env.VAPID_PRIVATE.trim() }, EC, false, ['deriveBits']);
    const n = Number(new TextDecoder().decode(await S.decrypt({ name: 'AES-GCM', iv }, await lock(await open(e), priv, name), box))); return Number.isInteger(n) && n > 0 ? n : 0;
  } catch (e) { return 0; }
}
