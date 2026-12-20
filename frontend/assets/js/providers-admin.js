import {API_BASE_URL} from "./config.js";
const rows=document.querySelector("#providerRows"),status=document.querySelector("#providerStatus");
let providers=[];
async function request(path,options={}){const r=await fetch(API_BASE_URL+"/api/admin/"+path,{credentials:"include",headers:{"Content-Type":"application/json"},...options});if(r.status===401||r.status===403)throw new Error("Admin sign-in required.");const data=await r.json();if(!r.ok)throw new Error(data.error||"Request failed");return data;}
function render(){rows.replaceChildren();for(const p of providers){const card=document.createElement("div");card.className="provider-setting";card.style.cssText="display:grid;grid-template-columns:1fr 100px 90px 1.2fr;gap:12px;align-items:center;padding:14px 0;border-bottom:1px solid var(--border,#333)";
const name=document.createElement("strong");name.textContent=p.provider.toUpperCase();
const state=document.createElement("label");const toggle=document.createElement("input");toggle.type="checkbox";toggle.checked=p.enabled;toggle.dataset.field="enabled";state.append(toggle,document.createTextNode(" Enabled"));
const priority=document.createElement("input");priority.type="number";priority.min="1";priority.max="999";priority.value=p.priority;priority.dataset-field="priority";priority.setAttribute("aria-label",p.provider+" priority");
const model=document.createElement("input");model.type="text";model.value=p.model;model.dataset-field="model";model.setAttribute("aria-label",p.provider+" model");
const availability=document.createElement("small");availability.textContent=p.configured?"API key configured":"API key missing in server .env";
card.append(name,state,priority,model,availability);rows.append(card);
} }
async function load(){try{providers=(await request("providers")).providers;render();}catch(e){status.textContent=e.message;}}
document.querySelector("#saveProviders").addEventListener("click",async()=>{try{const cards=[...rows.querySelectorAll(".provider-setting")];const payload=cards.map((card,i)=>({provider:providers[i].provider,enabled:card.querySelector('[data-field="enabled"]').checked,priority:Number(card.querySelector('[data-field="priority"]').value),model:card.querySelector('[data-field="model"]').value}));const data=await request("providers",{method:"PUT",body:JSON.stringify({providers:payload})});providers=data.providers;render();status.textContent="Provider settings saved.";}catch(e){status.textContent=e.message;}});
load();