const {routeChat}=require("../router/auto-router");
const {saveExchange}=require("../services/history.service");
const {query}=require("../database/connection");
function tokenCount(usage,names){for(const name of names){const raw=usage?.[name];if(raw===null||raw===undefined)continue;const value=Number(raw);if(Number.isSafeInteger(value)&&value>=0)return value;}return null;}
async function chat(req,res){
 const message=typeof req.body?.message==="string"?req.body.message.trim():"";
 const model=typeof req.body?.model==="string"?req.body.model:"auto";
 if(!message||message.length>12000)return res.status(400).json({error:"Message must be between 1 and 12000 characters."});
 const planRows=await query("SELECT u.plan_code,p.monthly_request_limit,p.max_message_chars,p.enabled FROM users u LEFT JOIN subscription_plans p ON p.code=u.plan_code WHERE u.id=? LIMIT 1",[req.user.id]);
 const plan=planRows[0];
 if(req.user.role!=="admin"&&(!plan||!plan.enabled))return res.status(403).json({error:"Your subscription plan is unavailable. Contact an administrator."});
 const maxChars=Number(plan?.max_message_chars||12000);
 if(req.user.role!=="admin"&&message.length>maxChars)return res.status(413).json({error:"Your current plan allows up to "+maxChars+" characters per message."});
 if(req.user.role!=="admin"&&Number(plan.monthly_request_limit)>0){
  const usage=await query("SELECT COUNT(*) AS used FROM usage_logs WHERE user_id=? AND status='success' AND created_at>=DATE_FORMAT(CURRENT_DATE,'%Y-%m-01')",[req.user.id]);
  if(Number(usage[0].used)>=Number(plan.monthly_request_limit))return res.status(429).json({error:"Your monthly plan limit has been reached.",plan:plan.plan_code,limit:Number(plan.monthly_request_limit)});
 }
 const started=Date.now();
 try{
  const result=await routeChat({message,model,userId:req.user.id});
  const saved=await saveExchange(req.user.id,message,result.reply,result.provider,{conversationId:req.body?.conversationId,regenerate:req.body?.regenerate===true,editMessageId:req.body?.editMessageId});
  const usage=result.usage||{};
  const inputTokens=tokenCount(usage,["prompt_tokens","input_tokens","promptTokenCount"]);
  const outputTokens=tokenCount(usage,["completion_tokens","output_tokens","candidatesTokenCount"]);
  await query("INSERT INTO usage_logs(user_id,provider,model,status,input_chars,output_chars,input_tokens,output_tokens,duration_ms) VALUES(?,?,?,'success',?,?,?,?,?)",[req.user.id,result.provider||null,result.model||model,message.length,String(result.reply||"").length,inputTokens,outputTokens,Date.now()-started]);
  res.json({reply:result.reply,provider:result.provider,model:result.model||model,usage:result.usage||null,conversationId:saved.conversationId,userMessageId:saved.userMessageId,assistantMessageId:saved.assistantMessageId});
 }catch(error){
  await query("INSERT INTO usage_logs(user_id,provider,model,status,input_chars,duration_ms,error_code) VALUES(?,?,?,'failed',?,?,?)",[req.user.id,null,model,message.length,Date.now()-started,"provider_error"]).catch(()=>{});
  res.status(502).json({error:"AI provider request failed. Check your provider key, model settings, or provider availability."});
 }
}
module.exports={chat};