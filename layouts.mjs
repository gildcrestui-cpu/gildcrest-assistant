// Manual XIVL1 sharing, matching the 1.1.63 LayoutManager registry.
const GUILD='1575550257654399137';
const ids=new Set('player target castbar hover auras targetauras clock focus targettarget gauge enemies bar1 bar2 bar3 bar4 bar5 bar6 bar7 bar8 petbar totembar party raid dock inventory quests'.split(' '));
const modes=new Set(['layout-check','layout-share']);
const reply=content=>Response.json({type:4,data:{content,flags:64,allowed_mentions:{parse:[]}}});
export function parseLayout(raw){
 if(typeof raw!=='string'||raw.length>4500)throw Error('Invalid layout length');
 const code=raw.trim(),parts=code.split(';');
 if(parts.shift()!=='XIVL1'||!parts.length||parts.length>ids.size)throw Error('Invalid XIVL1 header or entry count');
 const seen=new Set(),entries=[];
 for(const part of parts){
  const m=/^([a-z0-9]+),(-?\d{1,5}),(-?\d{1,5}),(\d{1,3})$/.exec(part);
  if(!m||!ids.has(m[1])||seen.has(m[1]))throw Error('Unknown, duplicate or malformed element');
  const [x,y,scale]=m.slice(2).map(Number);
  if(Math.abs(x)>10000||Math.abs(y)>10000||scale<50||scale>200)throw Error('Position or scale out of range');
  seen.add(m[1]);entries.push({id:m[1],x,y,scale});
 }
 return {entries,code:['XIVL1',...entries.map(e=>[e.id,e.x,e.y,e.scale].join(','))].join(';')};
}
export function layoutSummary(parsed,share=false){
 const s=parsed.entries.map(e=>e.scale),n=parsed.entries.length;
 const lines=['**Gildcrest layout '+(share?'sharing':'validation')+'**','Format: XIVL1 | Elements: '+n+'/'+ids.size,'Scale range: '+Math.min(...s)+'%–'+Math.max(...s)+'%','Validated against build 1.1.63 layout IDs and import bounds. This does not guarantee fit on your screen or compatibility with other builds.','Only coordinates and scales are included. Imports change those values for the included elements; gear, healing spells and keybindings are not part of the code.'];
 if(share)lines.push('Copy the code below and manually post it in #share-your-layout.','```\n'+parsed.code+'\n```');
 lines.push('To import: open the addon Sharing settings outside combat, save a separate layout backup, paste the code and click IMPORT LAYOUT. Check positions afterward. Nothing was posted or applied automatically.');
 return lines.join('\n');
}
export function handleLayouts(i,env){
 const open=i.type===2&&modes.has(i.data?.name);
 const submit=i.type===5&&['gildcrest:layout-check:v1','gildcrest:layout-share:v1'].includes(i.data?.custom_id);
 if(!open&&!submit)return null;
 if(env.GUILD_ID!==GUILD||i.guild_id!==GUILD)return reply('Layout tools are restricted to the official Gildcrest server.');
 if(open)return Response.json({type:9,data:{custom_id:'gildcrest:'+i.data.name+':v1',title:i.data.name==='layout-share'?'Prepare a shareable layout':'Check a layout code',components:[{type:18,label:'Paste XIVL1 export only',component:{type:4,custom_id:'layout',style:2,required:true,max_length:4000}}]}});
 try{
  const fields=(i.data.components||[]).flatMap(r=>[r.component,...(r.components||[])]).filter(c=>c?.type===4&&c.custom_id==='layout');
  if(fields.length!==1)throw Error('Invalid submission');
  return reply(layoutSummary(parseLayout(fields[0].value),i.data.custom_id==='gildcrest:layout-share:v1'));
 }catch{return reply('Layout not recognized. Export an XIVL1 code from Gildcrest UI Sharing settings. Only supported layout IDs, integer positions from -10000 to 10000 and scales from 50% to 200% are accepted. Do not paste raw saved settings or credentials.');}
}
