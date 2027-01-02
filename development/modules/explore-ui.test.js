"use strict";
const assert=require("node:assert/strict");
const {createIndex}=require("./indexer");
const {renderWiki,renderWikiDetail,renderSearch,renderGraph,renderTimeline}=require("./explore-ui");
class El{
  constructor(doc,tag){this.ownerDocument=doc;this.tagName=tag.toUpperCase();this.children=[];this._text="";this.handlers={};this.attrs={};this.value="";}
  appendChild(e){this.children.push(e);return e;}
  removeChild(e){const n=this.children.indexOf(e);if(n>=0)this.children.splice(n,1);}
  get firstChild(){return this.children[0]??null;}
  set textContent(v){this._text=String(v);this.children=[];}
  get textContent(){return this._text+this.children.map(x=>x.textContent).join("");}
  setAttribute(k,v){this.attrs[k]=String(v);}
  addEventListener(k,fn){(this.handlers[k]??=[]).push(fn);}
  fire(k){for(const fn of this.handlers[k]??[])fn({preventDefault(){},key:"Enter"});}
  get all(){return [this,...this.children.flatMap(x=>x.all)];}
}
const doc={createElement(tag){return new El(doc,tag);},createElementNS(ns,tag){return new El(doc,tag);}};
const makeRoot=()=>doc.createElement("div");
const r={bookId:1,startChapter:1,startVerse:1,endChapter:1,endVerse:1};
const i=createIndex({documents:[{id:"d",kind:"sermon",title:"Synthetic sermon",blocks:[{id:"b",text:"Synthetic text <script>alert(1)</script>",title:"Exact item",refs:[r],wikiIds:["a"]}]}],catalog:{entries:[{wikiId:"a",title:"위키 하나",types:["인물"],aliases:["별칭"],summary:"기본 설명",refs:[r]},{wikiId:"z",title:"위키 둘",types:["장소"]}],relations:[{id:"r1",from:"wiki:a",to:"wiki:z",type:"관계"}]}});
const root=makeRoot(),events=[];
const callbacks={index:i,onOpenWiki:id=>events.push(["wiki",id]),onOpenRecord:rec=>events.push(["record",rec.blockId]),onOpenRef:ref=>events.push(["ref",ref.bookId]),onNewWiki:()=>events.push(["new"])};
const find=(p,tag,text)=>p.all.find(x=>x.tagName===tag.toUpperCase()&&(text===undefined||x.textContent===text));
renderWiki(root,callbacks);
assert(root.textContent.includes("분류를 선택하세요"));
find(root,"button","인물 · 1").fire("click");
assert(root.textContent.includes("위키 하나"));
find(root,"button","위키 하나").fire("click");assert.deepEqual(events.pop(),["wiki","a"]);
renderWikiDetail(root,{...callbacks,wikiId:"a"});
assert(root.textContent.includes("기본 설명"));assert(root.textContent.includes("관련 위키"));assert(root.textContent.includes("Exact item"));
renderSearch(root,{...callbacks,query:"Synthetic"});
assert(root.textContent.includes("검색 결과"));assert(root.textContent.includes("Exact item"));
find(root,"button","Exact item").fire("click");assert.deepEqual(events.pop(),["record","b"]);
assert.equal(root.all.some(x=>x.tagName==="SCRIPT"),false);
renderGraph(root,{...callbacks,node:"wiki:a"});
assert(root.textContent.includes("연결 목록"));assert(root.all.some(x=>x.tagName==="SVG"));
const pathInput=root.all.filter(x=>x.tagName==="INPUT").find(x=>x.placeholder?.includes("위키 이름")&&x.value==="");
pathInput.value="wiki:z";
find(root,"button","경로 찾기").fire("click");assert(root.textContent.includes("등록된 연결 1단계"));
renderTimeline(root,{...callbacks,timeline:[{title:"예시 사건",wikiId:"a",order:1,refs:[r],certainty:"불명확"}]});
assert(root.textContent.includes("연대 미확정"));
find(root,"button","예시 사건").fire("click");assert.deepEqual(events.pop(),["wiki","a"]);
console.log("PASS mock DOM category selection, detail, search record callback, safe text, graph path, timeline; not real-device UI");
const personal=createIndex({documents:[{kind:"wiki",id:"personal",title:"위키 하나",metadata:{wikiId:"a",wiki:{title:"위키 하나"}},blocks:[{id:"summary",text:"직접 작성 종합 정리"}]}],catalog:{entries:[{wikiId:"a",title:"위키 하나",types:["인물"],source:{ref:"창세기 1장"}}],coverage:{note:"제한적인 기본 자료"}}});
renderWikiDetail(root,{...callbacks,index:personal,wikiId:"a"});
assert(root.textContent.includes("나의 종합 정리"));assert(root.textContent.includes("직접 작성 종합 정리"));assert(root.textContent.includes("창세기 1장"));
renderWiki(root,{...callbacks,index:personal});
assert(root.textContent.includes("제한적인 기본 자료"));
console.log("PASS personal summary rendered independently from base information and source/coverage shown");
// Advanced controls are wired and carry saved canonical IDs.
const multi=createIndex({documents:[{id:"multi",kind:"sermon",title:"Sermon",metadata:{meetingType:"주일말씀"},blocks:[{id:"both",title:"Both",text:"matching",refs:[r],wikiIds:["a","z"],metadata:{important:true}},{id:"only",title:"Only",text:"matching",refs:[r],wikiIds:["a"]}]}],catalog:{entries:[{wikiId:"a",title:"알파",types:["인물"]},{wikiId:"z",title:"제타",types:["장소"]}],relations:[{id:"p",from:"wiki:a",to:"wiki:z",type:"직접 관계",directed:true,reason:"근거 설명",source:{kind:"synthetic",ref:"source-a"}}]}});
let saved;
renderSearch(root,{...callbacks,index:multi,query:"matching",kind:"sermon",wikiIds:["a","z"],important:true,testament:"OT",meetingType:"주일말씀",onSaveSearch:x=>saved=x});
assert(root.textContent.includes("Both"));assert(!root.textContent.includes("Only"));
find(root,"button","조건 저장").fire("click");
assert.deepEqual(saved.wikiIds,["a","z"]);assert.equal(saved.important,true);assert.equal(saved.testament,"OT");
find(root,"button","조건 해제").fire("click");assert(root.textContent.includes("Only"));
renderGraph(root,{...callbacks,index:multi,node:"wiki:a"});
assert(root.textContent.includes("정방향"));assert(root.textContent.includes("source-a"));assert(root.textContent.includes("근거 설명"));
const direction=root.all.find(x=>x.tagName==="LABEL"&&x.textContent.startsWith("관계 방향")).children.find(x=>x.tagName==="SELECT");
direction.value="in";direction.fire("change");assert(!root.textContent.includes("source-a"));
console.log("PASS advanced search controls, canonical saved filters/reset, graph direction and source evidence");
