const router=require("express").Router();
const {requireAuth,requireAdmin}=require("../middleware/auth.middleware");
const {query,getPool}=require("../database/connection");
const {listProviders}=require("../providers/provider-manager");
router.use(requireAuth,requireAdmin);
router.get("/overview",async(_req,res)=>{const [users,usage]=await Promise.all([query("SELECT COUNT(*) AS totalUsers FROM users"),query("SELECT COUNT(*) AS totalRequests FROM usage_logs")]);res.json({totalUsers:Number(users[0].totalUsers),totalRequests:Number(usage[0].totalRequests)});});
router.get("/users",async(req,res)=>{const page=Math.max(1,Number.parseInt(req.query.page,10)||1);const limit=20;const rows=await query("SELECT id,name,email,role,status,created_at FROM users ORDER BY id DESC LIMIT ? OFFSET ?",[limit,(page-1)*limit]);res.json({users:rows,page,limit});});
router.patch("/users/:id/status",async(req,res)=>{const id=Number(req.params.id);const status=req.body?.status;if(!Number.isSafeInteger(id)||id<1||!["active","suspended"].includes(status))return res.status(400).json({error:"Invalid user or status."});if(id===Number(req.user.id))return res.status(400).json({error:"You cannot change your own account status."});const target=await query("SELECT id,role FROM users WHERE id=? LIMIT 1",[id]);if(!target.length)return res.status(404).json({error:"User not found."});if(target[0].role==="admin")return res.status(403).json({error:"Admin accounts cannot be suspended from this screen."});await query("UPDATE users SET status=? WHERE id=?",[status,id]);await query("INSERT INTO admin_audit_logs(admin_user_id,target_user_id,action,details_json) VALUES(?,?,?,?)",[req.user.id,id,"user_status_changed",JSON.stringify({status})]);res.json({ok:true,status});});
router.get("/audit-logs",async(_req,res)=>{const rows=await query("SELECT a.id,a.action,a.details_json,a.created_at,u.email AS admin_email,t.email AS target_email FROM admin_audit_logs a JOIN users u ON u.id=a.admin_user_id LEFT JOIN users t ON t.id=a.target_user_id ORDER BY a.id DESC LIMIT 100");res.json({logs:rows});});
router.get("/providers",async(_req,res)=>{res.json({providers:await listProviders()});});
router.put("/providers",async(req,res)=>{
 const items=req.body?.providers;if(!Array.isArray(items)||items.length>4)return res.status(400).json({error:"Invalid provider settings."});
 const allowed=new Set(["openai","gemini","claude","deepseek"]);
 for(const item of items){if(!allowed.has(item.provider)||typeof item.enabled!=="boolean"||!Number.isInteger(item.priority)||item.priority<1||item.priority>999||typeof item.model!=="string"||!item.model.trim()||item.model.length>100)return res.status(400).json({error:"Invalid provider configuration."});}
 const conn=await getPool().getConnection();try{await conn.beginTransaction();for(const item of items)await conn.execute("UPDATE provider_configs SET enabled=?,priority=?,model=? WHERE provider=?",[item.enabled?1:0,item.priority,item.model.trim(),item.provider]);await conn.commit();}catch(error){await conn.rollback();throw error;}finally{conn.release();}
 res.json({ok:true,providers:await listProviders()});
});
module.exports=router;