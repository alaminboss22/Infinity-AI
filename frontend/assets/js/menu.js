import { API_BASE_URL } from "./config.js";

export function initMenu(){
  const trigger=document.querySelector("#moreMenu");
  const menu=document.querySelector("#userMenu");
  const close=()=>{
    menu?.classList.add("hidden");
    trigger?.setAttribute("aria-expanded","false");
  };
  trigger?.addEventListener("click",()=>{
    const open=menu?.classList.contains("hidden");
    menu?.classList.toggle("hidden",!open);
    trigger?.setAttribute("aria-expanded",String(Boolean(open)));
  });
  document.addEventListener("click",event=>{
    if(menu&&!menu.contains(event.target)&&!trigger?.contains(event.target))close();
  });
  document.addEventListener("keydown",event=>{if(event.key==="Escape")close();});
  menu?.querySelectorAll("a").forEach(link=>link.addEventListener("click",close));
  document.querySelector("#signOut")?.addEventListener("click",async()=>{
    try{await fetch(API_BASE_URL+"/api/auth/logout",{method:"POST",credentials:"include"});}
    finally{location.href=window.location.origin+"/login.html";}
  });
}