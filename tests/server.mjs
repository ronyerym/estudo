// Imitação mínima da API do Supabase sobre PGlite, com RLS real. Só para testes.
import http from 'http'; import fs from 'fs'; import path from 'path'; import { banco } from './pg.mjs';
const RAIZ=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const db=await banco();
const U={'a@x.com':'11111111-1111-1111-1111-111111111111','b@x.com':'22222222-2222-2222-2222-222222222222'};
for(const [e,i] of Object.entries(U)) await db.query('insert into auth.users(id,email) values($1,$2)',[i,e]);
const tipos={}; for(const r of (await db.query("select table_name t,column_name c,data_type d from information_schema.columns where table_schema='public'")).rows) (tipos[r.t]??={})[r.c]=r.d;
const id=s=>'"'+s.replace(/[^a-z_0-9]/g,'')+'"';
const saida=(t,rows)=>rows.map(r=>Object.fromEntries(Object.entries(r).map(([k,v])=>{const d=tipos[t]?.[k]; if(v instanceof Date) v=d==='date'?v.toISOString().slice(0,10):v.toISOString(); if(typeof v==='bigint') v=Number(v); return [k,v];})));
let fila=Promise.resolve();
function como(uid,f){ const p=fila.then(async()=>{ await db.exec(`set role ${uid?'authenticated':'anon'}; set app.uid='${uid||''}'`); try{return await f();} finally{await db.exec('reset role')} }); fila=p.catch(()=>{}); return p; }
async function q(uid,b){
  try{ return await como(uid, async()=>{
    const t=b.table, p=[];
    const v=x=>{p.push(x&&typeof x==='object'?JSON.stringify(x):x);return '$'+p.length;};
    const where=()=>b.eq.length?' where '+b.eq.map(([k,x])=>`${id(k)}=${v(x)}`).join(' and '):'';
    let sql;
    if(b.op==='rpc'){ const a=b.args; sql=`select * from public.cronometro_acao(${v(a.p_sessao)},${v(a.p_acao)},coalesce(${v(a.p_em)}::timestamptz,now()),${v(a.p_disciplina)},${v(a.p_materia)})`; const r=await db.query(sql,p); return {data:saida('sessoes_cronometro',r.rows)[0]}; }
    if(b.op==='select') sql=`select * from public.${id(t)}${where()} order by id`+(b.range?` offset ${+b.range[0]} limit ${b.range[1]-b.range[0]+1}`:'');
    if(b.op==='upsert'){const k=Object.keys(b.row); sql=`insert into public.${id(t)} (${k.map(id)}) values (${k.map(c=>v(b.row[c]))}) on conflict (id) do nothing returning *`;}
    if(b.op==='update'){const k=Object.keys(b.row); const set=k.map(c=>`${id(c)}=${v(b.row[c])}`); sql=`update public.${id(t)} set ${set}${where()} returning *`;}
    const r=await db.query(sql,p); const data=saida(t,r.rows);
    return {data:b.single?data[0]??null:data, status:200};
  }); }catch(e){ return {error:{message:e.message,code:e.code},status:400}; }
}
const FAKE=`window.supabase={createClient(){
 const call=async(b)=>{try{const r=await fetch('/__db',{method:'POST',body:JSON.stringify({uid:JSON.parse(localStorage.getItem('fake')||'null')?.id,...b})});return await r.json()}catch(e){return{error:{message:'Failed to fetch'},status:0}}};
 const from=(table)=>{const b={table,op:'select',eq:[]};const o={select(){return o},order(){return o},range(a,c){b.range=[a,c];return o},eq(k,v){b.eq.push([k,v]);return o},maybeSingle(){b.single=true;return o},
  upsert(row){b.op='upsert';b.row=row;return o},update(row){b.op='update';b.row=row;return o},then(s,f){return call(b).then(s,f)}};return o};
 const user=()=>JSON.parse(localStorage.getItem('fake')||'null'); let cb=()=>{};
 return {from,rpc:(n,args)=>call({op:'rpc',args}),channel(){const c={on(){return c},subscribe(){return c}};return c},
  auth:{getSession:async()=>({data:{session:user()?{user:user()}:null}}),onAuthStateChange(f){cb=f},
   signInWithPassword:async({email})=>{const id=${JSON.stringify(U)}[email];if(!id)return{data:{},error:{message:'Invalid login'}};localStorage.setItem('fake',JSON.stringify({id,email}));setTimeout(()=>cb('SIGNED_IN',{user:{id,email}}));return{data:{session:{}}}},
   signUp:async()=>({data:{}}),signOut:async()=>localStorage.removeItem('fake')}}}}`;
http.createServer((req,res)=>{
  if(req.url==='/__db'){let c='';req.on('data',d=>c+=d);req.on('end',async()=>{const b=JSON.parse(c);res.setHeader('content-type','application/json');res.end(JSON.stringify(b.op==='sql'?{rows:(await db.query(b.sql)).rows}:await q(b.uid,b)))});return;}
  let f=req.url.split('?')[0]; if(f==='/') f='/index.html';
  res.setHeader('content-type',{'.js':'text/javascript','.css':'text/css','.html':'text/html'}[path.extname(f)]||'text/plain');
  if(f==='/assets/supabase.js') return res.end(FAKE);
  if(f==='/js/config.js') return res.end("export const SUPABASE_URL='http://x';export const SUPABASE_KEY='sb_publishable_teste';");
  fs.readFile(path.join(RAIZ,path.normalize(f)),(e,d)=>{if(e){res.statusCode=404;res.end();}else res.end(d);});
}).listen(8765,()=>console.log('ok'));
