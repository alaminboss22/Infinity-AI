const router=require("express").Router();
const {requireAuth,requireAdmin}=require("../middleware/auth.middleware");
const {query,getPool}=require("../database/connection");
const {listProviders}=require("../providers/provider-manager");
router.use(requireAuth,requireAdmin);
router.get("/overview",async(_req,res)=>{const [users,usage]=await Promise.all([query("SELECT COUNT(*) AS totalUsers FROM users"),query("SELECT COUNT(*) AS totalRequests FROM usage_logs")]);res.json({totalUsers:Number(users[0].totalUsers),totalRequests:Number(usage[0].totalRequests)});});
router.get("/users",async(req,res)=>{const page=Math.max(1,Number.parseInt(req.query.page,10)||1);const limit=20;const rows=await query("SELECT id,name,email,role,status,plan_code,created_at FROM users ORDER BY id DESC LIMIT ? OFFSET ?",[limit,(page-1)*limit]);res.json({users:rows,page,limit});});
router.patch("/users/:id/status",async(req,res)=>{const id=Number(req.params.id);const status=req.body?.status;if(!Number.isSafeInteger(id)||id<1||!["active","suspended"].includes(status))return res.status(400).json({error:"Invalid user or status."});if(id===Number(req.user.id))return res.status(400).json({error:"You cannot change your own account status."});const target=await query("SELECT id,role,status FROM users WHERE id=? LIMIT 1",[id]);if(!target.length)return res.status(404).json({error:"User not found."});if(target[0].status==="deleted")return res.status(409).json({error:"Deleted accounts cannot be reactivated from this screen."});if(target[0].role==="admin")return res.status(403).json({error:"Admin accounts cannot be suspended from this screen."});await query("UPDATE users SET status=? WHERE id=?",[status,id]);await query("INSERT INTO admin_audit_logs(admin_user_id,target_user_id,action,details_json) VALUES(?,?,?,?)",[req.user.id,id,"user_status_changed",JSON.stringify({status})]);res.json({ok:true,status});});
router.get("/audit-logs",async(_req,res)=>{const rows=await query("SELECT a.id,a.action,a.details_json,a.created_at,u.email AS admin_email,t.email AS target_email FROM admin_audit_logs a JOIN users u ON u.id=a.admin_user_id LEFT JOIN users t ON t.id=a.target_user_id ORDER BY a.id DESC LIMIT 100");res.json({logs:rows});});
router.get("/providers",async(_req,res)=>{res.json({providers:await listProviders()});});
router.put("/providers",async(req,res)=>{
 const items=req.body?.providers;if(!Array.isArray(items)||items.length>4)return res.status(400).json({error:"Invalid provider settings."});
 const allowed=new Set(["openai","gemini","claude","deepseek"]);
 for(const item of items){if(!allowed.has(item.provider)||typeof item.enabled!=="boolean"||!Number.isInteger(item.priority)||item.priority<1||item.priority>999||typeof item.model!=="string"||!item.model.trim()||item.model.length>100)return res.status(400).json({error:"Invalid provider configuration."});}
 const conn=await getPool().getConnection();try{await conn.beginTransaction();for(const item of items)await conn.execute("UPDATE provider_configs SET enabled=?,priority=?,model=? WHERE provider=?",[item.enabled?1:0,item.priority,item.model.trim(),item.provider]);await conn.commit();}catch(error){await conn.rollback();throw error;}finally{conn.release();}
 res.json({ok:true,providers:await listProviders()});
});

router.patch("/users/:id/role",async(req,res)=>{const id=Number(req.params.id),role=req.body?.role;if(!Number.isSafeInteger(id)||id<1||!["user","admin"].includes(role))return res.status(400).json({error:"Invalid user or role."});if(id===Number(req.user.id))return res.status(400).json({error:"You cannot change your own role."});const conn=await getPool().getConnection();try{await conn.beginTransaction();const [target]=await conn.execute("SELECT id,role,status FROM users WHERE id=? FOR UPDATE",[id]);if(!target.length){await conn.rollback();return res.status(404).json({error:"User not found."});}if(target[0].status==="deleted"){await conn.rollback();return res.status(409).json({error:"Deleted accounts cannot be assigned roles."});}if(target[0].role==="admin"&&role==="user"){const [admins]=await conn.execute("SELECT id FROM users WHERE role='admin' AND status='active' FOR UPDATE");if(admins.length<=1){await conn.rollback();return res.status(400).json({error:"The last active administrator cannot be demoted."});}}await conn.execute("UPDATE users SET role=? WHERE id=?",[role,id]);await conn.execute("INSERT INTO admin_audit_logs(admin_user_id,target_user_id,action,details_json) VALUES(?,?,?,?)",[req.user.id,id,"user_role_changed",JSON.stringify({role})]);await conn.commit();res.json({ok:true,role});}catch(error){await conn.rollback();throw error;}finally{conn.release();}});
router.get("/users/:id/mcp-permissions",async(req,res)=>{const id=Number(req.params.id);if(!Number.isSafeInteger(id)||id<1)return res.status(400).json({error:"Invalid user."});const users=await query("SELECT id,status FROM users WHERE id=?",[id]);if(!users.length)return res.status(404).json({error:"User not found."});if(users[0].status==="deleted")return res.status(409).json({error:"Deleted accounts cannot receive MCP permissions."});const servers=await query("SELECT id,name,enabled,tools_json FROM mcp_servers ORDER BY name");const grants=await query("SELECT server_id,tool_name,allowed FROM user_mcp_permissions WHERE user_id=?",[id]);const grantMap=new Map(grants.map(g=>[String(g.server_id)+":"+g.tool_name,Boolean(g.allowed)]));const items=[];for(const s of servers){let tools=[];try{tools=JSON.parse(s.tools_json||"[]");}catch{}for(const t of tools){items.push({serverId:s.id,serverName:s.name,serverEnabled:Boolean(s.enabled),toolName:t.name,description:t.description||"",readOnly:t.annotations?.readOnlyHint===true,destructive:t.annotations?.destructiveHint===true,openWorld:t.annotations?.openWorldHint===true,allowed:grantMap.get(String(s.id)+":"+t.name)===true});}}res.json({permissions:items});});
router.put("/users/:id/mcp-permissions",async(req,res)=>{const id=Number(req.params.id),serverId=Number(req.body?.serverId),toolName=String(req.body?.toolName||""),allowed=req.body?.allowed;if(!Number.isSafeInteger(id)||id<1||!Number.isSafeInteger(serverId)||serverId<1||!toolName||typeof allowed!=="boolean")return res.status(400).json({error:"Invalid permission request."});const user=await query("SELECT id FROM users WHERE id=?",[id]);if(!user.length)return res.status(404).json({error:"User not found."});const rows=await query("SELECT tools_json FROM mcp_servers WHERE id=?",[serverId]);if(!rows.length)return res.status(404).json({error:"MCP server not found."});let tools=[];try{tools=JSON.parse(rows[0].tools_json||"[]");}catch{}const tool=tools.find(t=>t.name===toolName);if(!tool)return res.status(404).json({error:"Tool not found. Discover tools first."});if(allowed&&(tool.annotations?.readOnlyHint!==true||tool.annotations?.destructiveHint===true||tool.annotations?.openWorldHint===true))return res.status(400).json({error:"Only tools explicitly marked read-only and non-destructive can be granted."});await query("INSERT INTO user_mcp_permissions(user_id,server_id,tool_name,allowed) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE allowed=VALUES(allowed),updated_at=CURRENT_TIMESTAMP",[id,serverId,toolName,allowed?1:0]);await query("INSERT INTO admin_audit_logs(admin_user_id,target_user_id,action,details_json) VALUES(?,?,?,?)",[req.user.id,id,"mcp_permission_changed",JSON.stringify({serverId,toolName,allowed})]);res.json({ok:true,allowed});});
router.get("/usage-logs",async(_req,res)=>{const rows=await query("SELECT l.id,u.email,l.provider,l.model,l.status,l.input_chars,l.output_chars,l.input_tokens,l.output_tokens,l.duration_ms,l.created_at FROM usage_logs l JOIN users u ON u.id=l.user_id ORDER BY l.id DESC LIMIT 100");res.json({logs:rows});});

router.get("/analytics",async(_req,res)=>{
 const [daily,providers,totals]=await Promise.all([
  query("SELECT DATE(created_at) AS day,COUNT(*) AS requests,SUM(status='success') AS successful,SUM(status='failed') AS failed FROM usage_logs WHERE created_at>=CURRENT_DATE-INTERVAL 13 DAY GROUP BY DATE(created_at) ORDER BY day"),
  query("SELECT COALESCE(provider,'unknown') AS provider,COUNT(*) AS requests,SUM(input_tokens) AS inputTokens,SUM(output_tokens) AS outputTokens,AVG(duration_ms) AS avgDurationMs FROM usage_logs WHERE created_at>=CURRENT_DATE-INTERVAL 29 DAY GROUP BY provider ORDER BY requests DESC"),
  query("SELECT COUNT(*) AS requests,SUM(status='success') AS successful,SUM(status='failed') AS failed,SUM(input_tokens) AS inputTokens,SUM(output_tokens) AS outputTokens FROM usage_logs")
 ]);
 res.json({daily,providers,totals:totals[0]});
});
router.get("/provider-health",async(_req,res)=>{
 const providers=await listProviders();
 res.json({checkedAt:new Date().toISOString(),note:"Configuration readiness only; this endpoint does not send billable test prompts to providers.",providers:providers.map(p=>({provider:p.provider,enabled:p.enabled,configured:p.configured,keySource:p.keySource,status:!p.enabled?"disabled":p.configured?"configured":"missing_key"}))});
});

router.get("/plans",async(_req,res)=>{const plans=await query("SELECT code,name,monthly_request_limit,max_message_chars,enabled FROM subscription_plans ORDER BY FIELD(code,'free','plus','pro'),name");res.json({plans});});
router.put("/plans/:code",async(req,res)=>{
 const code=String(req.params.code||"").toLowerCase(),name=String(req.body?.name||"").trim(),monthly=Number(req.body?.monthlyRequestLimit),maxChars=Number(req.body?.maxMessageChars),enabled=req.body?.enabled;
 if(!["free","plus","pro"].includes(code)||!name||name.length>60||!Number.isInteger(monthly)||monthly<0||monthly>10000000||!Number.isInteger(maxChars)||maxChars<100||maxChars>12000||typeof enabled!=="boolean")return res.status(400).json({error:"Invalid plan settings."});
 await query("UPDATE subscription_plans SET name=?,monthly_request_limit=?,max_message_chars=?,enabled=? WHERE code=?",[name,monthly,maxChars,enabled?1:0,code]);
 await query("INSERT INTO admin_audit_logs(admin_user_id,action,details_json) VALUES(?,?,?)",[req.user.id,"subscription_plan_updated",JSON.stringify({code,name,monthlyRequestLimit:monthly,maxMessageChars:maxChars,enabled})]);
 const rows=await query("SELECT code,name,monthly_request_limit,max_message_chars,enabled FROM subscription_plans WHERE code=?",[code]);res.json({plan:rows[0]});
});
router.patch("/users/:id/plan",async(req,res)=>{
 const id=Number(req.params.id),code=String(req.body?.planCode||"").toLowerCase();
 if(!Number.isSafeInteger(id)||id<1||!["free","plus","pro"].includes(code))return res.status(400).json({error:"Invalid user or plan."});
 const users=await query("SELECT id,status FROM users WHERE id=?",[id]);if(!users.length)return res.status(404).json({error:"User not found."});if(users[0].status==="deleted")return res.status(409).json({error:"Deleted accounts cannot be assigned a plan."});
 const plans=await query("SELECT code FROM subscription_plans WHERE code=? AND enabled=1",[code]);if(!plans.length)return res.status(400).json({error:"Plan is disabled or unavailable."});
 await query("UPDATE users SET plan_code=? WHERE id=?",[code,id]);
 await query("INSERT INTO admin_audit_logs(admin_user_id,target_user_id,action,details_json) VALUES(?,?,?,?)",[req.user.id,id,"user_plan_changed",JSON.stringify({planCode:code})]);
 res.json({ok:true,planCode:code});
});
module.exports=router;
router.post("/announcements",async(req,res)=>{
 const title=typeof req.body?.title==="string"?req.body.title.trim():"";
 const body=typeof req.body?.body==="string"?req.body.body.trim():"";
 if(!title||title.length>120||!body||body.length>500)return res.status(400).json({error:"Title (1–120) and message (1–500 characters) are required."});
 const type=["info","success","warning"].includes(req.body?.type)?req.body.type:"info";
 const conn=await getPool().getConnection();let inserted=0;
 try{
  await conn.beginTransaction();
  const [users]=await conn.execute("SELECT id FROM users WHERE status='active' AND role='user'");
  for(const user of users){await conn.execute("INSERT INTO notifications(user_id,title,body,type) VALUES(?,?,?,?)",[user.id,title,body,type]);inserted++;}
  await conn.execute("INSERT INTO admin_audit_logs(admin_user_id,action,details_json) VALUES(?,?,?)",[req.user.id,"announcement_sent",JSON.stringify({title,type,recipientCount:inserted})]);
  await conn.commit();
 }catch(error){await conn.rollback();throw error;}finally{conn.release();}
 res.status(201).json({ok:true,recipientCount:inserted});
});

router.get("/models",async(_req,res)=>{const models=await query("SELECT id,provider,model_id,display_name,description,enabled FROM model_catalog ORDER BY provider,display_name");res.json({models});});
router.post("/models",async(req,res)=>{const provider=String(req.body?.provider||""),modelId=String(req.body?.modelId||"").trim(),displayName=String(req.body?.displayName||"").trim(),description=String(req.body?.description||"").trim();if(!["openai","gemini","claude","deepseek"].includes(provider)||!modelId||modelId.length>120||!displayName||displayName.length>100||description.length>500)return res.status(400).json({error:"Enter a supported provider, model ID, display name and description under 500 characters."});try{const result=await query("INSERT INTO model_catalog(provider,model_id,display_name,description,enabled) VALUES(?,?,?,?,1)",[provider,modelId,displayName,description]);await query("INSERT INTO admin_audit_logs(admin_user_id,action,details_json) VALUES(?,?,?)",[req.user.id,"model_catalog_created",JSON.stringify({provider,modelId})]);res.status(201).json({ok:true,id:result.insertId});}catch(error){if(error.code==="ER_DUP_ENTRY")return res.status(409).json({error:"This provider model ID already exists."});throw error;}});
router.patch("/models/:id",async(req,res)=>{const id=Number(req.params.id),enabled=req.body?.enabled;if(!Number.isSafeInteger(id)||id<1||typeof enabled!=="boolean")return res.status(400).json({error:"Invalid model update."});const result=await query("UPDATE model_catalog SET enabled=? WHERE id=?",[enabled?1:0,id]);if(!result.affectedRows)return res.status(404).json({error:"Model not found."});await query("INSERT INTO admin_audit_logs(admin_user_id,action,details_json) VALUES(?,?,?)",[req.user.id,"model_catalog_status_changed",JSON.stringify({id,enabled})]);res.json({ok:true,enabled});});

router.get("/site-settings",async(_req,res)=>{
 const rows=await query("SELECT site_title AS siteTitle,site_description AS siteDescription,favicon_url AS faviconUrl,social_image_url AS socialImageUrl FROM site_settings WHERE id=1");
 res.json({settings:rows[0]||{siteTitle:"Infinity AI",siteDescription:"Your intelligent AI workspace.",faviconUrl:"/assets/favicon.ico",socialImageUrl:"/assets/social-preview.svg"}});
});
router.put("/site-settings",async(req,res)=>{
 const siteTitle=typeof req.body?.siteTitle==="string"?req.body.siteTitle.trim():"";
 const siteDescription=typeof req.body?.siteDescription==="string"?req.body.siteDescription.trim():"";
 const faviconUrl=typeof req.body?.faviconUrl==="string"?req.body.faviconUrl.trim():"";
 const socialImageUrl=typeof req.body?.socialImageUrl==="string"?req.body.socialImageUrl.trim():"";
 const safeFavicon=(faviconUrl.startsWith("/")&&!faviconUrl.startsWith("//"))||/^https:\/\//i.test(faviconUrl);
 const safeSocialImage=(socialImageUrl.startsWith("/")&&!socialImageUrl.startsWith("//"))||/^https:\/\//i.test(socialImageUrl);
 if(!siteTitle||siteTitle.length>100||siteDescription.length>300||!safeFavicon||faviconUrl.length>500||!safeSocialImage||socialImageUrl.length>500){
  return res.status(400).json({error:"Enter a title (1–100), description (up to 300) and a valid HTTPS or site-relative favicon URL."});
 }
 await query("INSERT INTO site_settings(id,site_title,site_description,favicon_url,social_image_url) VALUES(1,?,?,?,?) ON DUPLICATE KEY UPDATE site_title=VALUES(site_title),site_description=VALUES(site_description),favicon_url=VALUES(favicon_url),social_image_url=VALUES(social_image_url)",[siteTitle,siteDescription,faviconUrl,socialImageUrl]);
 await query("INSERT INTO admin_audit_logs(admin_user_id,action,details_json) VALUES(?,?,?)",[req.user.id,"site_branding_updated",JSON.stringify({siteTitle,siteDescription,faviconUrl,socialImageUrl})]);
 res.json({ok:true,settings:{siteTitle,siteDescription,faviconUrl,socialImageUrl}});
});
