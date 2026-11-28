import {fetchNotes,formatNotes} from './changelog.mjs';
import {selectRole} from './notifications.mjs';
const PROJECT = 1818147;
const GUILD = '1575550257654399137';
const APP = '1576010774046834828';
export const PROJECT_URL='https://www.curseforge.com/wow/addons/gildcrest-ui';
const KEY='latest-stable-v1';
const LOG_KEY='changelog-stable-v1';
const snowflake=x=>typeof x==='string'&&/^\d{17,20}$/.test(x);
function normalize(f){
 if(f.modId!==PROJECT||f.releaseType!==1||f.isAvailable!==true||!Number.isSafeInteger(f.id)||f.id<=0||!Number.isFinite(Date.parse(f.fileDate))||typeof f.displayName!=='string'||!f.displayName.trim())return null;
 return {id:f.id,name:f.displayName.slice(0,200),date:new Date(f.fileDate).toISOString(),url:`${PROJECT_URL}/files/${f.id}`};
}
const newer=(a,b)=>Date.parse(a.date)-Date.parse(b.date)||a.id-b.id;
async function request(fetcher,url,headers,method='GET',body){
 const r=await fetcher.call(globalThis, url,{method,headers:{...headers,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),redirect:'manual',signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error(`${new URL(url).hostname} HTTP ${r.status}`);
 return r.json();
}
export async function getCached(env){return readCached(env,KEY);}
export async function getChangelogCached(env){return readCached(env,LOG_KEY);}
async function readCached(env,key){
 if(!env.RELEASE_STATE)return null;
 try {const x=await env.RELEASE_STATE.get(key,'json');return x&&Number.isSafeInteger(x.id)&&typeof x.name==='string'&&Number.isFinite(Date.parse(x.date))&&x.url===`${PROJECT_URL}/files/${x.id}`?x:null;}catch{return null;}
}
export async function poll(env,fetcher=fetch){
 if(env.GUILD_ID!==GUILD||!env.CURSEFORGE_API_KEY||!env.DISCORD_BOT_TOKEN||!env.RELEASE_STATE||!snowflake(env.RELEASE_CHANNEL_ID))throw Error('Release monitor configuration incomplete');
 const cf={'x-api-key':env.CURSEFORGE_API_KEY,Accept:'application/json'};
 const discord={Authorization:`Bot ${env.DISCORD_BOT_TOKEN}`};
 const d='https://discord.com/api/v10';
 const ch=`${d}/channels/${env.RELEASE_CHANNEL_ID}`;
 const bot=await request(fetcher,`${d}/users/@me`,discord);
 if(bot.id!==APP)throw Error('Bot token does not match Gildcrest Assistant');
 // The project endpoint includes latest files; the files endpoint covers recent uploads.
 const project=await request(fetcher,`https://api.curseforge.com/v1/mods/${PROJECT}`,cf);
 if(project.data?.id!==PROJECT||project.data?.slug!=='gildcrest-ui')throw Error('Unexpected CurseForge project');
 const files=await request(fetcher,`https://api.curseforge.com/v1/mods/${PROJECT}/files?pageSize=50`,cf);
 if(!Array.isArray(files.data))throw Error('Unexpected CurseForge file response');
 const candidates=[...new Map([...files.data,...(Array.isArray(project.data.latestFiles)?project.data.latestFiles:[])].map(normalize).filter(Boolean).map(f=>[f.id,f])).values()].sort(newer);
 const latest=candidates.at(-1);
 if(!latest)return 'no stable files';
 // A storage failure must stop publishing rather than assume first run.
 const old=await env.RELEASE_STATE.get(KEY,'json');
 if(old!==null&&(!Number.isSafeInteger(old.id)||!Number.isFinite(Date.parse(old.date))))throw Error('Invalid release state');
 // Seed the separate cursor before moving the legacy cursor. This preserves
 // the upgrade baseline and allows either destination to recover independently.
 let logCursor=null;
 if(env.CHANGELOG_CHANNEL_ID){
  logCursor=await env.RELEASE_STATE.get(LOG_KEY,'json');
  if(logCursor!==null&&(!Number.isSafeInteger(logCursor.id)||!Number.isFinite(Date.parse(logCursor.date))))throw Error('Invalid changelog state');
  if(!logCursor){logCursor=old||latest;await env.RELEASE_STATE.put(LOG_KEY,JSON.stringify(logCursor));}
 }
 let releaseResult,releaseError,logError,logCount=0;
 try{releaseResult=await announceRelease(env,fetcher,discord,d,ch,old,latest);}catch(e){releaseError=e;}
 if(logCursor){try{logCount=await publishChangelogs(env,fetcher,discord,d,candidates,logCursor);}catch(e){logError=e;}}
 if(releaseError)throw releaseError;
 if(logError)throw logError;
 return releaseResult+(logCount?' | changelogs posted/recovered: '+logCount:'');
}
async function announceRelease(env,fetcher,discord,d,ch,old,latest){
 const channel=await request(fetcher,ch,discord);
 if(channel.guild_id!==GUILD||![0,5].includes(channel.type)||channel.name!=='latest-release')throw Error('Target must be #latest-release in the official guild');
 if(!old){await env.RELEASE_STATE.put(KEY,JSON.stringify(latest));return 'baseline saved (no announcement)';}
 if(newer(latest,old)<=0||latest.id===old.id)return 'unchanged';
 const marker=`Gildcrest release file ${latest.id}`;
 // Recover a successful send after a failed KV write; do not post on history-read failure.
 const history=await request(fetcher,`${ch}/messages?limit=100`,discord);
 if(!Array.isArray(history))throw Error('Unexpected Discord history response');
 const exists=history.some(m=>m.author?.id===APP&&m.embeds?.some(e=>e.footer?.text===marker));
 if(!exists){
  let notify=null;
  if(snowflake(env.RELEASE_NOTIFICATION_ROLE_ID)){
   try{const roles=await request(fetcher,`${d}/guilds/${GUILD}/roles`,discord);const channels=await request(fetcher,`${d}/guilds/${GUILD}/channels`,discord);const role=selectRole(roles,'release',channels);if(role.id===env.RELEASE_NOTIFICATION_ROLE_ID&&role.mentionable===true)notify=role.id;}catch{console.warn('Release notification role unavailable; posting without ping');}
  }
  await request(fetcher,`${ch}/messages`,discord,'POST',{
   embeds:[{title:latest.name,url:latest.url,color:0xD4AF37,description:'A new stable Gildcrest UI release is available. Open the release page for downloads and the full changelog.',timestamp:latest.date,fields:[{name:'Download and changelog',value:`[View on CurseForge](${latest.url})`}],footer:{text:marker}}],
   ...(notify?{content:`<@&${notify}>`,allowed_mentions:{parse:[],roles:[notify]}}:{allowed_mentions:{parse:[]}}),nonce:`gildcrest-${latest.id}`,enforce_nonce:true
  });
 }
 await env.RELEASE_STATE.put(KEY,JSON.stringify(latest));
 return exists?'recovered prior announcement':'announced';
}

// Separate cursor, message marker and nonce: a failed changelog cannot
// repeat a successful release ping, and a failed release cannot repeat notes.
async function publishChangelogs(env,fetcher,discord,d,candidates,cursor){
 const id=env.CHANGELOG_CHANNEL_ID;
 if(!snowflake(id)||id===env.RELEASE_CHANNEL_ID)throw Error('Invalid changelog channel ID');
 const pending=candidates.filter(f=>f.id!==cursor.id&&newer(f,cursor)>0).slice(0,5);
 const ch=`${d}/channels/${id}`;
 const channel=await request(fetcher,ch,discord);
 if(channel.id!==id||channel.guild_id!==GUILD||![0,5].includes(channel.type)||channel.name!=='changelog')throw Error('Target must be #changelog in the official guild');
 if(!pending.length)return 0;
 let delivered=null;
 try{for(const file of pending){
  const marker=`Gildcrest changelog file ${file.id}`;
  const history=await request(fetcher,`${ch}/messages?limit=100`,discord);
  if(!Array.isArray(history))throw Error('Unexpected changelog history response');
  if(!history.some(m=>m.author?.id===APP&&m.embeds?.some(e=>e.footer?.text===marker))){
   const notes=await fetchNotes(file,env,fetcher);
   await request(fetcher,`${ch}/messages`,discord,'POST',{
    embeds:[{description:formatNotes(file,notes,3900),color:0xD4AF37,timestamp:file.date,footer:{text:marker}}],
    allowed_mentions:{parse:[]},nonce:`gc-log-${file.id}`,enforce_nonce:true
   });
  }
  delivered=file;
 }}finally{if(delivered)await env.RELEASE_STATE.put(LOG_KEY,JSON.stringify(delivered));}
 return pending.length;
}
