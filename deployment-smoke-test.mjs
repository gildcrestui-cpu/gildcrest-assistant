import assert from 'node:assert/strict';
import fs from 'node:fs';
import worker from './worker.mjs';
const guild='1575550257654399137',application_id='1576010774046834828';
const keys=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
const hex=b=>Buffer.from(b).toString('hex');
const env={GUILD_ID:guild,DISCORD_PUBLIC_KEY:hex(await crypto.subtle.exportKey('raw',keys.publicKey)),DISCORD_BOT_TOKEN:'mock-only'};
const names=['ping','help','download','version','changelog','install','bug','suggest','support','community','bug-report','ticket','ticket-close','notifications','welcome','beta-request','beta-access','staff','bug-status','diagnose','layout-check','layout-share'];
const modal=new Set(['bug-report','ticket','diagnose','layout-check','layout-share']);
const setup=fs.readFileSync(new URL('./setup.mjs',import.meta.url),'utf8');
const registry=setup.match(/const commands=\{([^\n]+)\};/)[1];
assert.deepEqual([...registry.matchAll(/(?:^|,)(?:'([a-z-]+)'|([a-z-]+)):/g)].map(m=>m[1]||m[2]).sort(),[...names].sort());
async function send(name,guild_id=guild){
 const body=JSON.stringify({type:2,application_id,guild_id,member:{user:{id:'111111111111111111'},permissions:'0',roles:[]},data:{name}});
 const stamp=String(Math.floor(Date.now()/1000));
 const sig=hex(await crypto.subtle.sign('Ed25519',keys.privateKey,new TextEncoder().encode(stamp+body)));
 const response=await worker.fetch(new Request('https://example.invalid/interactions',{method:'POST',headers:{'X-Signature-Timestamp':stamp,'X-Signature-Ed25519':sig},body}),env);
 assert.equal(response.status,200);return response.json();
}
for(const name of names){const out=await send(name);assert.equal(out.type,modal.has(name)?9:4,name);if(out.type===4){assert.equal(out.data.flags,64,name);assert.ok(!out.data.content.includes('Unknown command'),name);assert.deepEqual(out.data.allowed_mentions,{parse:[]});}}
for(const name of ['beta-access','staff','bug-status'])assert.match((await send(name)).data.content,/administrators/i);
assert.match((await send('ping','other')).data.content,/restricted/);
assert.match((await send('unknown')).data.content,/Unknown command/);
await worker.scheduled({},env,{waitUntil(){throw Error('Unconfigured release polling must not start');}});
console.log('Deployment smoke tests passed: all 22 signed command routes, registry parity, private responses, administrator denial, guild restriction, release-disabled behavior.');
