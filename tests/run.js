const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bible-study-synthetic-'));
try{
 require('./fixture')(dir);
 for(const file of ['core.test.js','ui.mock.test.js']){
  const r=cp.spawnSync(process.execPath,[path.join(__dirname,file),dir],{stdio:'inherit'});
  if(r.error||r.status!==0){process.exitCode=1;break;}
 }
}finally{fs.rmSync(dir,{recursive:true,force:true});}
