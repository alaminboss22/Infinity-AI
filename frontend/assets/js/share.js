import { API_BASE_URL } from "./config.js";
const params=new URLSearchParams(location.search);
const token=params.get("token");
const title=document.querySelector("#shareTitle");
const status=document.querySelector("#shareStatus");
const root=document.querySelector("#sharedMessages");
function message(role,content){const article=document.createElement("article");article.className="message "+(role==="assistant"?"assistant":"user");const body=document.createElement("div");body.className="message-body";body.textContent=content;article.append(body);root.append(article);}
async function load(){
 if(!token||!/^[a-f0-9]{64}$/.test(token)){title.textContent="Shared chat unavailable";status.textContent="This link is invalid.";return;}
 try{
  const response=await fetch(API_BASE_URL+"/api/shares/"+encodeURIComponent(token),{cache:"no-store"});
  const data=await response.json();
  if(!response.ok)throw new Error(data.error||"This share link is unavailable.");
  title.textContent=data.title||"Shared conversation";
  status.textContent="Read-only · Link expires "+new Date(data.expiresAt).toLocaleString();
  (data.messages||[]).forEach(item=>{if(["user","assistant"].includes(item.role)&&typeof item.content==="string")message(item.role,item.content);});
  if(!root.children.length)status.textContent+=" · No messages to display.";
 }catch(error){title.textContent="Shared chat unavailable";status.textContent=error.message;}
}
load();