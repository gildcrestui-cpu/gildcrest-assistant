import assert from 'node:assert/strict';
import {poll,getCached,getChangelogCached} from './releases.mjs';
import {formatNotes} from './changelog.mjs';
const G='1575550257654399137',A='1576010774046834828',R='111111111111111111',C='222222222222222222',ROLE='333333333333333333';
const K='latest-stable-v1',L='changelog-stable-v1';
const state=new Map(),posts={[R]:[],[C]:[]};
let files=[],failChannel='',failHistory='',failKey='',failNotes=0,wrongLog=false,wrongRelease=false,notesCalls=0;
const env={GUILD_ID:G,RELEASE_CHANNEL_ID:R,CHANGELOG_CHANNEL_ID:C,RELEASE_NOTIFICATION_ROLE_ID:ROLE,CURSEFORGE_API_KEY:'mock-cf',DISCORD_BOT_TOKEN:'mock-bot',RELEASE_STATE:{get:async k=>state.get(k)??null,put:async(k,v)=>{if(k===failKey)throw Error('KV failure');state.set(k,JSON.parse(v));}}};
const file=(id,releaseType=1)=>({id,modId:1818147,releaseType,isAvailable:true,displayName:'Gildcrest UI '+id,fileDate:`2026-11-${String(id+10).padStart(2,'0')}T00:00:00Z`});
async function mock(url,init){
 assert.equal(this,globalThis);assert.equal(init.redirect,'manual');const p=new URL(url).pathname;
 if(p==='/api/v10/users/@me')return Response.json({id:A});
 if(p==='/api/v10/guilds/'+G+'/roles')return Response.json([{id:ROLE,name:'Release Notifications',managed:false,permissions:'0',mentionable:true}]);
 if(p==='/api/v10/guilds/'+G+'/channels')return Response.json([]);
 if(p==='/api/v10/channels/'+R)return Response.json({id:R,guild_id:wrongRelease?'other':G,name:'latest-release',type:0});
 if(p==='/api/v10/channels/'+C)return Response.json({id:C,guild_id:wrongLog?'other':G,name:'changelog',type:0});
 if(p==='/v1/mods/1818147')return Response.json({data:{id:1818147,slug:'gildcrest-ui',latestFiles:files.slice(-1)}});
 if(p==='/v1/mods/1818147/files')return Response.json({data:files});
 const f=p.match(/^\/v1\/mods\/1818147\/files\/(\d+)\/changelog$/);
 if(f){notesCalls++;assert.equal(init.headers['x-api-key'],'mock-cf');assert.equal(init.headers.Authorization,undefined);if(Number(f[1])===failNotes)return new Response('',{status:503});return Response.json({data:'<h2>World Hover</h2><ul><li><p>Fixed feature '+f[1]+'</p></li><li>@everyone</li></ul>'});}
 const m=p.match(/^\/api\/v10\/channels\/(\d+)\/messages$/);
 if(m){const id=m[1];assert.equal(init.headers.Authorization,'Bot mock-bot');assert.equal(init.headers['x-api-key'],undefined);if(init.method==='GET')return failHistory===id?new Response('',{status:403}):Response.json(posts[id]);if(failChannel===id)return new Response('',{status:403});const b=JSON.parse(init.body);assert.equal(b.enforce_nonce,true);assert.ok(b.nonce.length<=25);if(id===C){assert.deepEqual(b.allowed_mentions,{parse:[]});assert.equal(b.content,undefined);assert.match(b.embeds[0].description,/\*\*World Hover\*\*\n• Fixed feature/);assert.ok(!b.embeds[0].description.includes('@everyone'));assert.ok(b.embeds[0].description.length<=3900);}else{assert.deepEqual(b.allowed_mentions,{parse:[],roles:[ROLE]});assert.equal(b.content,`<@&${ROLE}>`);}posts[id].push({author:{id:A},...b});return Response.json({id:'mock-message'});}
 throw Error('Unexpected URL '+p);
}
const count=(id,n)=>posts[id].filter(p=>p.embeds[0].footer.text.endsWith('file '+n)).length;
const advance=n=>files.push(file(n));
files=[file(1)];assert.equal(await poll(env,mock),'baseline saved (no announcement)');assert.equal(state.get(K).id,1);assert.equal(state.get(L).id,1);assert.equal(posts[C].length,0);
advance(2);assert.match(await poll(env,mock),/announced \| changelogs posted\/recovered: 1/);assert.equal(count(R,2),1);assert.equal(count(C,2),1);assert.equal((await getCached(env)).id,2);assert.equal((await getChangelogCached(env)).id,2);assert.equal(await poll(env,mock),'unchanged');assert.equal(count(C,2),1);
advance(3);failChannel=C;await assert.rejects(poll(env,mock),/403/);assert.equal(state.get(K).id,3);assert.equal(state.get(L).id,2);failChannel='';await poll(env,mock);assert.equal(count(R,3),1);assert.equal(count(C,3),1);
advance(4);failChannel=R;await assert.rejects(poll(env,mock),/403/);assert.equal(state.get(L).id,4);assert.equal(state.get(K).id,3);failChannel='';await poll(env,mock);assert.equal(count(R,4),1);assert.equal(count(C,4),1);
advance(5);failKey=L;await assert.rejects(poll(env,mock),/KV failure/);assert.equal(count(C,5),1);failKey='';await poll(env,mock);assert.equal(count(C,5),1);assert.equal(state.get(L).id,5);
advance(6);failNotes=6;await assert.rejects(poll(env,mock),/unavailable/);assert.equal(count(R,6),1);assert.equal(count(C,6),0);advance(7);failNotes=0;await poll(env,mock);assert.equal(count(C,6),1);assert.equal(count(C,7),1);assert.equal(state.get(L).id,7);
advance(8);wrongLog=true;await assert.rejects(poll(env,mock),/official guild/);assert.equal(count(R,8),1);assert.equal(count(C,8),0);wrongLog=false;failHistory=C;await assert.rejects(poll(env,mock),/403/);assert.equal(count(C,8),0);failHistory='';await poll(env,mock);assert.equal(count(C,8),1);
advance(9);wrongRelease=true;await assert.rejects(poll(env,mock),/official guild/);assert.equal(count(C,9),1);assert.equal(count(R,9),0);wrongRelease=false;await poll(env,mock);assert.equal(count(C,9),1);assert.equal(count(R,9),1);
// Existing deployment migration: preserve current release baseline; no historical post.
state.delete(L);files.push(file(10,2));let before=notesCalls;await poll(env,mock);assert.equal(state.get(L).id,9);assert.equal(notesCalls,before);assert.equal(count(C,10),0);
// Multiple stable files between checks: catch up all visible new notes in order.
advance(11);advance(12);await poll(env,mock);assert.equal(count(C,11),1);assert.equal(count(C,12),1);assert.equal(count(R,12),1);assert.equal(count(R,11),0);
// Optional feature remains off without setting.
advance(13);await poll({...env,CHANGELOG_CHANNEL_ID:undefined},mock);assert.equal(count(R,13),1);assert.equal(count(C,13),0);
// Same channel is rejected, without accidental second post or ping.
advance(14);await assert.rejects(poll({...env,CHANGELOG_CHANNEL_ID:R},mock),/Invalid changelog channel/);assert.equal(count(R,14),1);assert.equal(count(C,14),0);await poll(env,mock);assert.equal(count(C,13),1);assert.equal(count(C,14),1);
const long=formatNotes(state.get(L),('• Complete bullet with text.\n').repeat(300),3900);assert.ok(long.length<=3900);assert.match(long,/More changes/);for(const line of long.split('\n').filter(x=>x.startsWith('•')))assert.equal(line,'• Complete bullet with text.');
console.log('Automatic changelog tests passed: migration, stable filtering, independent retries, history/KV recovery, channel checks, no pings, catch-up, optional config and embed limits.');
