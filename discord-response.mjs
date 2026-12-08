// Shared Discord REST / deferred reply transport. Never log URLs, tokens, bodies or raw exceptions.
const API='https://discord.com/api/v10';
const UA='DiscordBot (https://github.com/gildcrestui-cpu/gildcrest-assistant, 1.1.1)';
const APP='1576010774046834828';
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
class DiscordError extends Error {
 constructor(status,code,retryMs=0){super('Discord request failed');this.status=status;this.code=code;this.retryMs=retryMs;}
}
function safeError(e){
 if(e instanceof DiscordError)return `HTTP ${e.status}, Discord code ${e.code??'unavailable'}`;
 // Match known error classes internally; never log raw messages or stack traces.
 if(e?.name==='AbortError'||e?.name==='TimeoutError')return 'request timed out';
 if(e instanceof TypeError){const message=String(e.message);if(/illegal invocation|incorrect.*this/i.test(message))return 'runtime: invalid function receiver';if(/redirect/i.test(message))return 'runtime: unsupported redirect option';return 'network/runtime TypeError';}
 if(e instanceof SyntaxError)return 'invalid upstream JSON';
 return 'request/network/runtime error';
}
export async function discordRequest(fetcher,token,path,method='GET',body,timeoutMs=8000){
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),timeoutMs);
 try{
  const response=await fetcher.call(globalThis, API+path,{method,headers:{'User-Agent':UA,'Accept':'application/json','Content-Type':'application/json',...(token?{Authorization:'Bot '+token}:{})},redirect:'manual',signal:controller.signal,...(body!==undefined?{body:JSON.stringify(body)}:{})});
  if(!response.ok){
   let data=null;try{data=await response.json();}catch{}
   const code=Number.isSafeInteger(data?.code)?data.code:null;
   const seconds=Number(data?.retry_after??response.headers.get('retry-after')??0);
   throw new DiscordError(response.status,code,Number.isFinite(seconds)&&seconds>=0?Math.ceil(seconds*1000):0);
  }
  if(response.status===204)return null;
  return await response.json();
 }finally{clearTimeout(timer);}
}
export function deferPrivate(i,ctx,action,failText,label,fetcher=fetch,{sleep=delay,now=Date.now}={}){
 const started=now();
 const task=(async()=>{
  // Return the type-5 HTTP acknowledgment before attempting the interaction webhook.
  await sleep(400);
  let content;
  try{content=await action();}catch(e){console.error(`[${label}] action failed: ${safeError(e)}`);content=failText;}
  const path='/webhooks/'+APP+'/'+encodeURIComponent(i.token)+'/messages/@original';
  for(let attempt=1;attempt<=4;attempt++){
   const remaining=25000-(now()-started);
   if(remaining<250){console.error(`[${label}] response deadline reached`);return;}
   try{
    await discordRequest(fetcher,null,path,'PATCH',{content,allowed_mentions:{parse:[]}},Math.min(5000,remaining));
    console.log(`[${label}] response updated`);return;
   }catch(e){
    console.error(`[${label}] response edit attempt ${attempt}: ${safeError(e)}`);
    // Only retry the idempotent edit; never repeat channel creation or role changes.
    const retry=!(e instanceof DiscordError)||e.status>=500||e.status===429||(e.status===404&&(e.code===10015||e.code===10008));
    if(!retry||attempt===4)return;
    const pause=e instanceof DiscordError&&e.status===429?Math.max(250,e.retryMs):500*attempt;
    if(pause>4000||pause+250>25000-(now()-started))return;
    await sleep(pause);
   }
  }
 })();
 ctx.waitUntil(task);
 return Response.json({type:5,data:{flags:64}});
}
