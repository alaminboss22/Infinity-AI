const router=require("express").Router();
const crypto=require("crypto");
const {query}=require("../database/connection");
router.get("/:token",async(req,res)=>{const token=typeof req.params.token==="string"?req.params.token:"";if(!/^[A-Za-z0-9_-]{40,60}$/.test(token))return res.status(404).json({error:"Share link is invalid or unavailable."});const hash=crypto.createHash("sha256").update(token).digest("hex");const rows=await query("SELECT d.title,d.content,d.category,s.expires_at FROM knowledge_document_shares s JOIN knowledge_documents d ON d.id=s.document_id AND d.user_id=s.user_id WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>CURRENT_TIMESTAMP LIMIT 1",[hash]);if(!rows.length)return res.status(404).json({error:"Share link is invalid, expired or revoked."});res.set("Cache-Control","no-store");res.json({document:rows[0],readOnly:true});});
module.exports=router;
