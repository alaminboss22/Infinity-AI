async function generate(message,model="claude-3-5-haiku-latest",apiKey=process.env.ANTHROPIC_API_KEY,attachments=[]){
 if(!apiKey)throw new Error("Anthropic API key is not configured.");
 const content=[{type:"text",text:message}];
 for(const file of attachments){if(file.type.startsWith("image/"))content.push({type:"image",source:{type:"base64",media_type:file.type,data:file.data.split(",")[1]}});}
 const r=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"x-api-key":apiKey,"anthropic-version":"2023-06-01","content-type":"application/json"},body:JSON.stringify({model,max_tokens:2048,messages:[{role:"user",content:attachments.length?content:message}]}),signal:AbortSignal.timeout(60000)});
 const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error("Claude request failed ("+r.status+").");
 return{reply:d.content?.map(x=>x.text||"").join("")||"",provider:"claude",model,usage:d.usage||null};
}
module.exports={generate};
