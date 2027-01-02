// Optional Windows runner smoke test with the official Obsidian binary.
// This test is deliberately external to the plugin runtime. Only synthetic
// fixtures and a new disposable runner profile/vault may be accessed.
const fs=require('node:fs'),p=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const [action,root,portStr]=process.argv.slice(2);const port=Number(portStr)||9229;
const id='bible-study-personal',vault=p.join(root,'vault'),profile=p.join(root,'profile'),source=p.join(vault,'KoreanRevisedVersion','구약','01창세기','창1.md');
const write=(path,data)=>{fs.mkdirSync(p.dirname(path),{recursive:true});fs.writeFileSync(path,data);};
const sha=path=>crypto.createHash('sha256').update(fs.readFileSync(path)).digest('hex');
if(!root||!process.env.RUNNER_TEMP||!p.resolve(root).startsWith(p.resolve(process.env.RUNNER_TEMP)+p.sep))throw Error('Disposable runner directory required');
if(action==='prepare'){
 if(fs.existsSync(root))throw Error('Test root already exists');
 write(source,'###### 1\n가상 첫 절 테스트\n###### 2\n가상 둘째 절 테스트\n');
 write(p.join(vault,'보호된 노트.md'),'합성 보호 파일');
 const config=p.join(vault,'.obsidian');write(p.join(config,'community-plugins.json'),JSON.stringify([id]));write(p.join(config,'app.json'),'{}');
 for(const file of ['main.js','manifest.json','styles.css']){const out=p.join(config,'plugins',id,file);fs.mkdirSync(p.dirname(out),{recursive:true});fs.copyFileSync(p.join(__dirname,'..','dev',file),out);}
 const registration=JSON.stringify({vaults:{'a1b2c3d4e5f60708':{path:vault,ts:Date.now(),open:true}}});
 write(p.join(profile,'obsidian.json'),registration);
 // Standard Obsidian profile on disposable CI runner. Never overwrite even
 // an unexpected runner profile; abort rather than opening another vault.
 const standard=p.join(process.env.APPDATA,'obsidian','obsidian.json');
 if(fs.existsSync(standard))throw Error('Unexpected existing Obsidian profile');
 write(standard,registration);
 write(p.join(root,'source-sha.json'),JSON.stringify({source:sha(source),note:sha(p.join(vault,'보호된 노트.md'))}));
 console.log('Prepared synthetic vault and isolated profile');
 process.exit(0);
}
if(action!=='smoke')throw Error('Unknown test action');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,label,ms=60000){const end=Date.now()+ms;let last;while(Date.now()<end){try{const x=await fn();if(x)return x;}catch(e){last=e.message;}await sleep(500);}throw Error(label+' timeout'+(last?': '+last:''));}
async function main(){
 const list=await until(async()=>{const r=await fetch('http://127.0.0.1:'+port+'/json/list');const items=await r.json();return items.filter(x=>x.type==='page'&&x.webSocketDebuggerUrl).length?items:null;},'Electron debugger',90000);
 let connection;
 function makeClient(url){
  if(!/^ws:\/\/127\.0\.0\.1:|^ws:\/\/localhost:/.test(url))throw Error('Non-loopback debugger');
  const ws=new WebSocket(url);let seq=0;const pending=new Map(),errors=[];
  ws.addEventListener('message',e=>{const d=JSON.parse(e.data);if(d.id&&pending.has(d.id)){const cb=pending.get(d.id);pending.delete(d.id);if(d.error)cb.reject(Error(d.error.message));else cb.resolve(d.result);}if(d.method==='Runtime.exceptionThrown')errors.push(d.params.exceptionDetails.text);});
  const ready=new Promise((res,rej)=>{ws.addEventListener('open',res,{once:true});ws.addEventListener('error',rej,{once:true});});
  async function send(method,params={}){await ready;const id=++seq;return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout '+method));},15000);pending.set(id,{resolve:x=>{clearTimeout(timer);resolve(x);},reject:e=>{clearTimeout(timer);reject(e);}});ws.send(JSON.stringify({id,method,params}));});}
  async function evalJS(expression){const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;}
  return {ws,evalJS,send,errors};
 }
 // App may have a separate installer/launcher target; inspect only the
 // synthetic test vault if the actual workspace's adapter path matches.
 const expected=vault.replace(/\\/g,'/').toLowerCase();
 connection=await until(async()=>{const response=await fetch('http://127.0.0.1:'+port+'/json/list'),targets=await response.json();for(const target of targets.filter(x=>x.type==='page'&&x.webSocketDebuggerUrl)){let c;try{c=makeClient(target.webSocketDebuggerUrl);const actual=await c.evalJS('globalThis.app?.vault?.adapter?.basePath || ""');if(String(actual).replace(/\\/g,'/').toLowerCase()===expected)return c;}catch{}if(c)c.ws.close();}return null;},'Actual Obsidian isolated vault',90000);
 let version;
 try{
  const e=connection.evalJS;await connection.send('Runtime.enable');
  // The disposable test vault contains precisely one reviewed local plugin.
  // Enable community plugins only in this explicitly isolated test context.
  // Never call these app-internal test harness methods from plugin runtime.
  const configDir=p.join(vault,'.obsidian','plugins');
  assert.deepEqual(fs.readdirSync(configDir),[id]);
  const state=await e('(()=>{const p=globalThis.app.plugins;return {enabled:typeof p.isEnabled==="function"?p.isEnabled():null,manifest:!!p.manifests?.["bible-study-personal"]};})()');console.log('Isolated test profile before plugin activation:',state);
  if(!state.enabled)await e('(async()=>{const p=globalThis.app.plugins;if(typeof p.setEnable!=="function")throw Error("Test activation API unavailable");await p.setEnable(true);return true;})()');
  await until(()=>e('!!globalThis.app.plugins.manifests?.["bible-study-personal"]'),'actual plugin manifest discovery',30000);
  if(!await e('!!globalThis.app.plugins.plugins?.["bible-study-personal"]'))await e('(async()=>{const p=globalThis.app.plugins;if(typeof p.enablePlugin!=="function")throw Error("Test plugin enable API unavailable");await p.enablePlugin("bible-study-personal");return true;})()');
  const loaded=await until(()=>e('!!globalThis.app?.plugins?.plugins?.["bible-study-personal"]'),'actual enabled community plugin',45000);assert(loaded);version=await e('globalThis.app.plugins.manifests["bible-study-personal"].version');assert.equal(version,'2.0.0');
  await e('globalThis.app.plugins.plugins["bible-study-personal"].open().then(()=>true)');
  await until(()=>e('!!document.querySelector(".bs20-root")'),'plugin view rendered');
  const click=txt=>e('(()=>{const b=[...document.querySelectorAll(".bs20-root button")].find(x=>x.textContent.trim()==='+JSON.stringify(txt)+');if(!b)return false;b.click();return true;})()');
  assert(await click('성경'));await until(()=>e('document.querySelector(".bs20-root")?.textContent.includes("가상 첫 절 테스트")'),'actual scripture rendering');
  assert(await click('개인 연구'));await until(()=>e('!!document.querySelector(".bs20-root textarea")'),'actual editor rendering');
  await e('(()=>{const t=[...document.querySelectorAll(".bs20-root textarea")].find(x=>x.getAttribute("aria-label")==="내용")||document.querySelector(".bs20-root textarea");t.focus();t.value="실제 Windows 합성 연구 저장";t.dispatchEvent(new InputEvent("input",{bubbles:true,inputType:"insertText",data:"실제 Windows 합성 연구 저장"}));return true;})()');
  assert(await click('저장'));const findNote=()=>{const dir=p.join(vault,'Bible Study','02. 개인 연구');if(!fs.existsSync(dir))return false;return fs.readdirSync(dir).filter(f=>f.endsWith('.md')).some(f=>fs.readFileSync(p.join(dir,f),'utf8').includes('실제 Windows 합성 연구 저장'));};await until(findNote,'real Vault API writes',15000);
  const before=JSON.parse(fs.readFileSync(p.join(root,'source-sha.json'),'utf8'));assert.equal(sha(source),before.source);assert.equal(sha(p.join(vault,'보호된 노트.md')),before.note);
  console.log('PASS real Obsidian Windows runner: plugin 2.0.0 enabled, view/reading/editor, Vault save, original fixture hashes unchanged');
  console.log('This is not a physical Windows PC, real Korean IME, mobile, Remotely Save, or BRAT test.');
 }finally{connection.ws.close();}
}
main().catch(e=>{console.error('REAL DESKTOP SMOKE FAILED:',e.message);process.exitCode=1;});
