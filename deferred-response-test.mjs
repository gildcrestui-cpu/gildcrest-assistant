import assert from 'node:assert/strict';
import {deferPrivate,discordRequest} from './discord-response.mjs';
import {handleStaff} from './staff.mjs';
import {handleSupport} from './support.mjs';
import {handleOnboarding} from './onboarding.mjs';
import {handleNotifications} from './notifications.mjs';
const APP='1576010774046834828',GUILD='1575550257654399137',U='111111111111111111';
const interaction={token:'private-interaction-token',guild_id:GUILD,type:2,member:{permissions:'8',user:{id:U}}};
let tasks=[],ops=0,edits=0,clock=0;
const ctx={waitUntil(p){tasks.push(p)}};
const logs=[];const oldError=console.error,oldLog=console.log;
console.error=(...a)=>logs.push(a.join(' '));console.log=(...a)=>logs.push(a.join(' '));
const sleep=async ms=>{clock+=ms;};
function fake(status,code,extra={}){return Response.json({code,...extra},{status});}
try{
 const ack=deferPrivate(interaction,ctx,async()=>{ops++;return 'private result';},'failure','test',async(url,init)=>{
  assert.equal(url,`https://discord.com/api/v10/webhooks/${APP}/${interaction.token}/messages/@original`);assert.equal(init.method,'PATCH');assert.ok(init.headers['User-Agent'].startsWith('DiscordBot'));assert.equal(init.headers.Authorization,undefined);assert.deepEqual(JSON.parse(init.body),{content:'private result',allowed_mentions:{parse:[]}});
  edits++;if(edits===1)return fake(404,10015);if(edits===2)return fake(429,0,{retry_after:0.1});return Response.json({id:'success'});
 },{sleep,now:()=>clock});
 assert.equal(ops,0);assert.deepEqual(await ack.json(),{type:5,data:{flags:64}});await Promise.all(tasks);assert.equal(ops,1);assert.equal(edits,3);assert.ok(clock>=1150);
 tasks=[];edits=0;deferPrivate(interaction,ctx,async()=>{throw Error('private-token-never-log')},'safe failure','test',async(url,init)=>{edits++;assert.equal(JSON.parse(init.body).content,'safe failure');return fake(401,50027);},{sleep,now:()=>clock});await Promise.all(tasks);assert.equal(edits,1);
 assert.ok(logs.some(x=>x.includes('HTTP 404, Discord code 10015')));assert.ok(logs.some(x=>x.includes('HTTP 401, Discord code 50027')));assert.ok(logs.every(x=>!x.includes(interaction.token)&&!x.includes('private-token-never-log')));
 await discordRequest(async(url,init)=>{assert.equal(init.headers.Authorization,'Bot mock-only');assert.ok(init.headers['User-Agent']);return new Response(null,{status:204});},'mock-only','/test','PUT',{});
 // Verify all four deferred routes complete and preserve private acknowledgments with realistic mocks.
 const env={GUILD_ID:GUILD,DISCORD_BOT_TOKEN:'mock-only'};
 for(const [handler,i] of [[handleStaff,{...interaction,data:{name:'staff',options:[{name:'view',type:3,value:'diagnostics'}]}}],[handleSupport,{...interaction,data:{name:'ticket-close'},channel_id:U}],[handleNotifications,{...interaction,type:3,data:{custom_id:'gildcrest:notify:v1:join:release'}}],[handleOnboarding,{...interaction,data:{name:'beta-access',options:[]}}]]){
  tasks=[];let patched=0;
  const r=handler(i,env,ctx,async(url,init)=>{if(url.endsWith('/messages/@original')){patched++;assert.equal(init.headers.Authorization,undefined);assert.deepEqual(JSON.parse(init.body).allowed_mentions,{parse:[]});return Response.json({id:'ok'});}return fake(403,50013);});
  assert.deepEqual(await r.json(),{type:5,data:{flags:64}});await Promise.all(tasks);assert.equal(patched,1);
 }
}finally{console.error=oldError;console.log=oldLog;}
console.log('Deferred response tests passed: ACK ordering, bounded retries, no action replay, secret-safe logging, four deferred routes.');
