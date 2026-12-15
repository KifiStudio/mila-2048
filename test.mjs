import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {Game} from './records/engine.mjs';
import worker from './records/worker.mjs';
let seed,game,steps=0;
if(process.argv[2]){
 for(const line of fs.readFileSync(process.argv[2],'utf8').trim().split('\n')){
  const [s,d,changed,score,over,...tiles]=line.split(' ').map(Number);
  if(s!==seed){seed=s;game=new Game(s)}
  assert.equal(game.move(d),Boolean(changed));assert.equal(game.score,score);assert.equal(game.over,Boolean(over));assert.deepEqual(game.tiles,tiles);steps++;
 }
 console.log(steps,'movimientos idénticos al firmware');assert(steps>1000);
}
const html=fs.readFileSync(new URL('./docs/index.html',import.meta.url),'utf8');
assert(html.includes(fs.readFileSync(new URL('./records/engine.mjs',import.meta.url),'utf8').replace('export class Game','class Game').trim()));
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'mila2048-'));
try{
 const dbPath=path.join(tmp,'records.sqlite'); let sqlite=new DatabaseSync(dbPath);
 sqlite.exec(fs.readFileSync(new URL('./records/schema.sql',import.meta.url),'utf8'));
 const origin='https://kifistudio.github.io', env={ALLOWED_ORIGIN:origin,SIGNING_SECRET:'x'.repeat(40),DB:{
   prepare(sql){const statement=sqlite.prepare(sql);return {all:async()=>({results:statement.all()}),bind:(...args)=>({run:async()=>({meta:statement.run(...args)})})}}
 }};
 const q=(p,body,o=origin)=>worker.fetch(new Request('https://test.invalid'+p,{headers:{origin:o,...(body?{'content-type':'application/json'}:{})},...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env);
 assert.equal((await q('/start',{},'https://other.invalid')).status,403);
 assert.equal((await (await q('/records')).json()).records.length,0);
 const run=await (await q('/start',{})).json();game=new Game(run.seed);
 let moves='',rnd=77;
 while(!game.over&&moves.length<5000){rnd=(Math.imul(rnd,1664525)+1013904223)>>>0;const d=(rnd>>>26)%4;if(game.move(d))moves+=d;}
 assert(game.over&&game.score>0);
 assert.equal((await q('/records',{ticket:run.ticket.replace(/.$/,c=>c==='0'?'1':'0'),moves,alias:'Prueba'})).status,400);
 assert.equal((await q('/records',{ticket:run.ticket,moves:moves.slice(0,3),alias:'Prueba'})).status,400);
 assert.equal((await (await q('/records',{ticket:run.ticket,moves,alias:'Prueba',score:999999999})).json()).ok,true);
 assert.equal((await (await q('/records',{ticket:run.ticket,moves,alias:'Otro'})).json()).alreadySaved,true);
 sqlite.close(); sqlite=new DatabaseSync(dbPath);
 assert.deepEqual((await (await q('/records')).json()).records.map(r=>({...r})),[{alias:'Prueba',score:game.score,peak:game.peak}]);
 sqlite.close(); console.log('Récord compartido persistente; firma, duplicados y score validado.');
}finally{fs.rmSync(tmp,{recursive:true,force:true})}
