const router=require("express").Router();
const rateLimit=require("express-rate-limit");
const {extractPdf,extractOffice}=require("../controllers/document.controller");
const extractLimit=rateLimit({windowMs:10*60*1000,limit:5,standardHeaders:true,legacyHeaders:false,message:{error:"Document processing limit reached. Please wait before trying again."}});
router.post("/extract-pdf",extractLimit,extractPdf);
router.post("/extract-office",extractLimit,extractOffice);
module.exports=router;
