const router=require("express").Router();
const rateLimit=require("express-rate-limit");
const {generateImage}=require("../controllers/image.controller");
const imageRateLimit=rateLimit({windowMs:10*60*1000,limit:3,standardHeaders:true,legacyHeaders:false,message:{error:"Image generation limit reached. Please wait before creating another image."}});
router.post("/generate",imageRateLimit,generateImage);
module.exports=router;
