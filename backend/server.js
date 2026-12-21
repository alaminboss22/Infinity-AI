require("dotenv").config();
const app=require("./app");
const {initializeDatabase}=require("./database/connection");
const {seedAdmin}=require("./services/auth.service");
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function initializeWithRetry(){
 let lastError;
 for(let attempt=1;attempt<=4;attempt++){
  try{
   await initializeDatabase();
   console.log("Database connection and schema initialization succeeded.");
   return;
  }catch(error){
   lastError=error;
   const code=error.code||error.errno||"UNKNOWN";
   console.error("Database initialization attempt "+attempt+"/4 failed ("+code+"): "+error.message);
   if(attempt<4)await wait(Math.min(3000*Math(2**(attempt-1)),20000));
  }
 }
 throw lastError;
}
async function start(){
 await initializeWithRetry();
 await seedAdmin();
 const port=Number(process.env.PORT||3000);
 app.listen(port,"0.0.0.0",()=>console.log("Infinity-AI backend listening on port "+port));
}
if(require.main===module)start().catch(error=>{console.error("Startup failed:",error.code||"UNKNOWN",error.message);process.exit(1);});
