const keyVault=require("../services/key-vault.service");

async function generateImage(req,res){
 const prompt=typeof req.body?.prompt==="string"?req.body.prompt.trim():"";
 const size=["1024x1024","1024x1536","1536x1024"].includes(req.body?.size)?req.body.size:"1024x1024";
 const quality=["low","medium","high"].includes(req.body?.quality)?req.body.quality:"medium";
 if(!prompt||prompt.length>1800)return res.status(400).json({error:"Enter an image prompt (maximum 1800 characters)."});
 try{
  const personalKey=await keyVault.getDecryptedKey(req.user.id,"openai");
  const apiKey=personalKey||process.env.OPENAI_API_KEY;
  if(!apiKey)return res.status(400).json({error:"Add an OpenAI API key in My API Keys or ask the administrator to configure one."});
  const response=await fetch("https://api.openai.com/v1/images/generations",{
   method:"POST",
   headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json"},
   body:JSON.stringify({model:"gpt-image-1",prompt,size,quality,n:1,output_format:"png"}),
   signal:AbortSignal.timeout(120000)
  });
  const data=await response.json().catch(()=>({}));
  if(!response.ok){
   const message=String(data.error?.message||"").slice(0,240);
   console.error("Image generation provider error:",response.status,message);
   return res.status(response.status===429?429:502).json({error:response.status===429?"Image generation is busy or the provider rate limit was reached. Try again later.":"Image generation failed. Check the OpenAI key, model access and provider settings."});
  }
  const image=data.data?.[0]?.b64_json;
  if(typeof image!=="string"||image.length<100)return res.status(502).json({error:"The image provider returned no image. Please try again."});
  res.json({image:"data:image/png;base64,"+image,model:"gpt-image-1",size,quality});
 }catch(error){
  console.error("Image generation request failed:",error.message);
  res.status(502).json({error:"Could not generate the image. Check your connection and OpenAI API access."});
 }
}
module.exports={generateImage};
