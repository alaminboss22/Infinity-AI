const {query}=require("../database/connection");
const keyVault=require("../services/key-vault.service");
const adapters={openai:require("./openai"),gemini:require("./gemini"),claude:require("./claude"),deepseek:require("./deepseek")};
const keys={openai:"OPENAI_API_KEY",gemini:"GEMINI_API_KEY",claude:"ANTHROPIC_API_KEY",deepseek:"DEEPSEEK_API_KEY"};
async function listProviders(userId){
 const rows=await query("SELECT provider,enabled,priority,model FROM provider_configs ORDER BY priority ASC");
 const personal=userId?await query("SELECT provider FROM user_api_keys WHERE user_id=?",[userId]):[];
 const personalSet=new Set(personal.map(row=>row.provider));
 return rows.map(row=>({...row,enabled:Boolean(row.enabled),configured:personalSet.has(row.provider)||Boolean(process.env[keys[row.provider]]),keySource:personalSet.has(row.provider)?"personal":(process.env[keys[row.provider]]?"server":null)}));
}
async function resolveProvider(name,userId,modelOverride=null){
 const rows=await query("SELECT enabled,model FROM provider_configs WHERE provider=?",[name]);const row=rows[0];if(!row||!row.enabled)throw new Error("Provider is disabled in admin settings.");const adapter=adapters[name];if(!adapter)throw new Error("Unsupported provider.");const personalKey=userId?await keyVault.getDecryptedKey(userId,name):null;const apiKey=personalKey||process.env[keys[name]];if(!apiKey)throw new Error(name+" API key is not configured.");return {row:{...row,model:modelOverride||row.model},adapter,apiKey};
}
async function generate(name,message,userId,attachments=[],modelOverride=null){
 const {row,adapter,apiKey}=await resolveProvider(name,userId,modelOverride);
 return adapter.generate(message,row.model,apiKey,attachments);
}
async function generateStream(name,message,userId,attachments=[],onToken=()=>{},signal=null,modelOverride=null){const {row,adapter,apiKey}=await resolveProvider(name,userId,modelOverride);if(typeof adapter.generateStream!=="function")throw new Error("Streaming is not supported by this provider.");return adapter.generateStream(message,row.model,apiKey,attachments,onToken,signal);}
module.exports={generate,generateStream,listProviders};