// Pure wiki planning. No vault/network/DOM access. Plans preserve source
// text and stable IDs; callers must back up and commit approved writes.
"use strict";
const M=require("./model");
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o||{},k);
const list=x=>x==null?[]:Array.isArray(x)?x:[x];
const uniq=a=>Array.from(new Map(a.filter(v=>v!==undefined&&v!==null&&v!=="").map(v=>[JSON.stringify(v),v])).values());
const wikiIdOf=d=>d?.kind==="wiki"?(d.metadata?.wikiId??d.id):null;
const str=x=>typeof x==="string"&&x.trim()?x.trim():null;
class WikiPlanError extends Error{constructor(message,details){super(message);this.name="WikiPlanError";this.details=details;}}
function docsArray(documents){return documents instanceof Map?[...documents.values()]:Array.isArray(documents)?documents:[];}
function getOverlay(docs,wid){
  const rows=docs.filter(d=>wikiIdOf(d)===wid);
  if(rows.length>1)throw new WikiPlanError("위키 문서 ID가 중복됩니다.",{wikiId:wid});
  return rows[0]??null;
}
function wikiSnapshot(w){
  const out={};
  for(const k of ["wikiId","title","aliases","types","refs","parents","tags","summary","description","source","sources","baseSource","baseSources","confidence","hidden"])if(own(w,k)&&w[k]!==undefined)out[k]=M.clone(w[k]);
  return out;
}
function validateWiki(w,label){
  if(!w||!str(w.wikiId)||!str(w.title))throw new WikiPlanError(label+" 위키를 확인하세요.");
}
function newOverlay(w){
  const meta={wikiId:w.wikiId,primaryType:list(w.types)[0]??"사용자 정의",wiki:wikiSnapshot(w)};
  return M.createDocument("wiki",w.title,meta);
}
function effectiveWikiFields(w,doc){
  const m=doc?.metadata??{},nested=m.wiki??{};
  const out={...wikiSnapshot(w),...wikiSnapshot(nested)};
  for(const k of Object.keys(wikiSnapshot(m)))out[k]=M.clone(m[k]);
  out.wikiId=w.wikiId;out.title=str(doc?.title)??w.title;
  return out;
}
function readRedirects(docs,kind){
  const out=new Map();
  for(const d of docs)for(const r of list(d.metadata?.redirects)){
    if(r?.kind!==kind)continue;
    if(out.has(r.from)&&out.get(r.from)!==r.to)throw new WikiPlanError("기존 리디렉션이 충돌합니다.",{from:r.from});
    out.set(r.from,r.to);
  }
  for(const [from] of out){
    const seen=new Set();let at=from;
    while(out.has(at)){if(seen.has(at))throw new WikiPlanError("기존 리디렉션 순환을 먼저 해결하세요.",{from});seen.add(at);at=out.get(at);}
  }
  return out;
}
function finalId(id,redirects){
  const seen=new Set();let at=id;
  while(redirects.has(at)){if(seen.has(at))throw new WikiPlanError("리디렉션 순환",{id});seen.add(at);at=redirects.get(at);}
  return at;
}
function operation(before,after,role){M.assertDocument(after);return {role,action:before?"update":"create",docId:after.id,wikiId:wikiIdOf(after),before:before?M.clone(before):null,after:M.clone(after)};}
function makePlan(kind,operations,details){
  return {version:1,kind,planId:M.makeId("wiki-plan"),requiresConfirmation:true,requiresBackup:true,operations,details};
}
function planWikiMerge({documents=[],sourceWiki,targetWiki}={}){
  const docs=docsArray(documents);
  validateWiki(sourceWiki,"원본");validateWiki(targetWiki,"대상");
  const from=sourceWiki.wikiId,to=targetWiki.wikiId;
  if(from===to)throw new WikiPlanError("같은 위키를 병합할 수 없습니다.");
  const redirects=readRedirects(docs,"wikiMerge");
  if(redirects.has(from)||redirects.has(to)||sourceWiki.redirectTo||targetWiki.redirectTo)throw new WikiPlanError("이미 병합된 문서입니다. 원본과 최종 대상을 확인하세요.");
  if(targetWiki.hidden)throw new WikiPlanError("숨김 대상을 먼저 복원한 뒤 병합하세요.");
  const sourceBefore=getOverlay(docs,from),targetBefore=getOverlay(docs,to);
  const source=sourceBefore?M.clone(sourceBefore):newOverlay(sourceWiki);
  const target=targetBefore?M.clone(targetBefore):newOverlay(targetWiki);
  const sf=effectiveWikiFields(sourceWiki,sourceBefore),tf=effectiveWikiFields(targetWiki,targetBefore);
  // No auto-merging of assertions: only explicit identity metadata is unioned.
  // All prose and original source metadata remain in their original document.
  const aliases=uniq([...list(tf.aliases),sf.title,...list(sf.aliases)]).filter(x=>x!==tf.title);
  const types=uniq([...list(tf.types),...list(sf.types)]);
  const refs=uniq([...list(tf.refs),...list(sf.refs)]);
  const parents=uniq([...list(tf.parents),...list(sf.parents)].map(x=>typeof x==="string"?x:x?.wikiId??x?.id).filter(x=>x&&![from,to].includes(finalId(x,redirects))));
  const operationId=M.makeId("wiki-merge");
  target.metadata={
    ...target.metadata,wikiId:to,aliases,types,refs,parents,tags:uniq([...list(tf.tags),...list(sf.tags)]),
    wikiMergeSources:uniq([...list(target.metadata.wikiMergeSources),{operationId,wikiId:from,title:sf.title}])
  };
  source.metadata={
    ...source.metadata,wikiId:from,hidden:true,
    redirects:[...list(source.metadata.redirects),{kind:"wikiMerge",from,to,operationId}],
    wikiMergeArchive:{operationId,redirectTo:to,wasHidden:!!sf.hidden}
  };
  // Save target first (safe metadata expansion), source redirect last.
  // If target succeeds and source fails, both originals still resolve; no
  // user text, blocks or relationships have been deleted.
  return makePlan("wikiMerge",[operation(targetBefore,target,"target"),operation(sourceBefore,source,"archive-source")],{
    from,to,sourceTitle:sf.title,targetTitle:tf.title,operationId,
    sourceBlockCount:source.blocks.length,targetBlockCount:target.blocks.length,
    aliasesAdded:aliases.filter(v=>!list(tf.aliases).includes(v)),
    note:"원본 문서와 블록 ID는 삭제·복사하지 않고 보관합니다. 위키 링크만 대상으로 리디렉션됩니다. 대상 위키에서 원본 작성 블록을 함께 볼 수 있습니다."
  });
}
function remapLocalTargets(value,map){
  if(Array.isArray(value))return value.map(x=>remapLocalTargets(x,map));
  if(!value||typeof value!=="object"){
    if(typeof value==="string"&&value.startsWith("block:")&&map.has(value.slice(6)))return "block:"+map.get(value.slice(6));
    return value;
  }
  const x=M.clone(value);
  if(x.type==="block"&&map.has(x.id))x.id=map.get(x.id);
  if(x.kind==="block"&&map.has(x.id))x.id=map.get(x.id);
  if(map.has(x.blockId))x.blockId=map.get(x.blockId);
  for(const [k,v] of Object.entries(x)){
    if(["type","kind","id","blockId","text","title","reason","description","summary","note","source","sources","evidence"].includes(k))continue;
    x[k]=remapLocalTargets(v,map);
  }
  return x;
}
function planWikiSplit({documents=[],sourceWiki,newTitle,newWikiId,blockIds=[],types=[],aliases=[],refs=[],parents=[]}={}){
  const docs=docsArray(documents);validateWiki(sourceWiki,"원본");
  const name=str(newTitle);if(!name)throw new WikiPlanError("새 문서 제목을 입력하세요.");
  const sourceId=sourceWiki.wikiId,redirects=readRedirects(docs,"wikiMerge");
  if(redirects.has(sourceId)||sourceWiki.redirectTo)throw new WikiPlanError("병합된 원본은 먼저 복원한 뒤 분리하세요.");
  const source=getOverlay(docs,sourceId);
  if(!source)throw new WikiPlanError("분리할 개인 정리 블록이 없습니다.");
  const picked=new Set(list(blockIds));
  if(!picked.size)throw new WikiPlanError("분리할 블록을 선택하세요.");
  if([...picked].some(x=>!M.getBlock(source,x)))throw new WikiPlanError("선택한 원본 블록을 다시 확인하세요.");
  let change=true;
  while(change){change=false;for(const b of source.blocks)if(b.parentId&&picked.has(b.parentId)&&!picked.has(b.id)){picked.add(b.id);change=true;}}
  const selected=source.blocks.filter(b=>picked.has(b.id));
  const map=new Map(selected.map(b=>[b.id,M.makeId("bs")]));
  const wid=newWikiId??M.makeId("wiki");
  if(!str(wid)||!/^[A-Za-z0-9][A-Za-z0-9._:-]*$/u.test(wid)||wid===sourceId||getOverlay(docs,wid)||redirects.has(wid))throw new WikiPlanError("새 위키 ID가 이미 사용 중이거나 유효하지 않습니다.");
  const newDoc=M.createDocument("wiki",name,{
    wikiId:wid,types:uniq(list(types)),primaryType:list(types)[0]??"사용자 정의",aliases:uniq(list(aliases)),refs:uniq(list(refs)),parents:uniq(list(parents)).filter(x=>x!==wid),
    splitFrom:{wikiId:sourceId,docId:source.id,mode:"copy",blockMap:[...map].map(([from,to])=>({from,to}))}
  });
  // Copy subtrees with fresh IDs, preserving per-block text, source and
  // relations. Intra-copy block-target references follow the copied IDs;
  // existing links elsewhere remain attached to the retained originals.
  newDoc.blocks=selected.map(b=>{
    const x=M.clone(b);
    x.id=map.get(b.id);x.parentId=map.get(b.parentId)??null;
    // Source evidence stays the identical original source; do not rewrite.
    x.relations=list(x.relations).map(r=>{const copied=remapLocalTargets(r,map);return copied&&typeof copied==="object"&&str(copied.id)?{...copied,id:M.makeId("rel"),copiedFromRelationId:copied.id}:copied;});
    x.splitFrom={wikiId:sourceId,docId:source.id,blockId:b.id};
    return x;
  });
  return makePlan("wikiSplitCopy",[operation(null,newDoc,"new-wiki")],{
    from:sourceId,to:wid,sourceTitle:sourceWiki.title,targetTitle:name,sourceBefore:M.clone(source),
    copiedBlockIds:[...picked],newBlockIds:[...map.values()],
    note:"안전한 복제 분리입니다. 원본 문서/연결은 유지되며 선택 블록의 사본을 새 위키에 생성합니다. 실제 이동 분리는 여러 파일을 원자적으로 보존·이동하는 저장 트랜잭션 구현 후 별도로 제공합니다."
  });
}
function confirmWikiPlan(plan,{confirmed=false,currentDocuments=[]}={}){
  if(!confirmed)throw new WikiPlanError("작업 범위와 백업을 확인한 뒤 실행하세요.");
  if(!plan||plan.version!==1||!["wikiMerge","wikiSplitCopy"].includes(plan.kind)||!Array.isArray(plan.operations)||!plan.operations.length)throw new WikiPlanError("지원하지 않는 작업 계획입니다.");
  const docs=docsArray(currentDocuments),existing=new Map(docs.map(d=>[d.id,d]));
  if(existing.size!==docs.length)throw new WikiPlanError("현재 문서 ID가 중복됩니다.");
  for(const op of plan.operations){
    if(op.docId!==op.after?.id||op.wikiId!==wikiIdOf(op.after))throw new WikiPlanError("작업의 문서 식별자가 변경되었습니다.");
    M.assertDocument(op.after);
    const current=existing.get(op.docId);
    if(op.action==="update"){
      if(!current||!M.equal(current,op.before))throw new WikiPlanError("미리보기 이후 원본이 변경되었습니다. 계획을 다시 작성하세요.",{docId:op.docId});
    }else if(op.action==="create"){
      if(current||getOverlay(docs,op.wikiId))throw new WikiPlanError("미리보기 이후 새 위키가 이미 만들어졌습니다.",{wikiId:op.wikiId});
    }else throw new WikiPlanError("지원하지 않는 작업입니다.");
    existing.set(op.docId,op.after);
  }
  if(plan.kind==="wikiSplitCopy"){
    const before=plan.details?.sourceBefore,current=docs.find(d=>d.id===before?.id);
    if(!current||!M.equal(before,current))throw new WikiPlanError("미리보기 이후 원본 블록이 변경되었습니다. 계획을 다시 작성하세요.");
  }
  const allBlocks=new Set(),allWikis=new Set();
  for(const doc of existing.values()){
    if(doc.kind==="wiki"){
      const w=wikiIdOf(doc);if(allWikis.has(w))throw new WikiPlanError("결과 위키 ID가 중복됩니다.",{wikiId:w});allWikis.add(w);
    }
    for(const b of doc.blocks??[]){if(allBlocks.has(b.id))throw new WikiPlanError("결과 블록 ID가 중복됩니다.",{blockId:b.id});allBlocks.add(b.id);}
  }
  readRedirects([...existing.values()],"wikiMerge");
  // Explicit result only. Caller MUST snapshot all before states and apply
  // operations in returned order, verifying each write. No side effects here.
  return {kind:plan.kind,planId:plan.planId,requiresBackup:true,writes:M.clone(plan.operations),details:M.clone(plan.details)};
}
module.exports={WikiPlanError,planWikiMerge,planWikiSplit,confirmWikiPlan,wikiIdOf};
