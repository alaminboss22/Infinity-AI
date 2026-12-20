const router=require("express").Router();
const {query}=require("../database/connection");
const {listProviders}=require("../providers/provider-manager");
router.get("/",async(req,res)=>{const providers=await listProviders(req.user.id);const ready=new Set(providers.filter(p=>p.enabled&&p.configured).map(p=>p.provider));const models=await query("SELECT m.id,m.provider,m.model_id,m.display_name,m.description FROM model_catalog m JOIN provider_configs p ON p.provider=m.provider WHERE m.enabled=1 AND p.enabled=1 ORDER BY p.priority,m.display_name");res.json({models:models.filter(m=>ready.has(m.provider)).map(m=>({...m,value:"catalog:"+m.id}))});});
module.exports=router;
