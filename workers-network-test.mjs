import assert from 'node:assert/strict';
import {discordRequest,deferPrivate} from './discord-response.mjs';
import {poll} from './releases.mjs';
const APP='1576010774046834828', GUILD='1575550257654399137', CHANNEL='1576018580384784385';
// Simulate documented Workers request construction and receiver requirements.
function validate(init,receiver){
 if(init.redirect==='error')throw new TypeError('Unsupported redirect mode');
 if(receiver!==globalThis)throw new TypeError('Illegal invocation');
 assert.equal(init.redirect,'manual');
}
let calls=0;
async function workersFetch(url,init){validate(init,this);calls++;assert.equal(init.headers.Authorization,'Bot mock');return Response.json({id:APP});}
assert.equal((await discordRequest(workersFetch,'mock','/users/@me')).id,APP);
assert.equal(calls,1);
let redirects=0;
await assert.rejects(discordRequest(async function(url,init){validate(init,this);redirects++;return new Response(null,{status:302,headers:{Location:'https://example.invalid/'}});},'mock','/users/@me'),e=>e.status===302);
assert.equal(redirects,1);
let state=null;
const env={GUILD_ID:GUILD,RELEASE_CHANNEL_ID:CHANNEL,DISCORD_BOT_TOKEN:'mock',CURSEFORGE_API_KEY:'mock',RELEASE_STATE:{get:async()=>state,put:async(_,v)=>{state=JSON.parse(v)}}};
let releaseRequests=0;
async function releaseFetch(url,init){validate(init,this);releaseRequests++;const u=new URL(url);if(u.pathname.endsWith('/users/@me'))return Response.json({id:APP});if(u.pathname.endsWith('/channels/'+CHANNEL))return Response.json({guild_id:GUILD,type:0,name:'latest-release'});if(u.pathname.endsWith('/mods/1818147'))return Response.json({data:{id:1818147,slug:'gildcrest-ui',latestFiles:[]}});if(u.pathname.endsWith('/files'))return Response.json({data:[{id:1,modId:1818147,releaseType:1,isAvailable:true,displayName:'test',fileDate:'2026-11-27T00:00:00Z'}]});throw Error('unexpected path');}
assert.equal(await poll(env,releaseFetch),'baseline saved (no announcement)');assert.equal(releaseRequests,4);
let task,actions=0,edits=0;
const ctx={waitUntil(p){task=p}};
const ack=deferPrivate({token:'mock-token'},ctx,async()=>{actions++;return 'ok'},'failed','runtime-test',async function(url,init){validate(init,this);edits++;assert.equal(init.headers.Authorization,undefined);assert.equal(JSON.parse(init.body).content,'ok');return Response.json({id:'ok'});},{sleep:async()=>{}});
assert.equal((await ack.json()).type,5);await task;assert.equal(actions,1);assert.equal(edits,1);
console.log('Workers transport compatibility tests passed: manual redirect, receiver, no redirect follow, Discord action/edit and release polling.');
