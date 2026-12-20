const dns=require("node:dns/promises");
const net=require("node:net");
const {query,getPool}=require("../database/connection");
function isPrivateIPv4(ip){const p=ip.split(".").map(Number);return p[0]===10||p[0]===127||p[0]===0||(p[0]===169&&p[1]===254)||(p[0]===172&&p[1]>=16&&p[1]<=31)||(p[0]===192&&p[1]===168)||(p[0]===100&&p[1]>=64&&p[1]<=127)||p[0]>=224;}
function isPrivateIPv6(ip){const x=ip.toLowerCase();return x==="::1"||x==="::"||x.startsWith("fc")||x.startsWith("fd")||/^fe[89ab]/.test(x)||x.startsWith("::ffff:127.")||x.startsWith("::ffff:10.");}
async function validateServerUrl(value){
 let u;try{u=new URL(value)}catch{throw new Error("Enter a valid HTTPS MCP endpoint URL.");}
 if(u.protocol!=="https:"||u.username||u.password||u.hash)throw new Error("MCP endpoints must use HTTPS and cannot contain embedded credentials or fragments.");
 const host=u.hostname.toLowerCase();if(host==="localhost"||host.endsWith(".localhost")||host.endsWith(".local")||host.endsWith(".internal"))throw new Error("Local and internal network endpoints are not allowed.");
 const records=net.isIP(host)?[{address:host,family:net.isIP(host)}]:await dns.lookup(host,{all:true,verbatim:true}).catch(()=>[]);
 if(!records.length)throw new Error("The MCP hostname could not be resolved.");
 for(const item of records){if(item.family===4&&isPrivateIPv4(item.address)||item.family===6&&isPrivateIPv6(item.address))throw new Error("Private or local network addresses are not allowed.");}
 return u.toString();
}
async function readRpcResponse(response){
 const text=await response.text();if(text.length>1_000_000)throw new Error("MCP response is too large.");
 if(!response.ok)throw new Error("MCP server returned HTTP "+response.status);
 if(response.headers.get("content-type")?.includes("text/event-stream")){
  const data=text.split(/\r?\n/).filter(line=>line.startsWith("data:")).map(line=>line.slice(5).trim()).filter(Boolean);
  for(let i=data.length-1;i>=0;i--){try{return JSON.parse(data[i])}catch{}}
  throw new Error("MCP server returned no JSON-RPC data.");
 }
 try{return JSON.parse(text)}catch{throw new Error("MCP server returned an invalid JSON-RPC response.");}
}
async function rpc(url,method,params,id,sessionId){
 const headers={"content-type":"application/json","accept":"application/json, text/event-stream"};
 if(sessionId)headers["mcp-session-id"]=sessionId;
 const response=await fetch(url,{method:"POST",headers,body:JSON.stringify({jsonrpc:"2.0",id,method,params}),signal:AbortSignal.timeout(12000),redirect:"error"});
 return {body:await readRpcResponse(response),sessionId:response.headers.get("mcp-session-id")||sessionId};
}
async function discoverTools(server){
 const url=await validateServerUrl(server.endpoint);
 const init=await rpc(url,"initialize",{protocolVersion:"2025-03-26",capabilities:{},clientInfo:{name:"Infinity-AI",version:"0.1.0"}},1);
 if(init.body.error)throw new Error(init.body.error.message||"MCP initialization failed.");
 const session=init.sessionId;
 const headers={"content-type":"application/json","accept":"application/json, text/event-stream"};
 if(session)headers["mcp-session-id"]=session;
 await fetch(url,{method:"POST",headers,body:JSON.stringify({jsonrpc:"2.0",method:"notifications/initialized"}),signal:AbortSignal.timeout(12000),redirect:"error"}).catch(()=>{});
 const listed=await rpc(url,"tools/list",{},2,session);
 if(listed.body.error)throw new Error(listed.body.error.message||"MCP tools/list failed.");
 const tools=Array.isArray(listed.body.result?.tools)?listed.body.result.tools:[];
 const safe=tools.slice(0,200).map(t=>({name:String(t.name||"").slice(0,100),description:String(t.description||"").slice(0,500),inputSchema:t.inputSchema&&typeof t.inputSchema==="object"?t.inputSchema:{type:"object"}}));
 const pool=getPool();await pool.execute("UPDATE mcp_servers SET tools_json=?,last_discovered_at=CURRENT_TIMESTAMP,status='connected' WHERE id=?",[JSON.stringify(safe),server.id]);
 return safe;
}
async function listServers(){const rows=await query("SELECT id,name,endpoint,enabled,status,tools_json,last_discovered_at,created_at FROM mcp_servers ORDER BY id DESC");return rows.map(r=>({...r,enabled:Boolean(r.enabled),tools:parseTools(r.tools_json)}));}
function parseTools(value){try{return JSON.parse(value||"[]")}catch{return[]}}
async function addServer(name,endpoint){
 const cleanName=String(name||"").trim();if(cleanName.length<2||cleanName.length>80)throw new Error("Server name must be 2 to 80 characters.");
 const cleanUrl=await validateServerUrl(String(endpoint||""));
 const result=await query("INSERT INTO mcp_servers(name,endpoint) VALUES(?,?)",[cleanName,cleanUrl]);
 return Number(result.insertId);
}
async function setEnabled(id,enabled){await query("UPDATE mcp_servers SET enabled=? WHERE id=?",[enabled?1:0,id]);}
async function removeServer(id){await query("DELETE FROM mcp_servers WHERE id=?",[id]);}
module.exports={listServers,addServer,setEnabled,removeServer,discoverTools};