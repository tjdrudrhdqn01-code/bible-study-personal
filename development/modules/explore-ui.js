"use strict";
// DOM-only views. No vault writes, no network, no raw HTML. Callbacks receive
// stable identities / canonical references / exact search records.

const BASE_TYPES=["주제·교리","인물","장소","사건","민족·집단","원어·용어","역사·문화","사물·상징","시대·연대"];
const KIND_OPTIONS=[["","전체"],["scripture","성경"],["wiki","위키"],["chapterSummary","본문 정리"],["research","연구"],["sermon","필기"],["question","질문"],["relation","관주"]];
const KIND_LABEL=Object.fromEntries(KIND_OPTIONS);
const list=x=>x==null?[]:Array.isArray(x)?x:[x];
function clear(p){while(p.firstChild)p.removeChild(p.firstChild);}
function make(p,tag,text,cls){
  const doc=p.ownerDocument??document, e=doc.createElement(tag);
  if(cls)e.className=cls;if(text!==undefined&&text!==null)e.textContent=String(text);
  p.appendChild(e);return e;
}
const box=(p,cls="bs20-explore-box")=>make(p,"div",undefined,cls);
function btn(p,label,action,cls=""){
  const b=make(p,"button",label,cls);b.type="button";if(typeof action==="function")b.addEventListener("click",action);else b.disabled=true;return b;
}
function field(p,label,tag="input"){
  const wrap=make(p,"label",undefined,"bs20-explore-field");make(wrap,"span",label,"bs20-explore-label");
  return make(wrap,tag);
}
function input(p,label,placeholder,value=""){
  const e=field(p,label);e.type="text";e.placeholder=placeholder;e.value=String(value??"");return e;
}
function select(p,label,entries,value=""){
  const e=field(p,label,"select");
  for(const entry of entries){const [v,t]=Array.isArray(entry)?entry:[entry,entry];const op=make(e,"option",t);op.value=v;}
  e.value=value;return e;
}
function check(p,label,value){
  const wrap=make(p,"label",undefined,"bs20-explore-check");
  const e=make(wrap,"input");e.type="checkbox";e.checked=!!value;make(wrap,"span",label);return e;
}
function heading(p,title,level=2){return make(p,"h"+level,title);}
function muted(p,text){return make(p,"p",text,"bs20-muted");}
function badge(p,text){return make(p,"span",text,"bs20-badge");}
function empty(p,what="검색 결과가 없습니다."){muted(p,what);}
function row(p){return box(p,"bs20-explore-row");}
function textOf(v){
  if(Array.isArray(v))return v.map(textOf).filter(Boolean).join(" · ");
  if(v&&typeof v==="object")return v.title??v.label??v.ref??v.sourceId??v.kind??JSON.stringify(v);
  return String(v??"");
}
function refText(r,opts){
  if(typeof opts.formatRef==="function"){try{return opts.formatRef(r);}catch{}}
  if(!r||typeof r!=="object")return String(r??"");
  const {bookId,startChapter,startVerse,endChapter,endVerse}=r;
  const name=opts.bookName?.(bookId)??String(bookId);
  return name+" "+startChapter+(startVerse?":"+startVerse:"장")+
    ((endChapter!==startChapter||endVerse!==startVerse)?("-"+(endChapter===startChapter?"":endChapter+(endVerse?":":"장"))+(endVerse||"")):"");
}
function renderRefs(p,refs,opts){
  if(!refs?.length)return;
  const r=row(p);
  for(const v of refs.slice(0,30))btn(r,refText(v,opts),()=>opts.onOpenRef?.(v),"bs20-chip");
  if(refs.length>30)muted(p,refs.length+"개 중 30개 표시");
}
function openRecord(item,opts){
  if(item.kind==="scripture"&&item.refs?.length)return opts.onOpenRef?.(item.refs[0]);
  if(item.kind==="wiki"&&item.wikiId&&!item.blockId)return opts.onOpenWiki?.(item.wikiId);
  if(item.kind==="relation"&&!item.docId){if(item.refs?.length)return opts.onOpenRef?.(item.refs[0]);if(item.wikiIds?.length)return opts.onOpenWiki?.(item.wikiIds[0]);return opts.onOpenGraph?.(item.edge?.from);}
  return opts.onOpenRecord?.(item);
}
function excerpt(p,text,query){
  const source=String(text??"").replace(/\s+/gu," ");
  if(!source)return;
  const term=String(query??"").trim().replace(/^"|"$/gu,"");
  const pos=term?source.toLowerCase().indexOf(term.toLowerCase()):-1;
  const start=Math.max(0,pos-50),end=Math.min(source.length,start+220);
  const preview=source.slice(start,end);
  const el=make(p,"p",undefined,"bs20-explore-snippet");
  if(start)make(el,"span","…");
  if(pos>=start&&pos>=0&&pos+term.length<=end){
    make(el,"span",preview.slice(0,pos-start));make(el,"mark",preview.slice(pos-start,pos-start+term.length));
    make(el,"span",preview.slice(pos-start+term.length));
  }else make(el,"span",preview);
  if(end<source.length)make(el,"span","…");
}
function recordCard(p,r,opts,query=""){
  const card=box(p,"bs20-explore-card"),meta=row(card);
  badge(meta,KIND_LABEL[r.kind]??r.kind);
  if(r.direct===false)badge(meta,"간접 연결");
  if(r.sourceKind)badge(meta,r.sourceKind);
  if(r.date)badge(meta,r.date);
  if(r.status)badge(meta,r.status);
  const title=r.title||r.docTitle||"제목 없음";
  btn(card,title,()=>openRecord(r,opts),"bs20-explore-record-title");
  if(r.blockId&&r.docTitle&&r.docTitle!==title)muted(card,r.docTitle+" · 개별 메모");
  excerpt(card,r.text,query);
  renderRefs(card,r.refs,opts);
  if(r.sources?.length)muted(card,"출처: "+textOf(r.sources));
  const relations=r.edge?[r.edge]:r.matchedRelations??[];
  for(const e of relations.slice(0,3))relationEvidence(card,e,opts);
  if(relations.length>3)muted(card,"관계 근거 "+relations.length+"개 중 3개 표시");
  return card;
}
function resultPage(p,total,page,size,onPage){
  if(total<=size)return;
  const r=row(p);
  const prev=btn(r,"이전",()=>onPage(page-1));prev.disabled=page<=0;
  make(r,"span",(page+1)+" / "+Math.ceil(total/size));
  const next=btn(r,"다음",()=>onPage(page+1));next.disabled=(page+1)*size>=total;
}
function renderSearch(p,opts={}){
  clear(p);heading(p,"통합 검색");
  let index=opts.index;if(!index){empty(p,"검색 인덱스를 준비하고 있습니다.");return;}
  const q=input(p,"검색어","성경 구절, 제목, 내용, 별칭",opts.query??"");
  q.setAttribute("autocomplete","off");
  const controls=box(p,"bs20-explore-filters");
  const kind=select(controls,"자료 유형",KIND_OPTIONS,opts.kind??"");
  const scope=select(controls,"관계 범위",[["direct","직접 연결"],["indirect","간접 연결 포함"]],opts.includeIndirect?"indirect":"direct");
  const detail=make(p,"details");make(detail,"summary","상세 검색");
  const ref=input(detail,"성경 범위","예: 창1:1-3",opts.ref??"");
  const testament=select(detail,"성경 구분",[["","전체"],["OT","구약"],["NT","신약"]],opts.testament??"");
  const books=select(detail,"성경 권",[["","전체"],...Array.from({length:66},(_,n)=>[String(n+1),opts.bookName?.(n+1)??String(n+1)])],String(list(opts.bookIds??opts.bookId)[0]??""));
  const wikiType=select(detail,"위키 유형",[["","전체"],...Array.from(new Set([...BASE_TYPES,...index.wikiList({limit:5000}).results.flatMap(w=>w.types??[])]))],String(list(opts.wikiTypes)[0]??""));
  const wiki=input(detail,"위키 문서","명칭 또는 문서 ID",opts.wiki??opts.wikiId??"");
  const chosen=new Set(list(opts.wikiIds).map(String));
  const wikiChips=box(detail,"bs20-explore-row");
  const relatedType=select(detail,"관계 유형",[["","전체"],...(index.relationInfo?.types??[])],String(list(opts.relationTypes)[0]??""));
  const relatedDirection=select(detail,"관계 방향",[["","전체"],["out","정방향"],["in","역방향"],["undirected","방향 없음"]],opts.relationDirection??"");
  const relatedOrigin=select(detail,"관계 출처",[["","전체"],["base","기본"],["user","개인"]],opts.relationOrigin??"");
  const tags=input(detail,"태그","여러 태그는 쉼표 구분",opts.tags??"");
  const source=input(detail,"출처 유형 또는 명칭","예: GPT, 개인 조사",opts.source??"");
  const status=select(detail,"질문 상태",[["","전체"],["미해결","미해결"],["해결","해결"],["보류","보류"]],opts.status??"");
  const importance=select(detail,"중요 표시",[["","전체"],["true","중요"],["false","중요 표시 없음"]],opts.important===undefined?"":String(opts.important));
  const meetingType=input(detail,"집회 유형","예: 주일말씀",opts.meetingType??opts.eventType??"");
  const dateFrom=field(detail,"말씀 날짜 시작");dateFrom.type="date";dateFrom.value=opts.dateFrom??"";
  const dateTo=field(detail,"말씀 날짜 끝");dateTo.type="date";dateTo.value=opts.dateTo??"";
  const mode=select(detail,"복합 검색",[["all","모든 조건 (AND)"],["any","하나 이상 (OR)"]],opts.mode??"all");
  const sort=select(detail,"정렬",[["score","관련도"],["title","제목"],["date","날짜 최신순"]],opts.sort??"score");
  const filterFeedback=box(detail,"bs20-explore-feedback");
  const output=box(p,"bs20-explore-results");
  let page=Math.max(0,Number(opts.page)||0),timer=null;
  const pageSize=30;
  function renderChosen(){
    clear(wikiChips);
    for(const id of chosen)btn(wikiChips,(index.getWiki(id)?.title??id)+" ×",()=>{chosen.delete(id);page=0;paint();},"bs20-chip");
  }
  function wikiChoice(){
    const v=wiki.value.trim();if(!v)return {ids:[]};
    const exact=index.getWiki(v);if(exact)return {ids:[exact.wikiId]};
    const candidates=index.suggest(v,{limit:15}).filter(c=>c.confidence==="exact-name");
    if(candidates.length===1)return {ids:[candidates[0].wikiId]};
    return {ids:[],ambiguous:candidates.length?candidates:index.suggest(v,{limit:10})};
  }
  function savedConditions(){return {query:q.value,kind:kind.value,includeIndirect:scope.value==="indirect",ref:ref.value,wiki:wiki.value,wikiIds:[...chosen],testament:testament.value,bookIds:books.value?[Number(books.value)]:[],wikiTypes:wikiType.value?[wikiType.value]:[],relationTypes:relatedType.value?[relatedType.value]:[],relationDirection:relatedDirection.value,relationOrigin:relatedOrigin.value,important:importance.value?importance.value==="true":undefined,meetingType:meetingType.value,tags:tags.value,source:source.value,status:status.value,dateFrom:dateFrom.value,dateTo:dateTo.value,mode:mode.value,sort:sort.value,page};}
  function paint(){
    clear(output);clear(filterFeedback);renderChosen();opts.onConditionsChange?.(savedConditions());
    const choice=wikiChoice();
    if(choice.ambiguous){
      muted(filterFeedback,choice.ambiguous.length?"문서를 특정해 주세요.":"일치하는 위키 문서를 찾지 못했습니다.");
      for(const w of choice.ambiguous)btn(filterFeedback,w.title+" · "+w.wikiId,()=>{chosen.add(w.wikiId);wiki.value="";page=0;paint();});
      empty(output,"위키 조건을 먼저 확인해 주세요.");return;
    }
    if(ref.value.trim()&&opts.parseRef){
      let parsed=null;try{parsed=opts.parseRef(ref.value.trim());}catch{}
      const valid=parsed&&(!Array.isArray(parsed)||parsed.length)&&(!Array.isArray(parsed.refs)||parsed.refs.length);
      if(!valid){muted(filterFeedback,"성경 범위를 확인해 주세요.");empty(output);return;}
    }
    const ids=Array.from(new Set([...chosen,...choice.ids]));
    const conditions={kind:kind.value||undefined,includeIndirect:scope.value==="indirect",refs:ref.value.trim()||undefined,
      testament:testament.value||undefined,bookIds:books.value?[Number(books.value)]:undefined,wikiTypes:wikiType.value?[wikiType.value]:undefined,
      wikiIds:ids.length?ids:undefined,relationTypes:relatedType.value?[relatedType.value]:undefined,relationDirection:relatedDirection.value||undefined,
      relationOrigin:relatedOrigin.value||undefined,important:importance.value?importance.value==="true":undefined,meetingType:meetingType.value.trim()||undefined,tags:tags.value.split(",").map(x=>x.trim()).filter(Boolean),
      source:source.value.trim()||undefined,status:status.value||undefined,dateFrom:dateFrom.value||undefined,dateTo:dateTo.value||undefined,
      mode:mode.value,sort:sort.value,offset:page*pageSize,limit:pageSize};
    const res=index.search(q.value,conditions);
    if(res.error){muted(filterFeedback,"성경 범위를 확인해 주세요.");empty(output);return;}
    if(res.total&&page>=Math.ceil(res.total/pageSize)){page=0;paint();return;}
    const groups=new Map();
    for(const item of res.results)if(item.docId){const group=groups.get(item.docId)??[];group.push(item);groups.set(item.docId,group);}
    const roots=new Set();
    for(const [id,items] of groups)if(items.some(x=>!x.blockId)&&items.some(x=>x.blockId))roots.add(id);
    muted(output,"검색 결과 "+res.total+"개");
    if(opts.parseRef&&q.value.trim()){try{
      const x=opts.parseRef(q.value.trim()),refs=Array.isArray(x)?x:x?.refs??x?.ranges??(x?.bookId?[x]:[]);
      if(refs.length) {const jump=row(output);muted(jump,"성경 본문 바로가기");renderRefs(jump,refs,opts);}
    }catch{}}

    if(!res.results.length){empty(output);return;}
    const shown=new Set();
    for(const item of res.results){
      if(item.docId&&roots.has(item.docId)){
        if(shown.has(item.docId))continue;
        shown.add(item.docId);
        const group=box(output,"bs20-explore-card"),items=groups.get(item.docId),root=items.find(x=>!x.blockId);
        recordCard(group,root,opts,q.value);muted(group,"일치하는 개별 메모");
        for(const b of items.filter(x=>x.blockId))recordCard(group,b,opts,q.value);
      }else recordCard(output,item,opts,q.value);
    }
    resultPage(output,res.total,page,pageSize,n=>{page=n;paint();});
  }
  function update(){
    page=0;if(timer!==null)clearTimeout(timer);
    if(typeof setTimeout==="function")timer=setTimeout(()=>{timer=null;paint();},120);else paint();
    opts.onQuery?.(q.value);
  }
  for(const f of [q,kind,scope,ref,testament,books,wikiType,wiki,relatedType,relatedDirection,relatedOrigin,tags,source,status,importance,meetingType,dateFrom,dateTo,mode,sort])f.addEventListener(f.tagName==="SELECT"?"change":"input",update);
  const actions=row(p);btn(actions,"검색",()=>{if(timer!==null)clearTimeout(timer);timer=null;page=0;paint();});
  btn(wikiChips.parentNode??detail,"위키 조건 추가",()=>{const choice=wikiChoice();if(choice.ids.length){for(const id of choice.ids)chosen.add(id);wiki.value="";page=0;paint();}else paint();});
  btn(actions,"조건 해제",()=>{for(const f of [q,kind,ref,testament,books,wikiType,wiki,relatedType,relatedDirection,relatedOrigin,tags,source,status,importance,meetingType,dateFrom,dateTo])f.value="";scope.value="direct";mode.value="all";sort.value="score";chosen.clear();page=0;paint();opts.onQuery?.("");});
  if(opts.onSaveSearch)btn(actions,"조건 저장",()=>{const choice=wikiChoice();if(choice.ambiguous){paint();return;}opts.onSaveSearch({query:q.value,kind:kind.value,includeIndirect:scope.value==="indirect",ref:ref.value,wikiIds:Array.from(new Set([...chosen,...choice.ids])),testament:testament.value,bookIds:books.value?[Number(books.value)]:[],wikiTypes:wikiType.value?[wikiType.value]:[],relationTypes:relatedType.value?[relatedType.value]:[],relationDirection:relatedDirection.value,relationOrigin:relatedOrigin.value,important:importance.value?importance.value==="true":undefined,meetingType:meetingType.value,tags:tags.value,source:source.value,status:status.value,dateFrom:dateFrom.value,dateTo:dateTo.value,mode:mode.value,sort:sort.value});});
  paint();
  return {replaceIndex(next){index=next;paint();},getConditions:savedConditions,destroy(){if(timer!==null)clearTimeout(timer);}};
}
function renderWikiDetail(p,opts={}){
  clear(p);const index=opts.index,w=index?.getWiki(opts.wikiId??opts.selectedWiki);
  if(!w){empty(p,"위키 문서를 찾지 못했습니다.");return;}
  const head=row(p);
  if(opts.onBack)btn(head,"뒤로",opts.onBack);
  heading(head,w.title);
  const chips=row(p);
  for(const t of w.types)badge(chips,t);
  if(w.hidden)badge(chips,"숨김");
  if(w.aliases?.length)muted(p,"별칭: "+w.aliases.join(", "));
  const base=box(p,"bs20-explore-card");
  heading(base,"기본 정보",3);
  if(w.summary||w.description)make(base,"p",w.summary??w.description);
  else muted(base,"등록된 기본 설명이 없습니다.");
  if(w.confidence)muted(base,"정보 구분: "+w.confidence);
  const basicSources=[...list(w.baseSources),...list(w.baseSource),...list(w.sources),...list(w.source)].filter(Boolean);
  if(basicSources.length)muted(base,"출처: "+Array.from(new Set(basicSources.map(textOf))).join(" · "));
  renderRefs(base,w.refs,opts);
  const actions=row(p);
  if(opts.onEditWiki)btn(actions,"종합 정리 및 수정",()=>opts.onEditWiki(w.wikiId));
  else if(opts.onOpenRecord&&w.docId)btn(actions,"종합 정리 및 수정",()=>opts.onOpenRecord({docId:w.docId,kind:"wiki",wikiId:w.wikiId}));
  if(opts.onEditWikiMetadata)btn(actions,"분류·별칭 수정",()=>opts.onEditWikiMetadata(w.wikiId));
  if(opts.onExportWiki)btn(actions,"Markdown 내보내기",()=>opts.onExportWiki(w.wikiId));
  if(opts.onNewQuestion)btn(actions,"질문 등록",()=>opts.onNewQuestion(w));
  if(opts.onToggleWikiHidden)btn(actions,w.hidden?"다시 표시":"기본 문서 숨기기",()=>opts.onToggleWikiHidden(w.wikiId,!w.hidden));
  if(opts.onOpenGraph)btn(actions,"관계 탐색",()=>opts.onOpenGraph("wiki:"+w.wikiId));
  const children=index.wikiList({parents:w.wikiId,limit:0}).total;
  if(children&&opts.onBrowseChildren)btn(actions,"하위 위키 ("+children+")",()=>opts.onBrowseChildren(w.wikiId));
  if(opts.onMergeWiki)btn(actions,"위키 병합",()=>opts.onMergeWiki(w.wikiId));
  if(opts.onSplitWiki)btn(actions,"위키 분리",()=>opts.onSplitWiki(w.wikiId));
  heading(p,"나의 종합 정리",3);
  const ownSummary=index.wikiSummary?.(w.wikiId)??[];
  if(!ownSummary.length)empty(p,"아직 작성한 종합 정리가 없습니다.");
  for(const item of ownSummary){if(item.mergedFromWikiId)muted(p,"병합 보관 원본에서 연결됨: "+item.mergedFromWikiId);recordCard(p,item,opts);}
  const relations=index.neighbors("wiki:"+w.wikiId,{limit:80}).filter(n=>n.data?.type==="wiki");
  heading(p,"관련 위키",3);
  if(!relations.length)empty(p,"연결된 위키 문서가 없습니다.");
  const wikiGroups=new Map();
  for(const n of relations){const dest=index.getWiki(n.node.slice(5)),type=dest?.types?.[0]||"기타";if(!wikiGroups.has(type)){const section=box(p,"bs20-explore-card");heading(section,type,4);wikiGroups.set(type,section);}const r=row(wikiGroups.get(type));btn(r,n.data.title??n.node,()=>opts.onOpenWiki?.(n.node.slice(5)));badge(r,n.edge.type);if(n.edge.reason)muted(r,n.edge.reason);}
  for(const [kind,label] of [["chapterSummary","본문 정리"],["bookSummary","권 개요"],["rangeSummary","복합 본문 정리"],["research","개인 연구"],["sermon","말씀 필기"],["question","질문"]]){
    const related=index.related("wiki:"+w.wikiId,{kind,includeIndirect:true,limit:10});
    heading(p,label+" ("+related.total+")",3);
    if(!related.results.length){empty(p,"연결된 자료가 없습니다.");continue;}
    for(const item of related.results)recordCard(p,item,opts);
  }
}
function renderWiki(p,opts={}){
  clear(p);const index=opts.index;
  if(!index){empty(p,"위키 데이터베이스를 준비하고 있습니다.");return;}
  if(opts.selectedWiki||opts.wikiId)return renderWikiDetail(p,opts);
  const head=row(p);heading(head,"성경 위키");
  if(opts.onNewWiki)btn(head,"+ 새 문서",opts.onNewWiki);
  if(opts.onOpenTimeline)btn(head,"연대표",opts.onOpenTimeline);
  if(opts.onRefresh)btn(head,"새로고침",opts.onRefresh);
  if(index.catalogInfo?.coverage||index.catalogInfo?.expandedCoverage){
    const info=make(p,"details");make(info,"summary","기본 데이터 범위 및 출처");
    for(const c of [index.catalogInfo.coverage,index.catalogInfo.expandedCoverage].filter(Boolean))muted(info,c.note??textOf(c));
    for(const src of index.catalogInfo.sources??[])muted(info,[src.title??src.name,src.attribution??src.license,src.url,src.licenseUrl].filter(Boolean).join(" · "));
  }
  const allEntries=index.wikiList({includeHidden:true,limit:5000}).results;
  const dynamic=allEntries.flatMap(x=>x.types);
  const categories=Array.from(new Set([...BASE_TYPES,...dynamic]));
  const category=field(p,"분류 선택","select");
  let all=opts.category??"";
  for(const [v,t] of [["","분류를 선택하세요"],["*","전체"],...categories.map(x=>[x,x])]){const e=make(category,"option",t);e.value=v;}
  category.value=all;
  const q=input(p,"위키 검색","이름 또는 별칭",opts.query??"");
  const filters=make(p,"details");make(filters,"summary","필터 및 정렬");
  const hidden=check(filters,"숨긴 기본 문서 포함",!!opts.includeHidden);
  const parent=field(filters,"상위 위키","select"),parents=Array.from(new Set(allEntries.flatMap(x=>x.parents||[]))).map(id=>index.getWiki(id)).filter(Boolean);
  for(const [v,t] of [["","상위 위키 전체"],...parents.map(w=>[w.wikiId,w.title])]){const o=make(parent,"option",t);o.value=v;}
  parent.value=opts.parentId||"";
  const sort=field(filters,"정렬","select");for(const [v,t] of [["name","이름 오름차순"],["name-desc","이름 내림차순"],["personal-first","개인 정리 우선"]]){const o=make(sort,"option",t);o.value=v;}
  sort.value=opts.sort||"name";if(parent.value||hidden.checked||sort.value!=="name")filters.open=true;
  btn(filters,"위키 필터 초기화",()=>{category.value="";q.value="";parent.value="";sort.value="name";hidden.checked=false;page=0;paint();});
  const output=box(p,"bs20-explore-results");
  let page=0;
  const size=40;
  function open(id){
    if(opts.onOpenWiki)opts.onOpenWiki(id);
    else renderWikiDetail(p,{...opts,wikiId:id,onBack:()=>renderWiki(p,{...opts,...browseState()}),onOpenWiki:open});
  }
  function browseState(){return {category:category.value,query:q.value,includeHidden:hidden.checked,parentId:parent.value,sort:sort.value};}
  function paint(){
    opts.onBrowseChange?.(browseState());
    clear(output);
    if(!category.value&&!q.value.trim()&&!parent.value&&!hidden.checked){
      const recent=Array.from(new Map((Array.isArray(opts.recentWikiIds)?opts.recentWikiIds:[]).map(id=>index.getWiki(id)).filter(w=>w&&!w.hidden).map(w=>[w.wikiId,w])).values()).slice(0,12);
      if(recent.length){heading(output,"최근 열람",3);const recentList=box(output,"bs20-explore-card");for(const w of recent)btn(recentList,w.title,()=>open(w.wikiId));}
      const grid=box(output,"bs20-explore-category-grid");
      for(const t of categories){
        const count=index.wikiList({types:t,limit:0}).total;
        btn(grid,t+(count?" · "+count:""),()=>{category.value=t;page=0;paint();});
      }
      return;
    }
    const res=index.wikiList({types:category.value&&category.value!=="*"?category.value:undefined,query:q.value,includeHidden:hidden.checked,parents:parent.value||undefined,sort:sort.value,offset:page*size,limit:size});
    muted(output,res.total+"개 문서");
    for(const e of res.results){
      const card=box(output,"bs20-explore-card"),r=row(card);btn(r,e.title,()=>open(e.wikiId),"bs20-explore-record-title");
      if(e.hidden)badge(r,"숨김");if(e.personal)badge(r,"개인 정리");
      for(const t of e.types)badge(r,t);
      if(e.aliases.length)muted(card,"별칭: "+e.aliases.join(", "));
      excerpt(card,e.summary??e.description,q.value);
    }
    if(!res.total)empty(output,"해당 분류의 문서가 없습니다.");
    resultPage(output,res.total,page,size,n=>{page=n;paint();});
  }
  for(const f of [category,q,hidden,parent,sort])f.addEventListener(f===q?"input":"change",()=>{page=0;paint();});
  paint();
}

function canonicalRef(node){
  const m=String(node??"").match(/^ref:(\d+):(\d+):(\d+):(\d+):(\d+)$/u);
  if(!m)return null;
  const [bookId,startChapter,startVerse,endChapter,endVerse]=m.slice(1).map(Number);
  return {bookId,startChapter,startVerse,endChapter,endVerse};
}
function nodeLabel(node,index,opts,data){
  const n=String(node??"");
  if(n.startsWith("ref:"))return refText(canonicalRef(n),opts);
  if(n.startsWith("wiki:"))return index.getWiki(n.slice(5))?.title??data?.title??n.slice(5);
  if(n.startsWith("doc:"))return index.getResult(n.slice(4))?.title??data?.title??n.slice(4);
  return data?.title||n.slice(n.indexOf(":")+1);
}
function openNode(node,index,opts,data){
  if(node.startsWith("ref:"))return opts.onOpenRef?.(canonicalRef(node));
  if(node.startsWith("wiki:"))return opts.onOpenWiki?.(node.slice(5));
  if(node.startsWith("doc:"))return opts.onOpenRecord?.(index.getResult(node.slice(4))??{docId:node.slice(4)});
  if(node.startsWith("block:"))return opts.onOpenRecord?.(index.getResult(data?.docId,node.slice(6))??{docId:data?.docId,blockId:node.slice(6)});
}
function svgEl(p,tag,attrs={},text){
  const doc=p.ownerDocument??document;
  const e=doc.createElementNS("http://www.w3.org/2000/svg",tag);
  for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));
  if(text!==undefined)e.textContent=String(text);
  p.appendChild(e);return e;
}
function graphPicture(p,center,items,index,opts,onSelect){
  const doc=p.ownerDocument??document;
  if(typeof doc.createElementNS!=="function"||!items.length)return;
  const cap=24,visible=items.slice(0,cap),width=640,height=420;
  const svg=svgEl(p,"svg",{viewBox:"0 0 640 420",width:"100%",role:"img","aria-label":"선택 관계의 그래프"});
  const centerPoint={x:width/2,y:height/2},positions=new Map([[center,centerPoint]]);
  const level1=visible.filter(x=>x.depth===1),higher=visible.filter(x=>x.depth!==1);
  for(const group of [level1,higher]){
    const radius=group===level1?100:180;
    group.forEach((n,i)=>{
      const angle=i/Math.max(1,group.length)*Math.PI*2-Math.PI/2;
      positions.set(n.node,{x:centerPoint.x+radius*Math.cos(angle)*1.4,y:centerPoint.y+radius*Math.sin(angle)});
    });
  }
  for(const n of visible){
    const to=positions.get(n.node),from=positions.get(n.viaNode)??centerPoint;
    svgEl(svg,"line",{x1:from.x,y1:from.y,x2:to.x,y2:to.y,stroke:"currentColor","stroke-opacity":n.depth===1?".5":".25","stroke-width":n.depth===1?1.5:1});
  }
  function point(node,data,centered){
    const pos=positions.get(node);
    const g=svgEl(svg,"g",{tabindex:"0",role:"button","aria-label":nodeLabel(node,index,opts,data)});
    svgEl(g,"circle",{cx:pos.x,cy:pos.y,r:centered?34:23,fill:centered?"var(--interactive-accent, #8266bd)":"var(--background-secondary, #aaa)",stroke:"currentColor","stroke-opacity":".5"});
    const label=nodeLabel(node,index,opts,data),short=label.length>11?label.slice(0,10)+"…":label;
    svgEl(g,"text",{x:pos.x,y:pos.y+4,"font-size":centered?12:10,"text-anchor":"middle",fill:centered?"var(--text-on-accent, white)":"currentColor"},short);
    if(!centered){
      g.addEventListener("click",()=>onSelect(node));
      g.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault?.();onSelect(node);}});
    }
  }
  point(center,null,true);
  for(const n of visible)point(n.node,n.data,false);
  if(items.length>cap)muted(p,"그래프는 "+cap+"개 노드를 표시합니다. 관계 목록에서 나머지를 확인할 수 있습니다.");
}
function relationEvidence(p,e,opts){
  if(!e)return;
  const r=row(p);
  badge(r,e.type??"관계");badge(r,e.source==="base"?"기본":e.source==="user"?"개인":e.source??"출처 미기재");
  if(e.reason)muted(p,"이유: "+textOf(e.reason));
  if(e.evidence)muted(p,"근거: "+textOf(e.evidence));
  const src=e.sourceDetails??e.sources;
  if(src)muted(p,"출처: "+(typeof src==="object"?JSON.stringify(src):textOf(src)));
  if(e.originalFrom||e.originalTo)muted(p,"이전 연결 ID: "+[e.originalFrom,e.originalTo].filter(Boolean).join(" → "));
  const refs=list(e.evidence).filter(x=>x&&typeof x==="object"&&x.bookId);
  renderRefs(p,refs,opts);
}
function renderGraph(p,opts={}){
  clear(p);heading(p,"관계 탐색");const index=opts.index;
  if(!index){empty(p,"관계 인덱스를 준비하고 있습니다.");return;}
  const entry=opts.node??opts.from??"";
  let center=index.resolveNode(entry);
  const from=input(p,"중심 대상","위키 이름 / ID 또는 성경 구절",center??"");
  const candidates=box(p);
  function resolve(raw,selectNode){
    clear(candidates);
    const id=index.resolveNode(raw);if(id){selectNode(id);return;}
    const sugg=index.suggest(raw,{limit:12});
    if(!sugg.length){empty(candidates,"대상을 찾지 못했습니다.");return;}
    muted(candidates,"연결 대상을 선택하세요.");
    for(const item of sugg)btn(candidates,item.title,()=>{clear(candidates);selectNode("wiki:"+item.wikiId);});
  }
  const first=row(p);
  btn(first,"중심 변경",()=>resolve(from.value,id=>{center=id;from.value=id;page=0;paint();}));
  const depth=select(first,"연결 깊이",[["1","직접 연결"],["2","2단계"],["3","3단계"]],"1");
  const source=select(first,"관계 출처",[["","전체"],["base","기본 데이터"],["user","개인 데이터"]],"");
  const relation=field(first,"관계 유형","select");
  const optionType=new Set(["",...(index.relationInfo?.types??[])]);
  const direction=select(first,"관계 방향",[["","양방향 모두"],["out","정방향"],["in","역방향"],["undirected","방향 없음"]],"");
  const targetKind=select(first,"대상 유형",[["","전체"],["ref","성경"],["wiki","위키"],["doc","문서"],["block","메모"]],"");
  let page=0;
  for(const t of optionType){const e=make(relation,"option",t||"전체");e.value=t;}
  relation.value="";
  const output=box(p),paths=box(p,"bs20-explore-card");
  const to=input(paths,"연결 경로 목적지","위키 이름 / ID 또는 성경 구절","");
  const pathResult=box(paths);
  btn(paths,"경로 찾기",()=>resolve(to.value,target=>{
    clear(pathResult);
    if(!center){empty(pathResult,"먼저 중심 대상을 선택하세요.");return;}
    const result=index.findPath(center,target,{maxDepth:Math.min(8,parseInt(depth.value,10)+3),maxVisited:1000,types:relation.value?[relation.value]:undefined,source:source.value||undefined,direction:direction.value||undefined});
    if(!result){empty(pathResult,"탐색 범위 안에 연결 경로가 없습니다.");return;}
    muted(pathResult,"등록된 연결 "+result.depth+"단계. 시간적·신학적 인과 관계를 자동 입증하는 것은 아닙니다.");
    for(let i=0;i<result.nodes.length;i++){
      const n=result.nodes[i],r=row(pathResult);
      btn(r,nodeLabel(n,index,opts),()=>{center=n;from.value=n;page=0;paint();});
      if(i<result.edges.length){const edge=result.edges[i];muted(pathResult,edge.directed?(edge.from===n?"↓ 정방향":"↓ 역방향"):"↕ 방향 없음");relationEvidence(pathResult,edge,opts);}
    }
  }));
  function selectCenter(n){center=n;from.value=n;page=0;paint();}
  function paint(){
    clear(output);
    if(!center){empty(output,"성경 구절 또는 위키를 선택하세요.");return;}
    const r=row(output);
    heading(r,nodeLabel(center,index,opts),3);
    btn(r,"원본 열기",()=>openNode(center,index,opts));
    const all=index.neighbors(center,{depth:Number(depth.value),limit:500,types:relation.value?[relation.value]:undefined,source:source.value||undefined,direction:direction.value||undefined});
    const items=targetKind.value?all.filter(n=>n.node.startsWith(targetKind.value+":")):all;
    graphPicture(output,center,items,index,opts,selectCenter);
    heading(output,"연결 목록 ("+items.length+"개)",3);
    if(all.length===500)muted(output,"탐색 한도 500개에 도달했습니다. 깊이나 중심 또는 관계 유형을 바꾸어 주세요.");
    if(!items.length){empty(output,"표시할 관계가 없습니다.");return;}
    for(const n of items.slice(page*30,page*30+30)){
      const card=box(output,"bs20-explore-card"),rr=row(card);
      btn(rr,nodeLabel(n.node,index,opts,n.data),()=>selectCenter(n.node));
      badge(rr,n.depth===1?"직접":"간접 "+n.depth+"단계");badge(rr,n.edge.directed?(n.reverse?"역방향":"정방향"):"방향 없음");
      const evidence=n.relations??[{edge:n.edge,reverse:n.reverse}];
      for(const e of evidence.slice(0,20))relationEvidence(card,e.edge,opts);
      if(evidence.length>20)muted(card,"관계 근거 "+evidence.length+"개 중 20개 표시");

      btn(card,"원본 열기",()=>openNode(n.node,index,opts,n.data));
    }
    resultPage(output,items.length,page,30,n=>{page=n;paint();});
  }
  for(const f of [depth,source,relation,direction,targetKind])f.addEventListener("change",()=>{page=0;paint();});
  paint();
}
function renderTimeline(p,opts={}){
  clear(p);heading(p,"성경 연대표");
  const items=list(opts.timeline).slice().sort((a,b)=>(a.order??0)-(b.order??0));
  if(!items.length){empty(p,"표시할 사건 자료가 없습니다.");return;}
  muted(p,"사건의 서술 순서를 표시합니다. 정확한 역사 연대가 불명확한 사건은 연도를 확정하지 않습니다.");
  const output=make(p,"ol",undefined,"bs20-explore-timeline");
  for(const item of items){
    const card=make(output,"li",undefined,"bs20-explore-card");
    btn(card,item.title,()=>opts.onOpenWiki?.(item.wikiId));
    if(item.dateStart!=null||item.dateEnd!=null)muted(card,[item.dateStart,item.dateEnd].filter(v=>v!=null).join(" ~ "));
    else muted(card,"연대 미확정 · "+(item.sequenceKind??"서사 순서"));
    if(item.certainty)muted(card,item.certainty);
    renderRefs(card,item.refs,opts);
    if(item.source)muted(card,"출처: "+textOf(item.source));
    if(item.wikiId&&opts.index){
      const linked=opts.index.neighbors("wiki:"+item.wikiId,{depth:1,limit:50}).filter(n=>n.node.startsWith("wiki:"));
      for(const category of ["인물","장소"]){const list=linked.filter(n=>opts.index.getWiki(n.node.slice(5))?.types?.includes(category));if(list.length){muted(card,"관련 "+category);for(const n of list)btn(card,n.data?.title||n.node,()=>opts.onOpenWiki?.(n.node.slice(5)));}}
      const records=opts.index.related("wiki:"+item.wikiId,{kinds:["research","sermon","question","chapterSummary","rangeSummary"],includeIndirect:true,limit:3});
      if(records.total){muted(card,"관련 개인 자료 "+records.total+"개");for(const r of records.results)recordCard(card,r,opts);}
    }
  }
}
module.exports={renderWiki,renderWikiDetail,renderSearch,renderGraph,renderTimeline,recordCard,refText};
