const providers=require("../providers/provider-manager");
async function routeChat({message,model="auto",modelId=null,userId,attachments=[],onToken=null,signal=null}){
 const configured=await providers.listProviders(userId);
 const order=model==="auto"?configured.filter(p=>p.enabled&&p.configured).sort((a,b)=>a.priority-b.priority).map(p=>p.provider):[model];
 if(attachments.length)order.splice(0,order.length,...order.filter(name=>name!=="deepseek"));
 if(!order.length)throw new Error("No enabled provider has an API key configured. Add a personal key or ask the admin to configure one.");
 let lastError,streamed=false;
 const emit=typeof onToken==="function"?(token)=>{streamed=true;onToken(token);}:null;
 for(const name of order){try{if(emit)return await providers.generateStream(name,message,userId,attachments,emit,signal,modelId);return await providers.generate(name,message,userId,attachments,modelId)}catch(error){lastError=error;if(model!=="auto"||streamed)break;}}
 throw lastError||new Error("All configured providers failed.");
}
module.exports={routeChat};