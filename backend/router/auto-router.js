const providers=require("../providers/provider-manager");
async function routeChat({message,model="auto",userId}){
 const configured=await providers.listProviders(userId);
 const order=model==="auto"?configured.filter(p=>p.enabled&&p.configured).sort((a,b)=>a.priority-b.priority).map(p=>p.provider):[model];
 if(!order.length)throw new Error("No enabled provider has an API key configured. Add a personal key or ask the admin to configure one.");
 let lastError;
 for(const name of order){try{return await providers.generate(name,message,userId)}catch(error){lastError=error;if(model!=="auto")break;}}
 throw lastError||new Error("All configured providers failed.");
}
module.exports={routeChat};