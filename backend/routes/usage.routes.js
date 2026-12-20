const router=require("express").Router();
const {query}=require("../database/connection");
const {requireAuth}=require("../middleware/auth.middleware");
router.use(requireAuth);
router.get("/me",async(req,res)=>{
 const id=req.user.id;
 const [totals,providers,recent]=await Promise.all([
  query("SELECT COUNT(*) AS requests,SUM(status='success') AS successful,SUM(status='failed') AS failed,SUM(input_chars) AS inputChars,SUM(output_chars) AS outputChars,SUM(input_tokens) AS inputTokens,SUM(output_tokens) AS outputTokens FROM usage_logs WHERE user_id=?",[id]),
  query("SELECT COALESCE(provider,'unknown') AS provider,COUNT(*) AS requests,SUM(input_tokens) AS inputTokens,SUM(output_tokens) AS outputTokens FROM usage_logs WHERE user_id=? GROUP BY provider ORDER BY requests DESC",[id]),
  query("SELECT provider,model,status,input_chars,output_chars,input_tokens,output_tokens,duration_ms,created_at FROM usage_logs WHERE user_id=? ORDER BY id DESC LIMIT 30",[id])
 ]);
 res.json({totals:totals[0],providers,recent});
});
module.exports=router;