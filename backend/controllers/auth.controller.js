const bcrypt=require("bcryptjs");
const crypto=require("crypto");
const {createUser,authenticate,signToken}=require("../services/auth.service");
const {query}=require("../database/connection");
const {createAndSend,consumeToken}=require("../services/account-security.service");
const cookieOptions={httpOnly:true,sameSite:"lax",secure:process.env.NODE_ENV==="production",path:"/",maxAge:7*24*60*60*1000,...(process.env.COOKIE_DOMAIN?{domain:process.env.COOKIE_DOMAIN}:{})};
function validEmail(email){return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)&&email.length<=190;}
async function register(req,res){const name=String(req.body?.name||"").trim();const email=String(req.body?.email||"").trim().toLowerCase();const password=String(req.body?.password||"");if(name.length<2||name.length>100||!validEmail(email)||password.length<12||password.length>128)return res.status(400).json({error:"Enter a valid name and email. Password must be 12–128 characters."});try{const user=await createUser({name,email,password});try{await createAndSend(user,"verify_email");}catch(mailError){console.error("Verification email delivery failed:",mailError.message);return res.status(503).json({error:"Account created, but verification email could not be sent. Check SMTP settings and use resend verification."});}res.status(201).json({message:"Account created. Check your email to verify before signing in."});}catch(error){if(error.code==="ER_DUP_ENTRY")return res.status(409).json({error:"An account with this email already exists."});throw error;}}
async function login(req,res){const email=String(req.body?.email||"").trim().toLowerCase();const password=String(req.body?.password||"");if(!validEmail(email)||!password)return res.status(400).json({error:"Enter your email and password."});const user=await authenticate(email,password);if(user?.unverified)return res.status(403).json({error:"Please verify your email before signing in. You can request a new verification link."});if(!user)return res.status(401).json({error:"Email or password is incorrect."});const sid=crypto.randomUUID();await query("INSERT INTO user_sessions(session_id,user_id,user_agent,ip_address,expires_at) VALUES(?,?,?,?,DATE_ADD(UTC_TIMESTAMP(),INTERVAL 7 DAY))",[sid,user.id,String(req.headers["user-agent"]||"").slice(0,255),String(req.ip||"").slice(0,45)]);res.cookie("infinity_session",signToken(user,sid),cookieOptions);res.json({user});}
async function verifyEmail(req,res){const id=await consumeToken(req.body?.token,"verify_email");if(!id)return res.status(400).json({error:"Verification link is invalid or expired. Request a new link."});await query("UPDATE users SET email_verified=1 WHERE id=?",[id]);res.json({ok:true});}
async function resendVerification(req,res){const email=String(req.body?.email||"").trim().toLowerCase();if(validEmail(email)){const rows=await query("SELECT id,name,email,email_verified FROM users WHERE email=? LIMIT 1",[email]);const user=rows[0];if(user&&!user.email_verified){try{await createAndSend(user,"verify_email");}catch(error){console.error("Verification resend failed:",error.message);return res.status(503).json({error:"Email delivery is unavailable. Please try again later."});}}}res.json({message:"If the account needs verification, a new link has been sent."});}
async function forgotPassword(req,res){const email=String(req.body?.email||"").trim().toLowerCase();if(validEmail(email)){const rows=await query("SELECT id,name,email FROM users WHERE email=? AND status='active' LIMIT 1",[email]);if(rows[0]){try{await createAndSend(rows[0],"reset_password");}catch(error){console.error("Password reset email failed:",error.message);}}}res.json({message:"If this email belongs to an account, a password reset link will be sent."});}
async function resetPassword(req,res){const password=String(req.body?.password||"");if(password.length<12||password.length>128)return res.status(400).json({error:"Password must be 12–128 characters."});const id=await consumeToken(req.body?.token,"reset_password");if(!id)return res.status(400).json({error:"Reset link is invalid or expired. Request another link."});const hash=await bcrypt.hash(password,12);await query("UPDATE users SET password_hash=? WHERE id=?",[hash,id]);await query("DELETE FROM user_sessions WHERE user_id=?",[id]);await query("UPDATE account_tokens SET used_at=UTC_TIMESTAMP() WHERE user_id=? AND purpose='reset_password' AND used_at IS NULL",[id]);res.json({ok:true});}
async function me(req,res){res.json({user:req.user});}
async function logout(req,res){if(req.sessionId)await query("DELETE FROM user_sessions WHERE session_id=?",[req.sessionId]);res.clearCookie("infinity_session",{httpOnly:true,sameSite:"lax",secure:process.env.NODE_ENV==="production",path:"/",...(process.env.COOKIE_DOMAIN?{domain:process.env.COOKIE_DOMAIN}:{})});res.json({ok:true});}

async function updateProfile(req,res){const name=String(req.body?.name||"").trim();if(name.length<2||name.length>100)return res.status(400).json({error:"Name must be 2–100 characters."});await query("UPDATE users SET name=? WHERE id=?",[name,req.user.id]);res.json({user:{...req.user,name}});}
async function listSessions(req,res){const rows=await query("SELECT session_id,user_agent,ip_address,created_at,last_seen_at,expires_at FROM user_sessions WHERE user_id=? AND expires_at>UTC_TIMESTAMP() ORDER BY last_seen_at DESC",[req.user.id]);res.json({sessions:rows.map(x=>({id:x.session_id,device:x.user_agent||"Unknown device",ip:x.ip_address||"Unavailable",createdAt:x.created_at,lastSeenAt:x.last_seen_at,expiresAt:x.expires_at,current:x.session_id===req.sessionId}))});}
async function revokeSession(req,res){const result=await query("DELETE FROM user_sessions WHERE session_id=? AND user_id=? AND session_id<>?",[req.params.id,req.user.id,req.sessionId]);if(!result.affectedRows)return res.status(404).json({error:"Session not found or it is the current session."});res.json({ok:true});}
async function revokeOtherSessions(req,res){await query("DELETE FROM user_sessions WHERE user_id=? AND session_id<>?",[req.user.id,req.sessionId]);res.json({ok:true});}
async function changePassword(req,res){const current=String(req.body?.currentPassword||""),next=String(req.body?.newPassword||"");if(next.length<12||next.length>128)return res.status(400).json({error:"New password must be 12–128 characters."});const rows=await query("SELECT password_hash FROM users WHERE id=?",[req.user.id]);if(!rows.length||!(await bcrypt.compare(current,rows[0].password_hash)))return res.status(400).json({error:"Current password is incorrect."});const hash=await bcrypt.hash(next,12);await query("UPDATE users SET password_hash=? WHERE id=?",[hash,req.user.id]);await query("DELETE FROM user_sessions WHERE user_id=?",[req.user.id]);res.clearCookie("infinity_session",{...cookieOptions,maxAge:undefined});res.json({ok:true,message:"Password changed. Please sign in again on all devices."});}
async function deleteAccount(req,res){
 const userId=req.user.id;
 const password=String(req.body?.password||"");
 if(req.body?.confirmation!=="DELETE")return res.status(400).json({error:"Type DELETE to confirm account deletion."});
 const rows=await query("SELECT password_hash FROM users WHERE id=? AND status='active'",[userId]);
 if(!rows.length||!(await bcrypt.compare(password,rows[0].password_hash)))return res.status(400).json({error:"Password is incorrect."});
 const db=await require("../database/connection").getPool().getConnection();
 try{
  await db.beginTransaction();
  // Remove user-owned content before anonymizing the account. Dependent messages,
  // embeddings, versions, index jobs, and share records are removed by their FKs.
  const ownedDeletes=[
   "DELETE FROM user_sessions WHERE user_id=?",
   "DELETE FROM account_tokens WHERE user_id=?",
   "DELETE FROM user_api_keys WHERE user_id=?",
   "DELETE FROM user_mcp_permissions WHERE user_id=?",
   "DELETE FROM mcp_tool_approvals WHERE user_id=?",
   "DELETE FROM chat_shares WHERE user_id=?",
   "DELETE FROM conversations WHERE user_id=?",
   "DELETE FROM chat_folders WHERE user_id=?",
   "DELETE FROM notifications WHERE user_id=?",
   "DELETE FROM knowledge_document_access WHERE shared_user_id=?",
   "DELETE FROM knowledge_document_activity WHERE actor_user_id=?",
   "DELETE FROM knowledge_document_shares WHERE user_id=?",
   "DELETE FROM knowledge_documents WHERE user_id=?",
   "DELETE FROM knowledge_collections WHERE user_id=?",
   "DELETE FROM knowledge_merge_suggestions WHERE user_id=?",
   "DELETE FROM knowledge_update_suggestions WHERE user_id=? OR created_by_user_id=?",
   "DELETE FROM knowledge_document_versions WHERE user_id=?",
   "DELETE FROM ai_personas WHERE user_id=?",
   "DELETE FROM prompt_library WHERE user_id=?",
   "DELETE FROM usage_logs WHERE user_id=?"
  ];
  for(const sql of ownedDeletes){
   if(sql.includes("user_id=? OR created_by_user_id=?"))await db.execute(sql,[userId,userId]);
   else await db.execute(sql,[userId]);
  }
  await db.execute("UPDATE users SET name='Deleted account',email=?,password_hash=?,status='deleted',email_verified=0 WHERE id=?",[ "deleted-"+userId+"@deleted.invalid",await bcrypt.hash(crypto.randomBytes(48).toString("hex"),12),userId]);
  await db.commit();
 }catch(e){await db.rollback();throw e;}finally{db.release();}
 res.clearCookie("infinity_session",{...cookieOptions,maxAge:undefined});
 res.json({ok:true});
}
module.exports={register,login,me,logout,verifyEmail,resendVerification,forgotPassword,resetPassword,updateProfile,listSessions,revokeSession,revokeOtherSessions,changePassword,deleteAccount};