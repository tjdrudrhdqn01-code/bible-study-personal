"use strict";
// Feature synthetic full development-bundle test. Nonvisual DOM and Obsidian mock,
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
function createHarness(initialPrefs={oldLegacySetting:'preserve'}){
  const doc={createElement:tag=>new El(doc,tag),createElementNS:(_ns,tag)=>new El(doc,tag)},content=doc.createElement("div"),vault=new FakeVault();
  const srcA="###### 1\n가상 알파 본문\n###### 2\n가상 베타 본문\n###### 3\n가상 감마 본문\n";
  const srcB="###### 1\n가상 델타 본문\n###### 2\n가상 엡실론 본문\n###### 3\n가상 제타 본문\n";
  vault.put(chapterA,srcA);vault.put(chapterB,srcB);vault.put("기존 노트.md","보호된 합성 원문");
  const notices=[],commands=[],registeredEvents=[];let viewFactory,leaf,modal,persisted=JSON.parse(JSON.stringify(initialPrefs));
  const workspace={
    getLeavesOfType(){return leaf?[leaf]:[];},
    getLeaf(){if(!leaf)leaf={view:null,setViewState:async()=>{leaf.view=viewFactory(leaf);await leaf.view.onOpen();}};return leaf;},
    async revealLeaf(){},iterateAllLeaves(){},
  };
  const app={vault,workspace,metadataCache:{getFileCache:()=>null},fileManager:{}};
  class Plugin {constructor(){this.app=app;}registerView(_t,f){viewFactory=f;}registerEvent(e){registeredEvents.push(e);}addRibbonIcon(){}addCommand(c){commands.push(c);}async loadData(){return JSON.parse(JSON.stringify(persisted));}async saveData(v){persisted=JSON.parse(JSON.stringify(v));}}
  class ItemView {constructor(l){this.leaf=l;this.app=app;this.contentEl=content;}}
  class Notice {constructor(text){notices.push(text);}}
  class Modal {constructor(){this.contentEl=doc.createElement("div");}open(){modal=this;}close(){if(modal===this)modal=null;}}
  const ctx=vm.createContext({module:{exports:{}},require:n=>{assert.equal(n,"obsidian");return {Plugin,ItemView,Notice,Modal};},console,setTimeout,clearTimeout,window:{confirm:()=>true},document:doc,crypto:require("node:crypto").webcrypto});
  vm.runInContext(bundle,ctx,{filename:"dev/main.js"});
  const plugin=new ctx.module.exports();
  function find(tag,txt){return content.all.find(x=>x.tagName===tag.toUpperCase()&&x.textContent===txt);}
  function button(txt){const x=find("button",txt);assert(x,"button missing: "+txt+" ; current text "+content.textContent.slice(0,400));return x;}
  async function waitFor(predicate,desc,limit=4000){const deadline=Date.now()+limit;while(!predicate()){if(Date.now()>deadline)throw Error("timeout "+desc+"; notices "+notices.join(";")+"; screen "+content.textContent.slice(0,650));await sleep(10);}}
  async function click(txt,predicate){button(txt).fire("click");await waitFor(predicate??(()=>true),txt);await sleep(10);}
  function input(label){
    let e=content.all.find(x=>["INPUT","TEXTAREA","SELECT"].includes(x.tagName)&&x.attrs["aria-label"]===label);
    if(!e){const l=content.all.find(x=>x.tagName==="LABEL"&&(x._text===label||x.children.some(c=>c.tagName==="SPAN"&&c.textContent===label)));e=l?.all.find(x=>["INPUT","TEXTAREA","SELECT"].includes(x.tagName));}
    assert(e,"field missing: "+label);return e;
  }
  function fill(label,value,event="input"){const e=input(label);e.value=value;e.selectionStart=e.selectionEnd=String(value).length;e.fire(event);return e;}
  async function init(){await plugin.onload();assert.equal(registeredEvents.length,4);assert(commands.some(x=>x.id==="open-bible-study"));await plugin.open();assert(leaf.view);return leaf.view;}
  function protectedAssert(){assert.equal(vault.map.get(chapterA).raw,srcA);assert.equal(vault.map.get(chapterB).raw,srcB);assert.equal(vault.map.get("기존 노트.md").raw,"보호된 합성 원문");assert(vault.writeCalls.every(p=>p.startsWith("Bible Study/")||p.startsWith("Bible Study 복구/")),vault.writeCalls.join(";"));}
  function decoded(kind){return vault.getMarkdownFiles().filter(f=>f.path.startsWith("Bible Study/")).map(f=>({f,decoded:M.decodeDocument(f.raw)})).filter(x=>x.decoded.ok&&x.decoded.doc.kind===kind);}
  function errorsAssert(){assert(!notices.some(x=>String(x).startsWith("Bible Study:")),notices.join(";"));assert(!/^오류:/u.test(content.textContent));}
  return {plugin,vault,content,notices,commands,init,find,button,waitFor,click,input,fill,protectedAssert,decoded,errorsAssert,getModal:()=>modal,getPrefs:()=>persisted};
}
async function openWikiMeta(h,view,id){
 await view.openWiki(id);
 assert(h.find("button","분류·별칭 수정"),"wiki info edit button absent");
 await h.click("분류·별칭 수정",()=>view.tab==="wikiMeta"&&h.find("h2","위키 정보 수정"));
}
async function selectParent(h,title){
 h.fill("상위 위키 검색",title);
 await h.click(title+" · 인물");
}
async function scenarioParentDag(){
 const h=createHarness(),view=await h.init();
 await openWikiMeta(h,view,"base:person:adam");
 await selectParent(h,"하와");await selectParent(h,"노아");
 assert(h.find("button","하와 ×"));assert(h.find("button","노아 ×"));
 await h.click("저장",()=>view.tab==="wikiDetail"&&h.plugin.index.getWiki("base:person:adam").parents.length===2);
 const initial=h.decoded("wiki")[0].decoded.doc;
 assert.deepEqual([...initial.metadata.parents].sort(),["base:person:eve","base:person:noah"]);
 assert(h.plugin.index.findPath("wiki:base:person:adam","wiki:base:person:eve",{types:["parent"],direction:"out",maxDepth:1}));
 await openWikiMeta(h,view,"base:person:eve");
 const before=h.decoded("wiki").length;
 h.fill("상위 위키 검색","아담");
 await h.click("아담 · 인물",()=>h.notices.some(n=>String(n).includes("순환")));
 assert(!h.find("button","아담 ×"));assert.equal(h.decoded("wiki").length,before);
 const notices=h.notices.length;
 h.fill("상위 위키 검색","하와");
 await h.click("하와 · 인물",()=>h.notices.length>notices&&String(h.notices.at(-1)).includes("자기 자신"));
 assert(!h.find("button","하와 ×"));
 await openWikiMeta(h,view,"base:person:adam");
 await h.click("노아 ×",()=>!h.find("button","노아 ×"));
 await h.click("저장",()=>view.tab==="wikiDetail"&&h.plugin.index.getWiki("base:person:adam").parents.length===1);
 assert.deepEqual(Array.from(h.plugin.index.getWiki("base:person:adam").parents),["base:person:eve"]);
 assert.equal(h.decoded("wiki").length,1);assert.equal(h.decoded("wiki")[0].decoded.doc.id,initial.id);
 assert(!h.plugin.index.diagnostics.some(x=>x.code==="WIKI_PARENT_CYCLE"));h.protectedAssert();
}
async function createSearchNote(h,view){
 await h.click("새 개인 연구",()=>view.tab==="editor");
 h.fill("문서 제목","검색 저장 합성 연구");h.fill("내용","복합검색표식");
 h.fill("구절 추가","창1:2");await h.click("구절 확인",()=>h.find("button","유효 구절 1개 연결"));
 await h.click("유효 구절 1개 연결",()=>view.session.doc.blocks[0].refs.length===1);
 await h.click("저장",()=>h.decoded("research").length===1);
 const saved=h.decoded("research")[0].decoded.doc;
 await h.click("뒤로",()=>view.tab==="home");return saved;
}
async function scenarioSearchRestoreCancel(){
 const h=createHarness(),view=await h.init(),saved=await createSearchNote(h,view);
 // Pause the first mocked chapter read long enough to activate the visible
 // cancel control. No real files or plugin code is mutated.
 const original=h.plugin.repo.chapter.bind(h.plugin.repo);
 let release,entered=false;
 h.plugin.repo.chapter=async(...args)=>{if(!entered){entered=true;await new Promise(r=>release=r);}return original(...args);};
 h.fill("통합 검색","복합검색표식");
 await h.click("검색",()=>view.tab==="search"&&h.find("button","본문 인덱싱 중단")&&entered);
 assert(h.find("button","검색 저장 합성 연구"),"personal result absent during scripture load");
 await h.click("본문 인덱싱 중단",()=>h.plugin.scriptureCancel===true);
 release();
 await h.waitFor(()=>!h.plugin.scriptureLoading&&h.content.textContent.includes("일부 본문 미포함"),"partial index shown after cancel");
 assert.equal(h.plugin.scriptureLoaded,false);assert(h.plugin.scriptureRows.length>0&&h.plugin.scriptureRows.length<6);
 h.plugin.repo.chapter=original;
 // Retry the header search and await the complete synthetic scripture index.
 await h.click("검색",()=>h.plugin.scriptureLoaded&&h.content.textContent.includes("성경 본문 준비 완료"));
 assert.equal(h.plugin.scriptureRows.length,6);
 h.fill("자료 유형","research","change");h.fill("성경 구분","OT","change");h.fill("정렬","title","change");
 await h.waitFor(()=>view.searchConditions?.kind==="research"&&view.searchConditions?.testament==="OT","filter state updated");
 await h.click("조건 저장",()=>h.getPrefs().bs2?.savedSearches?.length===1);
 const conditions=h.getPrefs().bs2.savedSearches[0];assert.equal(conditions.query,"복합검색표식");assert.equal(conditions.kind,"research");assert.equal(conditions.testament,"OT");assert.equal(conditions.sort,"title");assert.equal(h.getPrefs().oldLegacySetting,"preserve");
 await h.click("검색 저장 합성 연구",()=>view.tab==="editor"&&!!view.session);
 assert.equal(view.session.doc.id,saved.id);assert.equal(view.editor.getSelectedBlock().id,saved.blocks[0].id);
 await h.click("뒤로",()=>view.tab==="search"&&h.find("button","검색 저장 합성 연구"));
 assert.equal(h.input("자료 유형").value,"research");assert.equal(h.input("성경 구분").value,"OT");
 await h.click("조건 해제",()=>h.input("자료 유형").value===""&&h.input("검색어").value==="");
 await h.click("홈",()=>view.tab==="home");
 await h.click("저장 검색: 복합검색표식",()=>view.tab==="search"&&h.find("button","검색 저장 합성 연구"));
 assert.equal(h.input("검색어").value,"복합검색표식");assert.equal(h.input("자료 유형").value,"research");assert.equal(h.input("성경 구분").value,"OT");assert.equal(h.input("정렬").value,"title");
 h.protectedAssert();h.errorsAssert();
}
async function scenarioQuestionLinks(){
 const h=createHarness(),view=await h.init();
 await h.click("질문 등록",()=>view.tab==="editor"&&view.session.doc.kind==="question");
 h.fill("문서 제목","합성 부모 질문");h.fill("내용","질문의 근거");
 h.fill("구절 추가","창1:1");await h.click("구절 확인",()=>h.find("button","유효 구절 1개 연결"));
 await h.click("유효 구절 1개 연결",()=>view.session.doc.blocks[0].refs.length>0);
 const parentId=view.session.doc.id,parentBlock=view.editor.getSelectedBlock().id;
 await h.click("하위 질문",()=>view.tab==="editor"&&view.session.doc.kind==="question"&&view.session.doc.id!==parentId);
 assert.equal(h.decoded("question").length,1,"source question not durably saved");
 assert.equal(view.session.doc.metadata.parentQuestionId,parentId);assert.equal(view.session.doc.metadata.source.blockId,parentBlock);
 assert(view.session.doc.blocks[0].relations.some(r=>r.to==="block:"+parentBlock&&r.type==="하위 질문"));
 assert.equal(view.session.doc.blocks[0].refs[0].bookId,1);
 h.fill("문서 제목","합성 하위 질문");h.fill("내용","하위 질문 세부");
 const childId=view.session.doc.id;
 await h.click("새 연구로 조사",()=>view.tab==="editor"&&view.session.doc.kind==="research");
 assert.equal(h.decoded("question").length,2);
 assert(view.session.doc.metadata.questionIds.includes(childId));
 assert(view.session.doc.blocks[0].relations.some(r=>r.to==="doc:"+childId&&r.type==="질문 조사"));
 h.fill("문서 제목","합성 조사 자료");h.fill("내용","하위 질문 조사 결론");
 const studyId=view.session.doc.id,studyBlock=view.editor.getSelectedBlock().id;
 await h.click("저장",()=>h.decoded("research").length===1);
 await h.click("뒤로",()=>view.tab==="home");
 await h.click("합성 부모 질문",()=>view.tab==="editor"&&view.session.doc.id===parentId);
 await h.click("기존 연구 연결",()=>h.getModal()?.contentEl.textContent.includes("기존 연구 연결"));
 const modal=h.getModal();const q=modal.contentEl.all.find(x=>x.tagName==="INPUT");assert(q);
 q.value="합성 조사";q.fire("input");const btn=modal.contentEl.all.find(x=>x.tagName==="BUTTON"&&x.textContent==="합성 조사 자료");assert(btn);btn.fire("click");
 await h.waitFor(()=>!h.getModal()&&view.session.doc.blocks[0].relations.some(r=>r.to==="doc:"+studyId),"existing research linked");
 assert(view.session.doc.blocks[0].sources.some(s=>s.docId===studyId));
 await h.click("저장",()=>h.decoded("question").find(x=>x.decoded.doc.id===parentId).decoded.doc.blocks[0].relations.some(r=>r.to==="doc:"+studyId));
 await h.click("뒤로",()=>view.tab==="home");
 assert(h.plugin.index.findPath("block:"+studyBlock,"doc:"+childId,{types:["질문 조사"],maxDepth:1}));
 assert(h.plugin.index.neighbors("block:"+parentBlock,{types:["하위 질문"]}).length>0);
 assert(h.plugin.index.neighbors("block:"+parentBlock,{types:["질문 조사"]}).some(x=>x.node==="doc:"+studyId));
 h.protectedAssert();h.errorsAssert();
}
async function scenarioBookmarkRecentReturn(){
 const h=createHarness(),view=await h.init(),saved=await createSearchNote(h,view);
 await h.click("성경",()=>view.tab==="bible"&&h.find("h2","창세기 1장"));
 await h.click("2 가상 베타 본문",()=>view.ref.startVerse===2);
 await h.click("즐겨찾기 추가",()=>h.getPrefs().bs2?.bookmarks?.some(r=>r.startVerse===2));
 await h.click("1 가상 알파 본문",()=>view.ref.startVerse===1);
 await h.click("홈",()=>h.find("h2","즐겨찾기 구절"));
 await h.click("창세기 1:2",()=>view.tab==="bible"&&view.ref.startVerse===2);
 await h.click("즐겨찾기 해제",()=>h.getPrefs().bs2?.bookmarks?.length===0);
 await h.click("홈",()=>view.tab==="home");
 h.fill("통합 검색","복합검색표식");await h.click("검색",()=>view.tab==="search"&&h.find("button","검색 저장 합성 연구"));
 await h.click("홈",()=>h.find("h2","최근 검색"));assert(h.getPrefs().bs2.recentSearches.includes("복합검색표식"));
 await h.click("복합검색표식",()=>view.tab==="search"&&h.find("button","검색 저장 합성 연구"));
 await h.click("검색 저장 합성 연구",()=>view.tab==="editor"&&!!view.session);
 assert.equal(view.editor.getSelectedBlock().id,saved.blocks[0].id);
 // Navigate to scripture from exact block source and return to same block.
 const jump=h.content.all.find(x=>x.tagName==="BUTTON"&&x.attrs["aria-label"]==="창1:2 본문 이동");assert(jump);jump.fire("click");
 await h.waitFor(()=>view.tab==="bible"&&h.find("button","이전 편집으로"),"return affordance");
 await h.click("이전 편집으로",()=>view.tab==="editor"&&!!view.session);
 assert.equal(view.session.doc.id,saved.id);assert.equal(view.editor.getSelectedBlock().id,saved.blocks[0].id);
 // Focused editor can directly open global search and return, preserving
 // pending ordinary text edits via its normal durable close path.
 h.fill("내용","복합검색표식 — 편집 중 보존");const caret=h.content.all.find(x=>x.tagName==="TEXTAREA"&&x.value==="복합검색표식 — 편집 중 보존");assert(caret);caret.focus();caret.setSelectionRange(2,5);
 await h.click("통합 검색 열기",()=>view.tab==="search"&&h.find("button","이전 편집으로"));
 assert.equal(h.decoded("research")[0].decoded.doc.blocks[0].text,"복합검색표식 — 편집 중 보존");
 await h.click("이전 편집으로",()=>view.tab==="editor"&&!!view.session);
 assert.equal(view.session.doc.id,saved.id);assert.equal(view.editor.getSelectedBlock().id,saved.blocks[0].id);
 assert.equal(view.editor.getSelectedBlock().text,"복합검색표식 — 편집 중 보존");const restoredCaret=h.content.all.find(x=>x.tagName==="TEXTAREA"&&x.value==="복합검색표식 — 편집 중 보존");assert.equal(restoredCaret.selectionStart,2);assert.equal(restoredCaret.selectionEnd,5);
 await h.click("뒤로",()=>view.tab!=="editor");h.protectedAssert();h.errorsAssert();
}
async function scenarioCustomWikiIdentity(){
 const h=createHarness(),view=await h.init();
 await h.click("위키",()=>view.tab==="wiki");
 await h.click("+ 새 문서",()=>view.tab==="editor"&&view.session.doc.kind==="wiki");
 h.fill("문서 제목","합성 사용자 위키");
 h.fill("내용","개인 종합 정리 유지");
 await h.click("저장",()=>h.decoded("wiki").length===1);
 const original=h.decoded("wiki")[0].decoded.doc;
 await h.click("뒤로",()=>view.tab==="wiki");
 const wid=original.metadata.wikiId||original.id;
 await openWikiMeta(h,view,wid);
 h.fill("별칭 (쉼표 구분)","합성 별칭");
 await h.click("저장",()=>view.tab==="wikiDetail");
 assert.equal(h.decoded("wiki").length,1,"custom wiki edit created duplicate overlay");
 const edited=h.decoded("wiki")[0].decoded.doc;
 assert.equal(edited.id,original.id);assert.equal(edited.blocks[0].text,"개인 종합 정리 유지");
 assert(h.plugin.index.getWiki(wid).aliases.includes("합성 별칭"));
 await h.click("종합 정리 및 수정",()=>view.tab==="editor"&&!!view.session);
 assert.equal(view.session.doc.id,original.id);assert.equal(view.editor.getSelectedBlock().text,"개인 종합 정리 유지");
 await h.click("뒤로",()=>view.tab==="wikiDetail");h.protectedAssert();h.errorsAssert();
}
async function scenarioReferenceReview(){
 const h=createHarness(),view=await h.init();await h.click("새 개인 연구",()=>view.tab==="editor"&&!!view.session);
 h.fill("문서 제목","참조 검토 시험");h.fill("내용","창1:2 관련 메모, 창99:1 확인 필요");await h.click("저장",()=>h.decoded("research").length===1);await h.click("뒤로",()=>view.tab==="home");
 await h.click("구절 연결 검토",()=>view.tab==="referenceReview"&&h.find("button","확인하고 연결"));
 const before=h.decoded("research")[0].decoded.doc.blocks[0];assert.equal(before.refs.length,0);await h.click("확인하고 연결",()=>h.decoded("research")[0].decoded.doc.blocks[0].refs.length===1);
 const after=h.decoded("research")[0].decoded.doc.blocks[0];assert.equal(after.text,before.text);assert.equal(after.refs[0].startVerse,2);
 await h.waitFor(()=>h.find("button","검토 제외"),"invalid candidate");await h.click("검토 제외",()=>h.decoded("research")[0].decoded.doc.blocks[0].dismissedReferenceKeys?.length===1);
 const ignored=h.decoded("research")[0].decoded.doc.blocks[0];assert.equal(ignored.text,before.text);assert.equal(ignored.refs.length,1);h.protectedAssert();h.errorsAssert();
}
const scenarios={referenceReview:scenarioReferenceReview,customWikiIdentity:scenarioCustomWikiIdentity,parentDag:scenarioParentDag,searchRestoreCancel:scenarioSearchRestoreCancel,questionLinks:scenarioQuestionLinks,bookmarkRecentReturn:scenarioBookmarkRecentReturn};
(async()=>{let failures=0;for(const [name,fn] of Object.entries(scenarios)){if(process.argv[2]&&process.argv[2]!==name)continue;try{await fn();console.log("PASS FEATURE APP "+name);}catch(e){failures++;console.error("FAIL FEATURE APP "+name+": "+e.stack);}}if(failures)process.exitCode=1;else console.log("PASS feature synthetic development-bundle integration; not actual Obsidian/device storage or UI");})();
