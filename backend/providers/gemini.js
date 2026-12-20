async function generate(message,model="gemini-2.0-flash",apiKey=process.env.GEMINI_API_KEY,attachments=[]){
 if(!apiKey)throw new Error("Gemini API key is not configured.");
 const parts=[{text:message}];
 for(const file of attachments){if(file.type.startsWith("image/"))parts.push({inlineData:{mimeType:file.type,data:file.data.split(",")[1]}});}
 const r=await fetch("https://generativelanguage.googleapis.com/v1beta/models/"+encodeURIComponent(model)+":generateContent",{method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":apiKey},body:JSON.stringify({contents:[{parts}]}),signal:AbortSignal.timeout(60000)});
 const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error("Gemini request failed ("+r.status+").");
 return{reply:d.candidates?.[0]?.content?.parts?.map(p=>p.text||"").join("")||"",provider:"gemini",model,usage:d.usageMetadata||null};
}
module.exports={generate};
