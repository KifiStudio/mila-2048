import {Game} from './engine.mjs';

const utf = new TextEncoder();
const hex = bytes => Array.from(new Uint8Array(bytes), b=>b.toString(16).padStart(2,'0')).join('');
const fromHex = value => Uint8Array.from(value.match(/../g).map(b=>parseInt(b,16)));
async function signing(secret){
 return crypto.subtle.importKey('raw',utf.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
}
async function readJSON(req) {
 if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))throw new Error();
 const reader=req.body?.getReader(); if(!reader)throw new Error();
 const decoder=new TextDecoder(); let total=0, out='';
 for(;;){const {done,value}=await reader.read();if(done)break;
  total+=value.length; if(total>12000){await reader.cancel();throw new Error()}
  out+=decoder.decode(value,{stream:true});
 }
 return JSON.parse(out+decoder.decode());
}
export default {async fetch(req, env){
 const origin=req.headers.get('origin');
 const allowed=!!env.ALLOWED_ORIGIN&&origin===env.ALLOWED_ORIGIN;
 const headers={'Cache-Control':'no-store','Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff','Vary':'Origin'};
 if(allowed)headers['Access-Control-Allow-Origin']=origin;
 const reply=(v,s=200)=>new Response(JSON.stringify(v),{status:s,headers});
 const bad=()=>reply({error:'Partida no válida.'},400);
 const path=new URL(req.url).pathname;
 try{
  if(!['/start','/records'].includes(path))return reply({error:'Ruta no encontrada.'},404);
  if(req.method==='OPTIONS'&&allowed)return new Response(null,{status:204,headers:{...headers,'Access-Control-Allow-Methods':'GET, POST','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'600'}});
  if(req.method==='GET'&&path==='/records') {
   const {results}=await env.DB.prepare('SELECT alias, score, peak FROM records ORDER BY score DESC, peak DESC, created ASC, id ASC LIMIT 10').all();
   return reply({records:results});
  }
  if(req.method!=='POST'||!allowed) return reply({error:'Solicitud no permitida.'},403);
  if(env.LIMIT){
   const key=req.headers.get('CF-Connecting-IP')||'unknown';
   if(!(await env.LIMIT.limit({key})).success)return reply({error:'Demasiados intentos. Espera un minuto.'},429);
  }
  if(!env.SIGNING_SECRET||env.SIGNING_SECRET.length<32)return reply({error:'Tabla no configurada.'},503);
  const key=await signing(env.SIGNING_SECRET);
  if(path==='/start'){
   const seed=crypto.getRandomValues(new Uint32Array(1))[0]||1;
   const expires=Date.now()+86400000, id=crypto.randomUUID();
   const payload=`v1.${seed}.${expires}.${id}`;
   return reply({seed,ticket:payload+'.'+hex(await crypto.subtle.sign('HMAC',key,utf.encode(payload)))});
  }
  let data;try{data=await readJSON(req)}catch{return bad()}
  if(!data||typeof data.ticket!=='string'||typeof data.moves!=='string'||typeof data.alias!=='string')return bad();
  const m=/^(v1\.(\d{1,10})\.(\d{13})\.([0-9a-f-]{36}))\.([a-f0-9]{64})$/.exec(data.ticket);
  if(!m||!Number(m[2])||Number(m[2])>4294967295||Number(m[3])<Date.now()||!/^[0-3]{1,9000}$/.test(data.moves))return bad();
  const alias=data.alias.normalize('NFC').trim().replace(/ +/g,' ');
  if(!/^[\p{L}\p{N}][\p{L}\p{N} _-]{0,15}$/u.test(alias))return reply({error:'Usa un alias de hasta 16 letras, números, espacios o guiones.'},400);
  if(!await crypto.subtle.verify('HMAC',key,fromHex(m[5]),utf.encode(m[1])))return bad();
  const game=new Game(Number(m[2]));
  for(const move of data.moves)if(game.over||!game.move(Number(move)))return bad();
  if(!game.over||!game.score)return bad();
  const res=await env.DB.prepare('INSERT INTO records (id,alias,score,peak,created) VALUES (?,?,?,?,?) ON CONFLICT(id) DO NOTHING').bind(m[4],alias,game.score,game.peak,Date.now()).run();
  return reply({ok:true,alreadySaved:res.meta.changes===0});
 }catch{return reply({error:'La tabla no está disponible ahora.'},503)}
}};
