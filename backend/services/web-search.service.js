const recentSearches=new Map();
async function searchWeb(query,userId){
 const now=Date.now();
 const recent=(recentSearches.get(String(userId))||[]).filter(time=>now-time<10*60*1000);
 if(recent.length>=5)throw new Error("Web Search limit reached: up to 5 searches every 10 minutes.");
 recent.push(now);recentSearches.set(String(userId),recent);
 if(recentSearches.size>10000){for(const [id,times] of recentSearches){if(!times.length||now-times[times.length-1]>10*60*1000)recentSearches.delete(id);}}
 const apiKey=process.env.TAVILY_API_KEY;
 if(!apiKey)throw new Error("Web Search is not configured. Ask the administrator to add TAVILY_API_KEY.");
 const response=await fetch("https://api.tavily.com/search",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({api_key:apiKey,query:String(query||"").slice(0,1000),topic:"general",search_depth:"basic",max_results:5,include_answer:false,include_raw_content:false}),signal:AbortSignal.timeout(20000)});
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error("Web search provider is temporarily unavailable ("+response.status+").");
 const results=(Array.isArray(data.results)?data.results:[]).slice(0,5).map(item=>{
  let url="";
  try{const parsed=new URL(item.url);if(parsed.protocol==="https:")url=parsed.href;}catch(_){}
  if(!url)return null;
  return {title:String(item.title||"Source").slice(0,240),url,content:String(item.content||"").slice(0,1800),score:Number(item.score)||0};
 }).filter(Boolean);
 return results;
}
module.exports={searchWeb};
