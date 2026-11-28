// Community onboarding and administrator-controlled beta access.
const APP='1576010774046834828', GUILD='1575550257654399137';
const API='https://discord.com/api/v10', snow=x=>typeof x==='string'&&/^\d{17,20}$/.test(x);
const reply=content=>Response.json({type:4,data:{content,flags:64,allowed_mentions:{parse:[]}}});
const admin=i=>{try{return (BigInt(i.member?.permissions||'0')&8n)!==0n;}catch{return false;}};
const betaChildren=new Set(['beta-downloads','beta-changelog','beta-feedback','regression-testing']);
export const betaOptions=[{type:6,name:'member',description:'Member whose beta access will change',required:true},{type:3,name:'action',description:'Grant or revoke beta access',required:true,choices:[{name:'Grant',value:'grant'},{name:'Revoke',value:'revoke'}]}];
export function selectBetaRole(env,roles,channels,grant){
 if(!snow(env.BETA_ROLE_ID)||env.BETA_ROLE_ID===GUILD)throw Error('Beta role not configured');
 const matches=roles.filter(r=>r.name==='Beta Tester');
 if(matches.length!==1||matches[0].id!==env.BETA_ROLE_ID||matches[0].managed!==false)throw Error('Invalid beta role');
 const role=matches[0];if(!grant)return role;
 if(role.permissions!=='0'||!snow(env.BETA_CATEGORY_ID))throw Error('Unsafe beta role or missing category');
 const category=channels.find(c=>c.id===env.BETA_CATEGORY_ID&&c.type===4&&c.name.toLowerCase().includes('beta testing'));
 if(!category)throw Error('Beta category not found');
 for(const c of channels)for(const o of c.permission_overwrites||[]){
  if(o.type!==0||o.id!==role.id||BigInt(o.allow)===0n)continue;
  const permitted=c.id===category.id||(c.parent_id===category.id&&betaChildren.has(c.name)&&[0,15].includes(c.type));
  if(!permitted||(BigInt(o.allow)&~1024n)!==0n)throw Error('Beta role has unexpected channel grants');
 }
 const view=c=>(c.permission_overwrites||[]).some(o=>o.type===0&&o.id===role.id&&(BigInt(o.allow)&1024n)!==0n&&(BigInt(o.deny)&1024n)===0n);
 if(!view(category)||!channels.some(c=>c.parent_id===category.id&&c.name==='beta-downloads'&&c.type===0&&view(c)))throw Error('Beta channel access not configured');
 return role;
}
async function request(fetcher,token,path,method='GET',body){
 const r=await fetcher(API+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bot '+token}:{})},redirect:'error',signal:AbortSignal.timeout(8000),...(body?{body:JSON.stringify(body)}:{})});
 if(!r.ok)throw Error('Discord HTTP '+r.status);return r.status===204?null:r.json();
}
export async function changeBeta(i,env,fetcher=fetch){
 if(i.type!==2||i.data?.name!=='beta-access'||i.guild_id!==GUILD||env.GUILD_ID!==GUILD||!admin(i)||!snow(i.member?.user?.id)||!env.DISCORD_BOT_TOKEN)throw Error('Administrator authorization required');
 const opts=i.data.options||[],member=opts.find(o=>o.name==='member'&&o.type===6)?.value,action=opts.find(o=>o.name==='action'&&o.type===3)?.value;
 if(!snow(member)||!['grant','revoke'].includes(action)||member===APP)throw Error('Invalid target or action');
 const call=(p,m)=>request(fetcher,env.DISCORD_BOT_TOKEN,p,m);
 if((await call('/users/@me')).id!==APP)throw Error('Wrong bot');
 const target=await call('/guilds/'+GUILD+'/members/'+member);
 if(target.user?.id!==member||target.user?.bot)throw Error('Only human guild members are eligible');
 const roles=await call('/guilds/'+GUILD+'/roles'),channels=action==='grant'?await call('/guilds/'+GUILD+'/channels'):[];
 const role=selectBetaRole(env,roles,channels,action==='grant');
 await call('/guilds/'+GUILD+'/members/'+member+'/roles/'+role.id,action==='grant'?'PUT':'DELETE');
 return (action==='grant'?'Granted':'Revoked')+' Beta Tester access for <@'+member+'>.';
}
export function handleOnboarding(i,env,ctx,fetcher=fetch){
 if(i.type!==2)return null;
 if(i.data?.name==='welcome')return reply('**Welcome to Gildcrest UI!**\nRead #rules and #server-guide. Download the addon from https://www.curseforge.com/wow/addons/gildcrest-ui and follow #installation-guide. Use /notifications for release preferences, /bug-report for issues, /ticket for private support, and /beta-request for testing access.');
 if(i.data?.name==='beta-request')return reply('To apply for beta testing, open /ticket and use **Beta access request** as the title. Include your current build and what you can test. Staff will review your ticket; beta notification subscriptions do not grant access.');
 if(i.data?.name!=='beta-access')return null;
 if(!admin(i))return reply('Only server administrators can change beta access.');
 if(!ctx?.waitUntil||!env.DISCORD_BOT_TOKEN||typeof i.token!=='string'||!/^[A-Za-z0-9._-]+$/.test(i.token))return reply('Beta management is not configured. Contact the server owner.');
 ctx.waitUntil((async()=>{let content;try{content=await changeBeta(i,env,fetcher);}catch{content='Beta access could not be changed. Check the configured beta role, category, member and bot permissions.';}
 try{await request(fetcher,null,'/webhooks/'+APP+'/'+i.token+'/messages/@original','PATCH',{content,allowed_mentions:{parse:[]}});}catch{console.error('Could not update beta interaction response');}})());
 return Response.json({type:5,data:{flags:64}});
}
