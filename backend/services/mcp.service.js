const dns=require("node:dns/promises");
const net=require("node:net");
const crypto=require("node:crypto");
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
 try{return JSON.parse(text)}catch{throw new Error("MCP server returned invalid JSON-RPC.");}
}
async function rpc(url,method,params,id,sessionId){
 const headers={"content-type":"application/json","accept":"application/json, text/event-stream"};if(sessionId)headers["mcp-session-id"]=sessionId;
 const response=await fetch(url,{method:"POST",headers,body:JSON.stringify({jsonrpc:"2.0",id,method,params}),signal:AbortSignal.timeout(12000),redirect:"error"});
 return{body:await readRpcResponse(response),sessionId:response.headers.get("mcp-session-id")||sessionId};
}
async function openSession(endpoint){
 const url=await validateServerUrl(endpoint);
 const init=await rpc(url,"initialize",{protocolVersion:"2025-03-26",capabilities:{},clientInfo:{name:"Infinity-AI",version:"0.2.0"}},1);
 if(init.body.error)throw new Error(init.body.error.message||"MCP initialization failed.");
 const headers={"content-type":"application/json","accept":"application/json, text/event-stream"};if(init.sessionId)headers["mcp-session-id"]=init.sessionId;
 await fetch(url,{method:"POST",headers,body:JSON.stringify({jsonrpc:"2.0",method:"notifications/initialized"}),signal:AbortSignal.timeout(12000),redirect:"error"}).catch(()=>{});
 return{url,sessionId:init.sessionId};
}
async function discoverTools(server){
 const session=await openSession(server.endpoint);const listed=await rpc(session.url,"tools/list",{},2,session.sessionId);
 if(listed.body.error)throw new Error(listed.body.error.message||"MCP tools/list failed.");
 const tools=Array.isArray(listed.body.result?.tools)?listed.body.result.tools:[];
 const safe=tools.slice(0,200).map(t=>({name:String(t.name||"").slice(0,100),description:String(t.description||"").slice(0,500),inputSchema:t.inputSchema&&typeof t.inputSchema==="object"?t.inputSchema:{type:"object"},annotations:{readOnlyHint:t.annotations?.readOnlyHint===true,destructiveHint:t.annotations?.destructiveHint===true,openWorldHint:t.annotations?.openWorldHint===true}}));
 await getPool().execute("UPDATE mcp_servers SET tools_json=?,last_discovered_at=CURRENT_TIMESTAMP,status='connected' WHERE id=?",[JSON.stringify(safe),server.id]);return safe;
}
async function listServers(){const rows=await query("SELECT id,name,endpoint,enabled,status,tools_json,last_discovered_at,created_at FROM mcp_servers ORDER BY id DESC");return rows.map(r=>({...r,enabled:Boolean(r.enabled),tools:parseTools(r.tools_json)}));}
function parseTools(value){try{return JSON.parse(value||"[]")}catch{return[]}}
async function addServer(name,endpoint){const cleanName=String(name||"").trim();if(cleanName.length<2||cleanName.length>80)throw new Error("Server name must be 2 to 80 characters.");const cleanUrl=await validateServerUrl(String(endpoint||""));const result=await query("INSERT INTO mcp_servers(name,endpoint) VALUES(?,?)",[cleanName,cleanUrl]);return Number(result.insertId);}
async function setEnabled(id,enabled){await query("UPDATE mcp_servers SET enabled=? WHERE id=?",[enabled?1:0,id]);}
async function removeServer(id){await query("DELETE FROM mcp_servers WHERE id=?",[id]);}
async function listUserTools(userId){const servers=await listServers();const allowed=await query("SELECT server_id,tool_name FROM user_mcp_permissions WHERE user_id=? AND allowed=1",[userId]);const grants=new Set(allowed.map(x=>String(x.server_id)+":"+x.tool_name));return servers.filter(s=>s.enabled).flatMap(s=>s.tools.filter(t=>grants.has(String(s.id)+":"+t.name)).map(t=>({serverId:s.id,serverName:s.name,name:t.name,description:t.description,readOnly:t.annotations?.readOnlyHint===true,destructive:t.annotations?.destructiveHint===true,openWorld:t.annotations?.openWorldHint===true,inputSchema:t.inputSchema})));}
async function createApproval(userId,serverId,toolName,args){
 if(!args||typeof args!=="object"||Array.isArray(args)||JSON.stringify(args).length>16000)throw new Error("Tool arguments must be a JSON object under 16 KB.");
 const rows=await query("SELECT id,endpoint,enabled,tools_json FROM mcp_servers WHERE id=?",[serverId]);const server=rows[0];if(!server||!server.enabled)throw new Error("MCP server is unavailable.");
 const tool=parseTools(server.tools_json).find(t=>t.name===toolName);if(!tool)throw new Error("Tool was not found. Refresh tool discovery.");
 const grants=await query("SELECT allowed FROM user_mcp_permissions WHERE user_id=? AND server_id=? AND tool_name=? LIMIT 1",[userId,serverId,toolName]);if(!grants.length||!grants[0].allowed)throw new Error("An administrator has not granted you permission to use this MCP tool.");
 if(tool.annotations?.readOnlyHint!==true||tool.annotations?.destructiveHint===true||tool.annotations?.openWorldHint===true)throw new Error("This tool is not eligible for chat execution. Only tools explicitly marked read-only and non-destructive are allowed.");
 const hash=crypto.createHash("sha256").update(JSON.stringify(args)).digest("hex");
 const result=await query("INSERT INTO mcp_tool_approvals(user_id,server_id,tool_name,args_json,args_hash,status,expires_at) VALUES(?,?,?,?,?,'pending',DATE_ADD(UTC_TIMESTAMP(),INTERVAL 5 MINUTE))",[userId,serverId,toolName,JSON.stringify(args),hash]);
 return Number(result.insertId);
}
async function executeApproved(userId,approvalId){
 const conn=await getPool().getConnection();let approval,server;
 try{await conn.beginTransaction();const [rows]=await conn.execute("SELECT * FROM mcp_tool_approvals WHERE id=? AND user_id=? FOR UPDATE",[approvalId,userId]);approval=rows[0];if(!approval||approval.status!=="pending"||new Date(approval.expires_at).getTime()<Date.now())throw new Error("Approval is missing, expired or already used.");
 const [servers]=await conn.execute("SELECT id,endpoint,enabled,tools_json FROM mcp_servers WHERE id=?",[approval.server_id]);server=servers[0];if(!server||!server.enabled)throw new Error("MCP server is unavailable.");
 const grants=await conn.execute("SELECT allowed FROM user_mcp_permissions WHERE user_id=? AND server_id=? AND tool_name=? LIMIT 1",[userId,approval.server_id,approval.tool_name]);if(!grants[0].length||!grants[0][0].allowed)throw new Error("MCP tool permission was revoked.");
 const tool=parseTools(server.tools_json).find(t=>t.name===approval.tool_name);if(!tool||tool.annotations?.readOnlyHint!==true||tool.annotations?.destructiveHint===true||tool.annotations?.openWorldHint===true)throw new Error("Tool is not approved for execution.");
 const hash=crypto.createHash("sha256").update(approval.args_json).digest("hex");if(hash!==approval.args_hash)throw new Error("Approval arguments failed integrity validation.");
 await conn.execute("UPDATE mcp_tool_approvals SET status='running' WHERE id=?",[approvalId]);await conn.commit();
 }catch(error){await conn.rollback();conn.release();throw error;}conn.release();
 try{const session=await openSession(server.endpoint);const result=await rpc(session.url,"tools/call",{name:approval.tool_name,arguments:JSON.parse(approval.args_json)},3,session.sessionId);if(result.body.error)throw new Error(result.body.error.message||"MCP tool execution failed.");
 const content=JSON.stringify(result.body.result||{}).slice(0,20000);await query("UPDATE mcp_tool_approvals SET status='completed',result_text=? WHERE id=?",[content,approvalId]);return{result:result.body.result||{}};}
 catch(error){await query("UPDATE mcp_tool_approvals SET status='failed' WHERE id=?",[approvalId]);throw error;}
}
module.exports={listServers,addServer,setEnabled,removeServer,discoverTools,listUserTools,createApproval,executeApproved};