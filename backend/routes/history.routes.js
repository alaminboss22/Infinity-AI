const router=require("express").Router();
const {requireAuth}=require("../middleware/auth.middleware");
const {query}=require("../database/connection");
router.use(requireAuth);
router.get("/",async(req,res)=>{const rows=await query("SELECT id,title,created_at,updated_at FROM conversations WHERE user_id=? ORDER BY updated_at DESC LIMIT 100",[req.user.id]);res.json({conversations:rows});});

router.get("/search",async(req,res)=>{
 const term=typeof req.query.q==="string"?req.query.q.trim():"";
 if(term.length<2)return res.status(400).json({error:"Search must contain at least 2 characters."});
 if(term.length>100)return res.status(400).json({error:"Search may contain up to 100 characters."});
 const escaped=term.replace(/[!%_]/g,ch=>"!"+ch);
 const pattern="%"+escaped+"%";
 const rows=await query("SELECT c.id,c.title,c.updated_at, (CASE WHEN c.title LIKE ? ESCAPE '!' THEN c.title ELSE (SELECT LEFT(m.content,240) FROM messages m WHERE m.conversation_id=c.id AND m.role IN ('user','assistant') AND m.content LIKE ? ESCAPE '!' ORDER BY m.id DESC LIMIT 1) END) AS match_text FROM conversations c WHERE c.user_id=? AND (c.title LIKE ? ESCAPE '!' OR EXISTS(SELECT 1 FROM messages m WHERE m.conversation_id=c.id AND m.role IN ('user','assistant') AND m.content LIKE ? ESCAPE '!')) ORDER BY c.updated_at DESC LIMIT 50",[pattern,pattern,req.user.id,pattern,pattern]);
 res.json({results:rows,query:term});
});
router.get("/:id/messages",async(req,res)=>{const id=Number(req.params.id);if(!Number.isSafeInteger(id)||id<1)return res.status(400).json({error:"Invalid conversation id."});const owns=await query("SELECT id FROM conversations WHERE id=? AND user_id=?",[id,req.user.id]);if(!owns.length)return res.status(404).json({error:"Conversation not found."});const messages=await query("SELECT id,role,content,provider,created_at FROM messages WHERE conversation_id=? ORDER BY id ASC LIMIT 500",[id]);res.json({messages});});
router.delete("/:id",async(req,res)=>{const id=Number(req.params.id);if(!Number.isSafeInteger(id)||id<1)return res.status(400).json({error:"Invalid conversation id."});const result=await query("DELETE FROM conversations WHERE id=? AND user_id=?",[id,req.user.id]);if(!result.affectedRows)return res.status(404).json({error:"Conversation not found."});res.json({ok:true});});
module.exports=router;