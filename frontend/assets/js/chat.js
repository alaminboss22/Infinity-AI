import { renderMarkdown } from "./markdown-renderer.js";
import { API_BASE_URL } from "./config.js";
import { initChatBackup } from "./backup.js";
import { initNotifications } from "./notifications.js";
let currentConversationId=null,busy=false,lastUserText="",activeRequestController=null;
async function loadModelCatalog(){const select=document.querySelector("#modelSelect");if(!select)return;try{const response=await fetch(API_BASE_URL+"/api/models",{credentials:"include"});if(!response.ok){document.dispatchEvent(new Event("infinity:model-catalog-loaded"));return;}const data=await response.json();const current=select.value;select.replaceChildren(new Option("Auto Select","auto"));for(const item of data.models||[]){const option=new Option(item.display_name+" · "+item.provider,item.value);option.title=item.description||item.model_id;select.append(option);}if(Array.from(select.options).some(option=>option.value===current))select.value=current;document.dispatchEvent(new Event("infinity:model-catalog-loaded"));}catch(error){console.warn("Model catalog unavailable",error);document.dispatchEvent(new Event("infinity:model-catalog-loaded"));}}

export function resetChat(){
  currentConversationId=null;
  lastUserText="";
  const root=document.querySelector("#messages");
  if(!root)return;
  root.replaceChildren();
  const welcome=document.createElement("div");
  welcome.className="welcome";
  const mark=document.createElement("div");
  mark.className="welcome-mark";
  const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
  svg.setAttribute("class","ui-icon");
  svg.setAttribute("viewBox","0 0 24 24");
  svg.setAttribute("aria-hidden","true");
  const path=document.createElementNS("http://www.w3.org/2000/svg","path");
  path.setAttribute("d","m12 2.8 2.3 6.9 6.9 2.3-6.9 2.3-2.3 6.9-2.3-6.9-6.9-2.3 6.9-2.3L12 2.8Z");
  svg.append(path);
  mark.append(svg);
  const heading=document.createElement("h1");
  heading.textContent="What can I help with?";
  const description=document.createElement("p");
  description.textContent="Your intelligent AI workspace";
  const suggestions=document.createElement("div");
  suggestions.className="prompt-suggestions";
  suggestions.setAttribute("aria-label","Suggested prompts");
  const prompts=[
    ["⌘","Write code","Build a website or app","Help me write a clean, responsive website."],
    ["✦","Get ideas","Explore possibilities","Give me creative ideas for a new project."],
    ["✎","Write content","Draft and improve text","Help me write and improve this content: "],
    ["◎","Learn something","Understand a topic","Explain this topic step by step: "]
  ];
  for(const [symbol,title,subtitle,prompt] of prompts){
    const button=document.createElement("button");
    button.type="button";
    button.className="prompt-suggestion";
    button.dataset.prompt=prompt;
    const icon=document.createElement("span");
    icon.setAttribute("aria-hidden","true");
    icon.textContent=symbol;
    const content=document.createElement("span");
    const strong=document.createElement("strong");
    strong.textContent=title;
    const small=document.createElement("small");
    small.textContent=subtitle;
    content.append(strong,small);
    button.append(icon,content);
    suggestions.append(button);
  }
  welcome.append(mark,heading,description,suggestions);
  root.append(welcome);
}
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
let chatFolders=[];
async function loadChatFolders(){const response=await fetch(API_BASE_URL+"/api/history/folders",{credentials:"include"});if(!response.ok)return;const data=await response.json();chatFolders=data.folders||[];const filter=document.querySelector("#chatFolderFilter");if(filter){const value=filter.value;filter.replaceChildren();for(const [v,label] of [["all","All chats"],["favorites","★ Favorites"],["unfiled","Unfiled"]]){const option=document.createElement("option");option.value=v;option.textContent=label;filter.append(option);}for(const folder of chatFolders){const option=document.createElement("option");option.value="folder:"+folder.id;option.textContent="📁 "+folder.name;filter.append(option);}filter.value=[...filter.options].some(o=>o.value===value)?value:"all";}}
async function updateConversation(id,changes){const response=await fetch(API_BASE_URL+"/api/history/"+id+"/organization",{method:"PATCH",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify(changes)});const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not update chat.");return data;}
function renderConversationItems(items){const root=document.querySelector("#historyList");if(!root)return;const filter=document.querySelector("#chatFolderFilter")?.value||"all";const visible=items.filter(item=>filter==="all"||(filter==="favorites"&&!!item.is_favorite)||(filter==="unfiled"&&!item.folder_id)||(filter.startsWith("folder:")&&Number(item.folder_id)===Number(filter.slice(7))));root.replaceChildren();for(const item of visible){const wrap=document.createElement("div");wrap.className="history-row";const link=document.createElement("button");link.type="button";link.className="history-item";link.textContent=(item.is_favorite?"★ ":"")+item.title;link.title=item.title;link.addEventListener("click",()=>openConversation(item.id).catch(e=>alert(e.message)));const actions=document.createElement("div");actions.className="history-actions";const favorite=document.createElement("button");favorite.type="button";favorite.textContent=item.is_favorite?"★":"☆";favorite.title="Toggle favorite";favorite.addEventListener("click",async()=>{try{await updateConversation(item.id,{isFavorite:!item.is_favorite});loadConversationList();}catch(e){alert(e.message);}});const organize=document.createElement("button");organize.type="button";organize.textContent="⋯";organize.title="Rename or move";organize.addEventListener("click",async()=>{const choice=prompt("Type: rename, folder, or remove-folder","rename");if(choice==="rename"){const title=prompt("New chat title",item.title);if(title?.trim())try{await updateConversation(item.id,{title:title.trim()});loadConversationList();}catch(e){alert(e.message);}}else if(choice==="folder"){const options=["0 · No folder",...chatFolders.map(f=>f.id+" · "+f.name)].join("\\n");const value=prompt("Enter folder ID (0 for no folder):\\n"+options,item.folder_id||"0");if(value!==null){const folderId=Number(value);if(Number.isInteger(folderId)&&folderId>=0)try{await updateConversation(item.id,{folderId:folderId||null});loadConversationList();}catch(e){alert(e.message);}}}else if(choice==="remove-folder"){if(confirm("Remove this chat's folder?"))try{await updateConversation(item.id,{folderId:null});loadConversationList();}catch(e){alert(e.message);}}});const del=document.createElement("button");del.type="button";del.className="history-delete";del.textContent="×";del.title="Delete conversation";del.addEventListener("click",async()=>{if(!confirm("Delete this conversation?"))return;const res=await fetch(API_BASE_URL+"/api/history/"+item.id,{method:"DELETE",credentials:"include"});if(res.ok){if(currentConversationId===Number(item.id))resetChat();loadConversationList();}});const share=document.createElement("button");share.type="button";share.textContent="↗";share.title="Create a 7-day read-only share link";share.addEventListener("click",async()=>{if(!confirm("Anyone with the link can read this conversation for 7 days. Continue?"))return;try{const response=await fetch(API_BASE_URL+"/api/shares/conversation/"+item.id,{method:"POST",credentials:"include"});const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not create share link.");const url=window.location.origin+"/share.html?token="+encodeURIComponent(data.token);try{await navigator.clipboard.writeText(url);alert("Share link copied. It expires in 7 days.");}catch(_){prompt("Copy this share link (expires in 7 days):",url);}}catch(error){alert(error.message);}});const revoke=document.createElement("button");revoke.type="button";revoke.textContent="⊘";revoke.title="Revoke share links";revoke.addEventListener("click",async()=>{if(!confirm("Revoke all active share links for this chat?"))return;try{const response=await fetch(API_BASE_URL+"/api/shares/conversation/"+item.id,{method:"DELETE",credentials:"include"});const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not revoke links.");alert("Active share links revoked.");}catch(error){alert(error.message);}});actions.append(favorite,organize,share,revoke,del);wrap.append(link,actions);root.append(wrap);}if(!visible.length)root.textContent="No chats in this view.";}
export async function loadConversationList(){const root=document.querySelector("#historyList");if(!root)return;try{await loadChatFolders();const response=await fetch(API_BASE_URL+"/api/history",{credentials:"include"});if(!response.ok)return;const data=await response.json();renderConversationItems(data.conversations||[]);}catch(_){root.textContent="Could not load history.";}}
export function initChat(){initChatBackup();initNotifications();const searchInput=document.querySelector("#chatSearchInput");let searchTimer=null;searchInput?.addEventListener("input",()=>{clearTimeout(searchTimer);const term=searchInput.value.trim();searchTimer=setTimeout(()=>searchConversationList(term),250);});const folderCreate=document.querySelector("#createChatFolder");folderCreate?.addEventListener("click",async()=>{const name=prompt("Folder name (max 60 characters):");if(!name?.trim())return;try{const response=await fetch(API_BASE_URL+"/api/history/folders",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:name.trim()})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not create folder.");await loadConversationList();}catch(error){alert(error.message);}});document.querySelector("#manageChatFolders")?.addEventListener("click",async()=>{if(!chatFolders.length){alert("No folders yet.");return;}const choices=chatFolders.map(f=>f.id+" · "+f.name).join("\\n");const id=Number(prompt("Enter folder ID:\\n"+choices));if(!Number.isSafeInteger(id)||id<1)return;const folder=chatFolders.find(f=>Number(f.id)===id);if(!folder)return;const action=prompt("Type rename or delete","rename");try{if(action==="rename"){const name=prompt("New folder name",folder.name);if(!name?.trim())return;const response=await fetch(API_BASE_URL+"/api/history/folders/"+id,{method:"PATCH",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:name.trim()})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not rename folder.");}else if(action==="delete"&&confirm("Delete folder? Chats will remain and become unfiled.")){const response=await fetch(API_BASE_URL+"/api/history/folders/"+id,{method:"DELETE",credentials:"include"});const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not delete folder.");}await loadConversationList();}catch(error){alert(error.message);}});document.querySelector("#chatFolderFilter")?.addEventListener("change",()=>loadConversationList());document.addEventListener("infinity:history-imported",()=>loadConversationList());const form=document.querySelector("#chatForm"),input=document.querySelector("#messageInput"),messages=document.querySelector("#messages"),model=document.querySelector("#modelSelect"),fileInput=document.querySelector("#attachmentInput"),preview=document.querySelector("#attachmentPreview");
 const selectedFiles=[];
 const modelPill=document.querySelector("#modelPill"),modelPillLabel=document.querySelector("#modelPillLabel");
 const modelSheet=document.querySelector("#modelSheet"),modelSheetBackdrop=document.querySelector("#modelSheetBackdrop"),modelChoices=document.querySelector("#modelChoices"),effortChoices=document.querySelector("#effortChoices");
 function shortModelName(option){if(!option)return "Auto Select";if(option.value==="auto")return "Auto Select";return option.textContent.split(" · ")[0].replace(/^Anthropic\s+/i,"").replace(/^Claude\s+/i,"");}
 function syncModelPill(){if(modelPillLabel)modelPillLabel.textContent=shortModelName(model?.selectedOptions?.[0]);}
 function renderModelChoices(){if(!modelChoices||!model)return;modelChoices.replaceChildren();Array.from(model.options).forEach(option=>{const button=document.createElement("button");button.type="button";button.className="model-choice"+(option.value===model.value?" is-selected":"");const label=document.createElement("span");label.textContent=shortModelName(option);const detail=document.createElement("small");detail.textContent=option.value==="auto"?"Automatically route to an available model":(option.textContent.split(" · ")[1]||"Available model");const copy=document.createElement("span");copy.append(label,detail);button.append(copy);if(option.value===model.value){const check=document.createElement("span");check.className="choice-check";check.textContent="✓";button.append(check);}button.addEventListener("click",()=>{model.value=option.value;model.dispatchEvent(new Event("change",{bubbles:true}));syncModelPill();renderModelChoices();closeModelSheet();});modelChoices.append(button);});syncModelPill();}
 document.addEventListener("infinity:model-catalog-loaded",renderModelChoices);renderModelChoices();
 function openModelSheet(){if(!modelSheet)return;renderModelChoices();modelSheet.classList.add("is-open");modelSheet.setAttribute("aria-hidden","false");if(modelSheetBackdrop)modelSheetBackdrop.hidden=false;modelPill?.setAttribute("aria-expanded","true");}
 function closeModelSheet(){modelSheet?.classList.remove("is-open");modelSheet?.setAttribute("aria-hidden","true");if(modelSheetBackdrop)modelSheetBackdrop.hidden=true;modelPill?.setAttribute("aria-expanded","false");}
 modelPill?.addEventListener("click",openModelSheet);
 document.querySelector("#closeModelSheet")?.addEventListener("click",closeModelSheet);
 modelSheetBackdrop?.addEventListener("click",closeModelSheet);
 model?.addEventListener("change",()=>{syncModelPill();renderModelChoices();});
 const effortSelect=document.querySelector("#effortSelect");
 function syncEffortChoices(){effortChoices?.querySelectorAll("[data-effort]").forEach(button=>button.classList.toggle("is-selected",button.dataset.effort===effortSelect?.value));}
 if(effortSelect){const savedEffort=localStorage.getItem("infinity_ai_effort")||"medium";if(Array.from(effortSelect.options).some(option=>option.value===savedEffort))effortSelect.value=savedEffort;effortSelect.addEventListener("change",()=>{localStorage.setItem("infinity_ai_effort",effortSelect.value);syncEffortChoices();});}
 effortChoices?.addEventListener("click",event=>{const button=event.target.closest("[data-effort]");if(!button||!effortSelect)return;effortSelect.value=button.dataset.effort;effortSelect.dispatchEvent(new Event("change",{bubbles:true}));syncEffortChoices();});
 syncEffortChoices();
 document.addEventListener("keydown",event=>{if(event.key==="Escape"&&modelSheet?.classList.contains("is-open"))closeModelSheet();});
 const updateViewport=()=>{const viewport=window.visualViewport;const height=viewport?.height||window.innerHeight;document.documentElement.style.setProperty("--viewport-height",Math.max(240,height)+"px");const dock=document.querySelector("#chatForm");if(dock)document.documentElement.style.setProperty("--composer-height",dock.getBoundingClientRect().height+"px");};
 const resizeMessageInput=()=>{if(!input)return;input.style.height="auto";const lineHeight=parseFloat(getComputedStyle(input).lineHeight)||23;const limit=lineHeight*5+18;input.style.height=Math.min(input.scrollHeight,limit)+"px";input.style.overflowY=input.scrollHeight>limit?"auto":"hidden";updateSendState();requestAnimationFrame(updateViewport);};
 const updateSendState=()=>{const ready=!!(input?.value.trim()||selectedFiles.length);const send=document.querySelector("#sendButton");if(send&&!busy){send.disabled=!ready;send.classList.toggle("is-ready",ready);send.setAttribute("aria-label",ready?"Send message":"Write a message");}};
 const viewport=window.visualViewport;const updateOnResize=()=>updateViewport();updateViewport();viewport?.addEventListener("resize",updateOnResize);viewport?.addEventListener("scroll",updateOnResize);window.addEventListener("resize",updateOnResize);
 if("ResizeObserver" in window){const dockObserver=new ResizeObserver(updateViewport);const dock=document.querySelector("#chatForm");if(dock)dockObserver.observe(dock);}
 input?.addEventListener("input",resizeMessageInput);input?.addEventListener("focus",()=>document.querySelector("#chatForm")?.classList.add("is-focused"));input?.addEventListener("blur",()=>document.querySelector("#chatForm")?.classList.remove("is-focused"));resizeMessageInput();
  const attachmentMenu=document.querySelector(".attachment-menu");
  // Accessible backdrop + outside-tap dismissal for the attachment sheet.
  const chatCard=document.querySelector(".chat-card");
  let attachmentBackdrop=document.querySelector("#attachmentSheetBackdrop");
  if(!attachmentBackdrop&&chatCard){
    attachmentBackdrop=document.createElement("button");
    attachmentBackdrop.type="button";
    attachmentBackdrop.id="attachmentSheetBackdrop";
    attachmentBackdrop.className="attachment-sheet-backdrop";
    attachmentBackdrop.setAttribute("aria-label","Close attachment options");
    attachmentBackdrop.setAttribute("aria-hidden","true");
    attachmentBackdrop.tabIndex=-1;
    chatCard.insertBefore(attachmentBackdrop,form);
  }
  const closeAttachmentSheet=()=>{
    if(attachmentMenu?.open)attachmentMenu.removeAttribute("open");
    attachmentBackdrop?.setAttribute("aria-hidden","true");
  };
  const syncAttachmentSheet=()=>{
    const isOpen=!!attachmentMenu?.open;
    attachmentBackdrop?.setAttribute("aria-hidden",String(!isOpen));
    if(attachmentBackdrop)attachmentBackdrop.tabIndex=isOpen?0:-1;
  };
  attachmentMenu?.addEventListener("toggle",syncAttachmentSheet);
  attachmentBackdrop?.addEventListener("click",closeAttachmentSheet);
  document.addEventListener("pointerdown",event=>{
    if(!attachmentMenu?.open||event.target===attachmentBackdrop)return;
    const panel=attachmentMenu.querySelector(".attachment-menu-panel");
    const summary=attachmentMenu.querySelector("summary");
    if(panel?.contains(event.target)||summary?.contains(event.target))return;
    closeAttachmentSheet();
  },true);
  document.addEventListener("keydown",event=>{
    if(event.key==="Escape"&&attachmentMenu?.open){
      closeAttachmentSheet();
      attachmentMenu.querySelector("summary")?.focus();
    }
  });

  const cameraInput=document.querySelector("#cameraInput"),photoInput=document.querySelector("#photoInput");
  document.querySelector("#takePhoto")?.addEventListener("click",()=>{attachmentMenu?.removeAttribute("open");cameraInput?.click();});
  document.querySelector("#choosePhotos")?.addEventListener("click",()=>{attachmentMenu?.removeAttribute("open");photoInput?.click();});
  document.querySelector("#chooseFiles")?.addEventListener("click",()=>{attachmentMenu?.removeAttribute("open");fileInput?.click();});
  document.querySelector("#attachmentWebSearch")?.addEventListener("click",()=>{
    const toggle=document.querySelector("#webSearchToggle");
    if(toggle){toggle.checked=true;toggle.dispatchEvent(new Event("change",{bubbles:true}));}
    attachmentMenu?.removeAttribute("open");
  });

 messages.addEventListener("click",event=>{
  const suggestion=event.target.closest(".prompt-suggestion");
  if(!suggestion)return;
  input.value=suggestion.dataset.prompt||"";
  input.dispatchEvent(new Event("input",{bubbles:true}));
  input.focus();
 });
 const savedPrompt=sessionStorage.getItem("infinity_ai_prompt_draft");if(savedPrompt){input.value=savedPrompt;sessionStorage.removeItem("infinity_ai_prompt_draft");input.dispatchEvent(new Event("input",{bubbles:true}));input.focus();}
 const savedTemplate=sessionStorage.getItem("infinity_ai_template_draft");if(savedTemplate){input.value=savedTemplate;sessionStorage.removeItem("infinity_ai_template_draft");input.dispatchEvent(new Event("input",{bubbles:true}));input.focus();}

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
  micButton.hidden=false;
  micButton.disabled=!speechSupported;
  if(!speechSupported){micButton.title="Voice input is not supported in this browser";micButton.setAttribute("aria-label","Voice input unavailable");}
  if(speechSupported){
   const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
   recognition=new SpeechRecognition();recognition.lang="bn-BD";recognition.continuous=true;recognition.interimResults=true;
   recognition.addEventListener("result",event=>{let finalText="",interimText="";for(let i=event.resultIndex;i<event.results.length;i++){const part=event.results[i][0].transcript;if(event.results[i].isFinal)finalText+=part;else interimText+=part;}if(finalText){input.value=(input.value.trim()?input.value.trim()+" ":"")+finalText;input.dispatchEvent(new Event("input",{bubbles:true}));}micButton.title=interimText?"শুনছি: "+interimText:"ভয়েস ইনপুট চালু";});
   recognition.addEventListener("end",()=>{recording=false;micButton.classList.remove("recording");micButton.setAttribute("aria-label","Voice input");micButton.title="Voice input";});
   recognition.addEventListener("error",event=>{recording=false;micButton.classList.remove("recording");micButton.setAttribute("aria-label","Voice input");micButton.title="Voice input";if(event.error!=="no-speech"&&event.error!=="aborted")alert("Voice input error: "+event.error);});
   micButton.addEventListener("click",()=>{if(recording){recognition.stop();recording=false;return;}try{recognition.start();recording=true;micButton.classList.add("recording");micButton.setAttribute("aria-label","Stop voice input");micButton.title="Stop voice input";}catch(_){alert("Voice input could not start. Please try again.");}});
  }
 }
 function renderAttachments(){
  if(!preview)return;
  preview.replaceChildren();
  selectedFiles.forEach((item,index)=>{
    const chip=document.createElement("div");
    chip.className="attachment-chip";
    if(item.type.startsWith("image/")){
      const img=document.createElement("img");img.src=item.previewUrl;img.alt=item.name;chip.append(img);
    }else if(item.type.startsWith("video/")){
      const video=document.createElement("video");video.src=item.previewUrl;video.muted=true;video.playsInline=true;video.preload="metadata";chip.append(video);
    }else{
      const extension=(item.name.split(".").pop()||"FILE").toUpperCase().slice(0,6);
      const tag=document.createElement("span");tag.textContent=extension;tag.className="attachment-type";chip.append(tag);
      if(item.type==="application/pdf"){
        const open=document.createElement("button");open.type="button";open.textContent="Preview";open.title="Open PDF preview";open.addEventListener("click",()=>window.open(item.previewUrl,"_blank","noopener"));chip.append(open);
      }else if(item.type==="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"||item.type==="application/vnd.openxmlformats-officedocument.wordprocessingml.document"){
        const open=document.createElement("button");open.type="button";open.textContent="Preview";open.addEventListener("click",async()=>{
          const tab=window.open("about:blank","_blank");if(!tab){alert("Allow pop-ups to preview this document.");return;}tab.opener=null;
          try{const extracted=await extractOfficeFile(item);const url=URL.createObjectURL(new Blob([extracted.text],{type:"text/plain;charset=utf-8"}));tab.location.href=url;setTimeout(()=>URL.revokeObjectURL(url),60000);}
          catch(error){tab.close();alert(error.message);}
        });chip.append(open);
      }
    }
    const name=document.createElement("span");name.className="attachment-name";name.textContent=item.name;name.title=item.name;
    const remove=document.createElement("button");remove.type="button";remove.className="attachment-remove";remove.textContent="×";remove.setAttribute("aria-label","Remove "+item.name);
    remove.addEventListener("click",()=>{URL.revokeObjectURL(item.previewUrl);selectedFiles.splice(index,1);renderAttachments();});
    chip.append(name,remove);preview.append(chip);
  });
  preview.hidden=selectedFiles.length===0;
  updateSendState();
  requestAnimationFrame(updateViewport);
}
 function addFilesFromPicker(picker){const files=Array.from(picker?.files||[]);for(const file of files){if(selectedFiles.length>=5){alert("Maximum 5 attachments.");break;}if(file.size>5*1024*1024){alert(file.name+" is larger than 5 MB.");continue;}const extension=file.name.split(".").pop().toLowerCase();const extensionTypes={xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",pdf:"application/pdf",csv:"text/csv",md:"text/markdown",txt:"text/plain",json:"application/json",png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp",gif:"image/gif"};const type=extensionTypes[extension]||file.type||"";const allowed=["image/png","image/jpeg","image/webp","image/gif","application/pdf","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","application/vnd.openxmlformats-officedocument.wordprocessingml.document","text/plain","text/markdown","text/csv","application/json"];if(!allowed.includes(type)){alert("Unsupported file: "+file.name);continue;}if(selectedFiles.some(x=>x.name===file.name&&x.size===file.size))continue;selectedFiles.push({file,name:file.name,type,size:file.size,previewUrl:URL.createObjectURL(file),extractedText:null});}if(picker)picker.value="";renderAttachments();}
  [fileInput,photoInput,cameraInput].filter(Boolean).forEach(picker=>picker.addEventListener("change",()=>addFilesFromPicker(picker)));
  updateSendState();
  if(!form||!input||!messages)return;
  const sendButton=document.querySelector("#sendButton");
  const sendIcon='<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';
  const stopIcon='<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';
  sendButton?.addEventListener("click",event=>{if(busy){event.preventDefault();activeRequestController?.abort();}});
  form.addEventListener("submit",async e=>{e.preventDefault();const text=input.value.trim();if(!text&&!selectedFiles.length)return;const files=selectedFiles.slice();input.value="";resizeMessageInput();try{let attachments=await Promise.all(files.map(fileToPayload));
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
  if(sendButton){sendButton.disabled=false;sendButton.innerHTML=stopIcon;sendButton.setAttribute("aria-label","Stop generation");sendButton.title="Stop generation";sendButton.classList.add("is-stopping");sendButton.classList.remove("is-ready");}
 if(!regenerate&&!editMessageId)userNode=append("user",text);
 const pending=target||append("assistant","");pending.classList.add("pending");
 const answer=document.createElement("div");answer.className="message-body";pending.replaceChildren(answer);
 const stopButton=document.querySelector("#stopGeneration");if(stopButton)stopButton.hidden=false;
 let accumulated="",meta=null,buffer="";
 try{
  const body={message:text,model:document.querySelector("#modelSelect")?.value||"auto",personaId:document.querySelector("#personaSelect")?.value||null,webSearch:!!document.querySelector("#webSearchToggle")?.checked,useMemory:document.querySelector("#memoryToggle")?.checked!==false,useKnowledgeBase:!!document.querySelector("#knowledgeToggle")?.checked,knowledgeCollectionIds:Array.from(document.querySelector("#knowledgeCollectionFilter")?.selectedOptions||[]).map(option=>Number(option.value)).filter(Number.isSafeInteger),knowledgeDocumentIds:Array.from(document.querySelector("#knowledgeDocumentFilter")?.selectedOptions||[]).map(option=>Number(option.value)).filter(Number.isSafeInteger),stream:true};
  if(currentConversationId)body.conversationId=currentConversationId;if(regenerate)body.regenerate=true;if(editMessageId)body.editMessageId=editMessageId;if(attachments.length)body.attachments=attachments;
  const response=await fetch(API_BASE_URL+"/api/chat",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal:activeRequestController.signal});
  if(!response.ok){const errorData=await response.json().catch(()=>({}));if(response.status===401){location.href=window.location.origin+"/login.html";return;}throw new Error(errorData.error||"Request failed");}
  if(!response.body?.getReader)throw new Error("This browser does not support live streaming.");
  const reader=response.body.getReader(),decoder=new TextDecoder();
  const handleLine=(line)=>{if(!line.startsWith("data:"))return;const raw=line.slice(5).trim();if(!raw)return;let event;try{event=JSON.parse(raw);}catch(_){return;}
   if(event.type==="token"){const follow=isNearLatest();accumulated+=event.token||"";renderMarkdown(answer,accumulated);if(follow)messages.scrollTop=messages.scrollHeight;}
   else if(event.type==="done"){meta=event;}
   else if(event.type==="error")throw new Error(event.error||"Streaming failed.");
  };
  while(true){const {value,done}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});const lines=buffer.split("\n");buffer=lines.pop()||"";for(const line of lines)handleLine(line);}
  if(buffer.trim())handleLine(buffer);
  if(!meta)throw new Error("The stream ended before the response was saved.");
  currentConversationId=meta.conversationId;if(userNode)userNode.dataset.messageId=meta.userMessageId;
  if(Array.isArray(meta.sources)&&meta.sources.length){const sourceBox=document.createElement("section");sourceBox.className="web-sources";const heading=document.createElement("strong");heading.textContent="Sources";sourceBox.append(heading);meta.sources.forEach((source,index)=>{const item=document.createElement("article");if(source.type==="knowledge"){const label=document.createElement("strong");label.textContent=(source.reference||("KB-"+(index+1)))+" · "+source.title+" ("+(source.collection||"Unfiled")+" / "+(source.category||"General")+")";item.append(label);}else{const link=document.createElement("a");link.href=source.url;link.target="_blank";link.rel="noopener noreferrer";link.textContent=(index+1)+". "+source.title;item.append(link);}const excerpt=document.createElement("p");excerpt.textContent=source.excerpt||source.content||"";item.append(excerpt);sourceBox.append(item);});pending.append(sourceBox);}
  pending.classList.remove("pending");addAssistantActions(pending,text);loadConversationList();
 }catch(error){
  pending.classList.remove("pending");
  if(error.name==="AbortError"){if(accumulated){const note=document.createElement("p");note.className="stream-status";note.textContent="Generation stopped. This partial response was not saved.";pending.append(note);}else answer.textContent="Generation stopped.";}
  else{answer.textContent=accumulated?accumulated+"\n\n[Streaming interrupted: "+error.message+"]":"Could not get a response: "+error.message;}
 }finally{busy=false;activeRequestController=null;if(stopButton)stopButton.hidden=true;if(sendButton){sendButton.innerHTML=sendIcon;sendButton.setAttribute("aria-label","Send message");sendButton.title="Send message";sendButton.classList.remove("is-stopping");updateSendState();}}
}

function addAssistantActions(node,prompt,{canRegenerate=true}={}){if(node.querySelector(".message-tools"))return;const tools=document.createElement("div");tools.className="message-tools";const copy=document.createElement("button");copy.type="button";copy.textContent="Copy";copy.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(node.querySelector(".message-body")?.textContent||"");copy.textContent="Copied";}catch(_){copy.textContent="Copy unavailable";}});const speak=document.createElement("button");speak.type="button";speak.textContent="Read aloud";speak.addEventListener("click",()=>{if(!("speechSynthesis" in window)||!("SpeechSynthesisUtterance" in window)){speak.textContent="Not supported";return;}if(window.speechSynthesis.speaking){window.speechSynthesis.cancel();speak.textContent="Read aloud";return;}const text=node.querySelector(".message-body")?.innerText||"";if(!text)return;window.speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(text);utterance.lang=/[\\u0980-\\u09FF]/.test(text)?"bn-BD":"en-US";utterance.rate=1;utterance.onend=()=>{speak.textContent="Read aloud";};utterance.onerror=()=>{speak.textContent="Read aloud";};speak.textContent="Stop";window.speechSynthesis.speak(utterance);});const regen=document.createElement("button");regen.type="button";regen.textContent="Regenerate";regen.addEventListener("click",()=>send(prompt,{regenerate:true,target:node}));if(canRegenerate)tools.append(regen);tools.append(speak,copy);node.append(tools);}
function isNearLatest(){return messages.scrollHeight-messages.scrollTop-messages.clientHeight<140;}
function append(role,text,{id=null,canEdit=true}={}){const shouldFollow=role==="user"||isNearLatest();messages.querySelector(".welcome")?.remove();const el=document.createElement("div");el.className="message "+role;if(id)el.dataset.messageId=id;const body=document.createElement("div");body.className="message-body";if(role==="assistant")renderMarkdown(body,text);else body.textContent=text;el.append(body);if(role==="user"&&canEdit){const edit=document.createElement("button");edit.type="button";edit.className="message-edit";edit.textContent="Edit";edit.addEventListener("click",()=>{const next=prompt("Edit your message",body.textContent);if(next===null||!next.trim())return;const assistant=el.nextElementSibling?.classList.contains("assistant")?el.nextElementSibling:null;body.textContent=next.trim();send(next.trim(),{editMessageId:Number(el.dataset.messageId)||null,target:assistant,userNode:el});});el.append(edit);}messages.append(el);if(shouldFollow)requestAnimationFrame(()=>{messages.scrollTop=messages.scrollHeight;});return el;}
}

async function loadPersonaCatalog(){const select=document.querySelector("#personaSelect");if(!select)return;try{const response=await fetch(API_BASE_URL+"/api/personas",{credentials:"include"});if(!response.ok)return;const data=await response.json();const saved=localStorage.getItem("infinity_ai_active_persona")||"";select.replaceChildren(new Option("Default Assistant",""));for(const persona of data.personas||[])select.append(new Option(persona.name,persona.id));if(Array.from(select.options).some(option=>option.value===saved))select.value=saved;select.addEventListener("change",()=>{if(select.value)localStorage.setItem("infinity_ai_active_persona",select.value);else localStorage.removeItem("infinity_ai_active_persona");});}catch(error){console.warn("Persona list unavailable",error);}}
async function loadKnowledgeDocuments(){const select=document.querySelector("#knowledgeDocumentFilter");if(!select)return;try{const response=await fetch(API_BASE_URL+"/api/knowledge/selectable-documents",{credentials:"include"});if(!response.ok)return;const data=await response.json();select.replaceChildren();for(const doc of data.documents||[]){const option=new Option(doc.title+" · "+doc.access, String(doc.id));option.title=doc.category||"General";select.append(option);}select.title="Choose specific documents. Leave all unselected to use all permitted documents.";}catch(error){console.warn("Knowledge documents unavailable",error);}}
async function loadKnowledgeCollections(){const select=document.querySelector("#knowledgeCollectionFilter");if(!select)return;try{const response=await fetch(API_BASE_URL+"/api/knowledge/collections",{credentials:"include"});if(!response.ok)return;const data=await response.json();select.replaceChildren();for(const collection of data.collections||[])select.add(new Option(collection.name+" ("+collection.document_count+")",String(collection.id)));select.title="Choose one or more collections. Leave all unselected to search all your documents.";}catch(error){console.warn("Knowledge collections unavailable",error);}}
loadModelCatalog();
loadPersonaCatalog();
loadKnowledgeCollections();
loadKnowledgeDocuments();
