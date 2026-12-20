const providers=require("../providers/provider-manager");
async function routeChat({message,model="auto"}){
 const configured=await providers.listProviders();
 const order=model==="auto"?configured.filter(p=>p.enabled&&p.configured).sort((a,b)=>a.priority-b.priority).map(p=>p.provider):[model];
 if(!order.length)throw new Error("No enabled provider has an API key configured. Ask the admin to configure one.");
 let lastError;
 for(const name of order){try{return await providers.generate(name,message)}catch(error){lastError=error;if(model!=="auto")break;}}
 throw lastError||new Error("All configured providers failed.");
}
module.exports={routeChat};