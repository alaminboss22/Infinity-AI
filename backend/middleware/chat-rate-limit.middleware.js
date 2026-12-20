const buckets=new Map();
const WINDOW_MS=60_000;
const MAX_REQUESTS=12;
function chatRateLimit(req,res,next){
 const key=String(req.user?.id||req.ip||"anonymous");
 const now=Date.now();
 let bucket=buckets.get(key);
 if(!bucket||now-bucket.startedAt>=WINDOW_MS){bucket={startedAt:now,count:0};buckets.set(key,bucket);}
 if(bucket.count>=MAX_REQUESTS){const retry=Math.max(1,Math.ceil((WINDOW_MS-(now-bucket.startedAt))/1000));res.set("Retry-After",String(retry));return res.status(429).json({error:"Chat request limit reached. Please wait before sending another message.",retryAfterSeconds:retry});}
 bucket.count+=1;
 if(buckets.size>5000){for(const [id,item] of buckets){if(now-item.startedAt>=WINDOW_MS)buckets.delete(id);}}
 next();
}
module.exports={chatRateLimit,MAX_REQUESTS,WINDOW_MS};