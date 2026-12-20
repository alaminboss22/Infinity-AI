const router=require("express").Router();
const {chat}=require("../controllers/chat.controller");
const {chatRateLimit}=require("../middleware/chat-rate-limit.middleware");
router.post("/",chatRateLimit,chat);
module.exports=router;