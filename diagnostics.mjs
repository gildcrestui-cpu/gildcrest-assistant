// Strict parser for the standalone addon's manual Community Center export.
const GUILD='1575550257654399137';
const HEADER='Gildcrest UI | minimal diagnostics';
const FOOTER='No character names, chat, quest history, coordinates, credentials or saved settings included.';
const systems=['HUB','Guide','Quest pins','Navigator','Layout registry'];
const version='(?:unknown|[0-9][0-9.]{0,31})';
const reply=content=>Response.json({type:4,data:{content,flags:64,allowed_mentions:{parse:[]}}});
export function parseDiagnostics(raw){
 if(typeof raw!=='string'||raw.length>2000)throw Error('Invalid report size');
 const lines=raw.replace(/\r\n/g,'\n').trim().split('\n');
 if(lines.length!==11||lines[0]!==HEADER||lines[10]!==FOOTER)throw Error('Unexpected report format');
 const match=(i,pattern)=>{const m=pattern.exec(lines[i]);if(!m)throw Error('Unexpected report field');return m;};
 const publicVersion=match(1,new RegExp('^Public version: ('+version+')$'))[1];
 const build=match(2,new RegExp('^Build: ('+version+')$'))[1];
 const client=match(3,new RegExp('^Client: ('+version+') \\| build ('+version+') \\| interface ('+version+')$'));
 const hud=match(4,/^HUD preset: (Modern|Classic|unknown)$/)[1];
 const detected={};systems.forEach((name,index)=>{detected[name]=match(index+5,new RegExp('^'+name+' API: (available|not detected)$'))[1]==='available';});
 return {publicVersion,build,client:client[1],clientBuild:client[2],interface:client[3],hud,detected};
}
export function summarize(d){
 const missing=systems.filter(k=>!d.detected[k]);
 const lines=['**Gildcrest diagnostic review**','Addon: '+d.publicVersion+' | Build: '+d.build,'Client: '+d.client+' | Client build: '+d.clientBuild+' | Interface: '+d.interface,'HUD: '+d.hud,'Detected APIs: '+(systems.length-missing.length)+'/5'];
 if(missing.length)lines.push('Not detected: '+missing.join(', ')+'.','Try a UI reload outside combat. If still missing, check that the full addon folder is installed and enabled; include this summary in a private /ticket.');
 else lines.push('All five API tables were detected. This does not establish that every feature works.');
 if(d.build==='unknown'||d.publicVersion==='unknown'||d.interface==='unknown')lines.push('Some version metadata is unavailable. Check the addon list and installation.');
 lines.push('Compare your build with /version or the official download page. No automatic update or game action is performed.','This is a self-reported snapshot, not a live client or integrity check. No report was posted to a channel.');
 return lines.join('\n');
}
export function handleDiagnostics(i,env){
 const open=i.type===2&&i.data?.name==='diagnose';
 const submit=i.type===5&&i.data?.custom_id==='gildcrest:diagnose:v1';
 if(!open&&!submit)return null;
 if(env.GUILD_ID!==GUILD||i.guild_id!==GUILD)return reply('Diagnostics are restricted to the official Gildcrest server.');
 if(open)return Response.json({type:9,data:{custom_id:'gildcrest:diagnose:v1',title:'Review minimal diagnostics',components:[{type:18,label:'Paste the Community Center export',component:{type:4,custom_id:'report',style:2,required:true,max_length:2000}}]}});
 try{
  const fields=(i.data.components||[]).flatMap(r=>[r.component,...(r.components||[])]).filter(c=>c?.type===4&&c.custom_id==='report');
  if(fields.length!==1)throw Error('Invalid submission');
  return reply(summarize(parseDiagnostics(fields[0].value)));
 }catch{return reply('Report not recognized. In Gildcrest UI, open HUB → Community Center → Minimal Diagnostics, copy the complete text, and try again. Do not paste logs, account details, or credentials.');}
}
