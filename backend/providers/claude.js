async function generate(message,model="claude-3-5-haiku-latest"){
 const key=process.env.ANTHROPIC_API_KEY;if(!key)throw new Error("Anthropic API key is not configured.");
 const r=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"x-api-key":key,"anthropic-version":"2023-06-01","content-type":"application/json"},body:JSON.stringify({model,max_tokens:2048,messages:[{role:"user",content:message}]})});
 const d=await r.json();if(!r.ok)throw new Error(d.error?.message||"Anthropic request failed");
 return {reply:d.content?.map(x=>x.text||"").join("")||"",provider:"claude"};
}
module.exports={generate};