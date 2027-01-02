"use strict";
const assert=require("node:assert/strict");
const M=require("./model"),{createIndex}=require("./indexer"),{planWikiMerge,planWikiSplit,confirmWikiPlan}=require("./wiki-ops");
const rf=(b,c,v)=>({bookId:b,startChapter:c,startVerse:v,endChapter:c,endVerse:v});
const base={entries:[
 {wikiId:"source",title:"원본 인물",aliases:["별칭"],types:["인물"],refs:[rf(1,1,1)],summary:"원래 기초 정보",source:{title:"근거"}},
 {wikiId:"target",title:"대상 주제",types:["주제·교리"],refs:[rf(1,1,2)]},
 {wikiId:"unrelated",title:"동일 별칭",aliases:["별칭"],types:["장소"]}
],relations:[{id:"edge-source",from:"wiki:source",to:"wiki:unrelated",type:"관계",origin:"base"}]};
let source=M.createDocument("wiki","사용자 원본",{wikiId:"source",types:["인물"],aliases:["개인 별칭"],refs:[rf(1,1,1)]});
let a=M.createBlock("원본 개인 메모",{id:"block-a",refs:[rf(1,1,1)],sources:[{title:"개인 근거",ref:"example"}]});
let child=M.createBlock("하위 메모",{id:"block-child",parentId:a.id,relations:[{id:"r-child",from:"block:block-child",to:"block:block-a",type:"근거 연결"}]});
source=M.addBlock(M.addBlock(source,a),child,a.id);
const research=M.addBlock(M.createDocument("research","연구"),M.createBlock("원본 위키 연결",{wikiIds:["source"],relations:[{from:"wiki:source",to:"wiki:unrelated",type:"명시"}]}));
const docs=[source,research];const before=JSON.stringify(docs);
const index=createIndex({catalog:base,documents:docs});
const merge=planWikiMerge({documents:docs,sourceWiki:index.getWiki("source"),targetWiki:index.getWiki("target")});
assert.equal(JSON.stringify(docs),before);
assert.equal(merge.operations.length,2);
assert.equal(merge.operations[0].role,"target");
assert.equal(merge.operations[1].role,"archive-source");
assert(M.equal(merge.operations[1].after.blocks,source.blocks));
assert(merge.operations[1].after.metadata.hidden);
assert.equal(merge.operations[1].after.metadata.redirects[0].to,"target");
assert.throws(()=>confirmWikiPlan(merge,{currentDocuments:docs}),/확인/);
const edited=M.updateBlock(source,"block-a",{text:"외부 수정"});
assert.throws(()=>confirmWikiPlan(merge,{confirmed:true,currentDocuments:[edited,research]}),/변경/);
const tx=confirmWikiPlan(merge,{confirmed:true,currentDocuments:docs});
const updated=new Map(docs.map(d=>[d.id,d]));for(const op of tx.writes)updated.set(op.docId,op.after);
const all=[...updated.values()];
const merged=createIndex({catalog:base,documents:all});
assert.equal(merged.resolveNode("wiki:source"),"wiki:target");
assert.equal(merged.getWiki("source").wikiId,"target");
assert.equal(merged.getWiki("source",{followRedirect:false}).redirectTo,"target");
assert.equal(merged.getWiki("source",{followRedirect:false}).hidden,true);
assert.equal(merged.wikiList().results.some(x=>x.wikiId==="source"),false);
assert(merged.wikiList({includeHidden:true}).results.some(x=>x.wikiId==="source"));
assert(merged.getWiki("target").aliases.includes("개인 별칭"));
assert(merged.getWiki("target").types.includes("인물"));
assert(merged.getWiki("target").mergedEntries.some(x=>x.wikiId==="source"&&x.summary==="원래 기초 정보"));
assert.deepEqual(merged.wikiSummary("target").map(x=>x.blockId),["block-a","block-child"]);
assert.equal(merged.wikiSummary("target")[0].docId,source.id);
assert.equal(merged.wikiSummary("target")[0].mergedFromWikiId,"source");
assert.equal(merged.wikiSummary("target")[0].sources[0].title,"개인 근거");
assert(merged.related("wiki:source",{kind:"research"}).results.some(x=>x.text==="원본 위키 연결"&&x.direct));
assert(merged.neighbors("wiki:target").some(x=>x.node==="wiki:unrelated"));
assert(merged.search("개인 메모").results.some(x=>x.blockId==="block-a"));
assert(!merged.suggest("개인 별칭").some(x=>x.wikiId==="source"));
assert(merged.suggest("개인 별칭").some(x=>x.wikiId==="target"));
assert.equal(merged.diagnostics.length,0,JSON.stringify(merged.diagnostics));
const persisted=M.decodeDocument(M.encodeDocument(updated.get(source.id)));
assert(persisted.ok);assert(M.equal(persisted.doc.blocks,source.blocks));

// Pure reversible copy split: no mutation to existing source or its links.
const split=planWikiSplit({documents:docs,sourceWiki:index.getWiki("source"),newTitle:"분리 위키",newWikiId:"split-new",blockIds:["block-a"],types:["주제·교리"],aliases:["분리"],refs:[rf(1,1,1)]});
assert.equal(split.operations.length,1);assert.equal(split.operations[0].action,"create");
const result=split.operations[0].after;
assert.equal(result.blocks.length,2);
assert.equal(result.blocks[1].parentId,result.blocks[0].id);
assert.notEqual(result.blocks[0].id,"block-a");
assert.equal(result.blocks[0].sources[0].title,"개인 근거");
assert.equal(result.blocks[1].relations[0].to,"block:"+result.blocks[0].id);
assert.equal(result.blocks[1].relations[0].from,"block:"+result.blocks[1].id);
assert.notEqual(result.blocks[1].relations[0].id,"r-child");
assert.equal(result.blocks[1].relations[0].copiedFromRelationId,"r-child");
const splitIndex=createIndex({catalog:base,documents:[...docs,result]});
assert(!splitIndex.diagnostics.some(x=>x.code==="DUPLICATE_RELATION"));
assert.equal(result.blocks[0].splitFrom.blockId,"block-a");
assert.equal(JSON.stringify(docs),before);
assert.throws(()=>confirmWikiPlan(split,{confirmed:true,currentDocuments:[edited,research]}),/변경/);
assert.equal(confirmWikiPlan(split,{confirmed:true,currentDocuments:docs}).writes.length,1);

// Block merge redirects remain globally navigable, including external edges.
let d=M.createDocument("research","블록 병합");
d=M.addBlock(M.addBlock(d,M.createBlock("A",{id:"old-a"})),M.createBlock("B",{id:"old-b"}));
const md=M.mergeBlocks(d,["old-a","old-b"],{targetId:"old-a"});
const external=M.addBlock(M.createDocument("study".replace("study","research"),"외부"),M.createBlock("외부",{relations:[{to:"block:old-b",type:"참조"}]}));
const bi=createIndex({documents:[md,external]});
assert.equal(bi.resolveNode("block:old-b"),"block:old-a");
assert.equal(bi.getResult(d.id,"old-b").blockId,"old-a");
assert(bi.neighbors("block:old-a").some(x=>x.edge.type==="참조"));
assert.equal(bi.diagnostics.length,0,JSON.stringify(bi.diagnostics));
// Global redirect integrity checks: chains across docs, cycles, conflicts,
// missing destination, stale alias still live. No guessed redirection.
const invalid=createIndex({catalog:base,documents:[
 {id:"r1",kind:"research",metadata:{redirects:[{kind:"blockMerge",from:"x",to:"y"},{kind:"blockMerge",from:"missing",to:"nowhere"},{kind:"wikiMerge",from:"source",to:"target"}]},blocks:[{id:"live",text:"x"}]},
 {id:"r2",kind:"research",metadata:{redirects:[{kind:"blockMerge",from:"y",to:"x"},{kind:"blockMerge",from:"live",to:"z"},{kind:"wikiMerge",from:"source",to:"unrelated"}]},blocks:[{id:"z",text:"y"}]}
]});
assert(invalid.diagnostics.some(x=>x.code==="REDIRECT_CYCLE"));
assert(invalid.diagnostics.some(x=>x.code==="DANGLING_REDIRECT"));
assert(invalid.diagnostics.some(x=>x.code==="LIVE_BLOCK_REDIRECT_CONFLICT"));
assert(invalid.diagnostics.some(x=>x.code==="CONFLICTING_REDIRECT"));
assert.equal(invalid.resolveNode("wiki:source"),"wiki:source");
assert.equal(invalid.resolveNode("block:x"),"block:x");
const chained=createIndex({documents:[
 {id:"a",kind:"research",metadata:{redirects:[{kind:"blockMerge",from:"first",to:"middle"}]},blocks:[]},
 {id:"b",kind:"research",metadata:{redirects:[{kind:"blockMerge",from:"middle",to:"last"}]},blocks:[{id:"last",text:"target"}]}
]});
assert.equal(chained.resolveNode("first"),"block:last");
assert.equal(chained.getResult("a","first").docId,"b");
assert.equal(chained.diagnostics.length,0);
console.log("PASS reversible wiki merge/copy split planning, stale confirmation, preservation, canonical aliases/blocks, redirect diagnostics");
