import {getCached} from './releases.mjs';
const APP='1576010774046834828',GUILD='1575550257654399137',API='https://discord.com/api/v10';
const id=x=>typeof x==='string'&&/^\d{17,20}$/.test(x);
const safe={parse:[]};
const admin=i=>{try{return (BigInt(i.member?.permissions||'0')&8n)!==0n;}catch{return false;}};
const reply=content=>Response.json({type:4,data:{content,flags:64,allowed_mentions:safe}});
const statuses=['Confirmed','Investigating','In Development','Fixed','Needs Information','Duplicate'];
export const staffOptions=[{type:3,name:'view',description:'Choose a dashboard section',required:false,choices:['Overview','Tickets','Bugs','Diagnostics'].map(name=>({name,value:name.toLowerCase()}))}];
export const bugOptions=[{type:3,name:'status',description:'Set the bug report status',required:true,choices:statuses.map(name=>({name,value:name}))}];
const option=(i,name)=>i.data.options?.find(o=>o.name===name&&o.type===3)?.value;
async function request(fetcher,token,path,method='GET',body){
 const r=await fetcher(API+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bot '+token}:{})},redirect:'error',signal:AbortSignal.timeout(8000),...(body?{body:JSON.stringify(body)}:{})});
 if(!r.ok)throw Error('Discord HTTP '+r.status);return r.status===204?null:r.json();
}
const forumOf=channels=>{const found=channels.filter(c=>c.guild_id===GUILD&&c.type===15&&c.name==='bug-reports'&&id(c.id));if(found.length!==1)throw Error('Configure one bug-reports forum');return found[0];};
const links=items=>items.slice(0,15).map(c=>'<#'+c.id+'>').join('\n')+(items.length>15?'\nShowing 15 of '+items.length:'');
export async function performStaff(i,env,fetcher=fetch){
 if(i.type!==2||i.guild_id!==GUILD||env.GUILD_ID!==GUILD||!admin(i)||!id(i.member?.user?.id)||!env.DISCORD_BOT_TOKEN)throw Error('Administrator authorization required');
 const call=(p,m,b)=>request(fetcher,env.DISCORD_BOT_TOKEN,p,m,b);
 if((await call('/users/@me')).id!==APP)throw Error('Wrong bot');
 if(i.data.name==='bug-status'){
  const status=option(i,'status');if(!statuses.includes(status)||!id(i.channel_id))throw Error('Invalid status or channel');
  const forum=forumOf(await call('/guilds/'+GUILD+'/channels'));
  const thread=await call('/channels/'+i.channel_id);
  if(thread.id!==i.channel_id||thread.guild_id!==GUILD||thread.parent_id!==forum.id||thread.type!==11||thread.thread_metadata?.archived!==false)throw Error('Use an active bug report thread');
  const tags=forum.available_tags||[],target=tags.filter(t=>t.name===status&&id(t.id));if(target.length!==1)throw Error('Status tag missing or duplicated');
  if(!Array.isArray(thread.applied_tags)||thread.applied_tags.some(x=>!id(x)||!tags.some(t=>t.id===x)))throw Error('Invalid existing tags');
  const statusIds=new Set(tags.filter(t=>statuses.includes(t.name)).map(t=>t.id));
  const next=[...new Set([...thread.applied_tags.filter(x=>!statusIds.has(x)),target[0].id])];
  if(next.length>5)throw Error('Too many tags; remove a category tag manually');
  const updated=await call('/channels/'+thread.id,'PATCH',{applied_tags:next});
  if(updated.id!==thread.id||!Array.isArray(updated.applied_tags)||next.length!==updated.applied_tags.length||next.some(x=>!updated.applied_tags.includes(x)))throw Error('Status update not verified');
  return 'Bug status updated: **'+status+'**. Other tags retained.';
 }
 if(i.data.name!=='staff')throw Error('Unknown command');
 const view=option(i,'view')||'overview';if(!['overview','tickets','bugs','diagnostics'].includes(view))throw Error('Invalid dashboard view');
 if(view==='diagnostics'){
  const cached=await getCached(env),state=key=>env[key]?'configured':'not configured';
  return '**Gildcrest diagnostics**\nBot identity: verified\nDiscord public key: '+state('DISCORD_PUBLIC_KEY')+'\nCurseForge API key: '+state('CURSEFORGE_API_KEY')+'\nRelease storage: '+state('RELEASE_STATE')+'\nRelease channel ID: '+(id(env.RELEASE_CHANNEL_ID)?'configured':'not configured')+'\nBeta role/category IDs: '+(id(env.BETA_ROLE_ID)&&id(env.BETA_CATEGORY_ID)?'configured':'not configured')+'\nCached release: '+(cached?'available (file '+cached.id+')':'unavailable')+'\nConfiguration checks only; API access and live permissions are not verified.';
 }
 const channels=await call('/guilds/'+GUILD+'/channels');
 const tickets=channels.filter(c=>c.guild_id===GUILD&&c.type===0&&id(c.id)&&/^gildcrest-ticket:v1:(open|closed):\d{17,20}$/.test(c.topic||''));
 const open=tickets.filter(c=>c.topic.startsWith('gildcrest-ticket:v1:open:'));
 if(view==='tickets')return '**Support tickets**\nOpen: '+open.length+' | Closed: '+(tickets.length-open.length)+'\n'+(links(open)||'No open tickets.')+'\nUse /ticket-close inside a ticket to resolve it.';
 if(view==='bugs'){
  const forum=forumOf(channels),active=await call('/guilds/'+GUILD+'/threads/active');
  if(!Array.isArray(active.threads))throw Error('Invalid thread list');
  const bugs=active.threads.filter(t=>t.guild_id===GUILD&&t.type===11&&t.parent_id===forum.id&&id(t.id)&&t.thread_metadata?.archived===false);
  return '**Active bug report threads (visible to bot)**: '+bugs.length+'\n'+(links(bugs)||'No active reports visible.')+'\nArchived reports are excluded. Use /bug-status inside a report.';
 }
 return '**Gildcrest Staff Dashboard**\nOpen tickets: '+open.length+' | Closed: '+(tickets.length-open.length)+'\n/staff view:Tickets — open ticket links\n/staff view:Bugs — active bug posts\n/staff view:Diagnostics — release and bot configuration\n/bug-status — update a report\n/beta-access — grant/revoke beta access\n/ticket-close — close a ticket safely';
}
export function handleStaff(i,env,ctx,fetcher=fetch){
 if(i.type!==2||!['staff','bug-status'].includes(i.data?.name))return null;
 if(i.guild_id!==GUILD||env.GUILD_ID!==GUILD||!admin(i))return reply('Only server administrators can use staff management.');
 if(!ctx?.waitUntil||!env.DISCORD_BOT_TOKEN||typeof i.token!=='string'||!/^[A-Za-z0-9._-]+$/.test(i.token))return reply('Staff management is not configured.');
 ctx.waitUntil((async()=>{let content;try{content=await performStaff(i,env,fetcher);}catch{content='Staff action could not be completed or verified. Check the channel, tags, and bot permissions before retrying.';}try{await request(fetcher,null,'/webhooks/'+APP+'/'+i.token+'/messages/@original','PATCH',{content,allowed_mentions:safe});}catch{console.error('Could not update staff interaction response');}})());
 return Response.json({type:5,data:{flags:64}});
}
