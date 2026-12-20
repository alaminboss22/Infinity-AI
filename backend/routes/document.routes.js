const router=require("express").Router();
const rateLimit=require("express-rate-limit");
const {extractPdf}=require("../controllers/document.controller");
const extractLimit=rateLimit({windowMs:10*60*1000,limit:5,standardHeaders:true,legacyHeaders:false,message:{error:"PDF processing limit reached. Please wait before trying again."}});
router.post("/extract-pdf",extractLimit,extractPdf);
module.exports=router;
