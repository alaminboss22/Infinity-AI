const {getPool}=require("../database/connection");
async function saveExchange(userId,userText,assistantText,provider,options={}){
 const db=await getPool().getConnection();let conversationId=Number(options.conversationId)||null,userMessageId=null,assistantMessageId=null;
 try{
  await db.beginTransaction();
  if(conversationId){
   const [owned]=await db.execute("SELECT id FROM conversations WHERE id=? AND user_id=? FOR UPDATE",[conversationId,userId]);
   if(!owned.length)throw new Error("Conversation not found.");
   if(options.regenerate||options.editMessageId){
    const [last]=await db.execute("SELECT id,role FROM messages WHERE conversation_id=? ORDER BY id DESC LIMIT 2",[conversationId]);
    if(last.length!==2||last[0].role!=="assistant"||last[1].role!=="user")throw new Error("This message can no longer be edited or regenerated.");
    userMessageId=Number(last[1].id);
    if(options.editMessageId){if(userMessageId!==Number(options.editMessageId))throw new Error("Only the latest user message can be edited.");await db.execute("UPDATE messages SET content=? WHERE id=? AND conversation_id=?",[userText,userMessageId,conversationId]);}
    await db.execute("DELETE FROM messages WHERE id=? AND conversation_id=?",[last[0].id,conversationId]);
   }else{
    const [u]=await db.execute("INSERT INTO messages(conversation_id,role,content) VALUES(?,'user',?)",[conversationId,userText]);userMessageId=u.insertId;
   }
   const [a]=await db.execute("INSERT INTO messages(conversation_id,role,content,provider) VALUES(?,'assistant',?,?)",[conversationId,assistantText,provider||null]);assistantMessageId=a.insertId;
   await db.execute("UPDATE conversations SET updated_at=CURRENT_TIMESTAMP WHERE id=?",[conversationId]);
  }else{
   const [created]=await db.execute("INSERT INTO conversations(user_id,title) VALUES(?,?)",[userId,userText.slice(0,175)||"New chat"]);conversationId=created.insertId;
   const [u]=await db.execute("INSERT INTO messages(conversation_id,role,content) VALUES(?,'user',?)",[conversationId,userText]);userMessageId=u.insertId;
   const [a]=await db.execute("INSERT INTO messages(conversation_id,role,content,provider) VALUES(?,'assistant',?,?)",[conversationId,assistantText,provider||null]);assistantMessageId=a.insertId;
  }
  await db.commit();return {conversationId,userMessageId,assistantMessageId};
 }catch(error){await db.rollback();throw error;}finally{db.release();}
}
module.exports={saveExchange};