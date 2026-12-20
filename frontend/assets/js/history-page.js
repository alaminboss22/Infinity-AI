import { API_BASE_URL } from "./config.js";
import { initChatBackup } from "./backup.js";
const root=document.querySelector("#savedConversations");
const status=document.querySelector("#historySearchStatus");
const search=document.querySelector("#historySearchInput");
let timer=null;
async function openHistoryConversation(id){
 const response=await fetch(API_BASE_URL+"/api/history/"+id+"/messages",{credentials:"include"});
 const data=await response.json();
 if(!response.ok)throw new Error(data.error||"Could not open conversation.");
 const detail=document.querySelector("#historyMessages");detail.replaceChildren();
 for(const message of data.messages||[]){const p=document.createElement("p");p.textContent=message.role+": "+message.content;detail.append(p);}
}
function renderList(items){
 root.replaceChildren();
 for(const item of items){const link=document.createElement("a");link.href="#";link.className="history-item";link.textContent=item.title;link.title=item.match_text||item.title;link.addEventListener("click",async event=>{event.preventDefault();try{await openHistoryConversation(item.id);}catch(error){if(status)status.textContent=error.message;}});root.append(link);}
 if(!items.length)root.textContent="No matching chats found.";
}
async function loadHistory(){
 try{const response=await fetch(API_BASE_URL+"/api/history",{credentials:"include"});if(response.status===401){location.href=window.location.origin+"/login.html";return;}const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not load chat history.");renderList(data.conversations||[]);if(status)status.textContent="Your saved conversations.";}
 catch(error){root.textContent=error.message||"Could not load chat history.";}
}
async function searchHistory(term){
 try{const response=await fetch(API_BASE_URL+"/api/history/search?q="+encodeURIComponent(term),{credentials:"include"});if(response.status===401){location.href=window.location.origin+"/login.html";return;}const data=await response.json();if(!response.ok)throw new Error(data.error||"Search failed.");renderList(data.results||[]);if(status)status.textContent=(data.results||[]).length+" matching conversations.";}
 catch(error){if(status)status.textContent=error.message;}
}
search?.addEventListener("input",()=>{
 clearTimeout(timer);const term=search.value.trim();
 timer=setTimeout(()=>{if(term.length>=2)searchHistory(term);else loadHistory();},250);
});
initChatBackup();
document.addEventListener("infinity:history-imported",loadHistory);
loadHistory();
