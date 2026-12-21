async function applyBranding(){
 try{
  const response=await fetch("/api/site-settings",{credentials:"same-origin",cache:"no-store"});
  if(!response.ok)return;
  const data=await response.json(),settings=data.settings||{};
  if(settings.siteTitle)document.title=location.pathname.startsWith("/admin/")?settings.siteTitle+" · Admin":settings.siteTitle;
  if(settings.siteDescription){let meta=document.querySelector('meta[name="description"]');if(!meta){meta=document.createElement("meta");meta.name="description";document.head.append(meta);}meta.content=settings.siteDescription;}
  const setMeta=(property,content)=>{let tag=document.querySelector('meta[property="'+property+'"]');if(!tag){tag=document.createElement("meta");tag.setAttribute("property",property);document.head.append(tag);}tag.content=content;};
  const absolute=value=>new URL(value,location.origin).href;
  const title=settings.siteTitle||document.title;
  const description=settings.siteDescription||"Your intelligent AI workspace.";
  const image=absolute(settings.socialImageUrl||"/assets/social-preview.svg");
  setMeta("og:type","website");setMeta("og:site_name",title);setMeta("og:title",title);setMeta("og:description",description);setMeta("og:url",location.origin+"/");setMeta("og:image",image);setMeta("og:image:alt",title+" — website preview");
  let twitter=document.querySelector('meta[name="twitter:card"]');if(!twitter){twitter=document.createElement("meta");twitter.name="twitter:card";document.head.append(twitter);}twitter.content="summary_large_image";
  const setTwitter=(name,value)=>{let tag=document.querySelector('meta[name="'+name+'"]');if(!tag){tag=document.createElement("meta");tag.name=name;document.head.append(tag);}tag.content=value;};
  setTwitter("twitter:title",title);setTwitter("twitter:description",description);setTwitter("twitter:image",image);
  if(settings.faviconUrl){let icon=document.querySelector('link[rel~="icon"]');if(!icon){icon=document.createElement("link");icon.rel="icon";document.head.append(icon);}icon.href=settings.faviconUrl;}
 }catch(_){}
}
applyBranding();
