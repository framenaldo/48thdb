/* How often one may ask what is open to everyone without a sign-in (1 Jan 2027). Counted by network (gate.js, netOf), since a home has more addresses of
   IPv6 than could ever be counted. `RATE_FEW` is one network 20 times a minute, asked only where an answer is not already kept, so a hall full of readers
   on one line is not turned away; `RATE_YT` is everyone together, 6 times a minute, before YouTube is asked. Both are in wrangler.toml. If a counter
   itself fails, everyone goes in. */
import { netOf } from './gate.js';

export const netIs = (request) => netOf(request.headers.get('cf-connecting-ip')) || '-';
export const tooMany = async (counter, key) => { try { return !!counter && !(await counter.limit({ key })).success; } catch (e) { return false; } };
/* one more today under this name; true once `cap` is reached. A count in KV, so a few at the same moment may be counted as one */
export async function overDay(env, name, cap) {
  const k = `${name}:${new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10)}`, n = Number(await env.IAM.get(k)) || 0;
  if (n >= cap) return true;
  await env.IAM.put(k, String(n + 1), { expirationTtl: 2 * 86400 }).catch(() => {});
  return false;
}
