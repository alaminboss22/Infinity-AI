const {query}=require("../database/connection");
const {getDecryptedKey}=require("./key-vault.service");
const {chunkText}=require("./knowledge.service");
const MODEL=process.env.OPENAI_EMBEDDING_MODEL||"text-embedding-3-small";
let workerStarted=false,workerBusy=false;
function hash(value){return require("node:crypto").createHash("sha256").update(value).digest("hex");}
async function enqueueKnowledgeIndex(documentId,userId){
 if(process.env.KNOWLEDGE_AUTO_INDEX!=="true"){await query("UPDATE knowledge_documents SET processing_status='ready' WHERE id=? AND user_id=?",[documentId,userId]);return{queued:false,reason:"disabled"};}
 const rows=await query("SELECT id FROM knowledge_documents WHERE id=? AND user_id=? LIMIT 1",[documentId,userId]);if(!rows.length)throw new Error("Knowledge document not found.");
 await query("INSERT INTO knowledge_index_jobs(document_id,user_id,status,attempts) VALUES(?,?,'pending',0) ON DUPLICATE KEY UPDATE user_id=VALUES(user_id),status='pending',attempts=0,last_error=NULL,updated_at=CURRENT_TIMESTAMP",[documentId,userId]);
 await query("UPDATE knowledge_documents SET processing_status='pending' WHERE id=? AND user_id=?",[documentId,userId]);return{queued:true};
}
async function embedBatch(texts,key){
 const response=await fetch("https://api.openai.com/v1/embeddings",{method:"POST",headers:{"Authorization":"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({model:MODEL,input:texts,encoding_format:"float"}),signal:AbortSignal.timeout(45000)});
 const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error("Embedding API returned HTTP "+response.status);if(!Array.isArray(data.data)||data.data.length!==texts.length)throw new Error("Embedding API returned incomplete vectors.");return data.data.sort((a,b)=>a.index-b.index).map(x=>x.embedding);
}
async function processJob(job){
 const docs=await query("SELECT id,user_id,content FROM knowledge_documents WHERE id=? AND user_id=? LIMIT 1",[job.document_id,job.user_id]);
 if(!docs.length){await query("UPDATE knowledge_index_jobs SET status='skipped',last_error='Document no longer exists' WHERE id=?",[job.id]);return;}
 let key=null;try{key=await getDecryptedKey(job.user_id,"openai");}catch(_){}key=key||process.env.OPENAI_API_KEY||null;
 if(!key){await query("UPDATE knowledge_documents SET processing_status='ready' WHERE id=? AND user_id=?",[job.document_id,job.user_id]);await query("UPDATE knowledge_index_jobs SET status='skipped',last_error='No OpenAI embedding key configured; keyword fallback remains available' WHERE id=?",[job.id]);return;}
 const chunks=chunkText(docs[0].content,1200,180),vectors=[];
 for(let start=0;start<chunks.length;start+=32)vectors.push(...await embedBatch(chunks.slice(start,start+32).map(x=>x.slice(0,8000)),key));
 const latest=await query("SELECT content FROM knowledge_documents WHERE id=? AND user_id=? LIMIT 1",[job.document_id,job.user_id]);
 if(!latest.length){await query("UPDATE knowledge_index_jobs SET status='skipped',last_error='Document deleted during indexing' WHERE id=?",[job.id]);return;}
 if(hash(latest[0].content)!==hash(docs[0].content)){await enqueueKnowledgeIndex(job.document_id,job.user_id);return;}
 await query("DELETE FROM knowledge_document_embeddings WHERE document_id=? AND model=?",[job.document_id,MODEL]);
 for(let i=0;i<chunks.length;i++)await query("INSERT INTO knowledge_document_embeddings(document_id,chunk_index,content_hash,chunk_text,embedding,model) VALUES(?,?,?,?,?,?)",[job.document_id,i,hash(chunks[i]),chunks[i],JSON.stringify(vectors[i]),MODEL]);
 await query("UPDATE knowledge_documents SET processing_status='ready',indexed_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=?",[job.document_id,job.user_id]);
 await query("UPDATE knowledge_index_jobs SET status='ready',last_error=NULL WHERE id=?",[job.id]);
}
async function runOnce(){
 if(workerBusy)return;workerBusy=true;
 try{await query("UPDATE knowledge_index_jobs SET status='pending' WHERE status='processing' AND updated_at<DATE_SUB(CURRENT_TIMESTAMP,INTERVAL 10 MINUTE)");const jobs=await query("SELECT id,document_id,user_id,attempts FROM knowledge_index_jobs WHERE status='pending' ORDER BY created_at,id LIMIT 1");if(!jobs.length)return;const job=jobs[0];const claimed=await query("UPDATE knowledge_index_jobs SET status='processing' WHERE id=? AND status='pending'",[job.id]);if(!claimed.affectedRows)return;await query("UPDATE knowledge_documents SET processing_status='processing' WHERE id=? AND user_id=?",[job.document_id,job.user_id]);try{await processJob(job);}catch(error){const attempts=Number(job.attempts)+1,failed=attempts>=3;await query("UPDATE knowledge_index_jobs SET status=?,attempts=?,last_error=?,updated_at=CURRENT_TIMESTAMP WHERE id=?",[failed?"failed":"pending",attempts,String(error.message||"Indexing failed").slice(0,240),job.id]);await query("UPDATE knowledge_documents SET processing_status=? WHERE id=? AND user_id=?",[failed?"failed":"pending",job.document_id,job.user_id]);}}
 catch(error){process.emitWarning("Knowledge indexing worker: "+String(error.message||error));}finally{workerBusy=false;}
}
function startKnowledgeIndexWorker(){if(workerStarted||process.env.KNOWLEDGE_AUTO_INDEX!=="true")return;workerStarted=true;const tick=async()=>{await runOnce();const timer=setTimeout(tick,2500);timer.unref?.();};const timer=setTimeout(tick,1500);timer.unref?.();}
module.exports={enqueueKnowledgeIndex,startKnowledgeIndexWorker,runKnowledgeIndexOnce:runOnce};
