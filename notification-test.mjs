import assert from 'node:assert/strict';
import {changePreference,handleNotifications,selectRole} from './notifications.mjs';
const G='1575550257654399137',A='1576010774046834828',U='111111111111111111',R='222222222222222222';
const env={GUILD_ID:G,DISCORD_BOT_TOKEN:'mock'};
const base={guild_id:G,member:{user:{id:U}},token:'test-token'};
const action=(a,k)=>({...base,type:3,data:{custom_id:'gildcrest:notify:v1:'+a+':'+k}});
let roles=[{id:R,name:'Release Notifications',permissions:'0',managed:false}],channels=[],writes=[],wrongBot=false;
async function mock(url,init){
 const p=new URL(url).pathname.replace('/api/v10','');
 if(p==='/users/@me')return Response.json({id:wrongBot?'wrong':A});
 if(p==='/guilds/'+G+'/roles')return Response.json(roles);
 if(p==='/guilds/'+G+'/channels')return Response.json(channels);
 if(p==='/guilds/'+G+'/members/'+U+'/roles/'+R){writes.push(init.method);return new Response(null,{status:204});}
 throw Error('Unexpected URL');
}
const panel=await handleNotifications({...base,type:2,data:{name:'notifications'}},env,{}).json();
assert.equal(panel.data.flags,64);assert.equal(panel.data.components.length,3);
assert.match(await changePreference(action('join','release'),env,mock),/Subscribed/);
assert.match(await changePreference(action('leave','release'),env,mock),/Unsubscribed/);
assert.deepEqual(writes,['PUT','DELETE']);
await assert.rejects(changePreference(action('join','staff'),env,mock),/Invalid/);
await assert.rejects(changePreference({...action('join','release'),guild_id:'wrong'},env,mock),/Not configured/);
roles[0].permissions='8';await assert.rejects(changePreference(action('join','release'),env,mock),/not safe/);roles[0].permissions='0';
roles[0].managed=true;assert.throws(()=>selectRole(roles,'release'),/not safe/);roles[0].managed=false;
roles.push({...roles[0],id:'333333333333333333'});assert.throws(()=>selectRole(roles,'release'),/duplicated/);roles.pop();
channels=[{permission_overwrites:[{type:0,id:R,allow:'1024'}]}];await assert.rejects(changePreference(action('join','release'),env,mock),/channel permissions/);channels=[];
wrongBot=true;await assert.rejects(changePreference(action('join','release'),env,mock),/Wrong bot/);wrongBot=false;
await assert.rejects(changePreference(action('join','beta'),env,mock),/missing/);
assert.equal(writes.length,2);
console.log('Notification mock tests passed: panel, subscribe/unsubscribe, self-only, whitelist, guild, privileged/managed/duplicate roles, channel grants, wrong bot, missing role.');
