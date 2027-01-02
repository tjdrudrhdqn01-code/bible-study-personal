// Optional Windows runner smoke test with the official Obsidian binary.
// This test is deliberately external to the plugin runtime. Only synthetic
// fixtures and a new disposable runner profile/vault may be accessed.
const fs=require('node:fs'),p=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const [action,root,portStr]=process.argv.slice(2);const port=Number(portStr)||9229;
const id='bible-study-personal',vault=p.join(root,'vault'),profile=p.join(root,'profile'),source=p.join(vault,'KoreanRevisedVersion','구약','01창세기','창1.md');
const oldManaged='Bible Study 연구/본문연구/가상 1.x.md',oldProtected='Bible Study 연구/본문연구/미승인 파일.md';
const write=(path,data)=>{fs.mkdirSync(p.dirname(path),{recursive:true});fs.writeFileSync(path,data);};
const sha=path=>crypto.createHash('sha256').update(fs.readFileSync(path)).digest('hex');
if(!root||!process.env.RUNNER_TEMP||!p.resolve(root).startsWith(p.resolve(process.env.RUNNER_TEMP)+p.sep))throw Error('Disposable runner directory required');
if(action==='prepare'||action==='prepare-brat'||action==='prepare-scale'){
 if(fs.existsSync(root))throw Error('Test root already exists');
 write(source,'###### 1\n가상 첫 절 테스트\n###### 2\n가상 둘째 절 테스트\n');
 write(p.join(vault,'보호된 노트.md'),'합성 보호 파일');
 write(p.join(vault,oldManaged),'---\nbs_version: 1\n---\n가상 1.x 메모만 초기화 시험 대상입니다.\n');
 write(p.join(vault,oldProtected),'---\nnot_managed: true\n---\n가상 미승인 파일입니다.\n');
 const config=p.join(vault,'.obsidian'),bratMode=action==='prepare-brat';write(p.join(config,'community-plugins.json'),JSON.stringify(bratMode?['obsidian42-brat']:[id]));write(p.join(config,'app.json'),'{}');
 for(const file of ['main.js','manifest.json','styles.css']){const out=p.join(config,'plugins',bratMode?'obsidian42-brat':id,file);fs.mkdirSync(p.dirname(out),{recursive:true});const src=bratMode?p.join(process.env.RUNNER_TEMP,'bs20-brat-public','2.2.0',file):p.join(__dirname,'..','dev',file);fs.copyFileSync(src,out);}
 if(bratMode)write(p.join(config,'plugins',id,'data.json'),JSON.stringify({syntheticPreserve:'existing 1.x data settings sentinel'}));
 // A tiny separately installed, test-only API-version probe leaves the reviewed candidate bytes unchanged.
 const probeId='bs20-runtime-version-probe';
 write(p.join(config,'plugins',probeId,'manifest.json'),JSON.stringify({id:probeId,name:'Synthetic Runtime Version Probe',version:'1.0.0',minAppVersion:'1.0.0',description:'Test runner only',author:'Test runner',isDesktopOnly:true}));
 write(p.join(config,'plugins',probeId,'main.js'),'const o=require("obsidian"); module.exports=class extends o.Plugin { onload(){this.runtimeApiVersion=o.apiVersion;} };');
 const registration=JSON.stringify({vaults:{'a1b2c3d4e5f60708':{path:vault,ts:Date.now(),open:true}}});
 write(p.join(profile,'obsidian.json'),registration);
 // Standard Obsidian profile on disposable CI runner. Never overwrite even
 // an unexpected runner profile; abort rather than opening another vault.
 const standard=p.join(process.env.APPDATA,'obsidian','obsidian.json');
 if(fs.existsSync(standard))throw Error('Unexpected existing Obsidian profile');
 write(standard,registration);
 if(action==='prepare-scale'){
  const M=require('../modules/model'),S=require('../modules/scripture'),refs=[];let chapters=0;
  for(const b of S.BOOKS)for(let c=1;c<=b.chapters;c++){
   const count=26+(chapters++<186?1:0),lines=[];
   for(let v=1;v<=count;v++){const ref=S.makeRef(b.id,c,v);lines.push('###### '+v,'합성 부하 본문 scalemarker_'+(refs.length%100),'');refs.push(ref);}
   write(p.join(vault,'KoreanRevisedVersion',b.testament,String(b.id).padStart(2,'0')+b.name,b.abbr+c+'.md'),lines.join('\n'));
  }
  assert.equal(chapters,1189);assert.equal(refs.length,31100);
  for(let n=0;n<5000;n++){
   const d=M.createDocument('wiki','Synthetic wiki '+n,{wikiId:'scale-w'+n,types:[n%2?'인물':'주제·교리'],aliases:['scalealias_'+n],refs:[refs[(n*7)%refs.length]]});d.id='scale-wdoc'+n;
   write(p.join(vault,'Bible Study','04. 성경 위키','사용자 정의','synthetic-'+n+'.md'),M.encodeDocument(d));
  }
  for(let n=0;n<1000;n++){
   const d=M.createDocument('research','Synthetic doc '+n,{});d.id='scale-d'+n;
   for(let b=0;b<10;b++){
    const j=n*10+b;d.blocks.push(M.createBlock('합성 연구 researchmarker_'+(j%100),{id:'scale-block'+j,refs:[refs[(j*3)%refs.length]],wikiIds:['scale-w'+(j%5000)],tags:['tag'+(j%5)],relations:Array.from({length:3},(_,k)=>({id:'scale-r'+j+'-'+k,to:'wiki:scale-w'+((j+k+1)%5000),type:'scale-relation-'+k,reason:'synthetic'}))}));
   }
   write(p.join(vault,'Bible Study','02. 개인 연구','synthetic-'+n+'.md'),M.encodeDocument(d));
  }
  console.log('Prepared 1189 chapters / 31100 synthetic verses / 10000 research blocks / 5000 user wiki / 30000 explicit relationships');
 }
 write(p.join(root,'source-sha.json'),JSON.stringify({source:sha(source),note:sha(p.join(vault,'보호된 노트.md')),old:sha(p.join(vault,oldManaged)),unapproved:sha(p.join(vault,oldProtected))}));
 console.log('Prepared synthetic vault and isolated profile');
 process.exit(0);
}
if(action==='prepare-upgrade'){
 const configDir=p.join(vault,'.obsidian','plugins'),dest=p.join(configDir,id),official=p.join(process.env.RUNNER_TEMP,'bs20-brat-public','1.0.4'),candidate=p.join(__dirname,'..','dev'),dataPath=p.join(dest,'data.json'),bratData=p.join(configDir,'obsidian42-brat','data.json');
 assert.equal(JSON.parse(fs.readFileSync(p.join(dest,'manifest.json'),'utf8')).version,'1.0.4');
 const before={settings:sha(dataPath),brat:sha(bratData),legacy:sha(p.join(dest,'main.js'))};
 for(const f of ['main.js','styles.css'])assert.equal(sha(p.join(dest,f)),sha(p.join(official,f)));
 const manifest=JSON.parse(fs.readFileSync(p.join(candidate,'manifest.json'),'utf8'));assert.equal(manifest.id,id);assert.equal(manifest.version,'2.0.0');
 for(const f of ['main.js','manifest.json','styles.css']){fs.copyFileSync(p.join(candidate,f),p.join(dest,f));assert.equal(sha(p.join(candidate,f)),sha(p.join(dest,f)));}
 assert.equal(sha(dataPath),before.settings);assert.equal(sha(bratData),before.brat);
 write(p.join(root,'overlay-before.json'),JSON.stringify(before));console.log('PASS local asset-only overlay 1.0.4 -> 2.0.0, untouched plugin data and BRAT settings');process.exit(0);
}
if(!['smoke','restart','brat','upgrade','scale'].includes(action))throw Error('Unknown test action');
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
  async function send(method,params={}){await ready;const id=++seq;return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout '+method));},action==='brat'||action==='scale'?300000:15000);pending.set(id,{resolve:x=>{clearTimeout(timer);resolve(x);},reject:e=>{clearTimeout(timer);reject(e);}});ws.send(JSON.stringify({id,method,params}));});}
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
  if(action==='brat'){
   const bratId='obsidian42-brat',repoName='tjdrudrhdqn01-code/bible-study-personal',dataPath=p.join(configDir,id,'data.json'),beforeData=sha(dataPath),beforeSources=JSON.parse(fs.readFileSync(p.join(root,'source-sha.json'),'utf8'));
   assert.deepEqual(fs.readdirSync(configDir).sort(),[id,bratId,'bs20-runtime-version-probe'].sort());
   assert.deepEqual(fs.readdirSync(p.join(configDir,id)),['data.json'],'Existing Bible Study assets must not be preinstalled');
   await e('(async()=>{const p=globalThis.app.plugins;if(!p.isEnabled())await p.setEnable(true);return true;})()');
   for(const pluginId of ['bs20-runtime-version-probe','obsidian42-brat']){
    await until(()=>e('!!globalThis.app.plugins.manifests?.['+JSON.stringify(pluginId)+']'),'manifest discovery '+pluginId,30000);
    if(!await e('!!globalThis.app.plugins.plugins?.['+JSON.stringify(pluginId)+']'))await e('(async()=>{await globalThis.app.plugins.enablePlugin('+JSON.stringify(pluginId)+');return true;})()');
   }
   console.log('BRAT test manifest discovery and activation complete');
   const version=await until(()=>e('globalThis.app.plugins.plugins?.["bs20-runtime-version-probe"]?.runtimeApiVersion||null'),'live Obsidian version',30000);
   assert.equal(version,'1.16.2');await until(()=>e('!!globalThis.app.plugins.plugins?.["obsidian42-brat"]?.betaPlugins?.addPlugin'),'actual BRAT runtime',30000);
   assert.equal(await e('globalThis.app.plugins.plugins["obsidian42-brat"].manifest.version'),'2.2.0');
   const verify=v=>{
    const actual=p.join(configDir,id),expected=p.join(process.env.RUNNER_TEMP,'bs20-brat-public',v);
    const local=JSON.parse(fs.readFileSync(p.join(actual,'manifest.json'),'utf8')),official=JSON.parse(fs.readFileSync(p.join(expected,'manifest.json'),'utf8'));
    assert.equal(local.id,id);assert.equal(local.version,v);assert.equal(local.minAppVersion,official.minAppVersion);assert.equal(local.isDesktopOnly,false);
    for(const f of ['main.js','styles.css'])assert.equal(sha(p.join(actual,f)),sha(p.join(expected,f)),'Actual BRAT '+f+' differs from published '+v);
    assert.equal(sha(dataPath),beforeData,'BRAT changed existing plugin data');console.log('PASS BRAT installed assets',v,'main/style byte hashes, manifest identity and version, untouched settings');
   };
   // Internal method is invoked only by this isolated test harness. The official
   // BRAT implementation performs network fetch and writes exactly as normal.
   const base='globalThis.app.plugins.plugins["obsidian42-brat"]';
   if(await e('!!'+base+'.settings.globalTokenName'))throw Error('Unexpected BRAT token setting');
   const install=async(v,force)=>{const ok=await e(base+'.betaPlugins.addPlugin('+JSON.stringify(repoName)+',false,false,false,'+JSON.stringify(v)+','+force+',false,"")');assert(ok,'BRAT install failed '+v);verify(v);};
   await install('1.0.3',false);
   await e('(async()=>{const b='+base+';const item=b.settings.pluginSubListFrozenVersion.find(x=>x.repo==='+JSON.stringify(repoName)+');if(item)item.version="latest";await b.saveSettings();return true;})()');
   assert(await e(base+'.betaPlugins.updatePlugin('+JSON.stringify(repoName)+',false,false,false,"")'),'BRAT update to existing latest failed');verify('1.0.4');
   await install('1.0.3',true);
   await install('1.0.4',true); // Leave verified current stable assets for the local overlay test.
   assert.equal(sha(source),beforeSources.source);assert.equal(sha(p.join(vault,'보호된 노트.md')),beforeSources.note);assert.equal(sha(p.join(vault,oldManaged)),beforeSources.old);assert.equal(sha(p.join(vault,oldProtected)),beforeSources.unapproved);
   console.log('PASS actual BRAT 2.2.0 read-only public stable 1.0.3 install -> 1.0.4 update -> 1.0.3 rollback with synthetic settings/source preserved. No 2.0 release or upload. Not proof of 2.0 BRAT release, mobile or real synchronization.');
   return;
  }
  if(action==='upgrade'){
   const dataPath=p.join(configDir,id,'data.json'),before=JSON.parse(fs.readFileSync(p.join(root,'source-sha.json'),'utf8')),overlay=JSON.parse(fs.readFileSync(p.join(root,'overlay-before.json'),'utf8'));
   assert.equal(sha(dataPath),overlay.settings,'Candidate startup changed legacy data before explicit preferences');
   await e('(async()=>{const p=globalThis.app.plugins;if(!p.isEnabled())await p.setEnable(true);return true;})()');
   await until(()=>e('!!globalThis.app.plugins.manifests?.["bible-study-personal"]'),'candidate manifest after overlay',30000);
   if(!await e('!!globalThis.app.plugins.plugins?.["bible-study-personal"]'))await e('(async()=>{await globalThis.app.plugins.enablePlugin("bible-study-personal");return true;})()');
   await until(()=>e('!!globalThis.app.plugins.plugins?.["bible-study-personal"]?.repo'),'candidate runtime after overlay',30000);
   assert.equal(await e('globalThis.app.plugins.manifests["bible-study-personal"].version'),'2.0.0');
   const plugin='globalThis.app.plugins.plugins["bible-study-personal"]';
   await e(plugin+'.open().then(()=>true)');
   await until(()=>e('document.body.textContent.includes("이어서 연구하기")'),'candidate home after overlay',30000);
   assert.equal(sha(dataPath),overlay.settings,'Opening candidate changed legacy data');
   await e(plugin+'.setPrefs({fontSize:19}).then(()=>true)');
   const saved=JSON.parse(fs.readFileSync(dataPath,'utf8'));assert.equal(saved.syntheticPreserve,'existing 1.x data settings sentinel');assert.equal(saved.bs2.fontSize,19);
   for(const [path,digest] of [[source,before.source],[p.join(vault,'보호된 노트.md'),before.note],[p.join(vault,oldManaged),before.old],[p.join(vault,oldProtected),before.unapproved]])assert.equal(sha(path),digest);
   console.log('PASS actual offline Obsidian candidate after manual same-ID asset overlay: legacy keys, new preferences, source and 1.x research untouched; no BRAT candidate release.');
   return;
  }
  assert.deepEqual(fs.readdirSync(configDir).sort(),[id,'bs20-runtime-version-probe'].sort());
  if(action==='scale'){
   const plugin='globalThis.app.plugins.plugins["bible-study-personal"]';
   const cold=Date.now();
   await e('(async()=>{const p=globalThis.app.plugins;if(!p.isEnabled())await p.setEnable(true);return true;})()');
   await until(()=>e('!!globalThis.app.plugins.manifests?.["bible-study-personal"]'),'scale candidate discovery',90000);
   if(!await e('!!'+plugin))await e('(async()=>{await globalThis.app.plugins.enablePlugin("bible-study-personal");return true;})()');
   await until(()=>e('!!'+plugin+'?.repo'),'scale runtime',90000);
   await e(plugin+'.open().then(()=>true)');const openedMs=Date.now()-cold;
   const result=await e('(async()=>{const p='+plugin+';const start=performance.now();await p.ensureScriptureIndex();const loadMs=performance.now()-start;const stats=p.index.stats;const n=p.repo.chapters.size;const verseCount=p.scriptureRows.length;const scans={};const measure=(name,fn)=>{const a=[];for(let i=0;i<30;i++){const s=performance.now();fn(i);a.push(performance.now()-s);}a.sort((a,b)=>a-b);scans[name]={p50:a[14],p95:a[28],max:a[29]};};measure("exactAlias",n=>p.index.search("scalealias_"+(4900+n),{kind:"wiki",limit:30}));measure("verseText",n=>p.index.search("scalemarker_"+n,{kind:"scripture",limit:30}));measure("compound",n=>p.index.search("researchmarker_"+n,{kind:"research",tags:["tag"+(n%5)],limit:30}));measure("relation",n=>p.index.neighbors("wiki:scale-w"+(n*97),{depth:2,limit:100}));return {loadMs,stats,n,verseCount,diagnostics:p.index.diagnostics.length,scans,heap:performance.memory?.usedJSHeapSize||null,alias:p.index.search("scalealias_4999",{kind:"wiki"}).total,exact:p.index.search("researchmarker_99",{kind:"research"}).total};})()');
   assert.equal(result.n,1189);assert.equal(result.verseCount,31100);assert.equal(result.stats.blocks,10000);assert(result.stats.wiki>=5000);assert(result.stats.edges>=30000);assert.equal(result.alias,1);assert.equal(result.exact,100);assert.equal(result.diagnostics,0);
   const chapter=await e('(async()=>{const p='+plugin+';const v=await p.open();const times=[];for(let i=0;i<3;i++)await v.jump("창"+(i+1)+":1");for(let i=0;i<20;i++){const start=performance.now();await v.jump("창"+(i%3+1)+":1");times.push(performance.now()-start);}times.sort((a,b)=>a-b);return {p50:times[9],p95:times[18],max:times[19]};})()');
   const before=JSON.parse(fs.readFileSync(p.join(root,'source-sha.json'),'utf8'));assert.equal(sha(source),before.source);assert.equal(sha(p.join(vault,'보호된 노트.md')),before.note);
   await until(()=>e('!!globalThis.app.plugins.manifests?.["bs20-runtime-version-probe"]'),'scale version probe discovery',30000);
   if(!await e('!!globalThis.app.plugins.plugins?.["bs20-runtime-version-probe"]'))await e('(async()=>{await globalThis.app.plugins.enablePlugin("bs20-runtime-version-probe");return true;})()');
   const runtimeVersion=await until(()=>e('globalThis.app.plugins.plugins?.["bs20-runtime-version-probe"]?.runtimeApiVersion||null'),'scale live runtime version',10000);
   assert.equal(runtimeVersion,process.env.TEST_OBSIDIAN_VERSION);
   console.log('ACTUAL WINDOWS SCALE METRICS',JSON.stringify({runtimeVersion,pass:process.env.TEST_SCALE_PASS||'initial',openedMs,...result,chapterWarm:chapter,scope:'Windows virtual runner, synthetic vault, offline; not mobile or physical-device latency'}));
   assert(result.scans.exactAlias.p95<=300&&result.scans.verseText.p95<=300&&result.scans.compound.p95<=1000&&result.scans.relation.p95<=1000&&chapter.p95<=500,'One or more NFR target measurements exceeded');
   console.log('PASS actual Windows synthetic scale data counts, search and warm chapter NFR, protected hashes');return;
  }
  const state=await e('(()=>{const p=globalThis.app.plugins;return {enabled:typeof p.isEnabled==="function"?p.isEnabled():null,manifest:!!p.manifests?.["bible-study-personal"]};})()');console.log('Isolated test profile before plugin activation:',state);
  if(action==='restart'&&!state.enabled)console.log('RESTART LIMITATION: fresh runner profile did not retain community plugin activation after forced process termination; re-enable only the synthetic test vault to verify data separately.');
  if(!state.enabled)await e('(async()=>{const p=globalThis.app.plugins;if(typeof p.setEnable!=="function")throw Error("Test activation API unavailable");await p.setEnable(true);return true;})()');
  await until(()=>e('!!globalThis.app.plugins.manifests?.["bible-study-personal"]'),'actual plugin manifest discovery',30000);
  if(!await e('!!globalThis.app.plugins.plugins?.["bible-study-personal"]'))await e('(async()=>{const p=globalThis.app.plugins;if(typeof p.enablePlugin!=="function")throw Error("Test plugin enable API unavailable");await p.enablePlugin("bible-study-personal");return true;})()');
  await until(()=>e('!!globalThis.app.plugins.manifests?.["bs20-runtime-version-probe"]'),'isolated runtime version probe discovery',30000);
  if(!await e('!!globalThis.app.plugins.plugins?.["bs20-runtime-version-probe"]'))await e('(async()=>{await globalThis.app.plugins.enablePlugin("bs20-runtime-version-probe");return true;})()');
  const effectiveVersion=await until(()=>e('globalThis.app.plugins.plugins?.["bs20-runtime-version-probe"]?.runtimeApiVersion||null'),'live public Obsidian API version',10000);
  console.log('Live Obsidian API version:',effectiveVersion,'requested installer:',process.env.TEST_OBSIDIAN_VERSION||'not specified');
  if(process.env.TEST_OBSIDIAN_VERSION&&effectiveVersion!==process.env.TEST_OBSIDIAN_VERSION)throw Error('Runtime API version differs from pinned installer; cannot verify requested runtime');
  const loaded=await until(()=>e('!!globalThis.app?.plugins?.plugins?.["bible-study-personal"]'),'actual enabled community plugin',45000);assert(loaded);version=await e('globalThis.app.plugins.manifests["bible-study-personal"].version');assert.equal(version,'2.0.0');
  await e('globalThis.app.plugins.plugins["bible-study-personal"].open().then(()=>true)');
  await until(()=>e('!!document.querySelector(".bs20-root")'),'plugin view rendered');
  const click=txt=>e('(()=>{const b=[...document.querySelectorAll(".bs20-root button")].find(x=>x.textContent.trim()==='+JSON.stringify(txt)+');if(!b)return false;b.click();return true;})()');
  if(action==='restart'){
   const result=await e('(async()=>{const plug=globalThis.app.plugins.plugins["bible-study-personal"];await plug.refresh();const doc=[...plug.repo.documents.values()].find(x=>x.kind==="research"&&x.blocks.some(b=>b.text==="실제 Windows 합성 연구 저장"));if(!doc)return false;const view=await plug.open();await view.openRecord({docId:doc.id,blockId:doc.blocks[0].id});return doc.id;})()');
   assert(result,'Persistent research document ID not found after restart');
   const record=JSON.parse(fs.readFileSync(p.join(root,'saved-doc.json'),'utf8'));assert.equal(result,record.id);
   await until(()=>e('[...document.querySelectorAll(".bs20-root textarea")].some(x=>x.value==="실제 Windows 합성 연구 저장")'),'actual editor reopened persistent block');
   const before=JSON.parse(fs.readFileSync(p.join(root,'source-sha.json'),'utf8'));assert.equal(sha(source),before.source);assert.equal(sha(p.join(vault,'보호된 노트.md')),before.note);assert.equal(sha(p.join(vault,oldManaged)),before.old);assert.equal(sha(p.join(vault,oldProtected)),before.unapproved);
   console.log('PASS real process restart, unchanged source hashes and persistent stable-ID research editor (test-only activation may have been repeated)');return;
  }
  assert(await click('성경'));await until(()=>e('document.querySelector(".bs20-root")?.textContent.includes("가상 첫 절 테스트")'),'actual scripture rendering');
  // Test actual Electron renderer at wide and narrow metrics (NOT mobile OS).
  const geometry=()=>e('(()=>{const p=document.querySelector(".bs20-bible-split"),root=document.querySelector(".bs20-root");if(!p||!root)return null;const [a,b]=p.querySelectorAll(":scope > section");if(!a||!b)return null;const x=a.getBoundingClientRect(),y=b.getBoundingClientRect();return {width:root.clientWidth,columns:getComputedStyle(p).gridTemplateColumns,sideBySide:Math.abs(x.top-y.top)<8&&y.left>x.left,stacked:y.top>=x.bottom-2,overflow:root.scrollWidth>root.clientWidth+4};})()');
  await connection.send('Emulation.setDeviceMetricsOverride',{width:1400,height:900,deviceScaleFactor:1,mobile:false});
  await e('(()=>{const sel=[...document.querySelectorAll(".bs20-root select")].find(x=>[...x.options].some(o=>o.value==="split"));if(!sel)throw Error("split selector missing");sel.value="split";sel.dispatchEvent(new Event("change",{bubbles:true}));return true;})()');
  const wide=await until(async()=>{const g=await geometry();return g?.width>=680&&g.sideBySide?g:null;},'wide real layout',15000);assert(!wide.overflow);console.log('Real wide viewport:',JSON.stringify(wide));
  await connection.send('Emulation.setDeviceMetricsOverride',{width:760,height:800,deviceScaleFactor:1,mobile:false});
  const narrow=await until(async()=>{const g=await geometry();return g?.width>=300&&g.width<=680&&g.stacked?g:null;},'narrow real layout',15000);assert(!narrow.overflow);
  const end=await e('(()=>{const p=document.querySelector(".bs20-main");p.scrollTop=p.scrollHeight;const b=[...p.querySelectorAll("button")].at(-1),r=b.getBoundingClientRect(),v=p.getBoundingClientRect();return {scroll:p.scrollTop,buttonInPanel:r.top>=v.top-2&&r.bottom<=v.bottom+2};})()');assert(end.buttonInPanel,'Last narrow-screen action not within scroll panel');console.log('Real narrow viewport:',JSON.stringify(narrow),JSON.stringify(end));
  await connection.send('Emulation.clearDeviceMetricsOverride');
  await e('(()=>{const p=document.querySelector(".bs20-main");p.scrollTop=p.scrollHeight;return true;})()');
  assert(await click('개인 연구'));await until(()=>e('!!document.querySelector(".bs20-root textarea")'),'actual editor rendering');
  await e('(()=>{const t=[...document.querySelectorAll(".bs20-root textarea")].find(x=>x.getAttribute("aria-label")==="내용")||document.querySelector(".bs20-root textarea");t.focus();t.value="실제 Windows 합성 연구 저장";t.dispatchEvent(new InputEvent("input",{bubbles:true,inputType:"insertText",data:"실제 Windows 합성 연구 저장"}));return true;})()');
  assert(await click('저장'));const findNote=()=>{const dir=p.join(vault,'Bible Study','02. 개인 연구');if(!fs.existsSync(dir))return false;return fs.readdirSync(dir).filter(f=>f.endsWith('.md')).some(f=>fs.readFileSync(p.join(dir,f),'utf8').includes('실제 Windows 합성 연구 저장'));};await until(findNote,'real Vault API writes',15000);
  const persistedId=await e('(()=>{const p=globalThis.app.plugins.plugins["bible-study-personal"];const d=[...p.repo.documents.values()].find(x=>x.kind==="research"&&x.blocks.some(b=>b.text==="실제 Windows 합성 연구 저장"));return d?.id;})()');assert(persistedId);write(p.join(root,'saved-doc.json'),JSON.stringify({id:persistedId}));
  // Actual Vault API safety coverage on explicitly generated fixtures ONLY.
  // Use the same repository methods as the UI, without claiming that individual
  // modal controls or physical device gestures were tested here.
  const safety=await e(`(async()=>{
   const plug=globalThis.app.plugins.plugins["bible-study-personal"],repo=plug.repo,v=globalThis.app.vault,view=await plug.open();
   await view.go('home');await plug.refresh();
   const id=${JSON.stringify(persistedId)},old=${JSON.stringify(oldManaged)},protectedPath=${JSON.stringify(oldProtected)};
   const raw=await v.read(v.getAbstractFileByPath(old)),protectedRaw=await v.read(v.getAbstractFileByPath(protectedPath));
   const path=repo.files.get(id);if(!path)throw Error('Synthetic research path not found');
   const research=await v.read(v.getAbstractFileByPath(path));
   const exists=p=>!!v.getAbstractFileByPath(p),read=p=>v.read(v.getAbstractFileByPath(p));
   const check=(x,msg)=>{if(!x)throw Error(msg);};
   let phase='reset preview';try{
   const plan=await repo.planReset();
   check(plan.length===1&&plan[0].path===old,'Reset preview must include exactly the approved fixture');
   let refused=false;try{await repo.applyReset(plan,false);}catch{refused=true;}check(refused&&await read(old)===raw,'Reset without confirmation changed data');
   phase='confirmed reset';const moved=await repo.applyReset(plan,true);check(moved.moved.length===1&&!exists(old),'Approved synthetic reset did not move exactly one document');
   check(await read(moved.moved[0].archive)===raw&&await read(moved.moved[0].backup)===raw,'Reset archive/backup bytes differ');
   check(await read(protectedPath)===protectedRaw,'Unapproved file changed during reset');
   phase='reset restore';const failures=await repo.restoreReset(moved.journal,true);
   check(failures.length===0&&await read(old)===raw,'Reset restoration failed');
   phase='export';const exported=await repo.exportMarkdown(true);
   check(exported.state==='complete'&&exported.files.length===1&&exported.files[0].path===path.slice('Bible Study/'.length),'Export included unintended data or missed research');
   phase='first archive';const arc=await repo.archiveDocument(id,true);
   check(!exists(path)&&await read(arc.archive)===research&&await read(arc.backup)===research,'Research archive did not retain exact contents');
   phase='archive restore';const restored=await repo.restoreDocument(arc.archive,true);
   check(restored.doc.id===id&&restored.path===path&&await read(path)===research,'Archive restoration changed stable ID or path/raw');
   phase='repeat archive';const second=await repo.archiveDocument(id,true);
   phase='export restore preview';const preview=await repo.exportRestorePlan(exported.dir);
   phase='export restore';const recovered=await repo.restoreExport(exported.dir,true,preview.manifestHash);
   check(recovered.created===1&&await read(path)===research,'Export restore missing exact research contents');
   phase='duplicate check';await plug.refresh();
   let duplicateRefused=false;try{await repo.restoreDocument(second.archive,true);}catch{duplicateRefused=true;}
   check(duplicateRefused&&await read(path)===research,'Duplicate restoration was not safely refused');
   return {resetPreview:plan.length,resetBackup:true,resetRestore:true,exportFiles:exported.files.length,archiveRestoreId:restored.doc.id,exportCreated:recovered.created,duplicateRefused,protectedIntact:await read(protectedPath)===protectedRaw};
   }catch(err){throw Error(phase+': '+err.message);}
  })()`);
  assert.equal(safety.archiveRestoreId,persistedId);assert(safety.resetBackup&&safety.resetRestore&&safety.duplicateRefused&&safety.protectedIntact);console.log('PASS actual Vault API safety (synthetic fixtures; not modal UX):',JSON.stringify(safety));
  const before=JSON.parse(fs.readFileSync(p.join(root,'source-sha.json'),'utf8'));assert.equal(sha(source),before.source);assert.equal(sha(p.join(vault,'보호된 노트.md')),before.note);
  console.log('PASS real Obsidian Windows runner: plugin 2.0.0 enabled, view/reading/editor, Vault save, original fixture hashes unchanged');
  console.log('This is not a physical Windows PC, real Korean IME, mobile, Remotely Save, or BRAT test.');
 }finally{connection.ws.close();}
}
main().catch(e=>{console.error('REAL DESKTOP SMOKE FAILED:',e.message);process.exitCode=1;});
