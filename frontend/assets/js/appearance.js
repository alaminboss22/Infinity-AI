export function setTheme(theme){if(!["dark","light"].includes(theme))return;document.documentElement.dataset.theme=theme;document.documentElement.style.colorScheme=theme;try{localStorage.setItem("infinity-theme",theme)}catch{}}
export function initAppearance(){
 let saved="dark";try{saved=localStorage.getItem("infinity-theme")||"dark"}catch{}
 setTheme(saved);
 const select=document.getElementById("themeSelect");
 if(select){select.value=saved;select.addEventListener("change",()=>setTheme(select.value));}
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",initAppearance,{once:true});else initAppearance();
