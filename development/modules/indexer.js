// Bible Study 2.0 offline index and graph. Pure JS; no filesystem, network,
// browser globals, external packages or mutable source records.
"use strict";

const list=v=>v==null?[]:Array.isArray(v)?v:[v];
const nonempty=v=>typeof v==="string"&&v.trim()?v.trim():null;
const uniq=a=>Array.from(new Set(a));
const normalize=v=>String(v??"").normalize("NFKC").toLowerCase().replace(/\s+/gu," ").trim();
const compact=v=>normalize(v).normalize("NFD").replace(/\p{M}/gu,"").replace(/[\s\p{P}\p{S}]/gu,"");
const textValues=v=>Array.isArray(v)?v.flatMap(textValues):v&&typeof v==="object"?Object.values(v).flatMap(textValues):v==null?[]:[String(v)];
const ownerMeta=d=>d.metadata&&typeof d.metadata==="object"?d.metadata:{};
const stableId=x=>nonempty(x?.id??x?.docId??x?.wikiId??x?.blockId);
const clamp=(v,d,min,max)=>Number.isFinite(Number(v))?Math.max(min,Math.min(max,Math.floor(Number(v)))):d;
const own=(x,k)=>Object.prototype.hasOwnProperty.call(x||{},k);
const cmp=(a,b)=>a<b?-1:a>b?1:0;
function parseTerms(s) {
  const out=[];
  for(const m of normalize(s).matchAll(/"([^"]+)"|([^\s+]+)/gu)) {
    const v=compact(m[1]??m[2]);if(v)out.push(v);
  }
  return uniq(out);
}

// Chapter-wide has start/end verse=0; bounds are inclusive. Book-wide
// supplied as chapter 1..actual last chapter by scripture parser. An index
// validates shape, not actual book versification (parser is authoritative).
function normalizeRef(input,parseRef) {
  if(typeof input==="string"){
    const raw=input.trim();
    const canonical=raw.match(/^(?:ref:)?(\d+):(\d+):(\d+):(\d+):(\d+)$/u);
    if(canonical)return normalizeRef({bookId:canonical[1],startChapter:canonical[2],startVerse:canonical[3],endChapter:canonical[4],endVerse:canonical[5]});
    if(!parseRef)return null;
    try {
      const r=parseRef(raw);
      const a=Array.isArray(r)?r:r?.refs??r?.ranges??[r?.ref??r];
      return a.length===1&&typeof a[0]==="object"?normalizeRef(a[0]):null;
    }catch{return null;}
  }
  if(!input||typeof input!=="object")return null;
  const r=input.ref??input;
  if(!r||typeof r!=="object")return null;
  const b=Number(r.bookId??r.id);
  const c=Number(r.startChapter??r.chapter);
  const s=Number(r.startVerse??r.start??0);
  const d=Number(r.endChapter??c);
  const e=Number(r.endVerse??r.end??(d===c?s:0));
  if(![b,c,s,d,e].every(Number.isInteger)||b<1||b>66||c<1||c>999||d<c||d>999||s<0||s>999||e<0||e>999||(c===d&&s&&e&&e<s))return null;
  return {bookId:b,startChapter:c,startVerse:s,endChapter:d,endVerse:e};
}
const refKey=r=>[r.bookId,r.startChapter,r.startVerse,r.endChapter,r.endVerse].join(":");
const refNode=r=>"ref:"+refKey(r);
const startOrd=r=>r.startChapter*1000+r.startVerse;
const endOrd=r=>r.endChapter*1000+(r.endVerse||999);
function refsOverlap(a,b) {return !!a&&!!b&&a.bookId===b.bookId&&startOrd(a)<=endOrd(b)&&startOrd(b)<=endOrd(a);}
function normalizeRefs(value,parseRef) {
  const out=new Map();
  for(const r of list(value)){
    let values=[r];
    if(typeof r==="string"&&parseRef){
      try{
        const parsed=parseRef(r);
        if(Array.isArray(parsed))values=parsed;
        else if(Array.isArray(parsed?.refs))values=parsed.refs;
        else if(Array.isArray(parsed?.ranges))values=parsed.ranges;
      }catch{}
    }
    for(const v of values){
      const n=normalizeRef(v,parseRef);if(n)out.set(refKey(n),n);
    }
  }
  return Array.from(out.values());
}
function uniqueRefs(refs){return Array.from(new Map(refs.map(r=>[refKey(r),r])).values());}

const KIND_ALIASES={
  "성경":"scripture","본문 정리":"chapterSummary","연구":"research","개인 연구":"research",
  "말씀 필기":"sermon","필기":"sermon","질문":"question","위키":"wiki","관주":"relation"
};
const kindName=k=>KIND_ALIASES[k]??k;
function kindMatch(record, kind) {
  const k=kindName(kind);
  return k==="chapterSummary"?["chapterSummary","bookSummary","rangeSummary"].includes(record.kind):kindName(record.kind)===k;
}
function normSet(v){return new Set(list(v).flatMap(textValues).map(compact).filter(Boolean));}
function matchesAllOrAny(values,wanted,mode="all"){
  const w=Array.from(normSet(wanted));if(!w.length)return true;
  const s=normSet(values);return mode==="any"||mode==="or"?w.some(x=>s.has(x)):w.every(x=>s.has(x));
}
function dateNorm(v){
  const s=String(v??"").trim();
  if(/^\d{6}$/u.test(s))return "20"+s.slice(0,2)+"-"+s.slice(2,4)+"-"+s.slice(4,6);
  if(/^\d{8}$/u.test(s))return s.slice(0,4)+"-"+s.slice(4,6)+"-"+s.slice(6,8);
  return /^\d{4}-\d{2}-\d{2}/u.test(s)?s.slice(0,10):s;
}
function dateRangeMatch(record,opts){
  const day=dateNorm(record.date);
  if(opts.date&&!list(opts.date).some(v=>dateNorm(v)===day))return false;
  if(opts.dateFrom&&(!day||day<dateNorm(opts.dateFrom)))return false;
  if(opts.dateTo&&(!day||day>dateNorm(opts.dateTo)))return false;
  return true;
}
const relationEndpoint = (v,parseRef)=>{
  if(typeof v==="string"){
    if(/^(doc|block|wiki|ref):/u.test(v)){
      if(v.startsWith("ref:")){const r=normalizeRef(v,parseRef);return r?refNode(r):null;}
      return v;
    }
    const r=normalizeRef(v,parseRef);if(r)return refNode(r);
    return null;
  }
  if(!v||typeof v!=="object")return null;
  const type=v.type??v.kind??(v.blockId?"block":v.wikiId?"wiki":v.docId?"doc":null);
  if(type==="ref"||type==="scripture"||v.ref||v.bookId||v.chapter){const r=normalizeRef(v.ref??v,parseRef);if(r)return refNode(r);}
  const id=nonempty(type==="block"?(v.blockId??v.id):type==="doc"?(v.docId??v.id):type==="wiki"?(v.wikiId??v.id):(v.id??v.wikiId??v.docId??v.blockId));
  return id&&["doc","block","wiki"].includes(type)?type+":"+id:null;
};
function catalogEntry(e,parseRef) {
  const wikiId=nonempty(e.wikiId??e.id);
  if(!wikiId)return null;
  const title=nonempty(e.title??e.name??e.label)??wikiId;
  return {
    ...e,wikiId,title,
    aliases:uniq(list(e.aliases).filter(x=>typeof x==="string")),
    types:uniq(list(e.types??e.type).filter(x=>typeof x==="string")),
    refs:normalizeRefs(e.refs,parseRef),
    parents:uniq(list(e.parents??e.parentIds).map(x=>typeof x==="string"?x:x?.id??x?.wikiId).filter(x=>typeof x==="string")),
    tags:uniq(list(e.tags).filter(x=>typeof x==="string")),
    hidden:!!e.hidden
  };
}
function createIndex(options={}) {
  const parseRef=typeof options.parseRef==="function"?options.parseRef:null;
  const diagnostics=[];
  const report=(code,detail)=>diagnostics.push({code,...detail});
  const documents=list(options.documents);
  const sourceCatalog=Array.isArray(options.catalog)?{entries:options.catalog}:options.catalog??{};
  const baseEntries=list(sourceCatalog.entries??sourceCatalog.wiki);
  const catalog=new Map();
  const docToWiki=new Map();
  const wikiToDoc=new Map();
  const records=new Map(), docMap=new Map(), blockMap=new Map();
  const wikiIndex=new Map(); // direct wiki -> node IDs
  const refsByBook=new Map(); // canonical ranges, not exploded into every verse
  const nodes=new Map(), adjacency=new Map(), edgeKeys=new Set();
  const seenRelationIds=new Map(), relationTypes=new Set(), relationOrigins=new Set(), explicitEdges=[];
  const redirects=new Map(); // verified alias-node -> final canonical node
  const canonicalNode=n=>redirects.get(n)??n;
  const canonicalWiki=id=>canonicalNode("wiki:"+id).slice(5);
  const canonicalWikiList=xs=>uniq(list(xs).map(String).map(canonicalWiki));

  function putNode(id,data) {if(!nodes.has(id))nodes.set(id,{id,...data});else nodes.set(id,{...nodes.get(id),...data});}
  function putRef(r,node){
    if(!r)return null;
    const key=refKey(r), n=refNode(r);
    putNode(n,{type:"ref",ref:r});
    if(!refsByBook.has(r.bookId))refsByBook.set(r.bookId,new Map());
    const m=refsByBook.get(r.bookId);
    if(!m.has(key))m.set(key,{ref:r,nodes:new Set()});
    if(node)m.get(key).nodes.add(canonicalNode(node));
    return n;
  }
  function addEdge(a,b,info={}){
    const originalFrom=a,originalTo=b;
    a=canonicalNode(a);b=canonicalNode(b);
    if(!a||!b||a===b)return;
    if(a.startsWith("ref:")){const r=normalizeRef(a);if(r)putRef(r);}
    if(b.startsWith("ref:")){const r=normalizeRef(b);if(r)putRef(r);}
    const type=String(info.relationType??info.relationship??info.label??info.type??"related");
    const source=String(info.origin??info.sourceType??(typeof info.source==="string"?info.source:"user"));
    const directed=!!info.directed;
    const evidence=textValues(info.evidence??info.reason??info.note??info.sources??[]).join(" | ");
    const key=JSON.stringify([directed?a:[a,b].sort()[0],directed?b:[a,b].sort()[1],type,source,evidence,textValues(info.sourceDetails??info.sources??info.source??[]).join(" | ")]);
    if(edgeKeys.has(key))return;edgeKeys.add(key);
    relationTypes.add(type);relationOrigins.add(source);
    const e={...info,id:info.id??("edge:"+key),from:a,to:b,type,source,sourceDetails:info.sourceDetails??info.source??null,directed,...(originalFrom!==a||originalTo!==b?{originalFrom,originalTo}:{})};
    if(info.explicit)explicitEdges.push(e);
    for(const [n,o,reverse] of [[a,b,false],[b,a,true]]){
      if(!adjacency.has(n))adjacency.set(n,[]);
      adjacency.get(n).push({node:o,edge:e,reverse});
    }
  }
  function addWikiLink(n,w){
    w=canonicalWiki(w);
    if(!wikiIndex.has(w))wikiIndex.set(w,new Set());
    wikiIndex.get(w).add(n);
    addEdge(n,"wiki:"+w,{type:"wiki-link",origin:"user",directed:false});
  }
  function refsInto(raw,node){
    const valid=normalizeRefs(raw,parseRef);
    for(const r of list(raw)){
      if(!normalizeRefs([r],parseRef).length)report("INVALID_REF",{node,ref:r});
    }
    return valid;
  }
  function addRecord(data){
    const n=data.node;
    records.set(n,data);
    putNode(n,{type:n.slice(0,n.indexOf(":")),title:data.title,kind:data.kind,docId:data.docId,blockId:data.blockId,wikiId:data.wikiId,hidden:!!data.hidden});
    for(const r of data.refs){const rn=putRef(r,n);addEdge(n,rn,{type:"reference",origin:"user"});}
    for(const w of data.wikiIds)addWikiLink(n,w);
  }
  function addExplicit(raw,defaultFrom,origin){
    if(!raw||typeof raw!=="object")return;
    const a=relationEndpoint(raw.from??raw.a??raw.sourceNode,parseRef)??defaultFrom;
    const b=relationEndpoint(raw.to??raw.b??raw.target??raw.targetNode,parseRef);
    if(!a||!b){report("INVALID_RELATION",{id:raw.id??null});return;}
    if(raw.id){
      const key=JSON.stringify([a,b,raw.type??raw.relationType]);
      if(seenRelationIds.has(raw.id)){
        if(seenRelationIds.get(raw.id)!==key)report("DUPLICATE_RELATION",{id:raw.id});
        return;
      }
      seenRelationIds.set(raw.id,key);
    }
    addEdge(a,b,{...raw,origin:raw.origin??origin??"user",explicit:true,ownerNode:defaultFrom});
  }
  for(const item of baseEntries){
    const e=catalogEntry(item,parseRef);
    if(!e){report("INVALID_WIKI",{id:item?.wikiId??item?.id??null});continue;}
    if(catalog.has(e.wikiId)){report("DUPLICATE_WIKI",{id:e.wikiId});continue;}
    catalog.set(e.wikiId,{...e,base:true,baseSource:e.source??null,baseSources:list(e.sources)});
  }
  // Overlay a catalog entry only with a stable explicit ID; matching names
  // never automatically merges homonyms. Undefined fields inherit base.
  for(const doc of documents) {
    const m=ownerMeta(doc);
    if(kindName(doc.kind)!=="wiki")continue;
    const did=stableId(doc), wid=nonempty(m.wikiId??doc.wikiId)??did;
    if(!wid||!did)continue;
    if(docToWiki.has(did)||wikiToDoc.has(wid)){report("DUPLICATE_WIKI_OVERLAY",{wikiId:wid,docId:did});continue;}
    docToWiki.set(did,wid);wikiToDoc.set(wid,did);
    // The initial base overlay may be nested in metadata.wiki; subsequent UI
    // edits are stored in root metadata and must override those inherited values.
    const patch={...(m.wiki&&typeof m.wiki==="object"?m.wiki:{}),...m};
    const base=catalog.get(wid)||{};
    const fields=["title","aliases","types","refs","parents","summary","description","tags","hidden","source","sources","confidence"];
    const overlay={...base,wikiId:wid};
    for(const k of fields)if(own(patch,k))overlay[k]=patch[k];
    if(nonempty(doc.title))overlay.title=doc.title;
    catalog.set(wid,{...catalogEntry(overlay,parseRef),base:!!base.base,personal:true,docId:did});
  }
  for(const patch of list(options.overlays)){
    const id=nonempty(patch?.wikiId??patch?.id);
    if(!id){report("INVALID_WIKI_OVERLAY",{id:null});continue;}
    const previous=catalog.get(id)||{};
    catalog.set(id,{...catalogEntry({...previous,...patch,wikiId:id},parseRef),base:!!previous.base,personal:true});
  }
  // Collect redirect declarations up front so input order cannot affect link
  // resolution. A wiki archive may still exist; a moved/merged block alias
  // may not conflict with a live block. Conflicting/cyclic/dangling chains
  // are diagnosed and left unresolved rather than guessed.
  const liveBlocks=new Set(documents.flatMap(d=>list(d.blocks).map(stableId).filter(Boolean)));
  const candidates=new Map(),invalidAliases=new Set();
  for(const d of documents)for(const meta of list(ownerMeta(d).redirects)){
    const type=meta?.kind==="wikiMerge"?"wiki":meta?.kind==="blockMerge"?"block":null;
    if(!type){report("UNKNOWN_REDIRECT",{docId:stableId(d),kind:meta?.kind??null});continue;}
    const f=nonempty(meta.from),t=nonempty(meta.to),from=f?type+":"+f:null,to=t?type+":"+t:null;
    if(!from||!to||from===to){if(from)invalidAliases.add(from);report("INVALID_REDIRECT",{from,to,docId:stableId(d)});continue;}
    if(type==="block"&&liveBlocks.has(f)){invalidAliases.add(from);report("LIVE_BLOCK_REDIRECT_CONFLICT",{from,to,docId:stableId(d)});continue;}
    if(candidates.has(from)&&candidates.get(from)!==to){invalidAliases.add(from);report("CONFLICTING_REDIRECT",{from,to,previous:candidates.get(from)});continue;}
    candidates.set(from,to);
  }
  for(const alias of candidates.keys()){
    const visited=new Set();let at=alias,valid=true;
    while(candidates.has(at)){
      if(invalidAliases.has(at)){report("INVALID_REDIRECT_CHAIN",{from:alias,to:at});valid=false;break;}
      if(visited.has(at)){report("REDIRECT_CYCLE",{from:alias,to:at});valid=false;break;}
      visited.add(at);at=candidates.get(at);
    }
    if(!valid)continue;
    if(invalidAliases.has(at)){report("INVALID_REDIRECT_CHAIN",{from:alias,to:at});continue;}
    const exists=at.startsWith("wiki:")?catalog.has(at.slice(5)):liveBlocks.has(at.slice(6));
    if(!exists){report("DANGLING_REDIRECT",{from:alias,to:at});continue;}
    redirects.set(alias,at);
  }
  const mergedWikiIds=new Map();
  for(const [from,to] of redirects){
    if(!from.startsWith("wiki:"))continue;
    const f=from.slice(5),t=to.slice(5);
    if(!mergedWikiIds.has(t))mergedWikiIds.set(t,[]);
    mergedWikiIds.get(t).push(f);
    const archived=catalog.get(f);
    if(archived)catalog.set(f,{...archived,hidden:true,redirectTo:t});
  }
  // Retain archived base metadata for review, but surface one canonical
  // search/wiki identity. Keep source snapshots separate from target facts.
  for(const [id,aliases] of mergedWikiIds){
    const e=catalog.get(id);if(!e)continue;
    const old=aliases.map(a=>catalog.get(a)).filter(Boolean);
    catalog.set(id,{...e,aliases:uniq([...e.aliases,...old.flatMap(a=>[a.title,...a.aliases])]).filter(x=>x!==e.title),mergedWikiIds:aliases.slice(),mergedEntries:old.map(a=>({wikiId:a.wikiId,title:a.title,summary:a.summary??a.description??"",types:a.types,refs:a.refs,baseSource:a.baseSource??a.source??null,sources:a.baseSources??a.sources??[]}))});
  }
  // Validate the multi-parent taxonomy as a DAG (semantic graph edges may
  // cycle freely). Missing or cycle-forming parent links are diagnosed and
  // excluded from traversal; the original catalogs remain unchanged.
  const acceptedParents=new Map();
  function parentPath(start,target){
    const q=[start],seen=new Set();
    for(let k=0;k<q.length;k++){
      const at=q[k];if(at===target)return true;
      if(seen.has(at))continue;seen.add(at);
      for(const next of acceptedParents.get(at)??[])if(!seen.has(next))q.push(next);
    }
    return false;
  }
  for(const e of catalog.values()){
    const id=canonicalWiki(e.wikiId);
    const accepted=acceptedParents.get(id)??[];
    acceptedParents.set(id,accepted);
    for(const p of e.parents){
      const canonical=canonicalWiki(p);
      if(!catalog.has(canonical)){report("MISSING_WIKI_PARENT",{id:e.wikiId,parent:p});continue;}
      if(canonical===id&&(p!==e.wikiId||id!==e.wikiId))continue; // merged identity collapses this edge
      if(parentPath(canonical,id)){report("WIKI_PARENT_CYCLE",{id:e.wikiId,parent:p});continue;}
      if(!accepted.includes(canonical))accepted.push(canonical);
    }
  }
  // Catalog nodes and edges are indexed even when hidden: existing user
  // links are kept resolvable, but hidden nodes are not suggestions/results.
  for(const e of catalog.values()){
    const n="wiki:"+e.wikiId;
    putNode(n,{type:"wiki",wikiId:e.wikiId,title:e.title,kind:"wiki",hidden:e.hidden,types:e.types});
    for(const r of e.refs){const rn=putRef(r,n);addEdge(n,rn,{type:"catalog-reference",origin:e.base?"base":"user"});}
    for(const p of acceptedParents.get(canonicalWiki(e.wikiId))??[])addEdge(n,"wiki:"+p,{type:"parent",origin:e.personal?"user":"base",directed:true});
  }
  // Scripture entries are supplied by the caller from their own vault.
  // Each is a reference and a text excerpt (normally an entire verse).
  // The index is a derived in-memory structure; text is never persisted here.
  for(const item of list(options.scripture??options.verses)){
    const r=normalizeRef(item.ref??item,parseRef);
    if(!r){report("INVALID_SCRIPTURE",{ref:item.ref??item});continue;}
    const node=refNode(r);
    if(records.has(node)){report("DUPLICATE_SCRIPTURE",{ref:r});continue;}
    addRecord({node,docId:null,blockId:null,kind:"scripture",title:String(item.title??item.label??node.slice(4)),text:String(item.text??item.body??""),refs:[r],wikiIds:[],tags:[],sources:list(item.sources??item.source),metadata:item.metadata??{},sourceKind:"scripture",path:item.path??null});
  }
  for(const doc of documents) {
    const id=stableId(doc),m=ownerMeta(doc);
    if(!id){report("INVALID_DOC",{id:null});continue;}
    if(docMap.has(id)){report("DUPLICATE_DOC",{id});continue;}
    docMap.set(id,doc);
    const n="doc:"+id;
    const kind=kindName(doc.kind??m.kind??"research");
    const title=String(doc.title??m.title??"");
    const originalWid=docToWiki.get(id),wid=originalWid?canonicalWiki(originalWid):null;
    const refs=refsInto(doc.refs??m.refs,n);
    const wikiIds=canonicalWikiList(doc.wikiIds??m.wikiIds);
    const tags=uniq(list(doc.tags??m.tags).map(String));
    const sources=list(doc.sources??m.sources??m.source);
    const rd={node:n,docId:id,blockId:null,kind,title,text:String(doc.text??""),refs,wikiIds,tags,sources,metadata:m,
      status:m.status??doc.status??null,date:m.date??m.sermonDate??m.meetingDate??doc.date??null,sourceKind:m.sourceKind??doc.sourceKind??kind,wikiId:wid??null,originalWikiId:originalWid??null,
      aliases:wid?catalog.get(wid)?.aliases??[]:[],wikiTypes:wid?catalog.get(wid)?.types??[]:[]};
    addRecord(rd);
    // Document and stable wiki ID remain separately resolvable.
    if(wid)addEdge(n,"wiki:"+wid,{type:"wiki-overlay",origin:"user"});
    for(const rel of list(doc.relations??m.relations))addExplicit(rel,n,"user");
    for(const b of list(doc.blocks)){
      const bid=stableId(b);
      if(!bid){report("INVALID_BLOCK",{docId:id,id:null});continue;}
      if(blockMap.has(bid)){report("DUPLICATE_BLOCK",{docId:id,id:bid});continue;}
      blockMap.set(bid,{block:b,docId:id});
      const bn="block:"+bid, bm=ownerMeta(b);
      const brefs=refsInto(b.refs??bm.refs,bn);
      const br={node:bn,docId:id,blockId:bid,parentId:b.parentId??null,kind,title:String(b.title??""),docTitle:title,text:String(b.text??b.body??""),
        blockType:b.type??bm.type??null,refs:brefs,wikiIds:canonicalWikiList([...list(b.wikiIds??bm.wikiIds),...(wid?[wid]:[])]),tags:uniq(list(b.tags??bm.tags).map(String)),
        sources:list(b.sources??bm.sources??bm.source),metadata:{...m,...bm},
        status:bm.status??rd.status,date:bm.date??rd.date,sourceKind:bm.sourceKind??rd.sourceKind,docWikiId:wid??null,originalWikiId:originalWid??null,mergedFromWikiId:originalWid&&originalWid!==wid?originalWid:null,
        inheritedRefs:refs,inheritedWikiIds:uniq([...wikiIds,...(wid?[wid]:[])]),inheritedTags:tags,inheritedSources:sources};
      addRecord(br);
      addEdge(n,bn,{type:"contains",origin:"user",directed:true});
      if(br.parentId)addEdge("block:"+br.parentId,bn,{type:"child",origin:"user",directed:true});
      for(const rel of list(b.relations??bm.relations))addExplicit(rel,bn,"user");
    }
  }
  const baseCrossrefs=new Map(list(sourceCatalog.crossrefs).filter(r=>r?.id).map(r=>[r.id,r])),crossrefOverrides=new Map(),duplicateOverrides=new Set();
  for(const d of documents){const o=d.metadata?.baseCrossrefOverride;if(!o||typeof o.id!=="string")continue;
    if(!baseCrossrefs.has(o.id)){report("MISSING_BASE_CROSSREF",{id:o.id,docId:d.id});continue;}
    if(crossrefOverrides.has(o.id)){duplicateOverrides.add(o.id);report("DUPLICATE_BASE_CROSSREF_OVERRIDE",{id:o.id,docId:d.id});continue;}
    crossrefOverrides.set(o.id,{...o,docId:d.id});
  }
  for(const id of duplicateOverrides)crossrefOverrides.delete(id);
  for(const rel of list(sourceCatalog.crossrefs)){const o=crossrefOverrides.get(rel.id);if(!o?.hidden)addExplicit({...rel,personalNote:o?.note||"",overrideDocId:o?.docId??null},null,"base");}
  for(const rel of list(sourceCatalog.relations))addExplicit(rel,null,"base");
  for(const rel of list(options.relations))addExplicit(rel,null,"user");
  
  for(const [n,links] of adjacency){
    if(!nodes.has(n))report("MISSING_NODE",{node:n});
    for(const node of uniq(links.map(x=>x.node)))if(!nodes.has(node))report("DANGLING_EDGE",{from:n,to:node});
  }
  // One result per stable identity. Catalog base plus personal overlay is one
  // logical wiki result, never an extra duplicate document result.
  for(const e of catalog.values()){
    const node="wiki:"+e.wikiId,doc=records.get("doc:"+e.docId);
    const refs=uniqueRefs([...e.refs,...(doc?.refs??[])]);
    const r={node,docId:e.docId??null,blockId:null,wikiId:e.wikiId,kind:"wiki",title:e.title,
      docTitle:doc?.title??null,text:[e.summary,e.description,doc?.text].filter(Boolean).join("\n"),aliases:e.aliases,
      refs,wikiIds:canonicalWikiList([e.wikiId,...(acceptedParents.get(canonicalWiki(e.wikiId))??[]),...(doc?.wikiIds??[])]),tags:uniq([...e.tags,...(doc?.tags??[])]),
      sources:[...list(e.sources??e.source),...(doc?.sources??[])],metadata:doc?.metadata??{},wikiTypes:e.types,sourceKind:e.personal?"personal":"base",
      base:e.base,personal:!!e.personal,hidden:e.hidden,redirectTo:e.redirectTo??null};
    records.set(node,r);
  }
  function equivalentRefNodes(r){
    if(!r)return [];
    const map=refsByBook.get(r.bookId);if(!map)return [];
    return Array.from(map.values()).filter(x=>refsOverlap(x.ref,r)).map(x=>refNode(x.ref));
  }
  function immediate(n,opts={}){
    const out=[];const seen=new Set();
    const parents=n.startsWith("ref:")?uniq([n,...equivalentRefNodes(normalizeRef(n))]):[n];
    for(const p of parents){
      for(const x of adjacency.get(p)||[]){
        if(!nodes.has(x.node)||(!opts.includeHidden&&nodes.get(x.node)?.hidden))continue;
        if(opts.direction==="out"&&x.edge.directed&&x.reverse)continue;
        if(opts.direction==="undirected"&&x.edge.directed)continue;
        if(opts.direction==="in"&&x.edge.directed&&!x.reverse)continue;
        if(opts.types&&!list(opts.types).includes(x.edge.type))continue;
        if(opts.source&&!list(opts.source).includes(x.edge.source))continue;
        if(opts.excludeTypes&&list(opts.excludeTypes).includes(x.edge.type))continue;
        const key=x.node+"|"+x.edge.id;
        if(seen.has(key))continue;seen.add(key);out.push({...x,via:p===n?null:p});
      }
    }
    return out;
  }
  function resolveNode(input){
    if(typeof input==="string"){
      if(/^(doc|block|wiki|ref):/u.test(input))return canonicalNode(relationEndpoint(input,parseRef));
      if(catalog.has(input)||redirects.has("wiki:"+input))return canonicalNode("wiki:"+input);
      if(blockMap.has(input)||redirects.has("block:"+input))return canonicalNode("block:"+input);
      if(docMap.has(input))return "doc:"+input;
      const r=normalizeRef(input,parseRef);return r?refNode(r):null;
    }
    return canonicalNode(relationEndpoint(input,parseRef));
  }
  function neighbors(input,opts={}){
    const start=resolveNode(input);
    if(!start)return [];
    const depth=clamp(opts.depth,1,1,4),limit=clamp(opts.limit,100,1,500), seen=new Map([[start,0]]), result=[];
    const queue=[{node:start,depth:0}], byNode=new Map();
    for(let i=0;i<queue.length;i++){
      const current=queue[i];if(current.depth>=depth)continue;
      for(const x of immediate(current.node,opts)){
        const dist=current.depth+1, existing=byNode.get(x.node);
        if(existing&&existing.depth===dist){
          // One graph node with multiple registered supporting edges. Retain
          // independent reasons/provenance rather than dropping the later edge.
          if(!existing.relations.some(r=>r.edge.id===x.edge.id&&r.viaNode===current.node))existing.relations.push({edge:x.edge,reverse:x.reverse,via:x.via,viaNode:current.node});
          continue;
        }
        if(seen.has(x.node)||result.length>=limit)continue;
        seen.set(x.node,dist);
        const data={...x,depth:dist,direct:dist===1,viaNode:current.node,data:nodes.get(x.node),relations:[{edge:x.edge,reverse:x.reverse,via:x.via,viaNode:current.node}]};
        result.push(data);byNode.set(x.node,data);queue.push({node:x.node,depth:dist});
      }
      // Stop expanding once the returned node cap is reached, but retain
      // all parallel evidence from the current center / expanded node.
      if(result.length>=limit)break;
    }
    return result;
  }
  function findPath(from,to,opts={}){
    const start=resolveNode(from),target=resolveNode(to);
    if(!start||!target)return null;
    if(start===target)return {nodes:[start],edges:[],depth:0};
    const maxDepth=clamp(opts.maxDepth??opts.depth,4,1,8),limit=clamp(opts.maxVisited,500,1,5000);
    const queue=[{node:start,depth:0,path:[start],edges:[]}],seen=new Set([start]);
    for(let i=0;i<queue.length&&seen.size<=limit;i++){
      const current=queue[i];if(current.depth>=maxDepth)continue;
      for(const n of immediate(current.node,opts)){
        if(seen.has(n.node))continue;
        if(seen.size>=limit)return null;
        const path=[...current.path,n.node],edges=[...current.edges,n.edge];
        if(n.node===target)return {nodes:path,edges,depth:current.depth+1};
        seen.add(n.node);queue.push({node:n.node,depth:current.depth+1,path,edges});
      }
    }
    return null;
  }
  function isDirect(r,inputs){return inputs.some(x=>r.refs.some(y=>refsOverlap(x,y)));}
  function queryRefCandidates(refs,indirect){
    const direct=new Set(),via=new Set();
    for(const r of refs){
      for(const n of equivalentRefNodes(r)){
        const k=n.slice(4),entry=refsByBook.get(r.bookId)?.get(k);
        for(const node of entry?.nodes??[])direct.add(node);
      }
    }
    if(indirect){
      for(const n of direct){
        if(n.startsWith("doc:")){
          for(const x of immediate(n,{types:["contains"]}))via.add(x.node);
        }
        if(n.startsWith("wiki:")){
          for(const id of wikiIndex.get(n.slice(5))??[])via.add(id);
        }
      }
    }
    return {direct,via};
  }
  function linkedWikiIds(r,opts){
    const exact=r.wikiIds??[], inherited=opts.includeIndirect?r.inheritedWikiIds??[]:[];
    if(!opts.includeIndirect)return exact;
    const expanded=new Set([...exact,...inherited]);
    for(const id of [...expanded]){
      for(const x of neighbors("wiki:"+id,{depth:1,types:["parent"],limit:100,includeHidden:opts.includeHidden})){
        if(x.node.startsWith("wiki:"))expanded.add(x.node.slice(5));
      }
    }
    return Array.from(expanded);
  }
  function hiddenRecord(r){
    return r.hidden||((r.kind==="wiki")&&r.docWikiId&&catalog.get(r.docWikiId)?.hidden)||((r.kind==="wiki")&&r.wikiId&&catalog.get(r.wikiId)?.hidden);
  }
  // Explicit relation records without an owning document are searchable
  // offline (base catalog and standalone supplied user relations). Owner
  // documents/blocks remain the sole searchable source for their own edges.
  for(const e of explicitEdges){
    if(e.ownerNode)continue;
    const node="relation:"+e.id;
    if(records.has(node))continue;
    const refs=[e.from,e.to].filter(n=>n.startsWith("ref:")).map(normalizeRef);
    const wikiIds=[e.from,e.to].filter(n=>n.startsWith("wiki:")).map(n=>n.slice(5));
    const title=e.title??e.label??e.type;
    const r={node,kind:"relation",docId:null,blockId:null,title,text:textValues([e.reason,e.evidence,e.note]).join(" "),refs,wikiIds,tags:[],sources:list(e.sourceDetails),sourceKind:e.source,metadata:{},edge:e};
    records.set(node,r);
  }
  const relationByOwner=new Map();
  for(const e of explicitEdges)if(e.ownerNode){
    const a=relationByOwner.get(e.ownerNode)??[];a.push(e);relationByOwner.set(e.ownerNode,a);
  }
  function wikiTypesOf(r,indirect=false){
    const ids=indirect?linkedWikiIds(r,{includeIndirect:true}):r.wikiIds??[];
    return uniq([...(r.wikiTypes??[]),...(catalog.get(r.docWikiId)?.types??[]),...ids.flatMap(id=>catalog.get(id)?.types??[])]);
  }
  function relationMatches(r,opts,indirect){
    const matches=e=>(!list(opts.relationTypes).length||list(opts.relationTypes).includes(e.type))&&(!list(opts.relationOrigin).length||list(opts.relationOrigin).includes(e.source));
    if(r.edge&&matches(r.edge)&&(!opts.relationDirection||opts.relationDirection==="undirected"&&!r.edge.directed||opts.relationDirection!=="undirected"&&r.edge.directed))return [r.edge];
    const found=new Map();
    const gather=(n,overlap=false)=>{
      const links=overlap?immediate(n,{direction:opts.relationDirection}):adjacency.get(n)??[];
      for(const x of links){
        if(opts.relationDirection==="out"&&x.edge.directed&&x.reverse||opts.relationDirection==="in"&&x.edge.directed&&!x.reverse||opts.relationDirection==="undirected"&&x.edge.directed)continue;
        if(matches(x.edge))found.set(x.edge.id,x.edge);
      }
      for(const e of relationByOwner.get(n)??[])if(matches(e)&&(!opts.relationDirection||opts.relationDirection==="undirected"&&!e.directed||opts.relationDirection!=="undirected"&&e.directed))found.set(e.id,e);
    };
    gather(r.node);
    if(indirect){
      if(r.docId&&r.blockId)gather("doc:"+r.docId);
      for(const ref of [...r.refs,...(r.inheritedRefs??[])])gather(refNode(ref),true);
      for(const wid of linkedWikiIds(r,{includeIndirect:true}))gather("wiki:"+wid);
    }
    return Array.from(found.values());
  }
  function bookMatches(refs,opts){
    const testament=String(opts.testament??"").toLowerCase(), books=list(opts.bookIds??opts.bookId).map(Number);
    return refs.some(r=>(!testament||["ot","구약","old"].includes(testament)&&r.bookId<=39||["nt","신약","new"].includes(testament)&&r.bookId>=40)&&(!books.length||books.includes(r.bookId)));
  }
  // Precompute compact title/body/categorical search content once per index.
  for(const r of records.values()){
    const wt=(r.wikiIds??[]).flatMap(id=>{const e=catalog.get(id);return e?[e.title,...e.aliases]:[];});
    r._title=compact(r.title);
    r._search=compact([r.title,r.docTitle??"",r.text,...(r.aliases??[]),...r.tags,...wt,...textValues(r.sources),r.date??"",r.status??"",...textValues(r.metadata)].join(" "));
  }
  function search(query="",opts={}){
    if(typeof query==="object"){opts=query;query=opts.query??"";}
    const terms=parseTerms(query), any=opts.mode==="or"||opts.mode==="any";
    const active=v=>list(v).some(x=>x!==undefined&&x!==null&&x!=="");
    const explicitRefs=opts.refs??opts.ref;
    const queryRefs=normalizeRefs(explicitRefs,parseRef);
    if(list(explicitRefs).some(x=>!normalizeRefs([x],parseRef).length))return {results:[],total:0,error:"INVALID_REF"};
    let queryRefOnly=false;
    if(!queryRefs.length&&String(query).trim()){
      const q=normalizeRefs(String(query),parseRef);
      if(q.length){queryRefs.push(...q);queryRefOnly=true;}
    }
    const refMatches=queryRefs.length?queryRefCandidates(queryRefs,!!opts.includeIndirect):null;
    const result=[],wantedKinds=opts.kind??opts.kinds??opts.type,wantedWikiIds=canonicalWikiList(opts.wikiIds??opts.wiki);
    const relationActive=active(opts.relationTypes)||active(opts.relationOrigin)||active(opts.relationDirection);
    const bookActive=active(opts.testament)||active(opts.bookIds??opts.bookId);
    for(const r of records.values()){
      if(r.node.startsWith("doc:")&&r.wikiId&&!opts.includeWikiDocs)continue;
      if(!opts.includeHidden&&hiddenRecord(r))continue;
      // Type and visibility define the result scope; all other nonempty
      // filters are independent groups combined by the selected AND/OR mode.
      if(wantedKinds&&!list(wantedKinds).some(k=>kindMatch(r,k)))continue;
      const checks=[];let score=0;
      const add=(match,direct=match)=>checks.push({match:!!match,direct:!!direct});
      if(opts.blockType)add(list(opts.blockType).includes(r.blockType));
      if(active(opts.wikiTypes)){
        const exact=matchesAllOrAny(wikiTypesOf(r),opts.wikiTypes,opts.mode);
        add(exact||opts.includeIndirect&&matchesAllOrAny(wikiTypesOf(r,true),opts.wikiTypes,opts.mode),exact);
      }
      if(opts.status)add(list(opts.status).includes(r.status));
      if(opts.important!==undefined)add(!!r.metadata?.important===!!opts.important);
      const meetingType=opts.meetingType??opts.eventType;
      if(active(meetingType))add(matchesAllOrAny([r.metadata?.meetingType,r.metadata?.sermonType,r.metadata?.eventType],meetingType,"any"));
      if(opts.date||opts.dateFrom||opts.dateTo)add(dateRangeMatch(r,opts));
      if(active(opts.source??opts.sources)){
        const direct=[r.sourceKind,...textValues(r.sources)], all=[...direct,...(opts.includeIndirect?textValues(r.inheritedSources):[])];
        add(matchesAllOrAny(all,opts.source??opts.sources,"any"),matchesAllOrAny(direct,opts.source??opts.sources,"any"));
      }
      if(wantedWikiIds.length){
        const exact=matchesAllOrAny(r.wikiIds,wantedWikiIds,opts.mode);
        add(exact||opts.includeIndirect&&matchesAllOrAny(linkedWikiIds(r,opts),wantedWikiIds,opts.mode),exact);
      }
      if(active(opts.tags))add(matchesAllOrAny([...(r.tags??[]),...(opts.includeIndirect?r.inheritedTags??[]:[])],opts.tags,opts.mode),matchesAllOrAny(r.tags,opts.tags,opts.mode));
      if(opts.metadata&&Object.keys(opts.metadata).length)add(Object.entries(opts.metadata).every(([k,v])=>matchesAllOrAny(r.metadata?.[k],v,opts.mode)));
      if(refMatches){
        const exact=isDirect(r,queryRefs)||refMatches.direct.has(r.node);
        const inherited=opts.includeIndirect&&(refMatches.via.has(r.node)||queryRefs.some(q=>(r.inheritedRefs??[]).some(p=>refsOverlap(q,p))));
        add(exact||inherited,exact);score+=exact?100:inherited?20:0;
      }
      if(bookActive){
        const exact=bookMatches(r.refs,opts);
        const indirect=opts.includeIndirect&&bookMatches([...(r.inheritedRefs??[]),...linkedWikiIds(r,opts).flatMap(id=>catalog.get(id)?.refs??[])],opts);
        add(exact||indirect,exact);
      }
      if(terms.length&&!queryRefOnly){
        const passed=terms.map(t=>r._search.includes(t));
        add(any?passed.some(Boolean):passed.every(Boolean));score+=terms.reduce((s,t,i)=>s+(r._title===t?100:r._title.startsWith(t)?40:r._title.includes(t)?20:passed[i]?5:0),0);
      }
      let relations=[];
      if(relationActive){
        relations=relationMatches(r,opts,false);
        const exact=relations.length>0;
        if(!exact&&opts.includeIndirect)relations=relationMatches(r,opts,true);
        add(relations.length>0,exact);
      }
      if(checks.length&&(any?!checks.some(x=>x.match):!checks.every(x=>x.match)))continue;
      const direct=checks.every(x=>!x.match||x.direct);
      if(opts.connectionScope==="direct"&&!direct||opts.connectionScope==="indirect"&&direct)continue;
      const {_search,_title,...data}=r;
      result.push({...data,score,direct,...(relations.length?{matchedRelations:relations}: {})});
    }
    result.sort((a,b)=>{
      if(opts.sort==="title")return cmp(normalize(a.title),normalize(b.title))||cmp(a.node,b.node);
      if(opts.sort==="date")return cmp(dateNorm(b.date),dateNorm(a.date))||cmp(a.node,b.node);
      return b.score-a.score||Number(b.direct)-Number(a.direct)||cmp(a.node,b.node);
    });
    const total=result.length,offset=clamp(opts.offset,0,0,Number.MAX_SAFE_INTEGER);
    const limit=opts.limit===undefined?100:clamp(opts.limit,100,0,5000);
    return {results:result.slice(offset,offset+limit),total};
  }
  function wikiList(opts={}){
    const values=Array.from(catalog.values()).filter(e=>
      (opts.includeHidden||!e.hidden)&&matchesAllOrAny(e.types,opts.types??opts.type,opts.mode)&&
      matchesAllOrAny(e.parents,opts.parents??opts.parentId,opts.mode)&&
      (!opts.query||[e.title,...e.aliases,e.summary??"",e.description??""].some(x=>compact(x).includes(compact(opts.query)))));
    const byName=(a,b)=>cmp(normalize(a.title),normalize(b.title))||cmp(a.wikiId,b.wikiId);
    values.sort((a,b)=>opts.sort==="name-desc"?byName(b,a):opts.sort==="personal-first"?(Number(!!b.personal)-Number(!!a.personal)||byName(a,b)):byName(a,b));
    const offset=clamp(opts.offset,0,0,Number.MAX_SAFE_INTEGER),limit=clamp(opts.limit,100,0,5000);
    return {results:values.slice(offset,offset+limit),total:values.length};
  }
  function suggest(query="",opts={}){
    const s=compact(query),refs=normalizeRefs(opts.refs,parseRef),suggestions=[];
    for(const e of catalog.values()){
      if(e.redirectTo||(e.hidden&&!opts.includeHidden))continue;
      const keys=[e.title,...e.aliases].map(compact).filter(Boolean);
      // Text mentions are suggestions only; short partial aliases in prose
      // (e.g. common one-letter names) do not produce automatic approvals.
      const exact=!!s&&keys.includes(s);
      const mention=!!s&&keys.some(k=>k.length>=2&&(s.includes(k)||k.startsWith(s)));
      const related=refs.length&&e.refs.some(r=>refs.some(q=>refsOverlap(r,q)));
      if(!exact&&!mention&&!related)continue;
      suggestions.push({wikiId:e.wikiId,title:e.title,types:e.types,aliases:e.aliases,confidence:exact?"exact-name":mention?"text-candidate":"reference-candidate",suggested:true,confirmed:false,score:exact?100:mention?30:10});
    }
    suggestions.sort((a,b)=>b.score-a.score||cmp(a.wikiId,b.wikiId));
    const limit=clamp(opts.limit,20,1,100);
    return suggestions.slice(0,limit);
  }
  function wikiSummary(id){
    const wid=canonicalWiki(String(id??"").replace(/^wiki:/u,""));
    // Target's authored blocks first, then preserved archived wiki blocks,
    // each in original document order and with actual source doc/block IDs.
    return [wid,...(mergedWikiIds.get(wid)??[])].flatMap(w=>{
      const did=wikiToDoc.get(w)??catalog.get(w)?.docId;
      const d=docMap.get(did);if(!d)return [];
      return list(d.blocks).map(b=>records.get("block:"+stableId(b))).filter(Boolean).map(r=>{const {_search,_title,...data}=r;return {...data,direct:true};});
    });
  }
  function getResult(docId,blockId){
    if(blockId){
      const original="block:"+blockId,canonical=canonicalNode(original);
      const b=records.get(canonical);
      return !b?null:canonical!==original||docId&&b.docId!==docId?{...b,...(canonical!==original?{redirectedFrom:blockId}:{}),...(docId&&b.docId!==docId?{movedFromDocId:docId}:{})}:b;
    }
    return records.get("doc:"+docId)??null;
  }
  function related(input,opts={}){
    const n=resolveNode(input);
    if(!n)return {results:[],total:0};
    if(n.startsWith("ref:"))return search("",{...opts,refs:[normalizeRef(n)]});
    if(n.startsWith("wiki:"))return search("",{...opts,wikiIds:[n.slice(5)]});
    const links=neighbors(n,{...opts,depth:opts.includeIndirect?opts.depth??2:1});
    const result=links.map(x=>({record:records.get(x.node),relation:x})).filter(x=>x.record);
    return {results:result.map(x=>({...x.record,relation:x.relation,direct:x.relation.direct})),total:result.length};
  }
  function backlinks(input,opts={}){return neighbors(input,{...opts,depth:1,direction:"in"});}
  return {
    baseCrossref:id=>baseCrossrefs.has(id)?{...baseCrossrefs.get(id),override:crossrefOverrides.get(id)??null}:null,
    baseCrossrefOverrides:[...crossrefOverrides.values()],
    search,wikiList,getWiki:(id,opts={})=>catalog.get(opts.followRedirect===false?String(id).replace(/^wiki:/u,""):canonicalWiki(String(id).replace(/^wiki:/u,"")))??null,
    redirects:Array.from(redirects,([from,to])=>({from,to})),
    suggest,related,neighbors,findPath,backlinks,getResult,wikiSummary,resolveNode,diagnostics,
    relationInfo:{types:Array.from(relationTypes).sort(),origins:Array.from(relationOrigins).sort()},
    catalogInfo:{coverage:sourceCatalog.coverage??null,expandedCoverage:sourceCatalog.expandedCoverage??null,sources:list(sourceCatalog.sources)},
    stats:{documents:docMap.size,blocks:blockMap.size,wiki:catalog.size,nodes:nodes.size,edges:edgeKeys.size,records:records.size}
  };
}
module.exports={createIndex,normalizeRef,normalizeRefs,refsOverlap,refKey,normalize,compact};
