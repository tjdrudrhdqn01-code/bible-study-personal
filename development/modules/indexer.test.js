"use strict";
const assert=require("node:assert/strict");
const {createIndex,normalizeRef,normalizeRefs,refKey,refsOverlap,compact}=require("./indexer");
const ref=(bookId,startChapter,startVerse,endChapter=startChapter,endVerse=startVerse)=>({bookId,startChapter,startVerse,endChapter,endVerse});
const r1=ref(1,1,1),r2=ref(43,1,1,1,3),r3=ref(1,1,3),r4=ref(1,2,1);
const parseRef=s=>({"창1:1":r1,"요1:1-3":r2,"창1:3":r3,"창1장":ref(1,1,0),"창1:1,3":[r1,r3]}[String(s).trim()]??null);
const catalog={entries:[
 {wikiId:"creator",title:"창조",aliases:["조성"],types:["주제·교리"],refs:[r1],summary:"첫 장"},
 {wikiId:"light",title:"빛",aliases:["광명"],types:["주제·교리"],refs:[r3],parents:["creator"]},
 {wikiId:"peter",title:"베드로",aliases:["게바"],types:["인물"],refs:[r2]},
 {wikiId:"other",title:"다른 게바",aliases:["게바"],types:["인물"],refs:[]},
 {wikiId:"hidden",title:"숨은 항목",aliases:["숨김"],types:["장소"],hidden:true},
],crossrefs:[{id:"cross1",from:{type:"ref",ref:r1},to:{type:"ref",ref:r2},type:"주제적 연결"}]};
const docs=[
 {schemaVersion:2,id:"sermon",kind:"sermon",title:"사명",metadata:{date:"2027-01-03",meetingType:"주일말씀",wikiIds:["creator"],refs:[r1]},blocks:[
  {id:"note1",parentId:null,title:"공통 메모",text:"빛과 삶",refs:[r2],wikiIds:["light"],tags:["설교"],sources:[{kind:"sermon",title:"사명"}]},
  {id:"note2",parentId:"note1",text:"부주제 은혜",refs:[],wikiIds:[],tags:[],sources:[]}
 ]},
 {schemaVersion:2,id:"research",kind:"research",title:"원어 연구",metadata:{source:"개인 조사"},blocks:[
  {id:"research1",text:"광명 ἀγάπη",refs:[r3,r4],wikiIds:["light"],tags:["원어"],sources:[{kind:"GPT"}]},
 ]},
 {schemaVersion:2,id:"wikiCreator",kind:"wiki",title:"창조 (개인)",metadata:{wikiId:"creator",types:["주제·교리","사건"],aliases:["조성","창조주"],summary:"나의 정리"},blocks:[
  {id:"wiki1",text:"종합 정리",refs:[r1]}
 ]},
 {schemaVersion:2,id:"question",kind:"question",title:"무슨 의미인가",metadata:{status:"미해결",important:true},blocks:[{id:"q1",text:"질문 내용",refs:["창1:1"]}]}
];
const snap=JSON.stringify({docs,catalog});
const i=createIndex({documents:docs,catalog,parseRef});
assert.equal(JSON.stringify({docs,catalog}),snap);
assert.deepEqual(normalizeRef({id:1,chapter:1,start:1,end:3}),ref(1,1,1,1,3));
assert.deepEqual(normalizeRef("창1:1",parseRef),r1);
assert.equal(normalizeRefs("창1:1,3",parseRef).length,2);
assert.equal(normalizeRef("창1:1,3",parseRef),null);
assert.equal(normalizeRef({bookId:67,startChapter:1,startVerse:1}),null);
assert.equal(normalizeRef({bookId:1,startChapter:1,startVerse:5,endVerse:3}),null);
assert(refsOverlap(ref(1,1,0),r3));
assert(!refsOverlap(r1,r3));
assert(refsOverlap(ref(1,1,3,2,4),r4));
assert(!refsOverlap(r2,r4));
assert.equal(refKey(r1),"1:1:1:1:1");
assert.equal(compact("ἀγάπη"),"αγαπη");
assert.equal(i.getWiki("creator").title,"창조 (개인)");
assert.equal(i.getWiki("creator").base,true);
assert.equal(i.getWiki("creator").refs.length,1);
assert.equal(i.wikiList({types:["사건"]}).total,1);
assert.deepEqual(i.wikiList({parents:"creator"}).results.map(w=>w.wikiId),["light"]);
assert.deepEqual(i.wikiList({sort:"name-desc"}).results.map(w=>w.wikiId),i.wikiList().results.map(w=>w.wikiId).reverse());
assert.equal(i.wikiList({sort:"personal-first"}).results[0].personal,true);
assert.equal(i.wikiList({query:"게바"}).total,2);
assert.equal(i.wikiList({query:"숨김"}).total,0);
assert.equal(i.wikiList({query:"숨김",includeHidden:true}).total,1);
assert.equal(i.suggest("게바").length,2);
assert(i.suggest("게바").every(s=>s.confirmed===false&&s.suggested===true));
assert(i.suggest("",{refs:[r1]}).some(s=>s.wikiId==="creator"));
assert(!i.suggest("숨김").length);
assert(i.search("은혜").results.some(r=>r.blockId==="note2"));
assert(i.search("광명 + 원어").results.some(r=>r.blockId==="research1"));
assert(i.search("agape").total===0); // transliteration must be explicit alias
assert(i.search("αγαπη").results.some(r=>r.blockId==="research1"));
assert(i.search("",{kind:"필기",date:"270103"}).results.some(r=>r.docId==="sermon"));
assert(i.search("",{kind:"question",status:"미해결",important:true}).results.some(r=>r.docId==="question"));
assert(i.search("",{kind:"research",source:"GPT"}).results.some(r=>r.blockId==="research1"));
assert(i.search("창1:1",{kind:"sermon"}).results.some(r=>r.node==="doc:sermon"&&r.direct));
assert(!i.search("창1:1",{kind:"sermon"}).results.some(r=>r.blockId==="note2"));
assert(i.search("창1:1",{kind:"sermon",includeIndirect:true}).results.some(r=>r.blockId==="note2"&&!r.direct));
assert(i.related(r1,{kind:"sermon",includeIndirect:true,connectionScope:"indirect"}).results.some(r=>r.blockId==="note2"&&!r.direct));
assert(i.related(r1,{kind:"sermon",includeIndirect:true,connectionScope:"direct"}).results.every(r=>r.direct));
assert(!i.search("",{wikiIds:"creator",kind:"sermon"}).results.some(r=>r.blockId==="note1"));
assert(i.search("",{wikiIds:"creator",kind:"sermon",includeIndirect:true}).results.some(r=>r.blockId==="note1"&&!r.direct));
assert(i.search("",{refs:[ref(1,1,0)],kind:"research"}).results.some(r=>r.blockId==="research1"));
assert.equal(i.search("",{kind:"wiki",wikiTypes:"사건",limit:1}).results.length,1);
assert.equal(i.search("",{kind:"wiki"}).results.filter(r=>r.wikiId==="creator"&&r.blockId===null).length,1);
assert(i.related(r1,{kind:"question"}).results.some(x=>x.blockId==="q1"));
assert(i.related("wiki:light",{kind:"research"}).results.some(x=>x.blockId==="research1"));
assert.equal(i.getResult("sermon","note1").text,"빛과 삶");
assert.equal(i.getResult("research","note1").docId,"sermon");
assert.equal(i.getResult("research","note1").movedFromDocId,"research");
assert.equal(i.getResult("research","nonexistent"),null);
assert.equal(i.resolveNode({type:"block",docId:"research",blockId:"note1"}),"block:note1");
assert(i.neighbors(r1,{types:["주제적 연결"]}).some(n=>n.node==="ref:"+refKey(r2)));
assert(i.findPath("wiki:creator","wiki:light",{maxDepth:1}));
assert(i.findPath(r1,r2,{types:["주제적 연결"]}).edges.length===1);
assert.equal(i.findPath("wiki:creator","wiki:other",{maxDepth:1}),null);
assert.equal(i.findPath("wiki:creator","wiki:light",{direction:"out",types:["parent"]}),null);
assert.equal(i.stats.documents,4);
assert.equal(i.stats.blocks,5);
assert.equal(i.diagnostics.length,0,JSON.stringify(i.diagnostics));
const bad=createIndex({documents:[{id:"a",kind:"research",blocks:[{id:"x",refs:[{bookId:0,startChapter:1}],wikiIds:["missing"]},{id:"x",text:"duplicate"}]},{id:"a",kind:"sermon"}],catalog:{entries:[{wikiId:"z",title:"test",parents:["absent"]},{wikiId:"z"}]},relations:[{from:"doc:a",to:"wiki:missing",type:"x"}]});
for(const code of ["INVALID_REF","DUPLICATE_BLOCK","DUPLICATE_DOC","DUPLICATE_WIKI","MISSING_WIKI_PARENT","MISSING_NODE"])assert(bad.diagnostics.some(x=>x.code===code),code);
console.log("PASS index refs, stable identities, overlay, alias ambiguity, search filters, direct/indirect distinction, graph paths and diagnostics");
const cyclic=createIndex({catalog:{entries:[{wikiId:"a",title:"a",parents:["b"]},{wikiId:"b",title:"b",parents:["c"]},{wikiId:"c",title:"c",parents:["a"]}]}});
assert(cyclic.diagnostics.some(x=>x.code==="WIKI_PARENT_CYCLE"));
assert.equal(cyclic.stats.edges,2);
const sc=createIndex({scripture:[{ref:r1,title:"창 1:1",text:"synthetic verse example",path:"Some.md"},{ref:r3,title:"창 1:3",text:"unrelated verse"}],parseRef});
assert.equal(sc.search("synthetic",{kind:"성경"}).results[0].node,"ref:"+refKey(r1));
assert.equal(sc.search("창1:1",{kind:"성경"}).total,1);
assert.equal(sc.search("창1장",{kind:"성경"}).total,2);
// Full synthetic scale target; timing is a host-only diagnostic, not a mobile benchmark.
const perfCatalog={entries:Array.from({length:5000},(_,n)=>({wikiId:"wp"+n,title:"Synthetic wiki "+n,aliases:["alias "+n],types:["인물"]})),relations:Array.from({length:30000},(_,n)=>({id:"p"+n,from:"wiki:wp"+(n%5000),to:"wiki:wp"+((n+1+Math.floor(n/5000))%5000),type:"synthetic"}))};
const perfDocs=Array.from({length:1000},(_,n)=>({id:"dp"+n,kind:"research",title:"Synthetic doc "+n,blocks:Array.from({length:10},(_,b)=>({id:"bp"+(n*10+b),text:"benchmark term "+((n*10+b)%100),wikiIds:["wp"+((n*10+b)%5000)]}))}));
const started=Date.now(),large=createIndex({documents:perfDocs,catalog:perfCatalog}),built=Date.now();
assert.equal(large.stats.blocks,10000);assert.equal(large.stats.wiki,5000);
assert.equal(large.search('"benchmark term 99"',{kind:"research"}).total,100);
assert.equal(large.diagnostics.length,0);
console.log("PASS cycle detection, scripture text indexing, host synthetic index "+(built-started)+" ms, sample search "+(Date.now()-built)+" ms");
const overlayDoc={id:"myWiki",kind:"wiki",title:"사용자 제목",metadata:{
  wikiId:"creator",wiki:{title:"과거 제목",aliases:["과거 별칭"],types:["주제·교리"],refs:[r1]},
  aliases:["새로운 별칭"],types:["인물"],hidden:false
},blocks:[{id:"ownBlock",text:"내 종합 정리",refs:[r3]},{id:"secondBlock",text:"추가 정리",refs:[]}]};
const over=createIndex({documents:[overlayDoc],catalog,parseRef});
assert.equal(over.getWiki("creator").title,"사용자 제목");
assert.deepEqual(over.getWiki("creator").aliases,["새로운 별칭"]);
assert.deepEqual(over.getWiki("creator").types,["인물"]);
assert.deepEqual(over.wikiSummary("creator").map(x=>x.blockId),["ownBlock","secondBlock"]);
assert(over.related("wiki:creator",{kind:"wiki"}).results.some(x=>x.blockId==="ownBlock"&&x.direct));
assert(over.neighbors("wiki:creator").some(x=>x.node==="block:ownBlock"));
assert(!over.related("wiki:light",{kind:"wiki"}).results.some(x=>x.blockId==="ownBlock"),"Wiki ownership must not turn every parent/sibling link into direct");
console.log("PASS wiki overlay edits, personal summary ordering and ownership/direct connection");

// Advanced conditions, explicit edge records, and old block links.
assert(i.search("",{kind:"sermon",testament:"NT"}).results.some(x=>x.blockId==="note1"));
assert(!i.search("",{kind:"sermon",testament:"OT"}).results.some(x=>x.blockId==="note1"));
assert(i.search("",{kind:"sermon",testament:"OT",includeIndirect:true}).results.some(x=>x.blockId==="note1"&&!x.direct));
assert(i.search("",{kind:"sermon",wikiTypes:"주제·교리",meetingType:"주일말씀"}).results.some(x=>x.blockId==="note1"));
assert(i.search("",{kind:"sermon",wikiIds:["light","creator"],mode:"all",includeIndirect:true}).results.some(x=>x.blockId==="note1"&&!x.direct));
assert(!i.search("없는단어",{kind:"sermon",refs:[r1]}).total);
assert(i.search("없는단어",{kind:"sermon",refs:[r1],mode:"any"}).results.some(x=>x.node==="doc:sermon"));
assert(i.search("주제적 연결",{kind:"relation",relationTypes:["주제적 연결"],relationOrigin:"base"}).results.some(x=>x.edge.id==="cross1"));
assert(!i.search("",{kind:"relation",relationTypes:["주제적 연결"],relationOrigin:"user"}).total);
assert(i.search("",{kind:"relation",refs:[r1],relationDirection:"undirected"}).results.some(x=>x.edge.id==="cross1"));
assert(i.relationInfo.types.includes("주제적 연결"));
assert(i.search("",{kind:"research",bookIds:[1],wikiTypes:"주제·교리"}).results.some(x=>x.blockId==="research1"));
assert(i.search("",{kind:"question",important:true}).results.every(x=>x.metadata.important));
console.log("PASS testament, book, multiselect, wiki type, meeting and importance, ref+text AND/OR, relation search, moved block IDs");

const parallel=createIndex({catalog:{entries:[{wikiId:"a"},{wikiId:"b"}],relations:[{id:"e1",from:"wiki:a",to:"wiki:b",type:"연결",source:{ref:"first"}},{id:"e2",from:"wiki:a",to:"wiki:b",type:"연결",source:{ref:"second"}}]}});
const parallelNeighbor=parallel.neighbors("wiki:a",{limit:1})[0];
assert.equal(parallelNeighbor.relations.length,2);
assert.deepEqual(parallelNeighbor.relations.map(r=>r.edge.sourceDetails.ref),["first","second"]);
console.log("PASS parallel graph edge evidence grouped without duplicate nodes");

// Base cross-reference hide/note is a personal override and never mutates source.
{const assert=require('node:assert/strict'),M=require('./model'),S=require('./scripture'),{createIndex}=require('./indexer');
 const a=S.parseRef('창1:1'),b=S.parseRef('요1:1'),base={id:'base-test',from:a,to:b,type:'관련',origin:'base',source:{sourceId:'test'}};
 const catalog={crossrefs:[base]},doc=M.createDocument('relation','기본 관주 설정',{baseCrossrefOverride:{id:'base-test',hidden:false,note:'개인 설명'}});
 let ix=createIndex({catalog,documents:[doc],parseRef:S.parseRef});assert.equal(ix.baseCrossref('base-test').override.note,'개인 설명');assert(ix.neighbors(a).some(n=>n.edge.id==='base-test'&&n.edge.personalNote==='개인 설명'));
 doc.metadata.baseCrossrefOverride.hidden=true;ix=createIndex({catalog,documents:[doc],parseRef:S.parseRef});assert(!ix.neighbors(a).some(n=>n.edge.id==='base-test'));assert(!Object.hasOwn(base,'hidden'));
 console.log('PASS base cross-reference personal hide and note, immutable source');}
