async function generate(message,model="gpt-4o-mini",apiKey=process.env.OPENAI_API_KEY,attachments=[]){
 if(!apiKey)throw new Error("OpenAI API key is not configured.");
 const content=[{type:"text",text:message}];for(const file of attachments){if(file.type.startsWith("image/"))content.push({type:"image_url",image_url:{url:file.data,detail:"auto"}});}
 const r=await fetch("https://api.openai.com/v1/chat/completions",{method:"POST",headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json"},body:JSON.stringify({model,messages:[{role:"user",content:attachments.length?content:message}]}),signal:AbortSignal.timeout(60000)});
 const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error("OpenAI request failed ("+r.status+").");return{reply:d.choices?.[0]?.message?.content||"",provider:"openai",model,usage:d.usage||null};
}
async function generateStream(message,model,apiKey,attachments=[],onToken=()=>{},signal=null){
 if(!apiKey)throw new Error("OpenAI API key is not configured.");const content=[{type:"text",text:message}];for(const file of attachments){if(file.type.startsWith("image/"))content.push({type:"image_url",image_url:{url:file.data,detail:"auto"}});}
 const response=await fetch("https://api.openai.com/v1/chat/completions",{method:"POST",headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json"},body:JSON.stringify({model,messages:[{role:"user",content:attachments.length?content:message}],stream:true}),signal:signal?AbortSignal.any([AbortSignal.timeout(90000),signal]):AbortSignal.timeout(90000)});
 if(!response.ok){await response.text().catch(()=>{});throw new Error("OpenAI streaming request failed ("+response.status+").");}
 let reply="",buffer="";const reader=response.body.getReader(),decoder=new TextDecoder();while(true){const {value,done}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});const lines=buffer.split("\n");buffer=lines.pop()||"";for(const line of lines){if(!line.startsWith("data:"))continue;const raw=line.slice(5).trim();if(raw==="[DONE]")continue;let data;try{data=JSON.parse(raw);}catch(_){continue;}const token=data.choices?.[0]?.delta?.content;if(typeof token==="string"&&token){reply+=token;onToken(token);}}}
 return{reply,provider:"openai",model,usage:null};
}
module.exports={generate,generateStream};