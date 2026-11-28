// Self-service notification preferences. Never assigns staff or other privileged roles.
const APP='1576010774046834828',GUILD='1575550257654399137';
const API='https://discord.com/api/v10', id=x=>typeof x==='string'&&/^\d{17,20}$/.test(x);
export const names=Object.freeze({release:'Release Notifications',beta:'Beta Notifications',development:'Development Notifications'});
const reply=content=>Response.json({type:4,data:{content,flags:64,allowed_mentions:{parse:[]}}});
const button=(action,key)=>({type:2,style:action==='join'?3:2,label:(action==='join'?'Subscribe':'Unsubscribe')+' — '+names[key].replace(' Notifications',''),custom_id:'gildcrest:notify:v1:'+action+':'+key});
export function selectRole(roles,key,channels=[]){
 if(!Object.hasOwn(names,key))throw Error('Unknown preference');
 const matching=roles.filter(r=>r.name===names[key]);
 if(matching.length!==1)throw Error('Notification role missing or duplicated');
 const role=matching[0];
 if(!id(role.id)||role.id===GUILD||role.managed!==false||role.permissions!=='0')throw Error('Notification role is not safe');
 if(channels.some(c=>(c.permission_overwrites||[]).some(o=>o.type===0&&o.id===role.id&&BigInt(o.allow)!==0n)))throw Error('Notification role grants channel permissions');
 return role;
}
async function request(fetcher,token,path,method='GET',body){
 const r=await fetcher(API+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bot '+token}:{})},redirect:'error',signal:AbortSignal.timeout(8000),...(body?{body:JSON.stringify(body)}:{})});
 if(!r.ok)throw Error('Discord HTTP '+r.status);
 return r.status===204?null:r.json();
}
export async function changePreference(i,env,fetcher=fetch){
 if(env.GUILD_ID!==GUILD||i.guild_id!==GUILD||!id(i.member?.user?.id)||!env.DISCORD_BOT_TOKEN)throw Error('Not configured');
 const m=/^gildcrest:notify:v1:(join|leave):(release|beta|development)$/.exec(i.data?.custom_id||'');
 if(i.type!==3||!m)throw Error('Invalid preference action');
 const call=(p,method)=>request(fetcher,env.DISCORD_BOT_TOKEN,p,method);
 const bot=await call('/users/@me');if(bot.id!==APP)throw Error('Wrong bot');
 const roles=await call('/guilds/'+GUILD+'/roles');
 const channels=await call('/guilds/'+GUILD+'/channels');
 const role=selectRole(roles,m[2],channels);
 await call('/guilds/'+GUILD+'/members/'+i.member.user.id+'/roles/'+role.id,m[1]==='join'?'PUT':'DELETE');
 return (m[1]==='join'?'Subscribed to ':'Unsubscribed from ')+role.name+'.';
}
export function handleNotifications(i,env,ctx,fetcher=fetch){
 if(i.type===2&&i.data?.name==='notifications'){
  if(!env.DISCORD_BOT_TOKEN)return reply('Notification preferences are not configured yet.');
  return Response.json({type:4,data:{content:'**Gildcrest notification preferences**\nChoose the notifications you want. Beta notifications do not grant beta access. You can unsubscribe at any time.',flags:64,allowed_mentions:{parse:[]},components:Object.keys(names).map(k=>({type:1,components:[button('join',k),button('leave',k)]}))}});
 }
 if(i.type!==3||!/^gildcrest:notify:v1:/.test(i.data?.custom_id||''))return null;
 if(!ctx?.waitUntil||!env.DISCORD_BOT_TOKEN||!id(i.member?.user?.id)||typeof i.token!=='string'||!/^[A-Za-z0-9._-]+$/.test(i.token))return reply('Preferences unavailable; contact staff.');
 ctx.waitUntil((async()=>{let content;try{content=await changePreference(i,env,fetcher);}catch{content='Could not change the preference. Ask staff to check notification roles and bot permissions.';}
 try{await request(fetcher,null,'/webhooks/'+APP+'/'+i.token+'/messages/@original','PATCH',{content,allowed_mentions:{parse:[]}});}catch{console.error('Could not update preference response');}})());
 return Response.json({type:5,data:{flags:64}});
}
