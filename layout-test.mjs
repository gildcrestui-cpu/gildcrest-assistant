import assert from 'node:assert/strict';
import {parseLayout,layoutSummary,handleLayouts} from './layouts.mjs';
const G='1575550257654399137',env={GUILD_ID:G};
const code='XIVL1;player,0,-225,100;bar1,-30,-285,85;party,-480,150,100';
const parsed=parseLayout(code);
assert.equal(parsed.code,code);assert.equal(parsed.entries.length,3);assert.equal(parsed.entries[1].scale,85);
assert.match(layoutSummary(parsed),/85%–100%/);assert.ok(!layoutSummary(parsed).includes(code));
assert.match(layoutSummary(parsed,true),/share-your-layout/);assert.ok(layoutSummary(parsed,true).includes(code));
assert.equal(parseLayout(' XIVL1;player,-10000,10000,50;target,0,0,200 ').entries.length,2);
const ids='player target castbar hover auras targetauras clock focus targettarget gauge enemies bar1 bar2 bar3 bar4 bar5 bar6 bar7 bar8 petbar totembar party raid dock inventory quests'.split(' ');
const full=parseLayout('XIVL1;'+ids.map(id=>id+',-10000,-10000,200').join(';'));
assert.equal(full.entries.length,26);assert.ok(layoutSummary(full,true).length<2000);
for(const bad of ['XIVL1','XIVL2;player,0,0,100','XIVL1;player,0,0,49','XIVL1;player,0,0,201','XIVL1;player,10001,0,100','XIVL1;player,0,-10001,100','XIVL1;player,0.5,0,100','XIVL1;player,0,0,100;player,0,0,100','XIVL1;staff,0,0,100','XIVL1;player,0,0,100;','XIVL1;;player,0,0,100','XIVL1;player,0,0,100;@everyone','x'.repeat(4501),null])assert.throws(()=>parseLayout(bad));
for(const name of ['layout-check','layout-share']){
 const modal=await handleLayouts({type:2,guild_id:G,data:{name}},env).json();assert.equal(modal.type,9);
 const send=async(value,guild_id=G)=>(await handleLayouts({type:5,guild_id,data:{custom_id:modal.data.custom_id,components:[{component:{type:4,custom_id:'layout',value}}]}},env).json());
 const good=await send(code);assert.equal(good.data.flags,64);assert.deepEqual(good.data.allowed_mentions,{parse:[]});assert.equal(good.data.content.includes(code),name==='layout-share');
 const bad=await send(code+';secret-token');assert.match(bad.data.content,/not recognized/);assert.ok(!bad.data.content.includes('secret-token'));
 assert.match((await send(code,'other')).data.content,/restricted/);
}
assert.equal(handleLayouts({type:2,guild_id:G,data:{name:'ping'}},env),null);
console.log('Layout sharing tests passed');
