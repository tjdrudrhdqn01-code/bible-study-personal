// Minimal DOM & Obsidian mock. Exercises UI event handlers, not CSS or browser rendering.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),vaultPath=process.argv[2];
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(x=>x.isDirectory()?walk(path.join(d,x.name)):[path.join(d,x.name)]);
const files=new Map(walk(vaultPath).filter(p=>p.endsWith('.md')).map(p=>[path.relative(vaultPath,p).split(path.sep).join('/'),fs.readFileSync(p,'utf8')]));
const dirs=new Set(),created=[],notices=[],opened=[],trashed=[];let lastModal;
const legacyPath="KoreanRevisedVersion/신약/43요한복음/요3.md";files.set(legacyPath,files.get(legacyPath).replace("Synthetic test line 16","Synthetic test line 16\n> Synthetic legacy memo"));
class E{
 constructor(doc,tag){this.ownerDocument=doc;this.tag=tag;this.children=[];this.events={};this.textContent='';this.value='';this.className='';this.classList={add:()=>{}};this.attrs={};}
 appendChild(x){this.children.push(x);return x;}replaceChildren(){this.children=[];}setAttribute(k,v){this.attrs[k]=v;}addEventListener(k,fn){(this.events[k]??=[]).push(fn);}
 fire(k){for(const fn of this.events[k]||[])fn({preventDefault(){}});}scrollIntoView(){}
}
const doc={createElement:tag=>new E(doc,tag)},content=doc.createElement('div');
const vault={getMarkdownFiles:()=>[...files.keys()].map(p=>({path:p,basename:p.split('/').pop().replace(/\.md$/,'')})),cachedRead:async f=>files.get(f.path),read:async f=>files.get(f.path),process:async(f,cb)=>files.set(f.path,cb(files.get(f.path))),trash:async(f,system)=>{assert.equal(system,false);trashed.push(f.path);files.delete(f.path);},getAbstractFileByPath:p=>dirs.has(p)?{children:[]}:files.has(p)?{path:p}:null,createFolder:async p=>{dirs.add(p);},create:async(p,s)=>{assert.ok(!files.has(p));files.set(p,s);created.push({path:p,text:s});return {path:p};}};
let makeView,leaf;const workspace={getLeavesOfType:()=>leaf?[leaf]:[],getLeaf:()=>{if(!leaf)leaf={view:null,setViewState:async()=>{leaf.view=makeView(leaf);await leaf.view.onOpen();},openFile:async(file,options)=>opened.push({file,options})};return leaf;},revealLeaf:async()=>{}};
const app={vault,workspace,fileManager:{renameFile:async(f,to)=>{assert.ok(files.has(f.path));assert.ok(!files.has(to));files.set(to,files.get(f.path));files.delete(f.path);}},metadataCache:{getFileCache:()=>null}};
class Plugin{constructor(){this.app=app;}registerView(t,f){makeView=f;}addRibbonIcon(){}addCommand(){}}
class ItemView{constructor(leaf){this.leaf=leaf;this.app=app;this.contentEl=content;}}
class Notice{constructor(text){notices.push(text);}}
class Modal{constructor(){this.contentEl=doc.createElement('div');lastModal=this;}open(){}close(){}}
const ctx=vm.createContext({module:{exports:{}},require:n=>{assert.equal(n,'obsidian');return {Plugin,ItemView,Notice,Modal};},console});
vm.runInContext(fs.readFileSync(path.join(root,'main.js'),'utf8'),ctx);
const flatten=n=>[n,...n.children.flatMap(flatten)];
const find=(tag,txt)=>{const a=flatten(content).find(x=>x.tag===tag&&x.textContent===txt);assert.ok(a,tag+' '+txt+' not found');return a;};
const pause=()=>new Promise(r=>setImmediate(r));
async function click(txt){find('button',txt).fire('click');await pause();await pause();}
function fill(label,value){const x=find('label',label).children[0];x.value=value;x.fire('input');x.fire('change');}
(async()=>{
const plugin=new ctx.module.exports();await plugin.onload();const view=await plugin.activate();
find('h2','성경 연구');assert.equal(plugin.repo.index.map.size,1189);console.log('PASS home renders all 1189 chapters index'); 
let form=flatten(content).find(x=>x.tag==='form');form.children[0].value='요3:16';form.fire('submit');await pause();await pause();find('h3','선택: 요한복음 3:16');await click('+ 연구 노트');fill('제목','Synthetic UI research');fill('파일 이름 (선택)','My research file');fill('연구 내용','Synthetic 롬5:8');fill('주제','sample topic');fill('인물','sample person');fill('키워드','sample keyword');await click('구절 자동 링크 미리보기');find('p','1개 링크 · 생략 0개');const saveButton=find('button','저장');saveButton.fire('click');saveButton.fire('click');await pause();await pause();find('h3','선택: 요한복음 3:16');assert.equal(created.length,1);assert.equal(created[0].path,'Bible Study 연구/본문연구/43요한복음/003장/My research file.md');await click('Synthetic UI research');assert.equal(opened[0].file.path,created[0].path);assert.equal(opened[0].options.state.mode,'source');await click('연구');const kinds=find('label','자료 유형').children[0].children;assert.ok(kinds.some(x=>x.textContent==='일반 연구'));assert.ok(!kinds.some(x=>x.textContent==='주제'||x.textContent==='인물'));fill('검색','Synthetic UI research');find('strong','Synthetic UI research');assert.ok(created[0].text.includes('bs_topics: ["sample topic"]'));assert.ok(!created[0].text.includes("bs_created:"));assert.ok(!created[0].text.includes("bs_status:"));
fill('카테고리','topics');assert.ok(find('label','주제 선택').children[0].children.some(x=>x.value==='sample topic'));assert.ok(!find('label','주제 선택').children[0].children.some(x=>x.value==='sample person'));
fill('주제 선택','sample topic');find('strong','Synthetic UI research');
fill('카테고리','people');assert.ok(find('label','인물 선택').children[0].children.some(x=>x.value==='sample person'));assert.ok(!find('label','인물 선택').children[0].children.some(x=>x.value==='sample topic'));
fill('인물 선택','sample person');find('strong','Synthetic UI research');
fill('카테고리','keywords');assert.ok(find('label','키워드 선택').children[0].children.some(x=>x.value==='sample keyword'));fill('키워드 선택','sample keyword');find('strong','Synthetic UI research');
console.log('PASS two-level independent category filters');console.log('PASS search, research, preview, save, filter event handlers');
await click('관주');await click('+ 새 관주');fill('제목','Synthetic UI relation');fill('출발 구절','요3:16');fill('연결 구절','롬5:8');fill('관계 유형','주제적 연결');fill('연결 이유 / 근거','Synthetic relation reason');await click('저장');find('strong','주제적 연결 · Synthetic UI relation');fill('연결 구절 검색','롬5:8');find('strong','주제적 연결 · Synthetic UI relation');console.log('PASS relation creation and reverse search event handlers');
await click('필기');await click('＋ 새 말씀 필기');fill('원본 필기 (수정 없이 저장)','요3:16\nSynthetic raw note');await click('원본에서 정리 양식 만들기');fill('정리본 (선택)','Synthetic summary 요3:16');await click('저장');find('h2','말씀 필기');assert.ok(created[2].text.includes('## 원본 필기\n요3:16\nSynthetic raw note'));console.log('PASS sermon raw and structured copy event handlers');
assert.equal(created.length,3);
await click('성경');await click('연구 노트로 전환 · 편집');fill('파일 이름 (선택)','Legacy edit');assert.equal(find('label','연구 내용').children[0].value,'Synthetic legacy memo');fill('연구 내용','Synthetic edited memo');await click('저장');find('h3','선택: 요한복음 3:16');assert.equal(created.length,4);assert.ok(created[3].path.endsWith('/Legacy edit.md'));assert.ok(created[3].text.includes('Synthetic edited memo'));assert.ok(files.get(legacyPath).includes('> Synthetic legacy memo'));find('summary','전환 완료 · 원본 메모 보기');await click('요한복음 3:16 기존 메모');assert.equal(opened.at(-1).file.path,created[3].path);console.log('PASS verse direct editing and per-verse legacy migration, original unchanged');
files.set(legacyPath,files.get(legacyPath).replace("Synthetic test line 17","Synthetic test line 17\n> Synthetic second memo").replace("Synthetic test line 18","Synthetic test line 18\n\nSynthetic ambiguous paragraph"));
await click("기존 메모 일괄 전환");await pause();await pause();
const mf=(tag,text)=>{const x=flatten(lastModal.contentEl).find(x=>x.tag===tag&&x.textContent===text);assert.ok(x,tag+" "+text);return x;};
mf("button","1개 연구 노트로 전환");
assert.equal(created.length,4);
const checkbox=flatten(lastModal.contentEl).find(x=>x.tag==="input"&&x.type==="checkbox");assert.ok(checkbox);checkbox.checked=true;checkbox.fire("change");mf("button","2개 연구 노트로 전환");
checkbox.checked=false;checkbox.fire("change");mf("button","1개 연구 노트로 전환").fire("click");await pause();await pause();
assert.equal(created.length,5);assert.ok(created[4].text.includes("Synthetic second memo"));assert.ok(!created[4].text.includes("Synthetic ambiguous paragraph"));
console.log("PASS bulk migration UI preview, ambiguous opt-in, confirmation and original retained");
assert.ok(created.every(x=>x.path.startsWith('Bible Study 연구/')));
// Confirm/cancel trash through verse UI and verify backup-based embedded memo removal.
const remove=flatten(content).find(x=>x.attrs?.["aria-label"]==="Synthetic UI research 삭제");assert.ok(remove);remove.fire("click");await pause();mf("button","취소").fire("click");await pause();assert.equal(trashed.length,0);
remove.fire("click");await pause();mf("button","확인").fire("click");await pause();await pause();assert.equal(trashed[0],created[0].path);
assert.ok(!flatten(content).some(x=>x.attrs?.["aria-label"]==="Synthetic UI research 삭제"));
const before=files.get(legacyPath);await click("원본 메모 삭제");mf("button","확인").fire("click");await pause();await pause();assert.equal(files.get(legacyPath),before.replace("> Synthetic legacy memo\n",""));assert.equal(created.at(-1).text,before);
console.log("PASS verse delete confirm/cancel, trash, original memo backup and exact-line removal");
const flat="Bible Study 연구/본문연구/Flat synthetic.md",flatRaw='---\nbs_version: 1\nbs_kind: "본문연구"\nbs_refs: ["창1:2"]\n---\nSynthetic move';
files.set(flat,flatRaw);await click("연구");await click("새로고침");await click("기존 연구 파일 권·장별 정리");await pause();mf("button","1개 파일 이동");assert.ok(files.has(flat));mf("button","1개 파일 이동").fire("click");await pause();await pause();assert.ok(!files.has(flat));assert.equal(files.get("Bible Study 연구/본문연구/01창세기/001장/Flat synthetic.md"),flatRaw);
await click("66권 · 1,189장 폴더 전체 생성");mf("button","전체 생성").fire("click");await pause();await pause();assert.ok(dirs.has("Bible Study 연구/본문연구/66요한계시록/022장"));
console.log("PASS folder migration UI preview and full hierarchy creation");
assert.ok(!notices.some(n=>n.startsWith('Bible Study:')),notices.join(';'));console.log('PASS only new research files; no handler errors');console.log('TOTAL PASS 5 groups (mock API/DOM; no visual or real Obsidian test)');
})().catch(e=>{console.error(e);console.log('NOTICES',notices);process.exitCode=1;});
