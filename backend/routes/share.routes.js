const router=require("express").Router();
const crypto=require("crypto");
const {query}=require("../database/connection");
const {requireAuth}=require("../middleware/auth.middleware");

function tokenHash(token){return crypto.createHash("sha256").update(token).digest("hex");}
function validToken(token){return typeof token==="string"&&/^[a-f0-9]{64}$/.test(token);}

// Public, read-only access. Only the unguessable token is required.
router.get("/:token",async(req,res)=>{
 const token=req.params.token;
 if(!validToken(token))return res.status(404).json({error:"This share link is unavailable."});
 const rows=await query("SELECT s.id,s.expires_at,c.id AS conversation_id,c.title FROM chat_shares s JOIN conversations c ON c.id=s.conversation_id WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>UTC_TIMESTAMP() LIMIT 1",[tokenHash(token)]);
 if(!rows.length)return res.status(404).json({error:"This share link has expired or was revoked."});
 const messages=await query("SELECT role,content,created_at FROM messages WHERE conversation_id=? AND role IN ('user','assistant') ORDER BY id ASC LIMIT 200",[rows[0].conversation_id]);
 res.setHeader("Cache-Control","no-store");
 res.json({title:rows[0].title,expiresAt:rows[0].expires_at,messages});
});

// Authenticated owner-only share creation and revocation.
router.post("/conversation/:id",requireAuth,async(req,res)=>{
 const id=Number(req.params.id);
 if(!Number.isSafeInteger(id)||id<1)return res.status(400).json({error:"Invalid conversation id."});
 const owned=await query("SELECT id FROM conversations WHERE id=? AND user_id=?",[id,req.user.id]);
 if(!owned.length)return res.status(404).json({error:"Conversation not found."});
 const token=crypto.randomBytes(32).toString("hex");
 const hash=tokenHash(token);
 const db=require("../database/connection").getPool();
 const conn=await db.getConnection();
 try{
  await conn.beginTransaction();
  await conn.execute("UPDATE chat_shares SET revoked_at=UTC_TIMESTAMP() WHERE conversation_id=? AND user_id=? AND revoked_at IS NULL",[id,req.user.id]);
  await conn.execute("INSERT INTO chat_shares(user_id,conversation_id,token_hash,expires_at) VALUES(?,?,?,DATE_ADD(UTC_TIMESTAMP(),INTERVAL 7 DAY))",[req.user.id,id,hash]);
  await conn.commit();
 }catch(error){await conn.rollback();throw error;}finally{conn.release();}
 res.status(201).json({ok:true,token,expiresInDays:7});
});
router.delete("/conversation/:id",requireAuth,async(req,res)=>{
 const id=Number(req.params.id);
 if(!Number.isSafeInteger(id)||id<1)return res.status(400).json({error:"Invalid conversation id."});
 const owned=await query("SELECT id FROM conversations WHERE id=? AND user_id=?",[id,req.user.id]);
 if(!owned.length)return res.status(404).json({error:"Conversation not found."});
 await query("UPDATE chat_shares SET revoked_at=UTC_TIMESTAMP() WHERE conversation_id=? AND user_id=? AND revoked_at IS NULL",[id,req.user.id]);
 res.json({ok:true});
});
module.exports=router;