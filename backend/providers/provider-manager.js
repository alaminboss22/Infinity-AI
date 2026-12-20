const {query}=require("../database/connection");
const adapters={openai:require("./openai"),gemini:require("./gemini"),claude:require("./claude"),deepseek:require("./deepseek")};
const keys={openai:"OPENAI_API_KEY",gemini:"GEMINI_API_KEY",claude:"ANTHROPIC_API_KEY",deepseek:"DEEPSEEK_API_KEY"};
async function listProviders(){
 const rows=await query("SELECT provider,enabled,priority,model FROM provider_configs ORDER BY priority ASC");
 return rows.map(row=>({...row,enabled:Boolean(row.enabled),configured:Boolean(process.env[keys[row.provider]])}));
}
async function generate(name,message){
 const rows=await query("SELECT enabled,model FROM provider_configs WHERE provider=?",[name]);
 const row=rows[0];if(!row||!row.enabled)throw new Error("Provider is disabled in admin settings.");
 if(!process.env[keys[name]])throw new Error(name+" API key is not configured on the server.");
 const adapter=adapters[name];if(!adapter)throw new Error("Unsupported provider.");
 return adapter.generate(message,row.model);
}
module.exports={generate,listProviders};