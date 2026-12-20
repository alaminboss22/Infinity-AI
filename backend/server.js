require("dotenv").config();
const app=require("./app");
if(require.main===module){const port=Number(process.env.PORT||3000);app.listen(port,()=>console.log("Infinity-AI backend listening on port "+port));}
