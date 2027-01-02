// How many Worker requests has the Cloudflare account used this month? Reads Cloudflare's GraphQL analytics
// (workersInvocationsAdaptive) day by day from the 1st of the month (UTC) and exits 1 — so the GitHub Actions run fails
// and GitHub emails the repo owner — when the month so far passes WARN_AT, or the pace so far would pass the plan's
// 10M included requests by the month's end. The billing period may not start on the 1st, so treat it as a guide.
// Needs a token that can read Account Analytics: CF_USAGE_TOKEN, else CLOUDFLARE_API_TOKEN.
const TOKEN = process.env.CF_USAGE_TOKEN || process.env.CLOUDFLARE_API_TOKEN;
const INCLUDED = 10_000_000;
const WARN_AT = Number(process.env.WARN_AT || 8_000_000);
if (!TOKEN) { console.log('::error::No Cloudflare token (CF_USAGE_TOKEN or CLOUDFLARE_API_TOKEN).'); process.exit(1); }
const H = { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' };

async function accountId() {
  if (process.env.CF_ACCOUNT_ID) return process.env.CF_ACCOUNT_ID;
  const r = await fetch('https://api.cloudflare.com/client/v4/accounts?per_page=5', { headers: H });
  const j = await r.json();
  if (!j.success || !j.result?.length) throw new Error('cannot list accounts: ' + JSON.stringify(j.errors || j).slice(0, 300));
  return j.result[0].id;
}

const Q = `query($a:String!,$s:Time!,$e:Time!){viewer{accounts(filter:{accountTag:$a}){
  workersInvocationsAdaptive(limit:1000,filter:{datetime_geq:$s,datetime_lt:$e}){sum{requests errors} dimensions{scriptName}}}}}`;

async function day(acc, s, e) {
  const r = await fetch('https://api.cloudflare.com/client/v4/graphql', {
    method: 'POST', headers: H, body: JSON.stringify({ query: Q, variables: { a: acc, s: s.toISOString(), e: e.toISOString() } }),
  });
  const j = await r.json();
  if (j.errors?.length) throw new Error('GraphQL: ' + j.errors.map(x => x.message).join('; ').slice(0, 400));
  return j.data.viewer.accounts[0]?.workersInvocationsAdaptive || [];
}

const now = new Date();
const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
const acc = await accountId();
let total = 0; const byScript = {}; const days = [];
for (let s = new Date(start); s < now; s = new Date(s.getTime() + 864e5)) {
  const e = new Date(Math.min(s.getTime() + 864e5, now.getTime()));
  let n = 0;
  for (const row of await day(acc, s, e)) {
    n += row.sum.requests;
    byScript[row.dimensions.scriptName] = (byScript[row.dimensions.scriptName] || 0) + row.sum.requests;
  }
  total += n; days.push([s.toISOString().slice(0, 10), n]);
}
const f = n => Math.round(n).toLocaleString('en-US');
const pace = total / ((now - start) / (end - start));

// What the bill is made of, asked for by hand (DETAIL=1): machine figures only, no reader, no address; a path keeps its plain words alone, never a code
if (process.env.DETAIL) {
  const ask = async (q, v = {}) => { const r = await fetch('https://api.cloudflare.com/client/v4/graphql', { method: 'POST', headers: H, body: JSON.stringify({ query: q, variables: v }) }); const j = await r.json(); if (j.errors?.length) throw new Error(j.errors.map((x) => x.message).join('; ').slice(0, 260)); return j.data; };
  const t = async (n, fn) => { try { console.log(`\n## ${n}`); await fn(); } catch (e) { console.log('  no: ' + e.message); } }, iso = (d) => new Date(d).toISOString(), day0 = (d) => iso(d).slice(0, 10), DEC = Date.UTC(2026, 11, 26);
  const acct = async (body) => (await ask(`{viewer{accounts(filter:{accountTag:"${acc}"}){${body}}}}`)).viewer.accounts[0], fields = async (n) => ((await ask(`{__type(name:"${n}"){fields{name}}}`)).__type?.fields || []).map((x) => x.name).join(' ');
  const g = `date_geq:"${day0(DEC)}",date_leq:"${day0(now)}"`;
  await Promise.all([]);
  await t('requests a day, late December', async () => { for (let d = DEC; d < start; d += 864e5) console.log(' ', day0(d), (await day(acc, new Date(d), new Date(d + 864e5))).reduce((a, r) => a + r.sum.requests, 0)); });
  await t('requests an hour, last 48', async () => { const o = []; const hs = Array.from({ length: 48 }, (_, i) => now - (48 - i) * 36e5); for (let i = 0; i < 48; i += 8) o.push(...await Promise.all(hs.slice(i, i + 8).map(async (h) => `${iso(h + 7 * 36e5).slice(5, 13)}h ${Math.round((await day(acc, new Date(h), new Date(h + 36e5))).reduce((a, r) => a + r.sum.requests, 0) / 1e3)}k`))); console.log(o.join(' · ')); });
  await t('the bank, the last 75 minutes, a minute a line', async () => { const e = `datetime_geq:"${iso(now - 75 * 6e4)}"`, by = {};
    const p = (x) => (acct(x)), rows = (await p(`durableObjectsInvocationsAdaptiveGroups(limit:5000,filter:{${e}}){sum{requests errors} dimensions{datetimeMinute namespaceId status}}`)).durableObjectsInvocationsAdaptiveGroups;
    for (const r of rows) { const d = r.dimensions; if (!d.namespaceId.startsWith('6fdb2c')) { if (d.status !== 'success' && !/isconnected/.test(d.status)) console.log('  other', d.datetimeMinute.slice(11, 16), d.namespaceId.slice(0, 6), d.status, r.sum.requests); continue; } (by[d.datetimeMinute] = by[d.datetimeMinute] || {})[d.status] = r.sum.requests; }
    for (const k of Object.keys(by).sort()) console.log(' ', k.slice(11, 16), JSON.stringify(by[k])); });
  await t('the bank at work, a five minutes a line', async () => { const e = `datetime_geq:"${iso(now - 75 * 6e4)}"`;
    console.log(' fields', await fields('AccountDurableObjectsPeriodicGroupsSum'), '|', await fields('AccountDurableObjectsPeriodicGroupsMax'));
    for (const r of (await acct(`durableObjectsPeriodicGroups(limit:2000,filter:{${e}}){sum{cpuTime rowsRead rowsWritten exceededMemoryErrors exceededCpuErrors fatalInternalErrors} dimensions{datetimeFiveMinutes namespaceId}}`)).durableObjectsPeriodicGroups.filter((r) => r.dimensions.namespaceId.startsWith('6fdb2c')).sort((x, y) => (x.dimensions.datetimeFiveMinutes < y.dimensions.datetimeFiveMinutes ? -1 : 1))) console.log(' ', r.dimensions.datetimeFiveMinutes.slice(11, 16), JSON.stringify(r.sum)); });
  if (process.env.DETAIL === 'errors') process.exit(0);
  await t('fields', async () => { for (const n of ['AccountWorkersInvocationsAdaptiveSum', 'AccountDurableObjectsPeriodicGroupsSum', 'AccountDurableObjectsInvocationsAdaptiveGroupsSum', 'AccountDurableObjectsInvocationsAdaptiveGroupsDimensions']) console.log(n, '→', await fields(n)); });
  await t('durable objects: requests', async () => { for (const r of (await acct(`durableObjectsInvocationsAdaptiveGroups(limit:200,filter:{${g}}){sum{requests} dimensions{date namespaceId}}`)).durableObjectsInvocationsAdaptiveGroups.sort((a, b) => (a.dimensions.date < b.dimensions.date ? -1 : 1))) console.log(' ', r.dimensions.date, r.dimensions.namespaceId.slice(0, 6), f(r.sum.requests)); });
  await t('durable objects: time and rows', async () => { for (const r of (await acct(`durableObjectsPeriodicGroups(limit:200,filter:{${g}}){sum{activeTime duration rowsRead rowsWritten inboundWebsocketMsgCount} dimensions{date namespaceId}}`)).durableObjectsPeriodicGroups.sort((a, b) => (a.dimensions.date < b.dimensions.date ? -1 : 1))) console.log(' ', r.dimensions.date, r.dimensions.namespaceId.slice(0, 6), JSON.stringify(r.sum)); });
  await t('kv', async () => { for (const r of (await acct(`kvOperationsAdaptiveGroups(limit:200,filter:{${g}}){sum{requests} dimensions{date actionType}}`)).kvOperationsAdaptiveGroups.sort((a, b) => (a.dimensions.date < b.dimensions.date ? -1 : 1))) console.log(' ', r.dimensions.date, r.dimensions.actionType, f(r.sum.requests)); });
  await t('cpu', async () => { for (const r of (await acct(`workersInvocationsAdaptive(limit:200,filter:{${g}}){sum{requests cpuTimeUs} quantiles{cpuTimeP50 cpuTimeP99} dimensions{date scriptName}}`)).workersInvocationsAdaptive) console.log(' ', r.dimensions.date, r.dimensions.scriptName, JSON.stringify(r.sum), JSON.stringify(r.quantiles)); });
  await t('paths, last 23 hours', async () => { const z = (await (await fetch('https://api.cloudflare.com/client/v4/zones?name=48thdb.com', { headers: H })).json()).result?.[0]?.id; if (!z) throw new Error('zone not readable');
    const rows = (await ask(`{viewer{zones(filter:{zoneTag:"${z}"}){httpRequestsAdaptiveGroups(limit:3000,orderBy:[count_DESC],filter:{datetime_geq:"${iso(now - 23 * 36e5)}",datetime_lt:"${iso(now)}",clientRequestHTTPHost:"api.48thdb.com"}){count dimensions{clientRequestPath clientRequestHTTPMethodName edgeResponseStatus}}}}}`)).viewer.zones[0].httpRequestsAdaptiveGroups, by = {};
    for (const r of rows) { const p = '/' + r.dimensions.clientRequestPath.split('/').filter(Boolean).slice(0, 3).map((x, i) => (i === 0 || /^[a-z]{1,8}$/.test(x) ? x.slice(0, 20) : '*')).join('/'), k = `${r.dimensions.clientRequestHTTPMethodName} ${p} ${r.dimensions.edgeResponseStatus}`; by[k] = (by[k] || 0) + r.count; }
    for (const [k, n] of Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 40)) console.log(' ', f(n).padStart(11), k); });
}
for (const [d, n] of days) console.log(`${d}  ${f(n)}`);
console.log('By Worker:', Object.entries(byScript).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${f(v)}`).join(', '));
console.log(`This month so far: ${f(total)} of ${f(INCLUDED)} included; at this pace the month ends near ${f(pace)}.`);
if (total >= WARN_AT || pace >= INCLUDED) {
  console.log(`::error::Worker requests ${f(total)} this month (pace ${f(pace)}), over the warning line — extra requests cost $0.30 per million.`);
  process.exit(1);
}

// Also: what Web Analytics (the owner's visitors card) holds for the last three days, to tell a quiet site from a broken count.
try {
  const RQ = `query($a:String!,$s:Time!,$e:Time!){viewer{accounts(filter:{accountTag:$a}){
    rumPageloadEventsAdaptiveGroups(limit:200,filter:{requestHost:"48thdb.com",datetime_geq:$s,datetime_lt:$e}){count sum{visits} avg{sampleInterval} dimensions{date}}}}}`;
  const r = await fetch('https://api.cloudflare.com/client/v4/graphql', { method: 'POST', headers: H,
    body: JSON.stringify({ query: RQ, variables: { a: acc, s: new Date(now - 3 * 864e5).toISOString(), e: now.toISOString() } }) });
  const j = await r.json();
  if (j.errors?.length) console.log('Web Analytics:', j.errors.map(x => x.message).join('; ').slice(0, 300));
  else for (const g of (j.data.viewer.accounts[0]?.rumPageloadEventsAdaptiveGroups || []).sort((a, b) => a.dimensions.date < b.dimensions.date ? -1 : 1))
    console.log(`Web Analytics ${g.dimensions.date}: visits ${f(g.sum.visits)}, page views ${f(g.count)}, sample interval ${g.avg.sampleInterval}`);
} catch (e) { console.log('Web Analytics: ' + (e.message || e)); }
// the visitors card's own query, run here: daily visits / page views by Bangkok day for the last 8 days
try {
  globalThis.caches = { default: { match: async () => null, put: async () => {} } };
  const { visits } = await import('../worker/live-worker.js');
  const d = await visits({ CF_ANALYTICS_TOKEN: TOKEN });
  const days = {};
  for (const [h, v, n] of d.hours) { const k = new Date(Date.parse(h) + 7 * 3600e3).toISOString().slice(0, 10); (days[k] ||= [0, 0]); days[k][0] += v; days[k][1] += n; }
  console.log('Visitors card by day:', Object.entries(days).sort().slice(-8).map(([k, [v, n]]) => `${k.slice(5)} ${f(v)}/${f(n)}`).join(', '));
  console.log('Referers 7d:', d.referers.map(r => `${r[0] || 'direct'} ${f(r[1])}`).join(', '), '· refDays rows', d.refDays.length);
} catch (e) { console.log('Visitors card query: ' + (e.message || e)); }
