import assert from 'node:assert/strict';
import {htmlToNotes,fetchNotes,formatNotes,handleChangelog} from './changelog.mjs';
import worker from './worker.mjs';
const G='1575550257654399137',A='1576010774046834828';
const cached={id:9856939,name:'Gildcrest UI v1.1',date:'2026-11-27T20:00:00Z',url:'https://www.curseforge.com/wow/addons/gildcrest-ui/files/9856939'};
const env={GUILD_ID:G,CURSEFORGE_API_KEY:'mock-secret',RELEASE_STATE:{get:async()=>cached}};
const html='<h2>Changes</h2><ul><li>Fixed HUB &amp; Guide</li><li>Updated Satchel<br>Improved search</li></ul><script>bad script</script>';
const notes=htmlToNotes(html);assert.match(notes,/\*\*Changes\*\*\n• Fixed HUB & Guide/);assert.match(notes,/Updated Satchel\nImproved search/);assert.ok(!notes.includes('bad script'));
assert.ok(!htmlToNotes('<p>@everyone &lt;@123&gt; &#x1F600;</p>').includes('@everyone'));
assert.match(htmlToNotes('<a href="https://bad.invalid">safe label</a>'),/safe label/);assert.ok(!htmlToNotes('<a href="https://bad.invalid">safe label</a>').includes('bad.invalid'));
assert.throws(()=>htmlToNotes(null));assert.throws(()=>htmlToNotes('x'.repeat(250001)));
assert.ok(formatNotes(cached,'x'.repeat(9000)).length<=2000);assert.match(formatNotes(cached,''),/No changelog text/);
// Regression from live Discord screenshot: paragraph-wrapped list items,
// pretty-printed HTML, empty items and oversized reports.
const wrapped=htmlToNotes(`<h2>World Hover</h2>
<ul>
<li>\n<p>Cleaner, compact tooltip design.</p>\n</li>
<li><p>Character <strong>race</strong> information.</p></li>
<li>\n<p> </p>\n</li>
<li><p>Relevant personal quest progress.</p></li>
</ul><h2>Interface Improvements</h2><ul><li><p>Native Forever Legacy menu shortcut.</p></li></ul>`);
assert.equal(wrapped,'**World Hover**\n• Cleaner, compact tooltip design.\n• Character race information.\n• Relevant personal quest progress.\n\n**Interface Improvements**\n• Native Forever Legacy menu shortcut.');
assert.ok(!/^•\s*$/m.test(wrapped));
const longNotes=htmlToNotes('<h2>Changes</h2><ul>'+Array.from({length:100},(_,i)=>'<li><p>Complete bullet '+i+' with full text.</p></li>').join('')+'</ul>');
const compact=formatNotes(cached,longNotes);assert.ok(compact.length<=1900);assert.match(compact,/More changes in the full release/);
for(const line of compact.split('\n').filter(x=>x.startsWith('•')))assert.match(line,/with full text\.$/);
assert.ok(compact.includes(cached.url));assert.ok(!formatNotes(cached,'**Heading**\n'+'x'.repeat(9000)).includes('**Heading**'));
assert.equal(htmlToNotes('<ul><li>\n<p>One &amp; two</p></li><li><p>Three</p></li></ul>'),'• One & two\n• Three');
assert.equal(htmlToNotes('<p><strong>World Hover</strong></p><ul><li><p>Character <strong>race</strong> information.</p></li></ul>'),'**World Hover**\n• Character race information.');
assert.ok(!formatNotes(cached,'• Short first line\n'+'continuation '.repeat(300)).includes('Short first line'));
let calls=0,edited=null,task;
const ctx={waitUntil(p){task=p}};
async function mock(url,init){assert.equal(this,globalThis);assert.equal(init.redirect,'manual');calls++;
 if(url.startsWith('https://api.curseforge.com/')){assert.equal(url,'https://api.curseforge.com/v1/mods/1818147/files/9856939/changelog');assert.equal(init.headers['x-api-key'],'mock-secret');return Response.json({data:html});}
 assert.match(url,/\/webhooks\/1576010774046834828\/mock-token\/messages\/@original$/);assert.equal(init.method,'PATCH');assert.equal(init.headers['x-api-key'],undefined);edited=JSON.parse(init.body);return Response.json({id:'ok'});
}
const i={type:2,guild_id:G,token:'mock-token',data:{name:'changelog'}};
const ack=await handleChangelog(i,env,ctx,mock);assert.deepEqual(await ack.json(),{type:5,data:{flags:64}});await task;assert.equal(calls,2);assert.match(edited.content,/Fixed HUB/);assert.deepEqual(edited.allowed_mentions,{parse:[]});assert.ok(!edited.content.includes('mock-secret'));
await assert.rejects(fetchNotes(cached,env,async()=>new Response(null,{status:302})));await assert.rejects(fetchNotes(cached,env,async()=>Response.json({data:123})));
assert.match((await (await handleChangelog(i,{...env,CURSEFORGE_API_KEY:''},ctx)).json()).data.content,/temporarily unavailable/);
assert.match((await (await handleChangelog(i,{GUILD_ID:G},ctx)).json()).data.content,/not synchronized/);
assert.match((await (await handleChangelog({...i,guild_id:'other'},env,ctx)).json()).data.content,/restricted/);
const keys=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);const hex=b=>Buffer.from(b).toString('hex');env.DISCORD_PUBLIC_KEY=hex(await crypto.subtle.exportKey('raw',keys.publicKey));
async function signed(name){const body=JSON.stringify({...i,application_id:A,data:{name}}),stamp=String(Math.floor(Date.now()/1000));const sig=hex(await crypto.subtle.sign('Ed25519',keys.privateKey,new TextEncoder().encode(stamp+body)));return worker.fetch(new Request('https://example.test/interactions',{method:'POST',headers:{'X-Signature-Timestamp':stamp,'X-Signature-Ed25519':sig},body}),env,ctx);}
const download=await (await signed('download')).json();assert.match(download.data.content,/Latest stable download/);assert.ok(download.data.content.includes(cached.url));
const original=globalThis.fetch;globalThis.fetch=mock;try{assert.equal((await (await signed('changelog')).json()).type,5);await task;assert.match(edited.content,/Updated Satchel/);}finally{globalThis.fetch=original;}
console.log('Changelog tests passed: HTML conversion, limits, safe text, API errors, private defer, signed routing, download unchanged.');
