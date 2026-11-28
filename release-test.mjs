import assert from 'node:assert/strict';
import {poll,getCached} from './releases.mjs';
const APP='1576010774046834828',GUILD='1575550257654399137',CHANNEL='123456789012345678';
const ROLE='234567890123456789';let pingRole=null;
let state=null,posts=[],failPost=false,failPut=false,wrongGuild=false,wrongBot=false,historyFailure=false,files=[];
const kv={async get(){return state;},async put(k,v){if(failPut)throw Error('storage unavailable');state=JSON.parse(v);}};
const env={GUILD_ID:GUILD,RELEASE_CHANNEL_ID:CHANNEL,CURSEFORGE_API_KEY:'mock',DISCORD_BOT_TOKEN:'mock',RELEASE_STATE:kv};
const file=(id,day,releaseType=1)=>({id,modId:1818147,releaseType,isAvailable:true,displayName:`Gildcrest UI v${id}`,fileDate:`2026-11-${day}T00:00:00Z`});
async function mock(url,init){const path=new URL(url).pathname;
 if(path===`/api/v10/guilds/${GUILD}/roles`)return Response.json(pingRole?[pingRole]:[]);
 if(path===`/api/v10/guilds/${GUILD}/channels`)return Response.json([]);
 if(path==='/api/v10/users/@me')return Response.json({id:wrongBot?'wrong':APP});
 if(path===`/api/v10/channels/${CHANNEL}`)return Response.json({guild_id:wrongGuild?'wrong':GUILD,type:0,name:'latest-release'});
 if(path==='/v1/mods/1818147')return Response.json({data:{id:1818147,slug:'gildcrest-ui',latestFiles:[]}});
 if(path==='/v1/mods/1818147/files')return Response.json({data:files});
 if(path.endsWith('/messages')){if(init.method==='POST'){if(failPost)return new Response('',{status:403});const body=JSON.parse(init.body);assert.deepEqual(body.allowed_mentions,body.content?{parse:[],roles:[ROLE]}:{parse:[]});assert.equal(body.enforce_nonce,true);posts.push({author:{id:APP},...body});return Response.json({id:'message'});}return historyFailure?new Response('',{status:403}):Response.json(posts);}
 throw Error('Unexpected mock URL');}
files=[file(1, '20'),file(9,'21',2)];assert.equal(await poll(env,mock),'baseline saved (no announcement)');assert.equal(state.id,1);assert.equal(posts.length,0);
assert.equal(await poll(env,mock),'unchanged');files.push(file(2,'22'));assert.equal(await poll(env,mock),'announced');assert.equal(posts.length,1);assert.equal(state.id,2);assert.equal((await getCached(env)).id,2);
assert.equal(await poll(env,mock),'unchanged');files.push(file(3,'23'));failPost=true;await assert.rejects(poll(env,mock),/403/);assert.equal(state.id,2);failPost=false;
failPut=true;await assert.rejects(poll(env,mock),/storage/);assert.equal(posts.length,2);failPut=false;assert.equal(await poll(env,mock),'recovered prior announcement');assert.equal(posts.length,2);assert.equal(state.id,3);
files.push(file(4,'24'));wrongGuild=true;await assert.rejects(poll(env,mock),/official guild/);wrongGuild=false;wrongBot=true;await assert.rejects(poll(env,mock),/does not match/);wrongBot=false;historyFailure=true;await assert.rejects(poll(env,mock),/403/);historyFailure=false;assert.equal(posts.length,2);
files=[file(1,'20')];assert.equal(await poll(env,mock),'unchanged');assert.equal(state.id,3);await assert.rejects(poll({...env,CURSEFORGE_API_KEY:''},mock),/configuration/);
pingRole={id:ROLE,name:'Release Notifications',managed:false,permissions:'0',mentionable:true};files=[file(5,'25')];assert.equal(await poll({...env,RELEASE_NOTIFICATION_ROLE_ID:ROLE},mock),'announced');assert.equal(posts.at(-1).content,'<@&'+ROLE+'>');
pingRole.permissions='8';files=[file(6,'26')];assert.equal(await poll({...env,RELEASE_NOTIFICATION_ROLE_ID:ROLE},mock),'announced');assert.equal(posts.at(-1).content,undefined);
console.log('Release monitor scenarios passed: baseline, stable filtering, duplicate suppression, cache, failure retry, send recovery, wrong guild/token, history failure, rollback, missing key.');
