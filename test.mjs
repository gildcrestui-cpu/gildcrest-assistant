import assert from 'node:assert/strict';
import worker from './worker.mjs';
const keys=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
const hex=a=>Buffer.from(a).toString('hex');
const env={DISCORD_PUBLIC_KEY:hex(await crypto.subtle.exportKey('raw',keys.publicKey)),GUILD_ID:'1575550257654399137'};
const stamp=String(Math.floor(Date.now()/1000));
const base={application_id:'1576010774046834828'};
async function send(payload,{bad=false,old=false}={}){
 const body=JSON.stringify(payload),ts=old?String(Number(stamp)-600):stamp;
 const sig=hex(await crypto.subtle.sign('Ed25519',keys.privateKey,new TextEncoder().encode(ts+body)));
 return worker.fetch(new Request('https://example.test/interactions',{method:'POST',headers:{'X-Signature-Timestamp':ts,'X-Signature-Ed25519':bad?'00'.repeat(64):sig},body}),env);
}
assert.equal((await worker.fetch(new Request('https://example.test/health'),env)).status,200);
assert.deepEqual(await (await send({...base,type:1})).json(),{type:1});
assert.equal((await send({...base,type:1},{bad:true})).status,401);
assert.equal((await send({...base,type:1},{old:true})).status,401);
assert.equal((await send({...base,application_id:'other',type:1})).status,401);
for(const name of ['ping','help','download','version','changelog','install','bug','suggest','support','community']){
 const r=await send({...base,type:2,guild_id:env.GUILD_ID,data:{name}});const j=await r.json();assert.equal(j.type,4);assert.equal(j.data.flags,64);assert.ok(j.data.content&&!j.data.content.includes('Unknown command'));}
const wrong=await (await send({...base,type:2,guild_id:'other',data:{name:'ping'}})).json();assert.match(wrong.data.content,/restricted/);
console.log('16 local HTTP/command checks passed');
