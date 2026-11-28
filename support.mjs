// Discord support workflows. All requests are handled after signature/guild verification.
const API='https://discord.com/api/v10';
const APP='1576010774046834828', GUILD='1575550257654399137';
const id=x=>typeof x==='string'&&/^\d{17,20}$/.test(x);
const safe={parse:[]};
const response=(type,data)=>Response.json({type,data});
const reply=content=>response(4,{content,flags:64,allowed_mentions:safe});
const field=(custom_id,label,max_length,style=1,required=true)=>({type:18,label,component:{type:4,custom_id,style,max_length,required}});
const forms={
 'bug-report':{custom_id:'gildcrest:bug:v1',title:'Public bug report (no secrets)',components:[field('title','Short issue title',90),field('build','Addon build / version',80),field('details','Problem and steps to reproduce',1000,2),field('expected','Expected vs actual behavior',450,2,false)]},
 'ticket':{custom_id:'gildcrest:ticket:v1',title:'Private Gildcrest support',components:[field('title','Short issue title',90),field('details','Describe your issue (no secrets)',1200,2)]}
};
function fields(data){
 const out={};for(const row of data?.components||[]){for(const c of [row.component,...(row.components||[])]){if(c?.type===4&&typeof c.value==='string')out[c.custom_id]=c.value.trim();}}return out;
}
function payload(i){
 const f=fields(i.data), title=f.title,details=f.details;
 if(!title||title.length>90||!details||details.length>(i.data.custom_id===forms.ticket.custom_id?1200:1000))throw Error('Invalid form fields');
 if(i.data.custom_id===forms['bug-report'].custom_id&&(!f.build||f.build.length>80||(f.expected||'').length>450))throw Error('Invalid bug report fields');
 return f;
}
function perms(id,type,allow=0n,deny=0n){return {id,type,allow:String(allow),deny:String(deny)};}
const VIEW=1024n,SEND=2048n,HISTORY=65536n,ATTACH=32768n,EMBED=16384n,THREADS=34359738368n|68719476736n|274877906944n;
const ACCESS=VIEW|SEND|HISTORY|ATTACH|EMBED;
const topic=(state,user)=>'gildcrest-ticket:v1:'+state+':'+user;
const ownTopic=/^gildcrest-ticket:v1:(open|closed):(\d{17,20})$/;
const staffRole=roles=>{const matches=roles.filter(r=>r.name==='Support Team'&&r.id!==GUILD&&!r.managed);if(matches.length!==1||!id(matches[0].id))throw Error('Configure exactly one Support Team role');return matches[0].id;};
async function req(fetcher,token,path,method='GET',body,webhook=false){
 const r=await fetcher(API+path,{method,headers:{'Content-Type':'application/json',...(!webhook?{Authorization:'Bot '+token}:{})},redirect:'error',signal:AbortSignal.timeout(8000),...(body?{body:JSON.stringify(body)}:{})});
 if(!r.ok)throw Error('Discord HTTP '+r.status);
 return r.status===204?null:r.json();
}
export async function perform(i,env,fetcher=fetch){
 if(env.GUILD_ID!==GUILD||i.guild_id!==GUILD||!id(i.member?.user?.id)||!env.DISCORD_BOT_TOKEN)throw Error('Support not configured');
 const user=i.member.user.id;
 const call=(p,m,b)=>req(fetcher,env.DISCORD_BOT_TOKEN,p,m,b);
 const bot=await call('/users/@me');if(bot.id!==APP)throw Error('Wrong bot token');
 if(i.type===5&&i.data.custom_id===forms['bug-report'].custom_id){
  const f=payload(i),channels=await call('/guilds/'+GUILD+'/channels');
  const candidates=channels.filter(c=>c.type===15&&c.name==='bug-reports'&&c.guild_id===GUILD);
  if(candidates.length!==1)throw Error('Configure one bug-reports forum');
  const forum=candidates[0];
  const body={name:f.title,auto_archive_duration:1440,message:{content:'**Addon build:** '+f.build+'\n**Reporter ID:** '+user+'\n**Problem / reproduction:**\n'+f.details+'\n**Expected / actual:**\n'+(f.expected||'Not provided'),allowed_mentions:safe}};
  const tag=forum.available_tags?.find(t=>t.name==='Needs Information'&&!t.moderated);if(tag)body.applied_tags=[tag.id];
  const thread=await call('/channels/'+forum.id+'/threads','POST',body);
  return 'Public bug report created: <#'+thread.id+'>. You can add screenshots there.';
 }
 const roles=await call('/guilds/'+GUILD+'/roles'),staff=staffRole(roles);
 if(i.type===5&&i.data.custom_id===forms.ticket.custom_id){
  const f=payload(i),channels=await call('/guilds/'+GUILD+'/channels');
  const existing=channels.find(c=>c.type===0&&c.topic===topic('open',user));
  if(existing)return 'You already have an open ticket: <#'+existing.id+'>. Continue there.';
  const category=channels.filter(c=>c.type===4&&c.name==='Support Tickets');
  if(category.length>1)throw Error('Duplicate Support Tickets categories');
  const channel=await call('/guilds/'+GUILD+'/channels','POST',{name:'ticket-'+user,type:0,topic:topic('open',user),...(category.length?{parent_id:category[0].id}:{}),permission_overwrites:[perms(GUILD,0,0n,VIEW),perms(staff,0,ACCESS),perms(APP,1,ACCESS),perms(user,1,ACCESS,THREADS)]});
  // Refuse to post the ticket content if the returned permissions are not exactly private.
  const expected=new Map([[GUILD,0],[staff,0],[APP,1],[user,1]]);
  const ow=channel.permission_overwrites||[];
  if(channel.guild_id!==GUILD||channel.type!==0||ow.length!==expected.size||ow.some(p=>expected.get(p.id)!==p.type)||!ow.some(p=>p.id===GUILD&&(BigInt(p.deny)&VIEW)!==0n&&(BigInt(p.allow)&VIEW)===0n)||[staff,APP,user].some(x=>!ow.some(p=>p.id===x&&(BigInt(p.allow)&VIEW)!==0n&&(BigInt(p.deny)&VIEW)===0n)))throw Error('Ticket privacy could not be verified; no content posted');
  await call('/channels/'+channel.id+'/messages','POST',{content:'**Support ticket:** '+f.title+'\n**Opened by:** '+user+'\n'+f.details+'\n\nUse /ticket-close here when resolved. Staff can review this channel; do not post passwords or tokens.',allowed_mentions:safe});
  return 'Private support ticket created: <#'+channel.id+'>. Visible to you, Support Team, the bot and server administrators.';
 }
 if(i.type===2&&i.data.name==='ticket-close'){
  if(!id(i.channel_id))throw Error('Run inside a ticket');
  const c=await call('/channels/'+i.channel_id),m=ownTopic.exec(c.topic||'');
  if(c.guild_id!==GUILD||c.type!==0||!m)return 'Run /ticket-close inside a Gildcrest support ticket.';
  const admin=(BigInt(i.member.permissions||'0')&8n)!==0n;
  if(user!==m[2]&&!admin&&!i.member.roles?.includes(staff))return 'Only the ticket owner or support staff may close this ticket.';
  if(m[1]==='closed')return 'This ticket is already closed.';
  const owner=(c.permission_overwrites||[]).find(p=>p.type===1&&p.id===m[2]);
  if(!owner)throw Error('Ticket owner permissions missing');
  const deny=BigInt(owner.deny)|SEND|THREADS,allow=BigInt(owner.allow)&~deny;
  await call('/channels/'+c.id+'/permissions/'+m[2],'PUT',perms(m[2],1,allow,deny));
  await call('/channels/'+c.id,'PATCH',{topic:topic('closed',m[2])});
  return 'Ticket closed. Message history retained; administrators can review or remove it later.';
 }
 throw Error('Unsupported support action');
}
export function handleSupport(i,env,ctx,fetcher=fetch){
 if(i.type===2&&Object.hasOwn(forms,i.data?.name)){
  if(!env.DISCORD_BOT_TOKEN)return reply('Interactive support is not configured yet. Use #bug-reports or #technical-support.');
  return response(9,forms[i.data.name]);
 }
 const submit=i.type===5&&Object.values(forms).some(f=>f.custom_id===i.data?.custom_id);
 if(!submit&&!(i.type===2&&i.data?.name==='ticket-close'))return null;
 if(!ctx?.waitUntil||!env.DISCORD_BOT_TOKEN||!id(i.member?.user?.id)||typeof i.token!=='string'||!/^[A-Za-z0-9._-]+$/.test(i.token))return reply('Support is not available. Please contact staff.');
 ctx.waitUntil((async()=>{let content;try{content=await perform(i,env,fetcher);}catch{content='The request could not be completed. Please contact staff; if a ticket was created, use it rather than opening another.';}
 try{await req(fetcher,null,'/webhooks/'+APP+'/'+i.token+'/messages/@original','PATCH',{content,allowed_mentions:safe},true);}catch{console.error('Could not update support interaction response');}})());
 return response(5,{flags:64});
}
