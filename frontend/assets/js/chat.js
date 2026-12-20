import { renderMarkdown } from "./markdown-renderer.js";
import { API_BASE_URL } from "./config.js";
let currentConversationId=null,busy=false,lastUserText="",activeRequestController=null;
export function resetChat(){currentConversationId=null;lastUserText="";const root=document.querySelector("#messages");if(root)root.innerHTML='<div class="welcome"><div class="welcome-mark">✦</div><h1>What can I help with?</h1><p>Your intelligent AI workspace</p></div>';}
export async function openConversation(id){const response=await fetch(API_BASE_URL+"/api/history/"+id+"/messages",{credentials:"include"});const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not open conversation.");currentConversationId=Number(id);lastUserText="";const root=document.querySelector("#messages");root.replaceChildren();const items=data.messages||[];const lastUserId=[...items].reverse().find(x=>x.role==="user")?.id;const lastAssistantId=[...items].reverse().find(x=>x.role==="assistant")?.id;let previousPrompt="";for(const item of items){if(item.role==="user"){previousPrompt=item.content;append("user",item.content,{id:item.id,canEdit:item.id===lastUserId});}else{const node=append("assistant",item.content);addAssistantActions(node,previousPrompt,{canRegenerate:item.id===lastAssistantId});}}root.scrollTop=root.scrollHeight;document.querySelector("#sidebar")?.classList.remove("open");}
export async function searchConversationList(term){
 const root=document.querySelector("#historyList");if(!root)return;
 const q=String(term||"").trim();if(q.length<2){await loadConversationList();return;}
 try{
  const response=await fetch(API_BASE_URL+"/api/history/search?q="+encodeURIComponent(q),{credentials:"include"});
  if(response.status===401){location.href=window.location.origin+"/login.html";return;}
  const data=await response.json();if(!response.ok)throw new Error(data.error||"Search failed.");
  root.replaceChildren();
  for(const item of data.results||[]){
   const wrap=document.createElement("div");wrap.className="history-row";
   const link=document.createElement("button");link.type="button";link.className="history-item";link.textContent=item.title;link.title=item.match_text||item.title;
   const detail=document.createElement("small");detail.className="search-match";detail.textContent=item.match_text||"Title match";
   link.append(detail);link.addEventListener("click",()=>openConversation(item.id).catch(e=>alert(e.message)));
   wrap.append(link);root.append(wrap);
  }
  if(!data.results?.length)root.textContent="No matching chats found.";
 }catch(error){root.textContent=error.message||"Search failed.";}
}
export async function loadConversationList(){const root=document.querySelector("#historyList");if(!root)return;try{const response=await fetch(API_BASE_URL+"/api/history",{credentials:"include"});if(!response.ok)return;const data=await response.json();root.replaceChildren();for(const item of data.conversations||[]){const wrap=document.createElement("div");wrap.className="history-row";const link=document.createElement("button");link.type="button";link.className="history-item";link.textContent=item.title;link.title=item.title;link.addEventListener("click",()=>openConversation(item.id).catch(e=>alert(e.message)));const del=document.createElement("button");del.type="button";del.className="history-delete";del.textContent="×";del.title="Delete conversation";del.addEventListener("click",async()=>{if(!confirm("Delete this conversation?"))return;const res=await fetch(API_BASE_URL+"/api/history/"+item.id,{method:"DELETE",credentials:"include"});if(res.ok){if(currentConversationId===Number(item.id))resetChat();loadConversationList();}});wrap.append(link,del);root.append(wrap);}}catch(_){root.textContent="Could not load history.";}}
export function initChat(){const searchInput=document.querySelector("#chatSearchInput");let searchTimer=null;searchInput?.addEventListener("input",()=>{clearTimeout(searchTimer);const term=searchInput.value.trim();searchTimer=setTimeout(()=>searchConversationList(term),250);});const form=document.querySelector("#chatForm"),input=document.querySelector("#messageInput"),messages=document.querySelector("#messages"),model=document.querySelector("#modelSelect"),fileInput=document.querySelector("#attachmentInput"),preview=document.querySelector("#attachmentPreview");
 const selectedFiles=[];
 const stopGeneration=document.querySelector("#stopGeneration");stopGeneration?.addEventListener("click",()=>activeRequestController?.abort());
 const imageStudio=document.querySelector("#imageStudio");
 const openImageStudio=document.querySelector("#openImageStudio");
 const closeImageStudio=document.querySelector("#closeImageStudio");
 const generateImageButton=document.querySelector("#generateImageButton");
 const imagePrompt=document.querySelector("#imagePrompt");
 const imageGallery=document.querySelector("#imageGallery");
 const imageStudioStatus=document.querySelector("#imageStudioStatus");
 const imageSize=document.querySelector("#imageSize");
 const imageQuality=document.querySelector("#imageQuality");
 openImageStudio?.addEventListener("click",()=>{imageStudio.hidden=false;imagePrompt?.focus();});
 closeImageStudio?.addEventListener("click",()=>{imageStudio.hidden=true;});
 generateImageButton?.addEventListener("click",async()=>{
  const prompt=imagePrompt?.value.trim()||"";
  if(!prompt){imageStudioStatus.textContent="Write a prompt first.";imagePrompt?.focus();return;}
  if(prompt.length>1800){imageStudioStatus.textContent="Prompt is too long.";return;}
  generateImageButton.disabled=true;generateImageButton.textContent="Creating…";imageStudioStatus.textContent="Generating your image. This may take a little while.";
  try{
   const response=await fetch(API_BASE_URL+"/api/images/generate",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt,size:imageSize?.value||"1024x1024",quality:imageQuality?.value||"medium"})});
   const data=await response.json();
   if(response.status===401){location.href=window.location.origin+"/login.html";return;}
   if(!response.ok)throw new Error(data.error||"Image generation failed.");
   if(typeof data.image!=="string"||!data.image.startsWith("data:image/png;base64,"))throw new Error("The server returned an invalid image.");
   const card=document.createElement("article");card.className="generated-image-card";
   const image=document.createElement("img");image.src=data.image;image.alt=prompt;image.loading="lazy";
   const caption=document.createElement("p");caption.textContent=prompt;
   const download=document.createElement("a");download.href=data.image;download.download="infinity-ai-image-"+Date.now()+".png";download.textContent="Download PNG";
   card.append(image,caption,download);imageGallery?.prepend(card);imageStudioStatus.textContent="Image created successfully.";
  }catch(error){imageStudioStatus.textContent=error.message;}
  finally{generateImageButton.disabled=false;generateImageButton.textContent="Generate image";}
 });
 const micButton=document.querySelector("#voiceInput");
 const speechSupported=!!(window.SpeechRecognition||window.webkitSpeechRecognition);
 let recognition=null,recording=false;
 if(micButton){
  micButton.hidden=!speechSupported;
  if(speechSupported){
   const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
   recognition=new SpeechRecognition();recognition.lang="bn-BD";recognition.continuous=true;recognition.interimResults=true;
   recognition.addEventListener("result",event=>{let finalText="",interimText="";for(let i=event.resultIndex;i<event.results.length;i++){const part=event.results[i][0].transcript;if(event.results[i].isFinal)finalText+=part;else interimText+=part;}if(finalText){input.value=(input.value.trim()?input.value.trim()+" ":"")+finalText;input.dispatchEvent(new Event("input",{bubbles:true}));}micButton.title=interimText?"শুনছি: "+interimText:"ভয়েস ইনপুট চালু";});
   recognition.addEventListener("end",()=>{recording=false;micButton.classList.remove("recording");micButton.textContent="🎙";micButton.title="Voice input";});
   recognition.addEventListener("error",event=>{recording=false;micButton.classList.remove("recording");micButton.textContent="🎙";micButton.title="Voice input";if(event.error!=="no-speech"&&event.error!=="aborted")alert("Voice input error: "+event.error);});
   micButton.addEventListener("click",()=>{if(recording){recognition.stop();recording=false;return;}try{recognition.start();recording=true;micButton.classList.add("recording");micButton.textContent="■";micButton.title="Stop voice input";}catch(_){alert("Voice input could not start. Please try again.");}});
  }
 }
 function renderAttachments(){if(!preview)return;preview.replaceChildren();selectedFiles.forEach((item,index)=>{const chip=document.createElement("div");chip.className="attachment-chip";if(item.type.startsWith("image/")){const img=document.createElement("img");img.src=item.previewUrl;img.alt=item.name;chip.append(img);}else if(item.type==="application/pdf"){const pdf=document.createElement("span");pdf.textContent="PDF";pdf.className="attachment-type";const open=document.createElement("button");open.type="button";open.textContent="Preview";open.title="Open PDF preview";open.addEventListener("click",()=>window.open(item.previewUrl,"_blank","noopener"));chip.append(pdf,open);}else if(item.type==="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"||item.type==="application/vnd.openxmlformats-officedocument.wordprocessingml.document"){const tag=document.createElement("span");tag.textContent=item.type.includes("spreadsheet")?"XLSX":"DOCX";tag.className="attachment-type";const open=document.createElement("button");open.type="button";open.textContent="Preview";open.addEventListener("click",async()=>{const tab=window.open("about:blank","_blank");if(!tab){alert("Allow pop-ups to preview this document.");return;}tab.opener=null;try{const extracted=await extractOfficeFile(item);const url=URL.createObjectURL(new Blob([extracted.text],{type:"text/plain;charset=utf-8"}));tab.location.href=url;setTimeout(()=>URL.revokeObjectURL(url),60000);}catch(error){tab.close();alert(error.message);}});chip.append(tag,open);}const name=document.createElement("span");name.textContent=item.name;const remove=document.createElement("button");remove.type="button";remove.textContent="×";remove.setAttribute("aria-label","Remove "+item.name);remove.addEventListener("click",()=>{URL.revokeObjectURL(item.previewUrl);selectedFiles.splice(index,1);renderAttachments();});chip.append(name,remove);preview.append(chip);});}
 if(fileInput)fileInput.addEventListener("change",()=>{const files=Array.from(fileInput.files||[]);for(const file of files){if(selectedFiles.length>=5){alert("Maximum 5 attachments.");break;}if(file.size>5*1024*1024){alert(file.name+" is larger than 5 MB.");continue;}const extension=file.name.split(".").pop().toLowerCase();const extensionTypes={xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",pdf:"application/pdf",csv:"text/csv",md:"text/markdown",txt:"text/plain",json:"application/json",png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp",gif:"image/gif"};const type=extensionTypes[extension]||file.type||"";const allowed=["image/png","image/jpeg","image/webp","image/gif","application/pdf","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","application/vnd.openxmlformats-officedocument.wordprocessingml.document","text/plain","text/markdown","text/csv","application/json"];if(!allowed.includes(type)){alert("Unsupported file: "+file.name);continue;}if(selectedFiles.some(x=>x.name===file.name&&x.size===file.size))continue;selectedFiles.push({file,name:file.name,type,size:file.size,previewUrl:URL.createObjectURL(file),extractedText:null});}fileInput.value="";renderAttachments();});if(!form||!input||!messages)return;form.addEventListener("submit",async e=>{e.preventDefault();const text=input.value.trim();if(!text&&!selectedFiles.length)return;const files=selectedFiles.slice();input.value="";try{let attachments=await Promise.all(files.map(fileToPayload));
   attachments=await Promise.all(attachments.map(async attachment=>{
    if(attachment.type==="application/pdf"){const result=await extractDocumentPayload(attachment,"pdf");return textPayload(attachment.name+" (PDF text"+(result.truncated?", truncated":"")+")",result.text);}
    if(attachment.type==="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"){const selected=files.find(file=>file.name===attachment.name&&file.type===attachment.type&&file.size===attachment.size);const result=selected?.extractedText?{text:selected.extractedText,truncated:false}:await extractDocumentPayload(attachment,"xlsx");if(selected)selected.extractedText=result.text;return textPayload(attachment.name+" (spreadsheet text"+(result.truncated?", truncated":"")+")",result.text);}
    if(attachment.type==="application/vnd.openxmlformats-officedocument.wordprocessingml.document"){const selected=files.find(file=>file.name===attachment.name&&file.type===attachment.type&&file.size===attachment.size);const result=selected?.extractedText?{text:selected.extractedText,truncated:false}:await extractDocumentPayload(attachment,"docx");if(selected)selected.extractedText=result.text;return textPayload(attachment.name+" (Word text"+(result.truncated?", truncated":"")+")",result.text);}
    return attachment;
   }));
   await send(text||("Please review the attached file(s): "+files.map(file=>file.name).join(", ")),{attachments});files.forEach(file=>URL.revokeObjectURL(file.previewUrl));selectedFiles.splice(0,selectedFiles.length);renderAttachments();}catch(error){alert(error.message);}});
 function fileToPayload(item){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>{let data=reader.result;if(typeof data==="string"){const comma=data.indexOf(",");if(comma>=0)data="data:"+item.type+";base64,"+data.slice(comma+1);}resolve({name:item.name,type:item.type,size:item.size,data});};reader.onerror=()=>reject(new Error("Could not read "+item.name));reader.readAsDataURL(item.file);});}
 async function extractDocumentPayload(attachment,kind){const route=kind==="pdf"?"/api/documents/extract-pdf":"/api/documents/extract-office";const response=await fetch(API_BASE_URL+route,{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({data:attachment.data,kind})});const result=await response.json();if(response.status===401){location.href=window.location.origin+"/login.html";throw new Error("Please sign in again.");}if(!response.ok)throw new Error((attachment.name||"Document")+": "+(result.error||"Document extraction failed."));return result;}
 async function extractOfficeFile(item){if(item.extractedText)return {text:item.extractedText};const data=await fileToPayload(item);const result=await extractDocumentPayload(data,item.type.includes("spreadsheet")?"xlsx":"docx");item.extractedText=result.text;return result;}
 function textPayload(name,text){const encoded=btoa(unescape(encodeURIComponent(text)));return {name,type:"text/plain",data:"data:text/plain;base64,"+encoded};}
async function send(text,{regenerate=false,editMessageId=null,target=null,userNode=null,attachments=[]}={}){
 if(busy)return;busy=true;lastUserText=text;activeRequestController=new AbortController();
 if(!regenerate&&!editMessageId)userNode=append("user",text);
 const pending=target||append("assistant","");pending.classList.add("pending");
 const answer=document.createElement("div");answer.className="message-body";pending.replaceChildren(answer);
 const stopButton=document.querySelector("#stopGeneration");if(stopButton)stopButton.hidden=false;
 let accumulated="",meta=null,buffer="";
 try{
  const body={message:text,model:document.querySelector("#modelSelect")?.value||"auto",webSearch:!!document.querySelector("#webSearchToggle")?.checked,useMemory:document.querySelector("#memoryToggle")?.checked!==false,stream:true};
  if(currentConversationId)body.conversationId=currentConversationId;if(regenerate)body.regenerate=true;if(editMessageId)body.editMessageId=editMessageId;if(attachments.length)body.attachments=attachments;
  const response=await fetch(API_BASE_URL+"/api/chat",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal:activeRequestController.signal});
  if(!response.ok){const errorData=await response.json().catch(()=>({}));if(response.status===401){location.href=window.location.origin+"/login.html";return;}throw new Error(errorData.error||"Request failed");}
  if(!response.body?.getReader)throw new Error("This browser does not support live streaming.");
  const reader=response.body.getReader(),decoder=new TextDecoder();
  const handleLine=(line)=>{if(!line.startsWith("data:"))return;const raw=line.slice(5).trim();if(!raw)return;let event;try{event=JSON.parse(raw);}catch(_){return;}
   if(event.type==="token"){accumulated+=event.token||"";renderMarkdown(answer,accumulated);}
   else if(event.type==="done"){meta=event;}
   else if(event.type==="error")throw new Error(event.error||"Streaming failed.");
  };
  while(true){const {value,done}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});const lines=buffer.split("\n");buffer=lines.pop()||"";for(const line of lines)handleLine(line);}
  if(buffer.trim())handleLine(buffer);
  if(!meta)throw new Error("The stream ended before the response was saved.");
  currentConversationId=meta.conversationId;if(userNode)userNode.dataset.messageId=meta.userMessageId;
  if(Array.isArray(meta.sources)&&meta.sources.length){const sourceBox=document.createElement("section");sourceBox.className="web-sources";const heading=document.createElement("strong");heading.textContent="Sources";sourceBox.append(heading);meta.sources.forEach((source,index)=>{const link=document.createElement("a");link.href=source.url;link.target="_blank";link.rel="noopener noreferrer";link.textContent=(index+1)+". "+source.title;const excerpt=document.createElement("p");excerpt.textContent=source.content||"";const item=document.createElement("article");item.append(link,excerpt);sourceBox.append(item);});pending.append(sourceBox);}
  pending.classList.remove("pending");addAssistantActions(pending,text);loadConversationList();
 }catch(error){
  pending.classList.remove("pending");
  if(error.name==="AbortError"){if(accumulated){const note=document.createElement("p");note.className="stream-status";note.textContent="Generation stopped. This partial response was not saved.";pending.append(note);}else answer.textContent="Generation stopped.";}
  else{answer.textContent=accumulated?accumulated+"\n\n[Streaming interrupted: "+error.message+"]":"Could not get a response: "+error.message;}
 }finally{busy=false;activeRequestController=null;if(stopButton)stopButton.hidden=true;}
}

function addAssistantActions(node,prompt,{canRegenerate=true}={}){if(node.querySelector(".message-tools"))return;const tools=document.createElement("div");tools.className="message-tools";const copy=document.createElement("button");copy.type="button";copy.textContent="Copy";copy.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(node.querySelector(".message-body")?.textContent||"");copy.textContent="Copied";}catch(_){copy.textContent="Copy unavailable";}});const speak=document.createElement("button");speak.type="button";speak.textContent="Read aloud";speak.addEventListener("click",()=>{if(!("speechSynthesis" in window)||!("SpeechSynthesisUtterance" in window)){speak.textContent="Not supported";return;}if(window.speechSynthesis.speaking){window.speechSynthesis.cancel();speak.textContent="Read aloud";return;}const text=node.querySelector(".message-body")?.innerText||"";if(!text)return;window.speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(text);utterance.lang=/[\\u0980-\\u09FF]/.test(text)?"bn-BD":"en-US";utterance.rate=1;utterance.onend=()=>{speak.textContent="Read aloud";};utterance.onerror=()=>{speak.textContent="Read aloud";};speak.textContent="Stop";window.speechSynthesis.speak(utterance);});const regen=document.createElement("button");regen.type="button";regen.textContent="Regenerate";regen.addEventListener("click",()=>send(prompt,{regenerate:true,target:node}));if(canRegenerate)tools.append(regen);tools.append(speak,copy);node.append(tools);}
function append(role,text,{id=null,canEdit=true}={}){messages.querySelector(".welcome")?.remove();const el=document.createElement("div");el.className="message "+role;if(id)el.dataset.messageId=id;const body=document.createElement("div");body.className="message-body";if(role==="assistant")renderMarkdown(body,text);else body.textContent=text;el.append(body);if(role==="user"&&canEdit){const edit=document.createElement("button");edit.type="button";edit.className="message-edit";edit.textContent="Edit";edit.addEventListener("click",()=>{const next=prompt("Edit your message",body.textContent);if(next===null||!next.trim())return;const assistant=el.nextElementSibling?.classList.contains("assistant")?el.nextElementSibling:null;body.textContent=next.trim();send(next.trim(),{editMessageId:Number(el.dataset.messageId)||null,target:assistant,userNode:el});});el.append(edit);}messages.append(el);messages.scrollTop=messages.scrollHeight;return el;}
}
