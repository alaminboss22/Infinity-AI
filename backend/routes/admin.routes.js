const router=require("express").Router();
const {requireAuth,requireAdmin}=require("../middleware/auth.middleware");
const {query}=require("../database/connection");
const {listProviders}=require("../providers/provider-manager");
router.use(requireAuth,requireAdmin);
router.get("/overview",async(_req,res)=>{const [users]=await Promise.all([query("SELECT COUNT(*) AS totalUsers FROM users")]);res.json({totalUsers:Number(users[0].totalUsers)});});
router.get("/users",async(req,res)=>{const page=Math.max(1,Number.parseInt(req.query.page,10)||1);const limit=20;const rows=await query("SELECT id,name,email,role,status,created_at FROM users ORDER BY id DESC LIMIT ? OFFSET ?",[limit,(page-1)*limit]);res.json({users:rows,page,limit});});
router.get("/providers",async(_req,res)=>{res.json({providers:await listProviders()});});
router.put("/providers",async(req,res)=>{
 const items=req.body?.providers;if(!Array.isArray(items)||items.length>4)return res.status(400).json({error:"Invalid provider settings."});
 const allowed=new Set(["openai","gemini","claude","deepseek"]);
 for(const item of items){
  if(!allowed.has(item.provider)||typeof item.enabled!=="boolean"||!Number.isInteger(item.priority)||item.priority<1||item.priority>999||typeof item.model!=="string"||!item.model.trim()||item.model.length>100)return res.status(400).json({error:"Invalid provider configuration."});
 }
 const connection=require("../database/connection").getPool();const conn=await connection.getConnection();
 try{await conn.beginTransaction();for(const item of items)await conn.execute("UPDATE provider_configs SET enabled=?,priority=?,model=? WHERE provider=?",[item.enabled?1:0,item.priority,item.model.trim(),item.provider]);await conn.commit();}catch(error){await conn.rollback();throw error;}finally{conn.release();}
 res.json({ok:true,providers:await listProviders()});
});
module.exports=router;