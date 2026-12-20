const router=require("express").Router();
const {requireAuth}=require("../middleware/auth.middleware");
const {query}=require("../database/connection");
router.use(requireAuth);
router.get("/",async(req,res)=>{const rows=await query("SELECT id,title,created_at,updated_at FROM conversations WHERE user_id=? ORDER BY updated_at DESC LIMIT 100",[req.user.id]);res.json({conversations:rows});});
router.get("/:id/messages",async(req,res)=>{const id=Number(req.params.id);if(!Number.isSafeInteger(id)||id<1)return res.status(400).json({error:"Invalid conversation id."});const owns=await query("SELECT id FROM conversations WHERE id=? AND user_id=?",[id,req.user.id]);if(!owns.length)return res.status(404).json({error:"Conversation not found."});const messages=await query("SELECT id,role,content,provider,created_at FROM messages WHERE conversation_id=? ORDER BY id ASC LIMIT 500",[id]);res.json({messages});});
router.delete("/:id",async(req,res)=>{const id=Number(req.params.id);if(!Number.isSafeInteger(id)||id<1)return res.status(400).json({error:"Invalid conversation id."});const result=await query("DELETE FROM conversations WHERE id=? AND user_id=?",[id,req.user.id]);if(!result.affectedRows)return res.status(404).json({error:"Conversation not found."});res.json({ok:true});});
module.exports=router;