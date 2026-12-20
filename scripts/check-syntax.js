const fs=require("node:fs");
const path=require("node:path");
const {spawnSync}=require("node:child_process");
const root=path.resolve(__dirname,"..");
const ignored=new Set(["node_modules",".git",".render"]);
const files=[];
function walk(dir){
 for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
  if(entry.isDirectory()&&ignored.has(entry.name))continue;
  const full=path.join(dir,entry.name);
  if(entry.isDirectory())walk(full);
  else if(/\.(?:js|cjs|mjs)$/.test(entry.name))files.push(full);
 }
}
for(const dir of ["backend","frontend","scripts"])if(fs.existsSync(path.join(root,dir)))walk(path.join(root,dir));
let failed=0;
for(const file of files){
 const relative=path.relative(root,file);
 const frontend=relative.startsWith("frontend"+path.sep);
 const result=frontend?spawnSync(process.execPath,["--check","--input-type=module"],{input:fs.readFileSync(file,"utf8"),encoding:"utf8"}):spawnSync(process.execPath,["--check",file],{encoding:"utf8"});
 if(result.status!==0){failed++;process.stderr.write("\n[FAIL] "+relative+"\n"+(result.stderr||result.stdout||"Syntax check failed.")+"\n");}
}
if(failed){process.stderr.write("\n"+failed+" of "+files.length+" JavaScript files failed syntax checks.\n");process.exitCode=1;}
else console.log("Syntax check passed for "+files.length+" JavaScript files.");
