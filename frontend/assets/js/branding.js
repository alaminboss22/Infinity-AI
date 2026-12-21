async function applyBranding(){
 try{
  const response=await fetch("/api/site-settings",{credentials:"same-origin",cache:"no-store"});
  if(!response.ok)return;
  const data=await response.json(),settings=data.settings||{};
  if(settings.siteTitle)document.title=location.pathname.startsWith("/admin/")?settings.siteTitle+" · Admin":settings.siteTitle;
  if(settings.siteDescription){let meta=document.querySelector('meta[name="description"]');if(!meta){meta=document.createElement("meta");meta.name="description";document.head.append(meta);}meta.content=settings.siteDescription;}
  if(settings.faviconUrl){let icon=document.querySelector('link[rel~="icon"]');if(!icon){icon=document.createElement("link");icon.rel="icon";document.head.append(icon);}icon.href=settings.faviconUrl;}
 }catch(_){}
}
applyBranding();
