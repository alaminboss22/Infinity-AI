async function generate(message,model="deepseek-chat",apiKey=process.env.DEEPSEEK_API_KEY,attachments=[]){
 if(!apiKey)throw new Error("DeepSeek API key is not configured.");if(attachments.length)throw new Error("Image attachments are not supported by this DeepSeek model. Choose OpenAI, Gemini or Claude.");
 const r=await fetch("https://api.deepseek.com/chat/completions",{method:"POST",headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json"},body:JSON.stringify({model,messages:[{role:"user",content:message}]}),signal:AbortSignal.timeout(60000)});
 const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error("DeepSeek request failed ("+r.status+").");return{reply:d.choices?.[0]?.message?.content||"",provider:"deepseek",model,usage:d.usage||null};
}
async function generateStream(message,model,apiKey,attachments=[],onToken=()=>{},signal=null){
 if(!apiKey)throw new Error("DeepSeek API key is not configured.");if(attachments.length)throw new Error("Image attachments are not supported by this DeepSeek model.");
 const response=await fetch("https://api.deepseek.com/chat/completions",{method:"POST",headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json"},body:JSON.stringify({model,messages:[{role:"user",content:message}],stream:true}),signal:signal?AbortSignal.any([AbortSignal.timeout(90000),signal]):AbortSignal.timeout(90000)});
 if(!response.ok){await response.text().catch(()=>{});throw new Error("DeepSeek streaming request failed ("+response.status+").");}
 let reply="",buffer="";const reader=response.body.getReader(),decoder=new TextDecoder();while(true){const {value,done}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});const lines=buffer.split("\n");buffer=lines.pop()||"";for(const line of lines){if(!line.startsWith("data:"))continue;const raw=line.slice(5).trim();if(raw==="[DONE]")continue;let data;try{data=JSON.parse(raw);}catch(_){continue;}const token=data.choices?.[0]?.delta?.content;if(typeof token==="string"&&token){reply+=token;onToken(token);}}}
 return{reply,provider:"deepseek",model,usage:null};
}
module.exports={generate,generateStream};