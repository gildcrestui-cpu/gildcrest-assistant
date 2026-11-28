import {handleChangelog} from './changelog.mjs';
import {handleLayouts} from './layouts.mjs';
import {handleDiagnostics} from './diagnostics.mjs';
import {handleStaff} from './staff.mjs';
import {handleOnboarding} from './onboarding.mjs';
import {handleNotifications} from './notifications.mjs';
import {handleSupport} from './support.mjs';
import {poll,getCached,PROJECT_URL} from './releases.mjs';
const APP_ID = '1576010774046834828';
const INVITE = 'https://discord.gg/nyPr4jFxJZ';
const json = (value,status=200) => Response.json(value,{status});
const reply = content => json({type:4,data:{content,flags:64,allowed_mentions:{parse:[]}}});
function hex(s,n){ if(typeof s!=='string'||s.length!==n*2||! /^[a-f0-9]+$/i.test(s)) throw Error('Invalid hex');return Uint8Array.from(s.match(/../g),x=>parseInt(x,16)); }
export async function valid(request,body,env){
 try { const stamp=request.headers.get('X-Signature-Timestamp'); if(!stamp||!/^\d+$/.test(stamp)||Math.abs(Date.now()/1000-Number(stamp))>300) return false;
 const sig=hex(request.headers.get('X-Signature-Ed25519'),64); const key=await crypto.subtle.importKey('raw',hex(env.DISCORD_PUBLIC_KEY,32),{name:'Ed25519'},false,['verify']);
 return await crypto.subtle.verify('Ed25519',key,sig,new TextEncoder().encode(stamp+body)); } catch {return false;}
}
export default {async scheduled(event,env,ctx){if(!env.CURSEFORGE_API_KEY||!env.RELEASE_STATE)return;ctx.waitUntil(poll(env).then(result=>console.log(result)).catch(error=>{console.error(error.message);throw error;}));},async fetch(request,env,ctx){
 const path=new URL(request.url).pathname;
 if(request.method==='GET'&&path==='/health') return json({ok:true,service:'Gildcrest Assistant'});
 if(request.method!=='POST'||path!=='/interactions') return new Response('Not found',{status:404});
 const body=await request.text(); if(!await valid(request,body,env)) return new Response('Invalid signature',{status:401});
 let i;try{i=JSON.parse(body);}catch{return new Response('Bad request',{status:400});}
 if(i.application_id!==APP_ID) return new Response('Wrong application',{status:401});
 if(i.type===1) return json({type:1});
 if(!env.GUILD_ID||i.guild_id!==env.GUILD_ID) return reply('This assistant is restricted to the official Gildcrest UI server.');
 const layouts=handleLayouts(i,env);if(layouts)return layouts;
 const diagnostics=handleDiagnostics(i,env);if(diagnostics)return diagnostics;
 const staff=handleStaff(i,env,ctx);if(staff)return staff;
 const onboarding=handleOnboarding(i,env,ctx);if(onboarding)return onboarding;
 const notifications=handleNotifications(i,env,ctx);if(notifications)return notifications;
 const support=handleSupport(i,env,ctx);if(support)return support;
 if(i.type!==2) return new Response('Unsupported interaction',{status:400});
 const channel=(name)=>`#${name}`;
 if(i.data?.name==='changelog')return handleChangelog(i,env,ctx);
 const cached=['download','version'].includes(i.data?.name)?await getCached(env):null;
 const messages={
 ping:'Gildcrest Assistant is responding.',
 help:'**Gildcrest Assistant**\n/download · /version · /changelog · /install · /bug · /suggest · /support · /community · /bug-report · /ticket · /ticket-close · /notifications · /welcome · /diagnose · /layout-check · /layout-share · /beta-request · /beta-access · /staff · /bug-status (admin)',
 download:cached?`Latest stable download: ${cached.name} — ${cached.url}`:env.CURSEFORGE_URL?`Latest official downloads: ${env.CURSEFORGE_URL}`:`See ${channel('latest-release')} for official downloads.`,
 version:cached?`Latest stable release (last synced): ${cached.name}`:env.RELEASE_VERSION?`Published release: ${env.RELEASE_VERSION}`:'Release version has not yet been configured. See #latest-release.',
 install:'Download the official ZIP, exit WoW Forever, extract the addon folder into Interface/AddOns, then launch the game and enable the addon. See #installation-guide for version-specific instructions. Back up your WTF folder before updating.',
 bug:'Create a post in #bug-reports. Include your addon build, affected feature, steps to reproduce, expected and actual behavior, Lua errors and screenshots. Remove personal information.',
 suggest:'Create a post in #feature-requests describing the feature and how it would help.',
 support:'Post in #technical-support with your addon build and a description of the issue. Never share passwords or tokens.',
 community:`Official Gildcrest UI Discord: ${INVITE}`
 };return reply(messages[i.data?.name]||'Unknown command. Try /help.');
}};
