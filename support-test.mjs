import assert from 'node:assert/strict';
import {handleSupport,perform} from './support.mjs';
const G='1575550257654399137',A='1576010774046834828',U='111111111111111111',S='222222222222222222',C='333333333333333333',F='444444444444444444';
const env={GUILD_ID:G,DISCORD_BOT_TOKEN:'mock'};
const base={guild_id:G,member:{user:{id:U},roles:[],permissions:'0'},token:'test-token'};
const ticket={...base,type:5,data:{custom_id:'gildcrest:ticket:v1',components:[{component:{type:4,custom_id:'title',value:'Need help'}},{component:{type:4,custom_id:'details',value:'Test'}}]}};
let channels=[],posts=[],brokenPrivacy=false;
const roles=[{id:S,name:'Support Team'}];
async function fake(url,init){
 const p=new URL(url).pathname.replace('/api/v10',''),b=init.body?JSON.parse(init.body):null;
 if(p==='/users/@me')return Response.json({id:A});
 if(p==='/guilds/'+G+'/roles')return Response.json(roles);
 if(p==='/guilds/'+G+'/channels'){
  if(init.method==='POST'){const c={id:C,guild_id:G,...b};if(brokenPrivacy)c.permission_overwrites=[];channels.push(c);return Response.json(c);}
  return Response.json(channels);
 }
 if(p==='/channels/'+C+'/messages'||p==='/channels/'+F+'/threads'){posts.push(b);return Response.json({id:C});}
 if(p==='/channels/'+C+'/permissions/'+U){assert.equal(init.method,'PUT');return new Response(null,{status:204});}
 if(p==='/channels/'+C){const c=channels.find(x=>x.id===C);if(init.method==='PATCH')Object.assign(c,b);return Response.json(c);}
 throw Error('Unexpected '+p);
}
assert.equal((await handleSupport({...base,type:2,data:{name:'ticket'}},env,{}).json()).type,9);
assert.match(await perform(ticket,env,fake),/Private support ticket created/);
assert.equal(posts.length,1);assert.deepEqual(posts[0].allowed_mentions,{parse:[]});
assert.match(await perform(ticket,env,fake),/already have/);
const close={...base,type:2,channel_id:C,data:{name:'ticket-close'}};
assert.match(await perform({...close,member:{user:{id:'555555555555555555'},roles:[]}},env,fake),/Only the ticket owner/);
assert.match(await perform(close,env,fake),/Ticket closed/);
assert.match(await perform(close,env,fake),/already closed/);
channels=[];brokenPrivacy=true;await assert.rejects(perform(ticket,env,fake),/privacy/);assert.equal(posts.length,1);brokenPrivacy=false;
channels=[{id:F,guild_id:G,name:'bug-reports',type:15}];
const bug={...ticket,data:{custom_id:'gildcrest:bug:v1',components:[...ticket.data.components,{component:{type:4,custom_id:'build',value:'v1.1'}}]}};
assert.match(await perform(bug,env,fake),/Public bug report created/);
await assert.rejects(perform({...ticket,guild_id:'other'},env,fake),/not configured/);
console.log('Support workflow mock tests passed');
