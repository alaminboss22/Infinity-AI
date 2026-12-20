const router=require("express").Router();
const {query}=require("../database/connection");
const {requireAuth}=require("../middleware/auth.middleware");
router.use(requireAuth);
router.get("/me",async(req,res)=>{
 const id=req.user.id;
 const [totals,providers,recent,planRows,monthRows]=await Promise.all([
  query("SELECT COUNT(*) AS requests,SUM(status='success') AS successful,SUM(status='failed') AS failed,SUM(input_chars) AS inputChars,SUM(output_chars) AS outputChars,SUM(input_tokens) AS inputTokens,SUM(output_tokens) AS outputTokens FROM usage_logs WHERE user_id=?",[id]),
  query("SELECT COALESCE(provider,'unknown') AS provider,COUNT(*) AS requests,SUM(input_tokens) AS inputTokens,SUM(output_tokens) AS outputTokens FROM usage_logs WHERE user_id=? GROUP BY provider ORDER BY requests DESC",[id]),
  query("SELECT provider,model,status,input_chars,output_chars,input_tokens,output_tokens,duration_ms,created_at FROM usage_logs WHERE user_id=? ORDER BY id DESC LIMIT 30",[id]),
  query("SELECT p.code,p.name,p.monthly_request_limit,p.max_message_chars,p.enabled FROM users u LEFT JOIN subscription_plans p ON p.code=u.plan_code WHERE u.id=?",[id]),
  query("SELECT COUNT(*) AS used FROM usage_logs WHERE user_id=? AND status='success' AND created_at>=DATE_FORMAT(CURRENT_DATE,'%Y-%m-01')",[id])
 ]);
 const plan=planRows[0]||null;const used=Number(monthRows[0]?.used||0);res.json({totals:totals[0],providers,recent,plan:plan?{code:plan.code,name:plan.name,monthlyRequestLimit:plan.monthly_request_limit,maxMessageChars:plan.max_message_chars,enabled:Boolean(plan.enabled),used,remaining:plan.monthly_request_limit===0?null:Math.max(0,plan.monthly_request_limit-used)}:null});
});
module.exports=router;