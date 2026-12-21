const express=require("express");
const helmet=require("helmet");
const cors=require("cors");
const rateLimit=require("express-rate-limit");
const path=require("path");
const fs=require("fs");
const {query}=require("./database/connection");
const {requireAuth}=require("./middleware/auth.middleware");
const {protectAdminPage}=require("./middleware/admin-page.middleware");
const authRoutes=require("./routes/auth.routes");
const siteSettingsRoutes=require("./routes/site-settings.routes");
const chatRoutes=require("./routes/chat.routes");
const adminRoutes=require("./routes/admin.routes");
const mcpRoutes=require("./routes/mcp.routes");
const mcpUserRoutes=require("./routes/mcp-user.routes");
const historyRoutes=require("./routes/history.routes");
const shareRoutes=require("./routes/share.routes");
const notificationRoutes=require("./routes/notification.routes");
const usageRoutes=require("./routes/usage.routes");
const keyVaultRoutes=require("./routes/key-vault.routes");
const imageRoutes=require("./routes/image.routes");
const documentRoutes=require("./routes/document.routes");
const {startKnowledgeIndexWorker}=require("./services/knowledge-index.service");
const app=express();
startKnowledgeIndexWorker();
const allowedOrigin=process.env.FRONTEND_ORIGIN||process.env.FRONTEND_URL;
app.use(cors({origin:allowedOrigin?allowedOrigin.split(",").map(x=>x.trim()):false,credentials:true}));
app.use(helmet({
 contentSecurityPolicy:{
  directives:{
   defaultSrc:["'self'"],
   baseUri:["'self'"],
   formAction:["'self'"],
   frameAncestors:["'none'"],
   objectSrc:["'none'"],
   scriptSrc:["'self'"],
   scriptSrcAttr:["'none'"],
   styleSrc:["'self'","'unsafe-inline'","https:"],
   imgSrc:["'self'","data:","blob:","https:"],
   fontSrc:["'self'","data:","https:"],
   connectSrc:["'self'"]
  }
 }
}));
app.use(express.json({limit:"12mb"}));
app.use(rateLimit({windowMs:60_000,limit:30,standardHeaders:true,legacyHeaders:false}));
app.use("/api/auth",authRoutes);
app.use("/api/site-settings",siteSettingsRoutes);
const modelRoutes=require("./routes/model.routes");
const promptRoutes=require("./routes/prompt.routes");
const personaRoutes=require("./routes/persona.routes");
const knowledgeRoutes=require("./routes/knowledge.routes");
const knowledgeShareRoutes=require("./routes/knowledge-share.routes");
app.use("/api/prompts",requireAuth,promptRoutes);
app.use("/api/personas",requireAuth,personaRoutes);
app.use("/api/knowledge-shares",knowledgeShareRoutes);
app.use("/api/knowledge",requireAuth,knowledgeRoutes);
app.use("/api/models",requireAuth,modelRoutes);
app.use("/api/chat",requireAuth,chatRoutes);
app.use("/api/admin",adminRoutes);
app.use("/api/admin/mcp",mcpRoutes);
app.use("/api/mcp",requireAuth,mcpUserRoutes);
app.use("/api/history",historyRoutes);
app.use("/api/shares",shareRoutes);
app.use("/api/notifications",notificationRoutes);
app.use("/api/usage",usageRoutes);
app.use("/api/keys",keyVaultRoutes);
app.use("/api/images",requireAuth,imageRoutes);
app.use("/api/documents",requireAuth,documentRoutes);
app.get("/api/health",(_req,res)=>res.json({ok:true,service:"infinity-ai"}));
app.use("/admin",protectAdminPage,express.static(path.join(__dirname,"../frontend/admin")));
app.get("/",async(_req,res,next)=>{
 try{
  const rows=await query("SELECT site_title AS siteTitle,site_description AS siteDescription,social_image_url AS socialImageUrl FROM site_settings WHERE id=1");
  const s=rows[0]||{};
  const esc=value=>String(value||"").replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
  const base=process.env.FRONTEND_URL||"https://infinity-ai-on4d.onrender.com";
  const absolute=value=>new URL(value||"/assets/social-preview.svg",base).href;
  let html=fs.readFileSync(path.join(__dirname,"../frontend/index.html"),"utf8");
  const values={"__SITE_TITLE__":esc(s.siteTitle||"Infinity AI"),"__SITE_DESCRIPTION__":esc(s.siteDescription||"Your intelligent AI workspace."),"__SITE_URL__":esc(base+"/"),"__SOCIAL_IMAGE__":esc(absolute(s.socialImageUrl))};
  for(const [key,value] of Object.entries(values))html=html.split(key).join(value);
  res.set("Cache-Control","public, max-age=300");res.type("html").send(html);
 }catch(error){next(error);}
});

app.use(express.static(path.join(__dirname,"../frontend")));
app.use((err,_req,res,_next)=>{console.error(err);res.status(500).json({error:"Internal server error"});});
module.exports=app;