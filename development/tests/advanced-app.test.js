"use strict";
// Advanced synthetic full development-bundle test. Nonvisual DOM and Obsidian mock,
// deliberately isolated from every real user file and every network endpoint.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const M=require("../modules/model");
const bundle=fs.readFileSync(path.join(__dirname,"../dev/main.js"),"utf8");
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
class El{
  constructor(doc,tag){this.ownerDocument=doc;this.tagName=tag.toUpperCase();this.children=[];this._text="";this.events={};this.attrs={};this.value="";this.className="";this.style={};this.classList={add:(...names)=>this.className=[this.className,...names].filter(Boolean).join(" ")};this.selectionStart=0;this.selectionEnd=0;}
  appendChild(x){this.children.push(x);x.parentNode=this;return x;}
  removeChild(x){const i=this.children.indexOf(x);if(i>=0)this.children.splice(i,1);x.parentNode=null;}
  replaceChildren(...xs){this.children=[];for(const x of xs)this.appendChild(x);}
  get firstChild(){return this.children[0]??null;}
  set textContent(v){this._text=String(v);this.children=[];}
  get textContent(){return this._text+this.children.map(x=>x.textContent).join("");}
  setAttribute(k,v){this.attrs[k]=String(v);}
  getAttribute(k){return this.attrs[k]??null;}
  addEventListener(k,fn){(this.events[k]??=[]).push(fn);}
  fire(k,extra={}){for(const fn of this.events[k]??[])fn({target:this,preventDefault(){},stopPropagation(){},...extra});}
  scrollIntoView(){}
  focus(){this.ownerDocument.activeElement=this;}
  setSelectionRange(a,b){this.selectionStart=a;this.selectionEnd=b;}
  get all(){return [this,...this.children.flatMap(x=>x.all)];}
}
class FakeVault{
  constructor(){this.map=new Map();this.events={};this.writeCalls=[];this.renameCalls=[];}
  put(path,raw){const f={path,raw,basename:path.split("/").at(-1).replace(/\.md$/,"")};this.map.set(path,f);return f;}
  getMarkdownFiles(){return [...this.map.values()].filter(f=>!Array.isArray(f.children)&&f.path.endsWith(".md"));}
  getAbstractFileByPath(p){return this.map.get(p);}
  async createFolder(p){if(this.map.has(p))throw Error("exists");this.map.set(p,{path:p,children:[]});}
  on(name,cb){(this.events[name]??=[]).push(cb);return {name,cb};}
  emit(name,f){for(const cb of this.events[name]??[])cb(f);}
  async create(p,raw){if(this.map.has(p))throw Error("exists: "+p);const f=this.put(p,raw);this.writeCalls.push(p);this.emit("create",f);return f;}
  async read(f){if(!this.map.has(f.path))throw Error("missing file");return f.raw;}
  async cachedRead(f){return this.read(f);}
  async process(f,transform){f.raw=transform(f.raw);this.writeCalls.push(f.path);this.emit("modify",f);return f.raw;}
  async rename(f,p){if(this.map.has(p))throw Error("destination exists");const previous=f.path;this.map.delete(f.path);f.path=p;this.map.set(p,f);this.renameCalls.push([previous,p]);this.emit("rename",f);}
}
const chapterA="KoreanRevisedVersion/구약/01창세기/창1.md",chapterB="KoreanRevisedVersion/신약/43요한복음/요1.md";
function createHarness(){
  const doc={createElement:tag=>new El(doc,tag),createElementNS:(_ns,tag)=>new El(doc,tag)},content=doc.createElement("div"),vault=new FakeVault();
  const srcA="###### 1\n가상 알파 본문\n###### 2\n가상 베타 본문\n###### 3\n가상 감마 본문\n";
  const srcB="###### 1\n가상 델타 본문\n###### 2\n가상 엡실론 본문\n###### 3\n가상 제타 본문\n";
  vault.put(chapterA,srcA);vault.put(chapterB,srcB);vault.put("기존 노트.md","보호된 합성 원문");
  const notices=[],commands=[],registeredEvents=[];let viewFactory,leaf;
  const workspace={
    getLeavesOfType(){return leaf?[leaf]:[];},
    getLeaf(){if(!leaf)leaf={view:null,setViewState:async()=>{leaf.view=viewFactory(leaf);await leaf.view.onOpen();}};return leaf;},
    async revealLeaf(){},iterateAllLeaves(){},
  };
  const app={vault,workspace,metadataCache:{getFileCache:()=>null},fileManager:{}};
  class Plugin {constructor(){this.app=app;}registerView(_t,f){viewFactory=f;}registerEvent(e){registeredEvents.push(e);}addRibbonIcon(){}addCommand(c){commands.push(c);}}
  class ItemView {constructor(l){this.leaf=l;this.app=app;this.contentEl=content;}}
  class Notice {constructor(text){notices.push(text);}}
  class Modal {constructor(){this.contentEl=doc.createElement("div");}open(){}close(){}}
  const ctx=vm.createContext({module:{exports:{}},require:n=>{assert.equal(n,"obsidian");return {Plugin,ItemView,Notice,Modal};},console,setTimeout,clearTimeout,TextEncoder,window:{confirm:()=>true},document:doc,crypto:require("node:crypto").webcrypto});
  vm.runInContext(bundle,ctx,{filename:"dev/main.js"});
  const plugin=new ctx.module.exports();
  function find(tag,txt){return content.all.find(x=>x.tagName===tag.toUpperCase()&&x.textContent===txt);}
  function button(txt){const x=find("button",txt);assert(x,"button missing: "+txt+" ; current text "+content.textContent.slice(0,400));return x;}
  async function waitFor(predicate,desc,limit=4000){const deadline=Date.now()+limit;while(!predicate()){if(Date.now()>deadline)throw Error("timeout "+desc+"; notices "+notices.join(";")+"; screen "+content.textContent.slice(0,650));await sleep(10);}}
  async function click(txt,predicate){button(txt).fire("click");await waitFor(predicate??(()=>true),txt);await sleep(10);}
  function input(label){
    let e=content.all.find(x=>["INPUT","TEXTAREA","SELECT"].includes(x.tagName)&&x.attrs["aria-label"]===label);
    if(!e){const l=content.all.find(x=>x.tagName==="LABEL"&&x._text===label);e=l?.all.find(x=>["INPUT","TEXTAREA","SELECT"].includes(x.tagName));}
    assert(e,"field missing: "+label);return e;
  }
  function fill(label,value,event="input"){const e=input(label);e.value=value;e.selectionStart=e.selectionEnd=String(value).length;e.fire(event);return e;}
  async function init(){await plugin.onload();assert.equal(registeredEvents.length,4);assert(commands.some(x=>x.id==="open-bible-study"));await plugin.open();assert(leaf.view);return leaf.view;}
  function protectedAssert(){assert.equal(vault.map.get(chapterA).raw,srcA);assert.equal(vault.map.get(chapterB).raw,srcB);assert.equal(vault.map.get("기존 노트.md").raw,"보호된 합성 원문");assert(vault.writeCalls.every(p=>p.startsWith("Bible Study/")||p.startsWith("Bible Study 복구/")),vault.writeCalls.join(";"));}
  function decoded(kind){return vault.getMarkdownFiles().filter(f=>f.path.startsWith("Bible Study/")).map(f=>({f,decoded:M.decodeDocument(f.raw)})).filter(x=>x.decoded.ok&&x.decoded.doc.kind===kind);}
  function errorsAssert(){assert(!notices.some(x=>String(x).startsWith("Bible Study:")),notices.join(";"));assert(!/^오류:/u.test(content.textContent));}
  return {plugin,vault,content,notices,commands,init,find,button,waitFor,click,input,fill,protectedAssert,decoded,errorsAssert};
}
function fieldForBlock(h,index){
 const fields=h.content.all.filter(x=>x.tagName==="TEXTAREA"&&x.attrs["aria-label"]==="내용");
 assert(fields[index],"missing block "+index);return fields[index];
}
function writeField(el,value,extra={}){
 el.value=value;el.selectionStart=el.selectionEnd=value.length;el.fire("input",extra);
}
function externalEdit(h,f,doc){
 f.raw=M.encodeDocument(doc);h.vault.emit("modify",f);
}
async function seedResearch(h,view){
 await h.click("새 개인 연구",()=>view.tab==="editor"&&!!view.session);
 h.fill("문서 제목","동시 편집 합성 연구");
 for(const [n,text] of ["첫 번째 원문","두 번째 원문","세 번째 원문"].entries()){
   if(n)await h.click("블록 추가",()=>view.session.doc.blocks.length===n+1);
   writeField(fieldForBlock(h,n),text);
 }
 await h.click("저장",()=>h.decoded("research").length===1&&h.decoded("research")[0].decoded.doc.blocks.length===3);
 const {f,decoded:{doc:d}}=h.decoded("research")[0];
 return {d,f,ids:d.blocks.map(b=>b.id)};
}
async function scenarioImeIndependent(){
 const h=createHarness(),view=await h.init(),{d,f,ids}=await seedResearch(h,view);
 // First committed local edit schedules autosave. A different block is
 // then actively composing while a simulated sync changes the middle block.
 writeField(fieldForBlock(h,0),"내 첫 번째 수정");
 await h.waitFor(()=>view.session.doc.blocks[0].text==="내 첫 번째 수정","local block commit");
 const ime=fieldForBlock(h,2);ime.focus();ime.fire("compositionstart");writeField(ime,"세 번째 한글 조합", {isComposing:true});
 assert(view.editor.hasActiveComposition());
 const remote=M.updateBlock(d,ids[1],{text:"외부 독립 수정"});externalEdit(h,f,remote);
 // Drive exactly the same session flush used by the autosave timer; the
 // active composition must not be replaced by the merged document.
 await view.session.flush();
 assert(view.pendingRemote,"external result did not enter composition deferral");
 assert.equal(fieldForBlock(h,2),ime,"active textarea replaced");
 assert.equal(ime.value,"세 번째 한글 조합");
 assert.equal(ime.selectionStart,ime.value.length);
 const intermediate=M.decodeDocument(f.raw).doc;
 assert.equal(intermediate.blocks[0].text,"내 첫 번째 수정");
 assert.equal(intermediate.blocks[1].text,"외부 독립 수정");
 assert.equal(intermediate.blocks[2].text,"세 번째 원문","uncommitted IME saved as committed data");
 ime.fire("compositionend");
 await h.waitFor(()=>!view.pendingRemote&&view.session.doc.blocks[2].text==="세 번째 한글 조합","commit after independent merge");
 await h.click("저장",()=>{const saved=M.decodeDocument(f.raw).doc;return saved.blocks[2].text==="세 번째 한글 조합";});
 const texts=M.decodeDocument(f.raw).doc.blocks.map(b=>b.text);
 assert.deepEqual(texts,["내 첫 번째 수정","외부 독립 수정","세 번째 한글 조합"]);
 await h.click("뒤로",()=>view.tab==="home");h.protectedAssert();h.errorsAssert();
}
async function scenarioImeSameBlockConflict(){
 const h=createHarness(),view=await h.init(),{d,f,ids}=await seedResearch(h,view);
 writeField(fieldForBlock(h,0),"내 다른 블록 수정");
 await h.waitFor(()=>view.session.doc.blocks[0].text==="내 다른 블록 수정","local block commit");
 const ime=fieldForBlock(h,2);ime.focus();ime.fire("compositionstart");writeField(ime,"내 충돌 입력",{isComposing:true});
 const remote=M.updateBlock(d,ids[2],{text:"외부 충돌 입력"});externalEdit(h,f,remote);
 await view.session.flush();
 assert(view.pendingRemote);assert.equal(fieldForBlock(h,2),ime);
 ime.fire("compositionend");
 await h.waitFor(()=>view.session.failed?.name==="MergeConflict","same-block conflict after composition");
 // Current remote-backed file must remain intact, and both sides must
 // be present in separately persisted recovery snapshots.
 assert.equal(M.decodeDocument(f.raw).doc.blocks[2].text,"외부 충돌 입력");
 const copies=h.vault.getMarkdownFiles().filter(x=>x.path.startsWith("Bible Study 복구/")&&x.path.includes("외부 병합")).map(x=>M.decodeDocument(x.raw)).filter(x=>x.ok).map(x=>x.doc.blocks[2]?.text);
 assert(copies.includes("내 충돌 입력"),"local conflict backup missing");
 assert(copies.includes("외부 충돌 입력"),"remote conflict backup missing");
 await h.click("복구 후 나가기",()=>view.tab==="drafts"&&!view.session);
 assert.equal(M.decodeDocument(f.raw).doc.blocks[2].text,"외부 충돌 입력");
 assert(h.vault.getMarkdownFiles().filter(x=>x.path.includes("미저장 초안")).some(x=>M.decodeDocument(x.raw).doc?.blocks[2]?.text==="내 충돌 입력"),"rescue draft missing local composition");
 h.protectedAssert();
}
async function createSermon(h,view,title,text,filename){
 await h.click("새 말씀 필기",()=>h.find("h2","새 말씀 필기"));
 h.fill("집회 날짜","2027-01-03","change");h.fill("집회 유형","주일말씀");h.fill("말씀 제목",title);
 await h.click("필기 시작",()=>view.tab==="editor"&&!!view.session);
 if(filename)h.fill("저장 파일명 (선택)",filename,"change");
 h.fill("내용",text);
 await h.click("저장",()=>h.decoded("sermon").some(x=>x.decoded.doc.title===title));
 const saved=h.decoded("sermon").find(x=>x.decoded.doc.title===title);assert(saved);
 await h.click("뒤로",()=>view.tab==="sermonNew");
 await h.click("필기",()=>view.tab==="sermon");
 return saved;
}
async function scenarioDuplicateSermon(){
 const h=createHarness(),view=await h.init();
 const one=await createSermon(h,view,"첫 합성 말씀","첫 입력");
 const old=one.f.raw,firstPath=one.f.path;
 const two=await createSermon(h,view,"둘째 합성 말씀","둘째 입력");
 const third=await createSermon(h,view,"별도 제목 말씀","셋째 입력","수동 파일명");
 assert(firstPath.endsWith("/2027/01월/270103_주일말씀.md"));
 assert(two.f.path.endsWith("/2027/01월/270103_주일말씀 (2).md"));
 assert(third.f.path.endsWith("/2027/01월/수동 파일명.md"));
 assert.equal(one.f.raw,old,"first sermon overwritten");
 assert.equal(new Set([one,two,third].map(x=>x.decoded.doc.id)).size,3);
 assert.equal(h.decoded("sermon").length,3);h.protectedAssert();h.errorsAssert();
}
async function scenarioEndToEnd(){
 const h=createHarness(),view=await h.init();
 await h.click("새 말씀 필기",()=>h.find("h2","새 말씀 필기"));
 h.fill("집회 날짜","2027-01-03","change");h.fill("집회 유형","주일말씀");h.fill("말씀 제목","교회 합성 연구 자료");
 await h.click("필기 시작",()=>view.tab==="editor"&&!!view.session);
 h.fill("블록 제목 (선택)","연구 대상 메모");h.fill("내용","교회에서 찾은 합성 통찰");
 await h.click("현재 구절을 블록에 연결",()=>view.session.doc.blocks[0].refs.some(r=>r.bookId===1&&r.startVerse===1));
 // Explicitly confirm a known wiki link, then verify independent wiki access.
 h.fill("위키 연결 검색","아담");
 await h.click("위키 검색",()=>h.content.all.some(x=>x.tagName==="DIV"&&x.className==="bs20-editor-chip-row"&&x.textContent.includes("아담")&&x.textContent.includes("인물")));
 const row=h.content.all.find(x=>x.tagName==="DIV"&&x.className==="bs20-editor-chip-row"&&x.textContent.includes("아담")&&x.textContent.includes("인물"));
 const link=row.all.find(x=>x.tagName==="BUTTON"&&x.textContent==="연결");assert(link);link.fire("click");
 await h.waitFor(()=>view.session.doc.blocks[0].wikiIds.includes("base:person:adam"),"confirm wiki link");
 await h.click("저장",()=>h.decoded("sermon").length===1);
 const sermon=h.decoded("sermon")[0].decoded.doc,blockId=sermon.blocks[0].id;
 await h.click("아담",()=>view.tab==="wikiDetail"&&h.find("h2","아담"));
 assert(h.content.textContent.includes("연구 대상 메모"),"linked sermon absent from wiki");
 await h.click("성경",()=>view.tab==="bible"&&h.find("h2","창세기 1장"));
 assert(h.button("말씀 필기 · 연구 대상 메모"),"related sermon missing from verse");
 await h.click("말씀 필기 · 연구 대상 메모",()=>view.tab==="editor"&&!!view.session);
 assert.equal(view.editor.getSelectedBlock().id,blockId);
 h.fill("내용","교회 통찰 수정 후 합성 정리");
 await h.click("저장",()=>h.decoded("sermon")[0].decoded.doc.blocks[0].text==="교회 통찰 수정 후 합성 정리");
 await h.click("뒤로",()=>view.tab==="bible");
 await h.click("정리에 반영",()=>view.tab==="editor"&&view.session.doc.kind==="chapterSummary");
 const reflect=view.editor.getSelectedBlock();assert.equal(reflect.text,"교회 통찰 수정 후 합성 정리");
 assert(reflect.sources.some(s=>s.docId===sermon.id&&s.blockId===blockId));
 await h.click("저장",()=>h.decoded("chapterSummary").length===1);
 // Create a question linked to that exact summary block. The source
 // document and authored original remain separate and recoverable.
 const source=view.session.doc.id,sourceBlock=view.editor.getSelectedBlock().id;
 await h.click("질문 등록",()=>view.tab==="editor"&&view.session.doc.kind==="question");
 h.fill("문서 제목","남은 합성 질문");h.fill("내용","이 설명에 남은 의문");
 assert.equal(view.session.doc.metadata.source.docId,source);
 assert.equal(view.session.doc.metadata.source.blockId,sourceBlock);
 await h.click("저장",()=>h.decoded("question").length===1);
 h.fill("질문 상태","해결","change");
 await h.click("저장",()=>h.decoded("question")[0].decoded.doc.metadata.status==="해결");
 await h.click("뒤로",()=>view.tab!=="editor");
 const search=h.input("통합 검색");search.value="교회 통찰 수정 후";search.fire("input");
 await h.click("검색",()=>view.tab==="search"&&h.content.textContent.includes("검색 결과"));
 const results=h.plugin.index.search("교회 통찰 수정 후").results;
 assert(results.some(x=>x.docId===sermon.id&&x.blockId===blockId));
 assert(results.some(x=>x.docId===source&&x.blockId===sourceBlock));
 assert.equal(h.decoded("sermon").length,1);assert.equal(h.decoded("chapterSummary").length,1);assert.equal(h.decoded("question").length,1);
 assert(h.plugin.index.search("",{kind:"question",status:"해결"}).results.some(x=>x.docId===h.decoded("question")[0].decoded.doc.id));
 h.protectedAssert();h.errorsAssert();
}
const scenarios={imeIndependent:scenarioImeIndependent,imeSameBlockConflict:scenarioImeSameBlockConflict,duplicateSermon:scenarioDuplicateSermon,endToEnd:scenarioEndToEnd};
(async()=>{let failures=0;for(const [name,fn] of Object.entries(scenarios)){if(process.argv[2]&&process.argv[2]!==name)continue;try{await fn();console.log("PASS ADVANCED APP "+name);}catch(e){failures++;console.error("FAIL ADVANCED APP "+name+": "+e.stack);}}if(failures)process.exitCode=1;else console.log("PASS advanced synthetic development-bundle integration; not actual Obsidian, real IME or device UI");})();
