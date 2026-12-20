require("dotenv").config();
const app=require("./app");
const {initializeDatabase}=require("./database/connection");
const {seedAdmin}=require("./services/auth.service");
async function start(){await initializeDatabase();await seedAdmin();const port=Number(process.env.PORT||3000);app.listen(port,()=>console.log("Infinity-AI backend listening on port "+port));}
if(require.main===module)start().catch(error=>{console.error("Startup failed:",error.message);process.exit(1);});
