async function generate(message,model="gemini-2.0-flash",apiKey=process.env.GEMINI_API_KEY,attachments=[]){
 if(!apiKey)throw new Error("Gemini API key is not configured.");const parts=[{text:message}];for(const file of attachments){if(file.type.startsWith("image/"))parts.push({inlineData:{mimeType:file.type,data:file.data.split(",")[1]}});}
 const r=await fetch("https://generativelanguage.googleapis.com/v1beta/models/"+encodeURIComponent(model)+":generateContent",{method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":apiKey},body:JSON.stringify({contents:[{parts}]}),signal:AbortSignal.timeout(60000)});
 const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error("Gemini request failed ("+r.status+").");return{reply:d.candidates?.[0]?.content?.parts?.map(p=>p.text||"").join("")||"",provider:"gemini",model,usage:d.usageMetadata||null};
}
async function generateStream(message,model,apiKey,attachments=[],onToken=()=>{},signal=null){
 if(!apiKey)throw new Error("Gemini API key is not configured.");const parts=[{text:message}];for(const file of attachments){if(file.type.startsWith("image/"))parts.push({inlineData:{mimeType:file.type,data:file.data.split(",")[1]}});}
 const url="https://generativelanguage.googleapis.com/v1beta/models/"+encodeURIComponent(model)+":streamGenerateContent?alt=sse";
 const response=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":apiKey},body:JSON.stringify({contents:[{parts}]}),signal:signal?AbortSignal.any([AbortSignal.timeout(90000),signal]):AbortSignal.timeout(90000)});
 if(!response.ok){await response.text().catch(()=>{});throw new Error("Gemini streaming request failed ("+response.status+").");}
 let reply="",buffer="";const reader=response.body.getReader(),decoder=new TextDecoder();while(true){const {value,done}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});const lines=buffer.split("\n");buffer=lines.pop()||"";for(const line of lines){if(!line.startsWith("data:"))continue;let data;try{data=JSON.parse(line.slice(5).trim());}catch(_){continue;}const token=(data.candidates?.[0]?.content?.parts||[]).map(p=>p.text||"").join("");if(token){reply+=token;onToken(token);}}}
 return{reply,provider:"gemini",model,usage:null};
}
module.exports={generate,generateStream};