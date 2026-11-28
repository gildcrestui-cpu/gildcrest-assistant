import {deferPrivate} from './discord-response.mjs';
import {getCached,PROJECT_URL} from './releases.mjs';
const PROJECT=1818147;
const GUILD='1575550257654399137';
const entityMap={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',ndash:'–',mdash:'—',bull:'•',hellip:'…',lsquo:'‘',rsquo:'’',ldquo:'“',rdquo:'”'};
function decodeEntities(s){return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,(m,k)=>{
 if(k[0]==='#'){const n=k[1].toLowerCase()==='x'?parseInt(k.slice(2),16):Number(k.slice(1));return n>0&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):' ';}
 return Object.hasOwn(entityMap,k.toLowerCase())?entityMap[k.toLowerCase()]:m;
});}
function safePlain(s){return s.replace(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').replace(/@/g,'@\u200b').replace(/[<>]/g,c=>c==='<'?'‹':'›').replace(/[\\`*_~|\[\]]/g,'\\$&').replace(/^([#>+-]|\d+\.) /gm,'\\$1 ');}
export function htmlToNotes(html){
 if(typeof html!=='string'||html.length>250000)throw Error('Unexpected changelog format');
 // Treat HTML as data. Build lines first so whitespace inside a list item
 // (including nested paragraph tags) cannot strand a bullet on its own line.
 const source=html.replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style|template|iframe|object)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'');
 const rows=[];let buffer='',heading=false,bullet=false,depth=0,strong=0,hasStrong=false,hasPlain=false;
 const flush=()=>{
  const line=buffer.replace(/\s+/g,' ').trim();buffer='';
  const emphasized=hasStrong&&!hasPlain;hasStrong=false;hasPlain=false;
  if(!line)return;
  const text=safePlain(line).trim();if(!text)return;
  if((heading||(emphasized&&!depth))&&!bullet)rows.push({kind:'heading',text:'**'+text+'**'});
  else if(bullet){rows.push({kind:'bullet',text:'• '+text});bullet=false;}
  else rows.push({kind:depth?'continuation':'text',text});
 };
 // Ignore markup and attributes; preserve visible text, inline spacing and
 // semantic headings. Source formatting newlines are ordinary HTML whitespace.
 for(const token of source.match(/<[^>]*>|[^<]+|</g)||[]){
  const tag=/^<(\/?)\s*([a-z][a-z0-9]*)\b/i.exec(token);
  if(!tag){if(token.startsWith('<')&&token.endsWith('>'))continue;const text=decodeEntities(token);buffer+=text;if(text.trim()){if(strong)hasStrong=true;else hasPlain=true;}continue;}
  const closing=!!tag[1],name=tag[2].toLowerCase();
  if(name==='strong'||name==='b'){strong=Math.max(0,strong+(closing?-1:1));continue;}
  if(name==='li'){
   flush();if(closing){depth=Math.max(0,depth-1);bullet=false;}else{depth++;bullet=true;}continue;
  }
  if(/^h[1-6]$/.test(name)){flush();heading=!closing;continue;}
  if(name==='br'||['p','div','ul','ol','tr','blockquote','pre'].includes(name)){flush();continue;}
  if(name==='td'||name==='th')buffer+=' ';
 }
 flush();
 return rows.map((r,i)=>(i&&r.kind==='heading'?'\n':'')+r.text).join('\n').trim();
}
export async function fetchNotes(cached,env,fetcher=fetch){
 if(!Number.isSafeInteger(cached?.id)||cached.id<=0||cached.url!==`${PROJECT_URL}/files/${cached.id}`||!env.CURSEFORGE_API_KEY)throw Error('Changelog unavailable');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),7000);
 try{
 const r=await fetcher.call(globalThis,`https://api.curseforge.com/v1/mods/${PROJECT}/files/${cached.id}/changelog`,{headers:{'x-api-key':env.CURSEFORGE_API_KEY,Accept:'application/json'},redirect:'manual',signal:controller.signal});
 if(!r.ok)throw Error('CurseForge changelog unavailable');
 const result=await r.json();return htmlToNotes(result.data);
 }finally{clearTimeout(timer);}
}
export function formatNotes(cached,notes,maxLength=1900){
 const header='**Gildcrest UI — Release notes**\n'+safePlain(cached.name).slice(0,250)+'\n\n';
 const link='\n\nFull release: <'+cached.url+'>';
 if(!notes.trim())return header+'No changelog text was provided for this release.'+link;
 const limit=maxLength-header.length-link.length;
 if(notes.length<=limit)return header+notes+link;
 const notice='… More changes in the full release.';
 const budget=limit-notice.length-2;
 const groups=[];let inBullet=false;
 for(const line of notes.split('\n')){
  if(!line.trim()||/^\*\*.*\*\*$/.test(line)){groups.push(line);inBullet=false;}
  else if(line.startsWith('• ')){groups.push(line);inBullet=true;}
  else if(inBullet){groups[groups.length-1]+='\n'+line;}
  else groups.push(line);
 }
 const selected=[];let used=0;
 for(const group of groups){
  const extra=group.length+(selected.length?1:0);
  if(used+extra>budget)break;
  selected.push(group);used+=extra;
 }
 // Never leave a dangling section heading or standalone bullet at the end.
 while(selected.length&&(!selected.at(-1).trim()||/^\*\*.*\*\*$/.test(selected.at(-1))||/^•\s*$/.test(selected.at(-1))))selected.pop();
 return header+(selected.length?selected.join('\n')+'\n\n':'')+notice+link;
}
export async function handleChangelog(i,env,ctx,fetcher=fetch){
 if(i.type!==2||i.data?.name!=='changelog')return null;
 const reply=content=>Response.json({type:4,data:{content,flags:64,allowed_mentions:{parse:[]}}});
 if(i.guild_id!==GUILD||env.GUILD_ID!==GUILD)return reply('This assistant is restricted to the official Gildcrest UI server.');
 const cached=await getCached(env);
 if(!cached)return reply('Release notes are not synchronized yet. See #changelog or the official CurseForge project.');
 const fallback='Release notes are temporarily unavailable. Read the full release at <'+cached.url+'>.';
 if(!env.CURSEFORGE_API_KEY||!ctx?.waitUntil||typeof i.token!=='string'||!/^[A-Za-z0-9._-]+$/.test(i.token))return reply(fallback);
 return deferPrivate(i,ctx,async()=>formatNotes(cached,await fetchNotes(cached,env,fetcher)),fallback,'changelog',fetcher);
}
