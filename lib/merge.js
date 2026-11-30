const BASE = 'https://test.ooobs.ru/api/v3';
export function phone(value) {
  const s = String(value ?? '').trim();
  if (!/^[+\d\s().-]+$/.test(s)) return null;
  let n = s.replace(/\D/g, '');
  if (n.length === 10) n = '7' + n;
  else if (n.length === 11 && n[0] === '8') n = '7' + n.slice(1);
  return /^7\d{10}$/.test(n) ? '+' + n : null;
}
export function email(value) {
  const s = String(value ?? '').trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s : null;
}
const unique = a => [...new Set(a.filter(Boolean))].sort();
const arr = a => Array.isArray(a) ? a : [];
const names = s => String(s ?? '').normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}]+/gu,' ').trim().split(/\s+/).sort().join(' ');
const timestamp = s => { const n = Date.parse(s); return Number.isFinite(n) ? n : -Infinity; };
function cents(v) {
  if (v == null || v === '') return 0;
  const n = Number(typeof v === 'string' ? v.replace(/\s/g,'').replace(',','.') : v);
  if (!Number.isFinite(n)) throw new Error('Invalid monetary amount');
  return Math.round(n * 100);
}
class DSU {
  constructor(n) { this.p = Array.from({length:n}, (_,i)=>i); this.s = Array(n).fill(1); }
  root(i) { while(this.p[i] !== i) {this.p[i] = this.p[this.p[i]]; i = this.p[i];} return i; }
  union(a,b) { a=this.root(a); b=this.root(b); if(a===b)return; if(this.s[a]<this.s[b]) [a,b]=[b,a]; this.p[b]=a; this.s[a]+=this.s[b]; }
}
export function merge(crm, erp) {
  const records=[];
  let dropped=0;
  for(const [source, rows] of [['crm',crm],['erp',erp]]) for(const r of rows) {
    if(source==='crm' && String(r.status ?? '').trim().toLowerCase()==='spam') {dropped++;continue;}
    const p=unique((source==='crm'?[r.phone]:arr(r.contacts?.phones)).map(phone));
    const e=unique((source==='crm'?[r.email]:arr(r.contacts?.emails)).map(email));
    if(!p.length&&!e.length) {dropped++;continue;}
    const name=String(source==='crm' ? r.name??'' : r.full_name??'').trim();
    records.push({source, name, nameKey:names(name), p,e, money:cents(source==='crm'?r.amount:r.balance), time:timestamp(source==='crm'?r.updated_at:r.changed)});
  }
  const index=new Map();
  records.forEach((r,i)=>{for(const k of [...r.p,...r.e]){if(!index.has(k))index.set(k,[]);index.get(k).push(i);}});
  const dsu=new DSU(records.length);
  function connect(ids){for(let j=1;j<ids.length;j++)dsu.union(ids[0],ids[j]);}
  const pending=new Map();
  for(const [k,ids] of index) {if(ids.length>=3)pending.set(k,ids);else connect(ids);}
  // A contact shared by 3+ records is not necessarily a common contact.
  // Independent low-frequency links and matching normalized names give evidence of identities.
  // Names are used only to classify common contacts, never as a merge key.
  function identityCount(ids) {
    const buckets=new Map();
    for(const i of ids){const root=dsu.root(i);if(!buckets.has(root))buckets.set(root,new Set());if(records[i].nameKey)buckets.get(root).add(records[i].nameKey);}
    const groups=[...buckets.values()];
    const alias=new DSU(groups.length), seen=new Map();
    groups.forEach((keys,j)=>{for(const k of keys){if(seen.has(k))alias.union(j,seen.get(k));else seen.set(k,j);}});
    return new Set(groups.map((_,j)=>alias.root(j))).size;
  }
  let changed=true;
  while(changed){changed=false;for(const [k,ids] of pending){if(identityCount(ids)<3){connect(ids);pending.delete(k);changed=true;}}}
  const service=new Set(pending.keys());
  const groups=new Map();
  records.forEach((r,i)=>{const k=dsu.root(i);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);});
  const clients=[...groups.values()].map(rows=>{
    const newest=rows.reduce((a,b)=>b.time>a.time?b:a);
    return {name:newest.name,phones:unique(rows.flatMap(r=>r.p).filter(x=>!service.has(x))),emails:unique(rows.flatMap(r=>r.e).filter(x=>!service.has(x))),amount:rows.reduce((a,r)=>a+r.money,0)/100,sources:unique(rows.map(r=>r.source))};
  });
  for (let i = clients.length - 1; i >= 0; i--) {
  if (clients[i].amount < 200) clients.splice(i, 1);
}
  clients.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b),'en'));
  return {result:{clients,stats:{crm_fetched:crm.length,erp_fetched:erp.length,records_dropped:dropped,duplicates_merged:records.length-groups.size,unique_clients:clients.length}},service_contacts:[...service].sort()};
}
async function page(source,n,token) {
  let last;
  for(let attempt=0;attempt<3;attempt++) {
    try {
      const res=await fetch(`${BASE}/${source}?page=${n}`,{headers:{'X-Auth-Token':token,'Accept':'application/json'},signal:AbortSignal.timeout(12000),cache:'no-store'});
      if(!res.ok)throw new Error(`${source} page ${n}: HTTP ${res.status}`);
      const data=await res.json();
      if(!Array.isArray(data.items)||!Number.isInteger(Number(data.total_pages))||Number(data.total_pages)<0||Number(data.page)!==n)throw new Error(`${source} page ${n}: invalid page schema`);
      return data;
    }catch(e){last=e;if(attempt<2)await new Promise(r=>setTimeout(r,250*(attempt+1)));}
  }
  throw new Error(`${source} page ${n}: ${last.message}`,{cause:last});
}
export async function fetchAll(source,token) {
  const first=await page(source,1,token), out=[...first.items], total=Number(first.total_pages);
  if(total>10000)throw new Error('Unexpected page count');
  for(let n=2;n<=total;n+=8){const pages=await Promise.all(Array.from({length:Math.min(8,total-n+1)},(_,i)=>page(source,n+i,token)));for(const p of pages)out.push(...p.items);}
  if(first.total!=null&&out.length!==Number(first.total))throw new Error(`${source}: expected ${first.total} records, received ${out.length}`);
  return out;
}
export async function run() {
  const token=process.env.OOOBS_TOKEN;
  if(!token)throw new Error('OOOBS_TOKEN is not set');
  const [crm,erp]=await Promise.all([fetchAll('crm',token),fetchAll('erp',token)]);
  return merge(crm,erp);
}
