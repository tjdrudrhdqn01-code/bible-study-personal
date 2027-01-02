"use strict";
// Synthetic full development-bundle test. Nonvisual DOM and Obsidian mock,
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
  focus(){}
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
async function scenarioHomeBible(){
  const h=createHarness(),view=await h.init();
  assert(h.find("h2","이어서 연구하기"));assert.equal(h.plugin.repo.chapters.size,2);
  assert(h.button("새 개인 연구"));assert(h.button("관주 추가"));
  await h.click("성경",()=>h.find("h2","창세기 1장"));
  assert(h.content.textContent.includes("가상 알파 본문"));
  assert(h.button("1 가상 알파 본문"));
  // Reading mode hides editing controls; return to selection.
  h.fill("화면","read","change");await h.waitFor(()=>!h.find("button","본문 정리"),"read mode");
  h.fill("화면","inline","change");await h.waitFor(()=>h.find("button","본문 정리"),"inline mode");
  h.fill("화면","split","change");await h.waitFor(()=>h.content.all.some(x=>x.className.split(/\s+/).includes("bs20-split"))&&h.find("button","본문 정리"),"split mode");assert(h.content.all.some(x=>x.attrs?.["aria-label"]==="분할 패널 너비"));
  await h.click("본문 정리",()=>h.find("h1","Bible Study 편집"));
  h.fill("내용","합성 본문 주석");
  await h.click("저장",()=>h.decoded("chapterSummary").length===1);
  assert(h.decoded("chapterSummary")[0].f.path.endsWith("/01. 창세기/001장.md"));
  assert(h.decoded("chapterSummary")[0].decoded.doc.blocks.some(b=>b.text.includes("합성 본문 주석")));
  await h.click("뒤로",()=>view.tab==="bible"&&h.find("h2","창세기 1장"));
  assert(h.content.textContent.includes("본문 정리"));h.protectedAssert();h.errorsAssert();
}
async function scenarioResearchSearch(){
  const h=createHarness(),view=await h.init();
  await h.click("새 개인 연구",()=>h.find("h1","Bible Study 편집"));
  h.fill("문서 제목","검증용 개인 연구");
  h.fill("저장 파일명 (선택)","검증용 사용자 파일명","change");
  const text=h.input("내용");text.fire("compositionstart");text.value="한글";text.fire("input",{isComposing:true});text.fire("compositionend");
  h.fill("내용","검증용 연구 본문 한글");
  const ref=h.input("구절 추가");ref.value="창1:1";ref.fire("input");
  await h.click("구절 확인",()=>h.find("button","유효 구절 1개 연결"));
  await h.click("유효 구절 1개 연결",()=>view.session.doc.blocks.some(b=>b.refs.length));
  await h.click("저장",()=>h.decoded("research").length===1);
  const saved=h.decoded("research")[0].decoded.doc;
  assert(h.decoded("research")[0].f.path.endsWith("/검증용 사용자 파일명.md"));
  assert.equal(saved.title,"검증용 개인 연구");assert.equal(saved.blocks[0].text,"검증용 연구 본문 한글");assert.equal(saved.blocks[0].refs[0].bookId,1);
  await h.click("뒤로",()=>view.tab==="home"&&h.find("h2","이어서 연구하기"));
  const search=h.input("통합 검색");search.value="검증용 연구 본문";search.fire("input");
  await h.click("검색",()=>view.tab==="search"&&h.content.textContent.includes("검색 결과"));
  await h.waitFor(()=>h.find("button","검증용 개인 연구"),"search exact document/block");
  const hits=h.plugin.index.search("검증용 연구 본문");assert.equal(hits.total,1);assert.equal(hits.results[0].blockId,saved.blocks[0].id);
  await h.click("검증용 개인 연구",()=>view.tab==="editor"&&!!view.session);
  assert.equal(view.session.doc.id,saved.id);assert.equal(view.editor.getSelectedBlock().id,saved.blocks[0].id);
  await h.click("뒤로",()=>view.tab==="search");h.protectedAssert();h.errorsAssert();
}
async function scenarioWiki(){
  const h=createHarness(),view=await h.init();
  await h.click("위키",()=>h.find("h2","성경 위키"));
  assert(h.content.textContent.includes("인물"));
  // Category first, then search exact name alias and open a card.
  const category=h.content.all.find(x=>x.tagName==="SELECT"&&x.all.some(y=>y.value==="인물"));
  assert(category);category.value="인물";category.fire("change");
  const search=h.content.all.find(x=>x.tagName==="INPUT"&&x.placeholder==="이름 또는 별칭");assert(search);search.value="아담";search.fire("input");
  await h.waitFor(()=>h.find("button","아담"),"wiki category result");
  await h.click("아담",()=>view.tab==="wikiDetail"&&h.find("h2","아담"));
  assert(h.content.textContent.includes("기본 정보"));assert(h.content.textContent.includes("관련 위키"));
  await h.click("종합 정리 및 수정",()=>view.tab==="editor"&&!!view.session);
  assert.equal(view.session.doc.metadata.wikiId,"base:person:adam");
  h.fill("내용","위키 합성 개인 정리");
  h.fill("별칭 (쉼표 구분)","합성 새 별칭","change");
  h.fill("위키 분류 (쉼표 구분)","인물, 사건","change");
  await h.click("저장",()=>h.decoded("wiki").length===1);
  await h.click("뒤로",()=>view.tab==="wikiDetail"&&h.find("h2","아담"));
  assert(h.plugin.index.getWiki("base:person:adam").personal);
  assert(h.plugin.index.getWiki("base:person:adam").aliases.includes("합성 새 별칭"));
  assert(h.plugin.index.getWiki("base:person:adam").types.includes("사건"));
  // Wiki detail must expose user's summary content, not only base metadata.
  assert(h.content.textContent.includes("위키 합성 개인 정리"),"Personal wiki summary is absent from detail view after save");
  const exports=()=>h.vault.getMarkdownFiles().filter(f=>f.path.startsWith("Bible Study 복구/위키 내보내기/"));
  await h.click("Markdown 내보내기",()=>exports().length===1);
  const snapshot=exports()[0].raw;assert(snapshot.includes("base:person:adam")&&snapshot.includes("합성 새 별칭")&&snapshot.includes("위키 합성 개인 정리")&&snapshot.includes("bs20-curated"));
  assert(!snapshot.includes("가상 알파 본문")&&!snapshot.includes("보호된 합성 원문"));
  await h.click("Markdown 내보내기",()=>exports().length===2);
  assert.equal(exports()[0].raw,snapshot);assert.notEqual(exports()[0].path,exports()[1].path);
  assert.deepEqual(Array.from(h.plugin.prefs.recentWikiIds),["base:person:adam"]);
  await h.click("뒤로",()=>view.tab==="wiki"&&h.find("button","아담"));
  assert.equal(view.wikiBrowse.category,"인물");assert.equal(view.wikiBrowse.query,"아담");
  await h.click("위키 필터 초기화",()=>h.content.textContent.includes("최근 열람"));
  await h.click("아담",()=>view.tab==="wikiDetail"&&h.find("h2","아담"));
  assert.deepEqual(Array.from(h.plugin.prefs.recentWikiIds),["base:person:adam"]);
  h.protectedAssert();h.errorsAssert();
}
async function scenarioRelation(){
  const h=createHarness(),view=await h.init();
  await h.click("관주 추가",()=>h.find("h2","개인 관주 추가"));
  h.fill("기준 구절","창1:1");
  h.fill("연결 구절","요1:1");
  h.fill("연결 유형","동일 주제","change");
  h.fill("연결 이유 (선택)","합성 연관성");
  await h.click("관주 저장",()=>h.decoded("relation").length===1&&view.tab==="library");
  const doc=h.decoded("relation")[0].decoded.doc;assert.equal(doc.metadata.refs.length,2);
  const paths=h.plugin.index.findPath("ref:1:1:1:1:1","ref:43:1:1:1:1",{types:["동일 주제"],source:"user"});
  assert(paths&&paths.depth===1,"personal relation missing from graph");
  await h.click("성경",()=>view.tab==="bible"&&h.find("h2","창세기 1장"));
  assert(h.content.textContent.includes("개인 관주"));
  await h.click("관계 탐색",()=>view.tab==="graph"&&h.content.textContent.includes("연결 목록"));
  assert(h.content.textContent.includes("동일 주제"));h.protectedAssert();h.errorsAssert();
}
async function scenarioSermon(){
  const h=createHarness(),view=await h.init();
  await h.click("새 말씀 필기",()=>h.find("h2","새 말씀 필기"));
  h.fill("집회 날짜","2027-01-03","change");h.fill("집회 유형","주일말씀");h.fill("말씀 제목","합성 설교");
  await h.click("필기 시작",()=>view.tab==="editor"&&!!view.session);
  assert(h.find("h2","성경 본문 참고"));h.fill("구절","요1:2");await h.click("본문 보기",()=>h.content.textContent.includes("가상 엡실론 본문"));
  h.fill("내용","합성 필기 내용");await h.click("현재 구절을 블록에 연결",()=>view.session.doc.blocks[0].refs.some(r=>r.bookId===43&&r.startVerse===2));
  await h.click("저장",()=>h.decoded("sermon").length===1);
  const saved=h.decoded("sermon")[0];assert(saved.f.path.endsWith("/2027/01월/270103_주일말씀.md"));assert.equal(saved.decoded.doc.title,"합성 설교");
  await h.click("뒤로",()=>view.tab==="sermonNew");
  await h.click("필기",()=>view.tab==="sermon");
  assert(h.button("합성 설교"));h.protectedAssert();h.errorsAssert();
}
async function scenarioConcurrentOpenWaitsForLayout(){
  const h=createHarness();await h.plugin.onload();const ws=h.plugin.app.workspace;ws.layoutReady=false;let ready,leafCalls=0;const getLeaf=ws.getLeaf.bind(ws);ws.getLeaf=(...args)=>{assert(ws.layoutReady,'Workspace is not ready');leafCalls++;return getLeaf(...args);};ws.onLayoutReady=cb=>{assert(!ready,'Concurrent open registered twice');ready=cb;};const one=h.plugin.open(),two=h.plugin.open();await sleep(10);assert.equal(leafCalls,0);assert(ready);ws.layoutReady=true;ready();const [v1,v2]=await Promise.all([one,two]);assert.equal(v1,v2);assert.equal(leafCalls,1);assert(h.find('h2','이어서 연구하기'));await h.plugin.open();assert.equal(leafCalls,1);h.protectedAssert();h.errorsAssert();
}
const scenarios={concurrentOpen:scenarioConcurrentOpenWaitsForLayout,homeBible:scenarioHomeBible,researchSearch:scenarioResearchSearch,wiki:scenarioWiki,relation:scenarioRelation,sermon:scenarioSermon};
(async()=>{let failures=0;for(const [name,fn] of Object.entries(scenarios)){if(process.argv[2]&&process.argv[2]!==name)continue;try{await fn();console.log("PASS APP "+name);}catch(e){failures++;console.error("FAIL APP "+name+": "+e.stack);}}if(failures)process.exitCode=1;else console.log("PASS synthetic development-bundle integration; not actual Obsidian or real-device UI");})();
