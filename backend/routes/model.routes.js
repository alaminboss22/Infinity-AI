const router=require("express").Router();
const {query}=require("../database/connection");
router.get("/",async(_req,res)=>{const models=await query("SELECT m.id,m.provider,m.model_id,m.display_name,m.description FROM model_catalog m JOIN provider_configs p ON p.provider=m.provider WHERE m.enabled=1 AND p.enabled=1 ORDER BY p.priority,m.display_name");res.json({models:models.map(m=>({...m,value:"catalog:"+m.id}))});});
module.exports=router;
