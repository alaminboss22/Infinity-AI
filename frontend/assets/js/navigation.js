import { API_BASE_URL } from "./config.js";
import { resetChat,loadConversationList } from "./chat.js";

export function initNavigation(){
  const btn=document.querySelector("#mobileMenu");
  const sidebar=document.querySelector("#sidebar");
  const backdrop=document.querySelector("#sidebarBackdrop");
  const setOpen=open=>{
    sidebar?.classList.toggle("open",open);
    if(backdrop)backdrop.hidden=!open;
    btn?.setAttribute("aria-expanded",String(open));
    btn?.setAttribute("aria-label",open?"Close navigation":"Open navigation");
  };
  btn?.addEventListener("click",()=>setOpen(!sidebar?.classList.contains("open")));
  backdrop?.addEventListener("click",()=>setOpen(false));
  document.addEventListener("keydown",event=>{if(event.key==="Escape")setOpen(false);});
  sidebar?.querySelectorAll("a").forEach(link=>link.addEventListener("click",()=>setOpen(false)));

  const adminLink=document.querySelector("#adminLink");
  if(adminLink){
    if(document.documentElement.dataset.role==="admin"){
      adminLink.hidden=false;
      adminLink.href=API_BASE_URL+"/admin/";
    }else adminLink.remove();
  }
  document.querySelector("#newChat")?.addEventListener("click",()=>{
    resetChat();
    document.querySelector("#messageInput")?.focus();
    setOpen(false);
  });
  loadConversationList();
}