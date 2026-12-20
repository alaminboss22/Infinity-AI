const {routeChat}=require("../router/auto-router");
async function chat(req,res){const message=typeof req.body?.message==="string"?req.body.message.trim():"";const model=typeof req.body?.model==="string"?req.body.model:"auto";if(!message||message.length>12000)return res.status(400).json({error:"Message must be between 1 and 12000 characters."});try{const result=await routeChat({message,model});res.json(result)}catch(error){res.status(502).json({error:error.message||"AI provider request failed"})}}
module.exports={chat};
