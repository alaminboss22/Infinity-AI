const {getPool,query}=require("../database/connection");
async function saveExchange(userId,userText,assistantText,provider,options={}){
 const db=await getPool().getConnection();
 try{
  await db.beginTransaction();
  let conversationId=Number(options.conversationId)||null;
  if(conversationId){
   const [owned]=await db.execute("SELECT id FROM conversations WHERE id=? AND user_id=? FOR UPDATE",[conversationId,userId]);
   if(!owned.length)throw new Error("Conversation not found.");
   if(options.regenerate||options.editMessageId){
    const [last]=await db.execute("SELECT id,role FROM messages WHERE conversation_id=? ORDER BY id DESC LIMIT 2",[conversationId]);
    if(last.length!==2||last[0].role!=="assistant"||last[1].role!=="user")throw new Error("This message can no longer be edited or regenerated.");
    if(options.editMessageId&&Number(last[1].id)!==Number(options.editMessageId))throw new Error("Only the latest user message can be edited.");
    if(options.editMessageId)await db.execute("UPDATE messages SET content=? WHERE id=? AND conversation_id=?",[userText,last[1].id,conversationId]);
    await db.execute("DELETE FROM messages WHERE id=? AND conversation_id=?",[last[0].id,conversationId]);
   }else{
    await db.execute("INSERT INTO messages(conversation_id,role,content) VALUES(?,'user',?)",[conversationId,userText]);
   }
   await db.execute("INSERT INTO messages(conversation_id,role,content,provider) VALUES(?,'assistant',?,?)",[conversationId,assistantText,provider||null]);
   await db.execute("UPDATE conversations SET updated_at=CURRENT_TIMESTAMP WHERE id=?",[conversationId]);
  }else{
   const [created]=await db.execute("INSERT INTO conversations(user_id,title) VALUES(?,?)",[userId,userText.slice(0,175)||"New chat"]);
   conversationId=created.insertId;
   await db.execute("INSERT INTO messages(conversation_id,role,content) VALUES(?,'user',?)",[conversationId,userText]);
   await db.execute("INSERT INTO messages(conversation_id,role,content,provider) VALUES(?,'assistant',?,?)",[conversationId,assistantText,provider||null]);
  }
  await db.commit();return conversationId;
 }catch(error){await db.rollback();throw error;}finally{db.release();}
}
module.exports={saveExchange};