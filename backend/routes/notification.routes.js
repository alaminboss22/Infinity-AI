const router=require("express").Router();
const {requireAuth}=require("../middleware/auth.middleware");
const {query}=require("../database/connection");
router.use(requireAuth);
router.get("/",async(req,res)=>{
 const rows=await query("SELECT id,title,body,type,is_read,created_at FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 50",[req.user.id]);
 const unread=await query("SELECT COUNT(*) AS total FROM notifications WHERE user_id=? AND is_read=0",[req.user.id]);
 res.setHeader("Cache-Control","no-store");
 res.json({notifications:rows,unreadCount:Number(unread[0]?.total||0)});
});
router.patch("/:id/read",async(req,res)=>{
 const id=Number(req.params.id);if(!Number.isSafeInteger(id)||id<1)return res.status(400).json({error:"Invalid notification id."});
 await query("UPDATE notifications SET is_read=1 WHERE id=? AND user_id=?",[id,req.user.id]);res.json({ok:true});
});
router.post("/read-all",async(req,res)=>{await query("UPDATE notifications SET is_read=1 WHERE user_id=? AND is_read=0",[req.user.id]);res.json({ok:true});});
router.delete("/:id",async(req,res)=>{const id=Number(req.params.id);if(!Number.isSafeInteger(id)||id<1)return res.status(400).json({error:"Invalid notification id."});await query("DELETE FROM notifications WHERE id=? AND user_id=?",[id,req.user.id]);res.json({ok:true});});
module.exports=router;