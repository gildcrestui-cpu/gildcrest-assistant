import {staffOptions,bugOptions} from './staff.mjs';
import {betaOptions} from './onboarding.mjs';
// Node 22+. Default is read-only preview; --apply creates missing resources only.
const APP='1576010774046834828';
const token=process.env.DISCORD_BOT_TOKEN;
const guild='1575550257654399137';
if(process.env.GUILD_ID && process.env.GUILD_ID!==guild){console.error('This package is restricted to the official Gildcrest UI server.');process.exit(1);}
const apply=process.argv.includes('--apply');
const registerOnly=process.argv.includes('--commands-only');
if(!token){console.error('Set DISCORD_BOT_TOKEN locally.');process.exit(1);}
const commands={ping:'Check whether Gildcrest Assistant is responding',help:'Show available commands',download:'Find the official addon download',version:'Show the configured release version',changelog:'Find release notes',install:'Get installation instructions',bug:'Learn how to report bugs',suggest:'Learn how to request features',support:'Get technical support instructions',community:'Get the official community invite','bug-report':'Open a public bug report form',ticket:'Open a private support ticket','ticket-close':'Close the current support ticket',notifications:'Manage your notification preferences',welcome:'Get started with Gildcrest UI','beta-request':'Learn how to request beta tester access','beta-access':'Grant or revoke beta access (administrators only)',diagnose:'Review your Gildcrest minimal diagnostic export','layout-check':'Validate a Gildcrest XIVL1 layout code','layout-share':'Prepare a validated layout code for manual sharing',staff:'Open the administrator dashboard','bug-status':'Set the status of this bug report (administrators only)'};
const groups=[
 ['📌 INFORMATION','read',['welcome','rules','announcements','server-guide','frequently-asked-questions']],
 ['📦 ADDON DOWNLOADS','read',['latest-release','changelog','installation-guide','known-issues','previous-releases']],
 ['💬 COMMUNITY','open',['general-chat','introductions','ui-showcase','share-your-layout','off-topic']],
 ['🛠 ADDON SUPPORT','open',['technical-support','bug-reports','compatibility-reports','feature-requests']],
 ['📚 GILDCREST DOCUMENTATION','read',['getting-started','hub-settings','hotbars-and-keybindings','character-and-inventory','guide-and-navigator','class-companions','healbot-integration']],
 ['🧪 BETA TESTING','beta',['beta-downloads','beta-changelog','beta-feedback','regression-testing']],
 ['⚙️ DEVELOPMENT','read',['development-updates','development-roadmap','planned-features','community-polls']],
 ['🔊 VOICE CHANNELS','open',['General Lounge','Live Support','Beta Testing']],
 ['🔒 STAFF ONLY','staff',['staff-chat','development-logs','moderation-logs','release-management','bot-logs']]
];
const roles=['Founder','Lead Developer','Developer','Administrator','Moderator','Support Team','Beta Tester','Contributor','Gildcrest User','Community Member','Release Notifications','Beta Notifications','Development Notifications'];
const forums=new Set(['technical-support','bug-reports','compatibility-reports','feature-requests','beta-feedback']);
const view=1024n, send=2048n, pub=34359738368n, priv=68719476736n, threads=274877906944n, react=64n;
const readonly=send|pub|priv|threads|react;
const ow=(id,type,allow=0n,deny=0n)=>({id,type,allow:String(allow),deny:String(deny)});
const norm=s=>s.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
async function api(path,method='GET',body){
 for(let attempt=0;attempt<5;attempt++){
 const r=await fetch('https://discord.com/api/v10'+path,{method,headers:{Authorization:`Bot ${token}`,'Content-Type':'application/json','User-Agent':'GildcrestAssistantSetup/1.0'},...(body?{body:JSON.stringify(body)}:{})});
 const data=await r.json().catch(()=>null);if(r.status===429){await new Promise(resolve=>setTimeout(resolve,Math.ceil((data?.retry_after||1)*1000)));continue;}
 if(!r.ok)throw Error(`${method} ${path}: HTTP ${r.status} ${data?.message||''}`);return data;
 }throw Error('Rate limited repeatedly; rerun after waiting.');
}
async function main(){
 const bot=await api('/users/@me');if(bot.id!==APP)throw Error('Token belongs to a different bot.');
 const g=await api(`/guilds/${guild}`);console.log(`${apply?'APPLY':'PREVIEW'}: ${g.name} (${guild})`);
 if(!registerOnly){
 let rs=await api(`/guilds/${guild}/roles`), cs=await api(`/guilds/${guild}/channels`);
 const roleMap=new Map(rs.map(r=>[r.name,r]));
 for(const name of roles){if(roleMap.has(name))continue;console.log('Create role:',name);if(apply){let r=await api(`/guilds/${guild}/roles`,'POST',{name,permissions:'0',mentionable:false});roleMap.set(name,r);}}
 for(const [name,mode,children] of groups){
 let candidates=cs.filter(c=>c.type===4&&norm(c.name)===norm(name));if(candidates.length>1){console.log('REVIEW duplicate categories:',name);continue;}
 let cat=candidates[0];const existing=!!cat;
 if(!cat){console.log('Create category:',name);if(apply){
 let perms=[ow(guild,0,0n,mode==='read'?readonly:mode==='staff'||mode==='beta'?view:0n),ow(bot.id,1,view|send|threads)];
 if(mode==='beta')perms.push(ow(roleMap.get('Beta Tester').id,0,view));
 // Staff access is intentionally limited to administrators and bot until reviewed manually.
 cat=await api(`/guilds/${guild}/channels`,'POST',{name,type:4,permission_overwrites:perms});cs.push(cat);
 }}
 if(existing&&(mode==='staff'||mode==='beta'||mode==='read')){console.log('REVIEW existing category permissions (not changed):',cat.name);if(mode==='staff'||mode==='beta'){console.log('Skipping new channels in existing restricted category until permissions are reviewed manually.');continue;}}
 for(const child of children){
 const type=name.includes('VOICE CHANNELS')?2:forums.has(child)?15:0;
 const matches=cs.filter(c=>c.type!==4&&norm(c.name)===norm(child));
 if(matches.length){if(!matches.some(c=>c.type===type&&c.parent_id===cat?.id))console.log('REVIEW existing channel (not moved/converted):',child);continue;}
 console.log('Create channel:',child,`(type ${type})`);
 if(apply){const data={name:child,type,parent_id:cat.id,permission_overwrites:cat.permission_overwrites};
 if(type===15&&child==='bug-reports')data.available_tags=['Critical','Confirmed','Investigating','In Development','Fixed','Needs Information','Duplicate','Compatibility','Regression'].map(name=>({name,moderated:false}));
 cs.push(await api(`/guilds/${guild}/channels`,'POST',data));}
 }
 }
 }
 const path=`/applications/${APP}/guilds/${guild}/commands`;const old=await api(path);
 for(const [name,description] of Object.entries(commands)){if(old.some(c=>c.name===name&&c.type===1)){console.log('Keep existing command:',name);continue;}console.log('Register command:',name);if(apply)await api(path,'POST',{name,description,type:1,...(name==='beta-access'?{default_member_permissions:'8',options:betaOptions}:name==='staff'?{default_member_permissions:'8',options:staffOptions}:name==='bug-status'?{default_member_permissions:'8',options:bugOptions}:{})});}
 console.log(apply?'Finished. Review server permissions and onboarding manually.':'Preview only. Nothing changed. Rerun with --apply to create missing items.');
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
