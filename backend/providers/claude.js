async function generate(message,model="claude-3-5-haiku-latest",apiKey=process.env.ANTHROPIC_API_KEY){
 if(!apiKey)throw new Error("Anthropic API key is not configured.");
 const r=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"x-api-key":apiKey,"anthropic-version":"2023-06-01","content-type":"application/json"},body:JSON.stringify({model,max_tokens:2048,messages:[{role:"user",content:message}]}),signal:AbortSignal.timeout(45000)});
 const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error("Claude request failed ("+r.status+").");
 return {reply:d.content?.map(x=>x.text||"").join("")||"",provider:"claude",model,usage:d.usage||null};
}
module.exports={generate};