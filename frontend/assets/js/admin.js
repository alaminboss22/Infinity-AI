import { API_BASE_URL } from "./config.js";
async function adminFetch(path,options={}){const response=await fetch(API_BASE_URL+"/api/admin/"+path,{credentials:"include",...options,headers:{"content-type":"application/json",...(options.headers||{})}});if(response.status===401){location.href=API_BASE_URL+"/login.html";throw new Error("Sign in required");}const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"Admin request failed");return data;}
async function loadOverview(){const root=document.querySelector("[data-admin-overview]");if(!root)return;try{const data=await adminFetch("overview");const u=root.querySelector("[data-total-users]");if(u)u.textContent=String(data.totalUsers);const r=root.querySelector("[data-total-requests]");if(r)r.textContent=String(data.totalRequests);}catch(error){const status=root.querySelector("[data-admin-status]");if(status)status.textContent=error.message;}}
async function loadUsers(){const body=document.querySelector("#usersTableBody");if(!body)return;try{const data=await adminFetch("users");body.replaceChildren();for(const user of data.users){const row=document.createElement("tr");for(const value of [user.id,user.name,user.email,user.role,user.status,user.plan_code||'free',new Date(user.created_at).toLocaleDateString()]){const cell=document.createElement("td");cell.textContent=String(value??"");row.append(cell);}const action=document.createElement("td");if(user.id!==undefined){const role=document.createElement("select");for(const value of ["user","admin"]){const option=document.createElement("option");option.value=value;option.textContent=value;role.append(option);}role.value=user.role;role.disabled=user.status==="deleted";role.addEventListener("change",async()=>{role.disabled=true;try{await adminFetch("users/"+user.id+"/role",{method:"PATCH",body:JSON.stringify({role:role.value})});document.querySelector("#usersStatus").textContent="Role updated.";await loadUsers();}catch(error){document.querySelector("#usersStatus").textContent=error.message;role.value=user.role;role.disabled=false;}});action.append(role);const planSelect=document.createElement("select");for(const code of ["free","plus","pro"]){const option=document.createElement("option");option.value=code;option.textContent="Plan: "+code.toUpperCase();planSelect.append(option);}planSelect.value=user.plan_code||"free";planSelect.disabled=user.status==="deleted";planSelect.addEventListener("change",async()=>{planSelect.disabled=true;try{await adminFetch("users/"+user.id+"/plan",{method:"PATCH",body:JSON.stringify({planCode:planSelect.value})});document.querySelector("#usersStatus").textContent="User plan updated.";await loadUsers();}catch(error){document.querySelector("#usersStatus").textContent=error.message;planSelect.value=user.plan_code||"free";planSelect.disabled=false;}});action.append(planSelect);if(user.role!=="admin"){const button=document.createElement("button");button.type="button";button.textContent=user.status==="deleted"?"Deleted":user.status==="active"?"Suspend":"Activate";button.disabled=user.status==="deleted";if(user.status!=="deleted")button.addEventListener("click",async()=>{button.disabled=true;try{await adminFetch("users/"+user.id+"/status",{method:"PATCH",body:JSON.stringify({status:user.status==="active"?"suspended":"active"})});await loadUsers();}catch(error){document.querySelector("#usersStatus").textContent=error.message;button.disabled=false;}});action.append(button);}const permissions=document.createElement("a");permissions.href="mcp-permissions.html?user="+encodeURIComponent(user.id);permissions.textContent="MCP Access";permissions.style.marginLeft="8px";action.append(permissions);}row.append(action);body.append(row);}const status=document.querySelector("#usersStatus");if(status)status.textContent=data.users.length+" users loaded.";}catch(error){const status=document.querySelector("#usersStatus");if(status)status.textContent=error.message;}}

async function loadAnalytics(){
 const summary=document.querySelector("[data-analytics-summary]"),body=document.querySelector("[data-provider-analytics]");
 if(!summary&&!body)return;
 try{
  const data=await adminFetch("analytics");
  const t=data.totals||{};
  if(summary)summary.textContent="Requests: "+Number(t.requests||0)+" · Successful: "+Number(t.successful||0)+" · Failed: "+Number(t.failed||0)+" · Input tokens: "+(t.inputTokens??"N/A")+" · Output tokens: "+(t.outputTokens??"N/A");
  if(body){body.replaceChildren();for(const p of data.providers||[]){const tr=document.createElement("tr");for(const v of [p.provider,p.requests,p.inputTokens??"—",p.outputTokens??"—",Math.round(Number(p.avgDurationMs||0))]){const td=document.createElement("td");td.textContent=String(v);tr.append(td);}body.append(tr);}}
 }catch(e){if(summary)summary.textContent=e.message;}
}
async function loadProviderHealth(){
 const root=document.querySelector("[data-provider-health]");if(!root)return;
 try{const data=await adminFetch("provider-health");root.replaceChildren();for(const p of data.providers||[]){const line=document.createElement("p");line.textContent=p.provider+" · "+p.status+" · key: "+(p.keySource||"none");root.append(line);}}
 catch(e){root.textContent=e.message;}
}
loadOverview();loadUsers();loadAnalytics();loadProviderHealth();
const announcementForm=document.querySelector("#announcementForm");
announcementForm?.addEventListener("submit",async event=>{
 event.preventDefault();
 const status=document.querySelector("#announcementStatus");
 const submit=announcementForm.querySelector('button[type="submit"]');
 const form=new FormData(announcementForm);
 const payload={title:String(form.get("title")||"").trim(),body:String(form.get("body")||"").trim(),type:String(form.get("type")||"info")};
 if(!payload.title||!payload.body)return;
 submit.disabled=true;if(status)status.textContent="Sending announcement…";
 try{const result=await adminFetch("announcements",{method:"POST",body:JSON.stringify(payload)});if(status)status.textContent="Announcement sent to "+result.recipientCount+" active user accounts.";announcementForm.reset();}
 catch(error){if(status)status.textContent=error.message;}
 finally{submit.disabled=false;}
});

async function loadModelCatalog(){const root=document.querySelector("#modelCatalogList");if(!root)return;try{const data=await adminFetch("models");root.replaceChildren();for(const model of data.models||[]){const row=document.createElement("p");const label=document.createElement("span");label.textContent=model.display_name+" ("+model.provider+" / "+model.model_id+") ";const toggle=document.createElement("button");toggle.type="button";toggle.textContent=model.enabled?"Disable":"Enable";toggle.addEventListener("click",async()=>{toggle.disabled=true;try{await adminFetch("models/"+model.id,{method:"PATCH",body:JSON.stringify({enabled:!model.enabled})});await loadModelCatalog();}catch(error){document.querySelector("#modelCatalogStatus").textContent=error.message;toggle.disabled=false;}});row.append(label,toggle);root.append(row);}}catch(error){root.textContent=error.message;}}
const modelCatalogForm=document.querySelector("#modelCatalogForm");
modelCatalogForm?.addEventListener("submit",async event=>{event.preventDefault();const form=new FormData(modelCatalogForm),payload={provider:String(form.get("provider")),modelId:String(form.get("modelId")||"").trim(),displayName:String(form.get("displayName")||"").trim(),description:String(form.get("description")||"").trim()};const status=document.querySelector("#modelCatalogStatus"),button=modelCatalogForm.querySelector('button[type="submit"]');button.disabled=true;try{await adminFetch("models",{method:"POST",body:JSON.stringify(payload)});status.textContent="Model added.";modelCatalogForm.reset();await loadModelCatalog();}catch(error){status.textContent=error.message;}finally{button.disabled=false;}});
loadModelCatalog();

async function loadUsageLogs(){
 const body=document.querySelector("[data-usage-logs]");if(!body)return;
 try{
  const data=await adminFetch("usage-logs");body.replaceChildren();
  for(const log of data.logs||[]){
   const row=document.createElement("tr");
   const values=[log.id,log.email,log.provider||"—",log.model||"—",log.status,log.input_tokens??"—",log.output_tokens??"—",log.duration_ms,log.created_at?new Date(log.created_at).toLocaleString():"—"];
   for(const value of values){const cell=document.createElement("td");cell.textContent=String(value??"");row.append(cell);}
   body.append(row);
  }
  const status=document.querySelector("[data-usage-log-status]");if(status)status.textContent=(data.logs||[]).length+" recent requests loaded.";
 }catch(error){const status=document.querySelector("[data-usage-log-status]");if(status)status.textContent=error.message;}
}
loadUsageLogs();
