const router=require("express").Router();
const {query}=require("../database/connection");
router.get("/",async(_req,res)=>{
 const rows=await query("SELECT site_title AS siteTitle,site_description AS siteDescription,favicon_url AS faviconUrl,social_image_url AS socialImageUrl FROM site_settings WHERE id=1");
 res.set("Cache-Control","no-store");
 res.json({settings:rows[0]||{siteTitle:"Infinity AI",siteDescription:"Your intelligent AI workspace.",faviconUrl:"/assets/favicon.ico",socialImageUrl:"/assets/social-preview.svg"}});
});
module.exports=router;
