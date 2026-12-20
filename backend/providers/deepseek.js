async function generate(message,model="deepseek-chat",apiKey=process.env.DEEPSEEK_API_KEY,attachments=[]){
 if(!apiKey)throw new Error("DeepSeek API key is not configured.");
 if(attachments.length)throw new Error("Image attachments are not supported by this DeepSeek model. Choose OpenAI, Gemini or Claude.");
 const r=await fetch("https://api.deepseek.com/chat/completions",{method:"POST",headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json"},body:JSON.stringify({model,messages:[{role:"user",content:message}]}),signal:AbortSignal.timeout(60000)});
 const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error("DeepSeek request failed ("+r.status+").");
 return{reply:d.choices?.[0]?.message?.content||"",provider:"deepseek",model,usage:d.usage||null};
}
module.exports={generate};
