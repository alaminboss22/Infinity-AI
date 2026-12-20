async function generate(message,model="gpt-4o-mini",apiKey=process.env.OPENAI_API_KEY,attachments=[]){
 if(!apiKey)throw new Error("OpenAI API key is not configured.");
 const content=[{type:"text",text:message}];
 for(const file of attachments){if(file.type.startsWith("image/"))content.push({type:"image_url",image_url:{url:file.data,detail:"auto"}});}
 const r=await fetch("https://api.openai.com/v1/chat/completions",{method:"POST",headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json"},body:JSON.stringify({model,messages:[{role:"user",content:attachments.length?content:message}] }),signal:AbortSignal.timeout(60000)});
 const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error("OpenAI request failed ("+r.status+").");
 return{reply:d.choices?.[0]?.message?.content||"",provider:"openai",model,usage:d.usage||null};
}
module.exports={generate};
