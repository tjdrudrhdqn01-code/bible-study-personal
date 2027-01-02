'use strict';

/*
 * Shared Bible Study 2.0 editor: browser DOM only, no Obsidian/Node dependency.
 * Persistence, navigation and actual vault reference validation are callbacks.
 * The local status is dirty, never falsely "saved"; parent sets save outcome.
 */
const M=require('./model');
const Scripture=require('./scripture');
const BLOCK_TYPES=['general','핵심 내용','원어 분석','역사적 배경','문맥 분석','해석 비교','신앙 적용','연구 질문','조사 내용','결론','참고 자료'];
const SOURCE_TYPES=['개인 기록','성경','말씀 필기','개인 연구','GPT','책','논문·문서','기타'];
const WIKI_TYPES=['주제·교리','인물','장소','사건','민족·집단','원어·용어','역사·문화','사물·상징','시대·연대','사용자 정의'];
const byIds=xs=>new Set(xs);
const localDate=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
const unique=(xs,key=x=>JSON.stringify(x))=>[...new Map(xs.map(x=>[key(x),x])).values()];
const asList=v=>Array.isArray(v)?v:[];

function el(p,tag,text,cls) {
  const x=p.ownerDocument.createElement(tag);
  if(text!==undefined&&text!==null)x.textContent=String(text);
  if(cls)x.className=cls;
  p.appendChild(x);return x;
}
function clear(p){if(typeof p.replaceChildren==='function')p.replaceChildren();else while(p.firstChild)p.removeChild(p.firstChild);}
function attr(p,k,v){if(typeof p.setAttribute==='function')p.setAttribute(k,String(v));}
function statusFor(value){
  if(value===true)return {status:'valid'};
  if(value===false)return {status:'invalid',reason:'구절 확인 실패'};
  return value&&typeof value.status==='string'?value:{status:'unverified',reason:'구절 확인 필요'};
}
function textLabel(x){if(typeof x==='string')return x;if(!x)return '';return String(x.title||x.name||x.raw||x.label||x.text||x.id||'');}

/**
 * @param {Element} container
 * @param {object} options
 * document, selectedBlock, onChange(document,detail), onClose(document),
 * onSave(document), countLookup(bookId,chapter), validateRef(ref),
 * lookupWiki(query), previewRef(ref), onNavigateRef(ref), onNavigateWiki(id),
 * onQuestion(block,document), onConnection(block,document,controller),
 * onSourceNavigate(source,document,block), onFilename(filename),
 * readOnly, diagnostics, raw, scripture
 * @returns portable controller
 */
function renderEditor(container,options={}) {
  clear(container);
  const root=el(container,'section',null,'bs20-editor');
  const S=options.scripture||Scripture;
  const initial=options.document;
  let doc=initial?M.clone(initial):null;
  let readOnly=!!options.readOnly, destroyed=false;
  let selected=options.selectedBlock&&Array.isArray(doc?.blocks)&&M.getBlock(doc,options.selectedBlock)?options.selectedBlock:doc?.blocks?.[0]?.id||null;
  let epoch=0, selectionEpoch=0, changeToken=0, pendingStatus='편집 대기', error='', multi=false;
  const history=[],future=[],selection=new Set(),openDetails=new Set(),rowMap=new Map(),activeCompositions=new Set(),docInputs=new Map(),mentionTimers=new Map();
  let lastHistory=null;
  let rowsContainer,toolsContainer,metaContainer,statusEl,errorEl,filenameInput,controller;
  if(selected)selection.add(selected);
  const HMAX=60;
  function showStatus(s,kind){pendingStatus=String(s||'');if(statusEl){statusEl.textContent=pendingStatus;attr(statusEl,'aria-live','polite');attr(statusEl,'data-status',kind||'');}}
  function fail(err){error=String(err?.message||err||'오류');if(errorEl)errorEl.textContent=error;}
  function clearError(){error='';if(errorEl)errorEl.textContent='';}
  function invoke(fn,...args){if(typeof fn!=='function')return;try{return Promise.resolve(fn(...args)).catch(fail);}catch(e){fail(e);}}
  function button(p,title,fn,opts={}){
    const b=el(p,'button',title,opts.cls||'bs20-editor-button');b.type='button';
    if(opts.label)attr(b,'aria-label',opts.label);
    if(opts.disabled)b.disabled=true;
    b.addEventListener('click',e=>{if(b.disabled||destroyed)return;e?.preventDefault?.();try{const result=fn(e);if(result&&typeof result.catch==='function')result.catch(fail);}catch(err){fail(err);}});
    return b;
  }
  function field(p,label,value,{tag='input',type='text',placeholder='',rows=3,disabled=readOnly}={}){
    const l=el(p,'label',label,'bs20-editor-label'),input=el(l,tag,null,'bs20-editor-input');
    if(tag==='input')input.type=type;else if(tag==='textarea')input.rows=rows;
    input.value=String(value??'');input.placeholder=placeholder;
    attr(input,'aria-label',label);input.disabled=disabled;return input;
  }
  function dropdown(p,label,values,value,handler){
    const l=el(p,'label',label,'bs20-editor-label'),sel=el(l,'select',null,'bs20-editor-input');attr(sel,'aria-label',label);
    for(const v of unique(values.map(x=>typeof x==='string'?{value:x,label:x}:x),x=>x.value)){const o=el(sel,'option',v.label);o.value=v.value;}
    sel.value=String(value??'');sel.disabled=readOnly;
    sel.addEventListener('change',()=>{if(!readOnly)try{handler(sel.value);}catch(e){fail(e);}});
    return sel;
  }
  function notify(detail) {
    if(destroyed)return;
    showStatus('미저장 변경','dirty');clearError();
    const token=++changeToken;
    invoke(options.onChange,doc,{...detail,token,selectedBlock:selected});
  }
  function pushHistory(before,key,force=false){
    const now=Date.now();
    if(force||!lastHistory||lastHistory.key!==key||now-lastHistory.at>700){
      history.push({doc:before,selected});if(history.length>HMAX)history.shift();
    }
    lastHistory=key&&!force?{key,at:now}:null;future.length=0;
  }
  function apply(next,detail={},render=false,key=null,force=false){
    if(destroyed||readOnly||!doc)return false;
    const fast=detail.kind==='input'||detail.kind==='documentInput';
    if(!fast)M.assertDocument(next);
    if(next===doc||(!fast&&M.equal(doc,next)))return false;
    pushHistory(doc,key,force);doc=next;
    if(selected&&!M.getBlock(doc,selected)){selected=doc.blocks[0]?.id||null;selection.clear();if(selected)selection.add(selected);}
    for(const id of [...selection])if(!M.getBlock(doc,id))selection.delete(id);
    notify(detail);
    if(render)renderBlocks();else if(fast)updateToolbarState();else updateSelection();
    return true;
  }
  function fastPatchBlock(id,patch) {
    const pos=doc.blocks.findIndex(b=>b.id===id);if(pos<0)return doc;
    const old=doc.blocks[pos];if(Object.keys(patch).every(k=>old[k]===patch[k]))return doc;
    const blocks=doc.blocks.slice();blocks[pos]={...old,...patch};return {...doc,blocks};
  }
  function patchDocTitle(value){
    if(value===doc.title)return;
    apply({...doc,title:value},{kind:'documentInput',field:'title'},false,'doc:title');
  }
  function patchMetadata(patch,coalesce=true){
    if(Object.keys(patch).every(k=>M.equal(doc.metadata[k],patch[k])))return;
    const next={...doc,metadata:{...doc.metadata,...patch}};
    apply(next,{kind:coalesce?'documentInput':'metadata',fields:Object.keys(patch)},false,coalesce?'doc:'+Object.keys(patch).join(','):null,!coalesce);
  }
  function selectBlock(id,focus=false,preserve=false) {
    if(!doc||!M.getBlock(doc,id))return false;
    if(selected!==id||(!preserve&&(selection.size!==1||!selection.has(id))))selectionEpoch++;
    selected=id;
    if(!preserve){selection.clear();selection.add(id);}
    updateSelection();refreshMentions(id);
    if(focus)rowMap.get(id)?.body?.focus?.();
    return true;
  }
  function updateSelection(){
    for(const [id,r] of rowMap){
      r.row.className='bs20-editor-block'+(id===selected?' bs20-editor-selected':'')+(selection.has(id)&&multi?' bs20-editor-multi-selected':'');
      attr(r.row,'data-block-id',id);
      attr(r.row,'aria-current',id===selected?'true':'false');
      if(r.checkbox){r.checkbox.checked=selection.has(id);r.checkbox.disabled=readOnly||!multi;}
    }
    updateToolbarState();
  }
  function updateToolbarState(){
    const has=!!selected&&!!doc&&!!M.getBlock(doc,selected);
    for(const [k,b] of Object.entries(toolButtons)){
      if(k==='undo')b.disabled=readOnly||!history.length;
      else if(k==='redo')b.disabled=readOnly||!future.length;
      else if(k==='merge')b.disabled=readOnly||selection.size<2;
      else if(k==='add'||k==='multi')b.disabled=readOnly;
      else b.disabled=readOnly||!has;
    }
    if(selectionLabel)selectionLabel.textContent=multi?'선택 '+selection.size+'개':'';
  }
  function focusAt(id,pos){selectBlock(id,true);const ta=rowMap.get(id)?.body;if(ta&&Number.isInteger(pos))try{ta.setSelectionRange(pos,pos);}catch{}}
  function selectedBlock(){return doc&&selected?M.getBlock(doc,selected):null;}
  function siblingList(parentId){return doc.blocks.filter(b=>b.parentId===parentId);}
  function applyStructure(next,detail,focusId=selected,pos){
    if(activeCompositions.size){fail('입력을 마친 뒤 구조를 변경하세요.');return false;}
    if(!next||!apply(next,detail,false,null,true))return false;
    if(focusId&&M.getBlock(doc,focusId)){selected=focusId;selection.clear();selection.add(focusId);}
    renderBlocks();if(focusId&&rowMap.has(focusId))focusAt(focusId,pos);
    return true;
  }
  function add(child=false) {
    if(readOnly)return;
    flushInputs();
    const current=selectedBlock(), b=M.createBlock('',{parentId:child&&current?current.id:current?.parentId??null});
    const siblings=siblingList(b.parentId);
    const index=!child&&current?siblings.findIndex(x=>x.id===current.id)+1:siblings.length;
    applyStructure(M.addBlock(doc,b,b.parentId,index),{kind:'add',blockId:b.id},b.id,0);
  }
  function moveStep(direction){
    const b=selectedBlock();if(!b)return;
    const siblings=siblingList(b.parentId),i=siblings.findIndex(x=>x.id===b.id),j=i+direction;
    if(j<0||j>=siblings.length)return;
    applyStructure(M.moveBlock(doc,b.id,b.parentId,j),{kind:'move',blockId:b.id});
  }
  function indent(){
    const b=selectedBlock();if(!b)return;
    const siblings=siblingList(b.parentId),i=siblings.findIndex(x=>x.id===b.id);
    if(i<=0){fail('이전 형제 블록이 필요합니다.');return;}
    applyStructure(M.moveBlock(doc,b.id,siblings[i-1].id),{kind:'indent',blockId:b.id});
  }
  function outdent(){
    const b=selectedBlock();if(!b||b.parentId===null)return;
    const p=M.getBlock(doc,b.parentId),siblings=siblingList(p.parentId),i=siblings.findIndex(x=>x.id===p.id);
    applyStructure(M.moveBlock(doc,b.id,p.parentId,i+1),{kind:'outdent',blockId:b.id});
  }
  function split(){
    const b=selectedBlock(),ta=b&&rowMap.get(b.id)?.body;
    if(!b||!ta){fail('분리할 블록을 선택하세요.');return;}
    flushInputs();
    const current=M.getBlock(doc,b.id),at=Number(ta.selectionStart);
    if(!Number.isInteger(at)||at<=0||at>=current.text.length){fail('본문 중간의 분리 위치에 커서를 놓으세요.');return;}
    const id=M.makeId('bs');
    applyStructure(M.splitBlock(doc,b.id,at,{id}),{kind:'split',blockId:b.id,newBlockId:id},id,0);
  }
  async function confirmedDelete(){
    if(readOnly||!selected)return;
    const b=selectedBlock();if(!b)return;
    const token=epoch,id=b.id;
    const children=doc.blocks.filter(x=>x.parentId===id);
    const old=doc;
    const ok=typeof options.confirmDelete==='function'?await options.confirmDelete(b,{hasChildren:children.length>0,document:doc}):null;
    if(token!==epoch||destroyed||doc!==old)return;
    if(ok===true){deleteNow(id,false);return;}
    if(ok===false)return;
    // Portable inline confirmation. No browser-native alert dialogs.
    clear(deletePanel);el(deletePanel,'p',children.length?'선택 블록과 하위 항목 삭제 또는 하위 항목 보존 중 선택하세요. 연구 연결에 영향을 줄 수 있습니다.':'선택 블록을 삭제할까요? 연결된 자료에서 더 이상 보이지 않을 수 있습니다.');
    button(deletePanel,'취소',()=>clear(deletePanel));
    button(deletePanel,'삭제 확인',()=>deleteNow(id,false));
    if(children.length)button(deletePanel,'블록만 삭제 (하위 보존)',()=>deleteNow(id,true));
  }
  function deleteNow(id,reparentChildren){
    if(!M.getBlock(doc,id))return;
    if(deletePanel)clear(deletePanel);
    const i=doc.blocks.findIndex(x=>x.id===id),next=M.deleteBlock(doc,id,{reparentChildren});
    const focus=next.blocks[Math.min(i,next.blocks.length-1)]?.id||null;
    applyStructure(next,{kind:'delete',blockId:id,reparentChildren},focus);
  }
  function merge(){
    if(selection.size<2)return;
    const ids=doc.blocks.filter(b=>selection.has(b.id)).map(b=>b.id),target=ids.includes(selected)?selected:ids[0];
    clear(deletePanel);el(deletePanel,'p','선택한 '+ids.length+'개 블록을 하나로 합칩니다. 구절·출처는 보존되며 기존 ID는 통합 블록으로 연결됩니다.');
    button(deletePanel,'취소',()=>clear(deletePanel));
    button(deletePanel,'병합 확인',()=>{clear(deletePanel);applyStructure(M.mergeBlocks(doc,ids,{targetId:target}),{kind:'merge',blockIds:ids,targetId:target},target);multi=false;updateSelection();});
  }
  function undo(){
    if(readOnly||!history.length)return false;
    flushInputs();if(!history.length)return false;
    const prev=history.pop();future.push({doc,selected});doc=prev.doc;selected=prev.selected;selection.clear();if(selected)selection.add(selected);lastHistory=null;
    notify({kind:'undo'});renderMetadata();renderBlocks();return true;
  }
  function redo(){
    if(readOnly||!future.length)return false;
    const nxt=future.pop();history.push({doc,selected});doc=nxt.doc;selected=nxt.selected;selection.clear();if(selected)selection.add(selected);lastHistory=null;
    notify({kind:'redo'});renderMetadata();renderBlocks();return true;
  }
  function validAuto(header){
    return !!header&&header.ok&&Array.isArray(header.refs)&&header.refs.length&&header.entries.every(e=>e.status==='valid');
  }
  function refreshMentions(id,delay=200){
    if(mentionTimers.has(id))clearTimeout(mentionTimers.get(id));
    const g=epoch;
    mentionTimers.set(id,setTimeout(()=>{
      mentionTimers.delete(id);
      if(destroyed||epoch!==g)return;
      const block=M.getBlock(doc,id),output=rowMap.get(id)?.mentions;
      if(!block||!output)return;
      try {
        const matches=S.findMentions?.(block.text,{countLookup:options.countLookup})||[];
        const candidates=matches.flatMap(m=>asList(m.entries));
        const invalid=candidates.filter(c=>c.status==='invalid').length;
        const pending=candidates.filter(c=>c.status==='unverified').length;
        const valid=candidates.filter(c=>c.status==='valid').length;
        const displayed=new Set(block.refs.map(r=>S.refKey?.(r)||JSON.stringify(r)));
        const additional=candidates.filter(c=>c.status==='valid'&&!displayed.has(S.refKey?.(c.ref)||JSON.stringify(c.ref))).length;
        output.textContent=candidates.length?('구절 인식 '+valid+'개'+(pending?' · 검토 '+pending+'개':'')+(invalid?' · 오류 '+invalid+'개':'')+(additional?' · 연결에서 직접 추가 가능':'')):'';
        output.className=invalid||pending?'bs20-editor-warning':'bs20-editor-muted';
      }catch{output.textContent='';}
    },delay));
  }
  function applyHeader(docWithRaw,id,value,begin,candidate){
    if(!validAuto(candidate))return false;
    const current=M.getBlock(docWithRaw,id);
    const refs=unique(candidate.refs,r=>S.refKey?.(r)||JSON.stringify(r));
    if(begin===0){
      const d=M.updateBlock(docWithRaw,id,{refs:unique([...current.refs,...refs],r=>S.refKey?.(r)||JSON.stringify(r))});
      return applyStructure(d,{kind:'header',blockId:id,raw:value.slice(0,-1)},id,value.length);
    }
    // A new header is a new memo, not a copy of the previous memo's metadata.
    const next=M.createBlock(value.slice(begin),{parentId:current.parentId,refs});
    let d=M.updateBlock(docWithRaw,id,{text:value.slice(0,begin)});
    const siblings=d.blocks.filter(b=>b.parentId===current.parentId);
    d=M.addBlock(d,next,current.parentId,siblings.findIndex(b=>b.id===id)+1);
    return applyStructure(d,{kind:'headerSplit',blockId:id,newBlockId:next.id,raw:value.slice(begin,-1)},next.id,value.length-begin);
  }
  function validateHeaderAsync(id,value,begin,candidate){
    if(!options.validateRef||!candidate?.ok||candidate.entries.some(e=>e.status==='invalid')||!candidate.entries.some(e=>e.status==='unverified'))return;
    const snap=doc,g=epoch,sg=selectionEpoch,row=rowMap.get(id),area=row?.body,interaction=row?.interaction||0;
    if(!area||selected!==id)return;
    const active=()=>!destroyed&&!readOnly&&doc===snap&&epoch===g&&selectionEpoch===sg&&selected===id&&
      rowMap.get(id)===row&&(row.interaction||0)===interaction&&area.value===value&&area.selectionStart===value.length&&area.selectionEnd===value.length&&
      (!area.ownerDocument.activeElement||area.ownerDocument.activeElement===area)&&!activeCompositions.size;
    if(row.mentions)row.mentions.textContent='구절 확인 중… 원문은 이미 보존됨';
    Promise.all(candidate.entries.map(async e=>{
      if(e.status==='valid')return e;
      try{return {...e,...statusFor(await options.validateRef(e.ref))};}
      catch(err){return {...e,status:'unverified',reason:String(err?.message||'확인 실패')};}
    })).then(entries=>{
      if(!active()){
        if(!destroyed&&epoch===g&&rowMap.get(id)===row&&row.mentions)row.mentions.textContent='입력 계속됨 · 자동 구조화 생략 (구절 연결에서 수동 확인)';
        return;
      }
      const verified={...candidate,entries,ok:entries.every(e=>e.status==='valid'),refs:entries.map(e=>e.ref)};
      if(validAuto(verified))applyHeader(doc,id,value,begin,verified);
      else if(row.mentions)row.mentions.textContent='구절 확인 필요 · 원문 유지 (구절 연결에서 수정 가능)';
    }).catch(()=>{if(active()&&row.mentions)row.mentions.textContent='구절 확인 실패 · 원문 유지';});
  }
  function updateText(id,value,{enter=false,atEnd=false,auto=true}={}){
    if(readOnly||!M.getBlock(doc,id))return;
    const current=M.getBlock(doc,id);if(current.text===value)return;
    const d=fastPatchBlock(id,{text:value});
    if(doc.kind==='sermon'&&options.autoHeaders!==false&&auto&&enter&&atEnd&&value.endsWith('\n')){
      const end=value.length-1,begin=value.lastIndexOf('\n',end-1)+1,line=value.slice(begin,end).replace(/\r$/,'');
      const candidate=S.detectHeader?.(line,{countLookup:options.countLookup});
      if(validAuto(candidate)){applyHeader(d,id,value,begin,candidate);return;}
      // Commit text first. Reference I/O never blocks input or the raw save.
      apply(d,{kind:'input',blockId:id,field:'text'},false,id+':text');
      refreshMentions(id);
      if(candidate?.ok)validateHeaderAsync(id,value,begin,candidate);
      return;
    }
    apply(d,{kind:'input',blockId:id,field:'text'},false,id+':text');refreshMentions(id);
  }
  function bindComposed(input,key,commit){
    if(key.startsWith('doc:'))docInputs.set(key,{input,commit});
    let composing=false;
    input.addEventListener('compositionstart',()=>{composing=true;activeCompositions.add(key);});
    input.addEventListener('compositionend',()=>{composing=false;activeCompositions.delete(key);if(!readOnly)commit(input.value,{auto:false});});
    input.addEventListener('input',e=>{if(readOnly||composing||e?.isComposing)return;commit(input.value,{enter:e?.inputType==='insertLineBreak'||e?.inputType==='insertParagraph',atEnd:input.selectionStart===input.value.length});});
    input.addEventListener('blur',()=>{if(readOnly)return;if(composing){composing=false;activeCompositions.delete(key);commit(input.value,{auto:false});}});
  }
  function flushInputs() {
    if(!doc||readOnly)return;
    for(const key of activeCompositions)if(docInputs.has(key)){const d=docInputs.get(key);d.commit(d.input.value,{auto:false});}
    for(const [id,r] of rowMap){
      if(M.getBlock(doc,id)&&r.body?.value!==M.getBlock(doc,id).text)updateText(id,r.body.value,{auto:false});
      if(M.getBlock(doc,id)&&r.title?.value!==M.getBlock(doc,id).title)apply(fastPatchBlock(id,{title:r.title.value}),{kind:'input',blockId:id,field:'title'},false,id+':title');
    }
    activeCompositions.clear();
  }
  function referenceTools(parent,id) {
    const holder=el(parent,'div',null,'bs20-editor-reference-tools');
    const current=M.getBlock(doc,id);
    let refEpoch=0,previewEpoch=0,activePreview=null;
    const show=el(holder,'div',null,'bs20-editor-ref-list');
    const preview=el(holder,'div',null,'bs20-editor-ref-preview');
    const expandPreview=async r=>{
      if(!options.previewRef)return;
      const key=S.refKey?.(r)||JSON.stringify(r),t=++previewEpoch,g=epoch;
      if(activePreview===key){activePreview=null;preview.textContent='';return;}
      activePreview=key;preview.textContent='본문 확인 중…';
      try{
        const x=await options.previewRef(r);if(t!==previewEpoch||g!==epoch||destroyed)return;
        preview.textContent=typeof x==='string'?x:(x?.text||'본문 없음');
      }catch(err){if(t===previewEpoch&&g===epoch&&!destroyed)preview.textContent=String(err?.message||'본문 확인 실패');}
    };
    for(const r of current.refs){
      const item=el(show,'div',null,'bs20-editor-chip-row');
      const text=S.label?.(r,true)||textLabel(r)||JSON.stringify(r);
      button(item,text,()=>expandPreview(r));
      if(options.onNavigateRef)button(item,'이동',()=>invoke(options.onNavigateRef,r),{label:text+' 본문 이동'});
      button(item,'연결 해제',()=>{const old=M.getBlock(doc,id);if(old)applyStructure(M.updateBlock(doc,id,{refs:old.refs.filter(x=>!M.equal(x,r))}),{kind:'referenceRemove',blockId:id},id);},{disabled:readOnly,label:text+' 연결 해제'});
    }
    for(const pending of asList(current.pendingRefs)){
      const item=el(show,'div',null,'bs20-editor-warning');el(item,'span','검토 필요: '+(pending.raw||textLabel(pending.ref)||'구절')+' · '+(pending.reason||'미확인'));
      button(item,'삭제',()=>{const b=M.getBlock(doc,id);if(b)applyStructure(M.updateBlock(doc,id,{pendingRefs:asList(b.pendingRefs).filter(x=>!M.equal(x,pending))}),{kind:'pendingReferenceRemove',blockId:id},id);},{disabled:readOnly});
    }
    const input=field(holder,'구절 추가','',{placeholder:'예: 창1:1, 요1:1-3'});
    const results=el(holder,'div',null,'bs20-editor-reference-results');
    input.addEventListener('input',()=>{refEpoch++;clear(results);});
    button(holder,'구절 확인',async()=>{
      const t=++refEpoch,g=epoch,raw=input.value;clear(results);el(results,'p','확인 중…');
      const parsed=S.parseList(raw,{countLookup:options.countLookup,allowBare:true});
      const entries=await Promise.all(asList(parsed.entries).map(async e=>{
        if(e.status==='invalid'||!options.validateRef)return e;
        try{return {...e,...statusFor(await options.validateRef(e.ref))};}catch(err){return {...e,status:'unverified',reason:String(err?.message||'유효성 확인 실패')};}
      }));
      if(t!==refEpoch||g!==epoch||destroyed||input.value!==raw)return;
      clear(results);
      for(const err of asList(parsed.errors).filter(e=>!entries.some(x=>x.raw===e.raw&&x.status==='invalid')))el(results,'p',(err.raw||'구절')+': '+err.reason,'bs20-editor-warning');
      const connect=entries.filter(e=>e.status==='valid');
      const pending=[
        ...entries.filter(e=>e.status!=='valid').map(e=>({raw:e.raw,ref:e.ref,status:e.status,reason:e.reason||'미확인'})),
        ...asList(parsed.errors).filter(e=>!entries.some(x=>x.raw===e.raw)).map(e=>({raw:e.raw||raw,status:'invalid',reason:e.reason||'확인 필요'}))
      ];
      for(const entry of entries){
        const row=el(results,'div',null,'bs20-editor-chip-row');
        const lbl=S.label?.(entry.ref,true)||entry.raw;
        el(row,'span',lbl+' · '+(entry.status==='valid'?'유효':entry.status==='invalid'?'잘못된 참조':'검토 필요')+(entry.reason?' · '+entry.reason:''));
        if(entry.status==='unverified')button(row,'검토 보관',()=>{
          if(t!==refEpoch||g!==epoch||destroyed)return;
          const old=M.getBlock(doc,id);if(!old)return;
          applyStructure(M.updateBlock(doc,id,{pendingRefs:unique([...asList(old.pendingRefs),{raw:entry.raw,ref:entry.ref,reason:entry.reason||'미확인'}])}),{kind:'pendingReference',blockId:id},id);
        });
      }
      if(connect.length)button(results,'유효 구절 '+connect.length+'개 연결',()=>{
        if(t!==refEpoch||g!==epoch||destroyed)return;
        const old=M.getBlock(doc,id);if(!old)return;
        applyStructure(M.updateBlock(doc,id,{refs:unique([...old.refs,...connect.map(e=>e.ref)],r=>S.refKey?.(r)||JSON.stringify(r)),pendingRefs:unique([...asList(old.pendingRefs).filter(x=>!connect.some(e=>M.equal(e.ref,x.ref))),...pending])}),{kind:'referenceAdd',blockId:id},id);
      });
      if(pending.length)button(results,'검토 항목 '+pending.length+'개 보관',()=>{
        if(t!==refEpoch||g!==epoch||destroyed)return;
        const old=M.getBlock(doc,id);if(old)applyStructure(M.updateBlock(doc,id,{pendingRefs:unique([...asList(old.pendingRefs),...pending])}),{kind:'pendingReference',blockId:id},id);
      });
      if(!connect.length&&!entries.length&&!asList(parsed.errors).length)el(results,'p','연결 가능한 구절이 없습니다.');
    },{disabled:readOnly});
    return expandPreview;
  }
  function wikiTools(parent,id) {
    const holder=el(parent,'div',null,'bs20-editor-wiki-tools'),b=M.getBlock(doc,id);let token=0;
    const labels=new Map(asList(b.wikiRefs).map(x=>[x.id,x.title||x.name||x.id]));
    for(const wid of asList(b.wikiIds)){
      const row=el(holder,'div',null,'bs20-editor-chip-row');const label=labels.get(wid)||String(wid);
      if(options.onNavigateWiki)button(row,label,()=>invoke(options.onNavigateWiki,wid));else el(row,'span',label);
      button(row,'연결 해제',()=>{const old=M.getBlock(doc,id);if(old)applyStructure(M.updateBlock(doc,id,{wikiIds:old.wikiIds.filter(x=>x!==wid),wikiRefs:asList(old.wikiRefs).filter(x=>x.id!==wid)}),{kind:'wikiRemove',blockId:id},id);},{disabled:readOnly,label:label+' 위키 연결 해제'});
    }
    if(options.lookupWiki){
      const input=field(holder,'위키 연결 검색','',{placeholder:'이름·별칭'});
      const results=el(holder,'div',null,'bs20-editor-wiki-results');
      input.addEventListener('input',()=>{token++;clear(results);});
      button(holder,'위키 검색',async()=>{
        const t=++token,g=epoch,q=input.value.trim();clear(results);
        if(!q){el(results,'p','검색어를 입력하세요.');return;}
        el(results,'p','검색 중…');const rows=await options.lookupWiki(q);
        if(t!==token||g!==epoch||destroyed||input.value.trim()!==q)return;
        clear(results);
        for(const x of asList(rows).slice(0,30))if(x&&typeof x.id==='string'&&x.id){
          const title=String(x.title||x.name||x.id),r=el(results,'div',null,'bs20-editor-chip-row');
          el(r,'span',title+(asList(x.types).length?' · '+x.types.join(', '):''));
          button(r,'연결',()=>{
            if(t!==token||g!==epoch||destroyed)return;
            const old=M.getBlock(doc,id);if(!old)return;
            applyStructure(M.updateBlock(doc,id,{wikiIds:unique([...old.wikiIds,x.id],v=>v),wikiRefs:unique([...asList(old.wikiRefs),{id:x.id,title,types:asList(x.types).map(String)}],v=>v.id)}),{kind:'wikiAdd',blockId:id},id);
          });
        }
        if(!asList(rows).length)el(results,'p','검색 결과가 없습니다.');
      },{disabled:readOnly});
    }
  }
  function sourceTools(parent,id){
    const holder=el(parent,'div',null,'bs20-editor-source-tools'),b=M.getBlock(doc,id);
    for(let i=0;i<b.sources.length;i++){
      const s=b.sources[i],row=el(holder,'div',null,'bs20-editor-chip-row');
      el(row,'span',textLabel(s)||String(s.kind||'출처'));
      if(options.onSourceNavigate)button(row,'원본',()=>invoke(options.onSourceNavigate,s,doc,M.getBlock(doc,id)));
      button(row,'삭제',()=>{const old=M.getBlock(doc,id);if(old)applyStructure(M.updateBlock(doc,id,{sources:old.sources.filter((_,j)=>j!==i)}),{kind:'sourceRemove',blockId:id},id);},{disabled:readOnly});
    }
    const kind=dropdown(holder,'출처 유형',SOURCE_TYPES,'개인 기록',()=>{});
    const title=field(holder,'출처 이름','',{placeholder:'책, 필기, GPT 등'});
    const note=field(holder,'출처 근거 (선택)','',{placeholder:'페이지, 링크, 설명 등'});
    button(holder,'출처 추가',()=>{
      if(!title.value.trim())return;
      const old=M.getBlock(doc,id);if(!old)return;
      applyStructure(M.updateBlock(doc,id,{sources:[...old.sources,{kind:kind.value,title:title.value.trim(),note:note.value}]}),{kind:'sourceAdd',blockId:id},id);
    },{disabled:readOnly});
  }
  function renderBlocks() {
    epoch++;for(const timer of mentionTimers.values())clearTimeout(timer);mentionTimers.clear();rowMap.clear();activeCompositions.clear();clear(rowsContainer);
    if(!doc||!Array.isArray(doc.blocks))return;
    if(!doc.blocks.length){
      el(rowsContainer,'p','아직 작성한 블록이 없습니다.','bs20-editor-muted');
      button(rowsContainer,'첫 블록 추가',()=>add(false),{disabled:readOnly});
      updateSelection();return;
    }
    const levels=new Map();
    for(const block of doc.blocks){
      const depth=block.parentId===null?0:(levels.get(block.parentId)||0)+1;levels.set(block.id,depth);
      const id=block.id,row=el(rowsContainer,'article',null,'bs20-editor-block');
      attr(row,'data-depth',Math.min(depth,6));if(row.style)row.style.marginInlineStart=Math.min(depth,6)*10+'px';
      const top=el(row,'div',null,'bs20-editor-block-header');
      const checkbox=el(top,'input',null,'bs20-editor-select');checkbox.type='checkbox';attr(checkbox,'aria-label','블록 선택');checkbox.checked=selection.has(id);
      checkbox.addEventListener('change',()=>{if(!multi||readOnly)return;selectionEpoch++;if(checkbox.checked){selection.add(id);selected=id;}else selection.delete(id);updateSelection();});
      button(top,depth?'하위 블록 '+depth:'블록 선택',()=>selectBlock(id,false,multi),{label:'블록 선택 '+(block.title||'제목 없음')});
      const title=field(row,'블록 제목 (선택)',block.title,{placeholder:'제목 없이 작성 가능'});
      const body=field(row,'내용',block.text,{tag:'textarea',rows:Math.min(10,Math.max(3,block.text.split('\n').length+1)),placeholder:'자유롭게 기록…'});
      const mentions=el(row,'p','','bs20-editor-muted'),record={row,body,title,checkbox,mentions,interaction:0,caret:[body.selectionStart,body.selectionEnd]};
      rowMap.set(id,record);if(id===selected)refreshMentions(id);
      const watchCaret=()=>{const next=[body.selectionStart,body.selectionEnd];if(next[0]!==record.caret[0]||next[1]!==record.caret[1]){record.caret=next;record.interaction++;}};
      for(const event of ['input','keyup','click','select'])body.addEventListener(event,watchCaret);
      for(const event of ['compositionstart','blur','focus'])body.addEventListener(event,()=>{record.interaction++;watchCaret();});
      title.addEventListener('focus',()=>selectBlock(id,false,multi));body.addEventListener('focus',()=>selectBlock(id,false,multi));
      bindComposed(title,id+':title',v=>apply(fastPatchBlock(id,{title:v}),{kind:'input',blockId:id,field:'title'},false,id+':title'));
      bindComposed(body,id+':body',(v,e)=>updateText(id,v,e));
      const details=el(row,'details',null,'bs20-editor-details');
      el(details,'summary','연결·출처·유형');
      details.open=openDetails.has(id);
      details.addEventListener('toggle',()=>details.open?openDetails.add(id):openDetails.delete(id));
      dropdown(details,'블록 유형',unique([...BLOCK_TYPES,block.type||'general']).map(x=>({value:x,label:x==='general'?'일반':x})),block.type,v=>apply(M.updateBlock(doc,id,{type:v}),{kind:'type',blockId:id}));
      const custom=field(details,'사용자 유형','',{placeholder:'직접 만들거나 입력'});
      button(details,'유형 적용',()=>{if(custom.value.trim())applyStructure(M.updateBlock(doc,id,{type:custom.value.trim()}),{kind:'type',blockId:id},id);},{disabled:readOnly});
      const expandPreview=referenceTools(details,id);wikiTools(details,id);sourceTools(details,id);
      const tags=field(details,'태그 (쉼표 구분)',block.tags.join(', '));
      button(details,'태그 적용',()=>apply(M.updateBlock(doc,id,{tags:unique(tags.value.split(',').map(x=>x.trim()).filter(Boolean),v=>v)}),{kind:'tags',blockId:id}),{disabled:readOnly});
      const acts=el(details,'div',null,'bs20-editor-actions');
      if(options.onQuestion)button(acts,'질문 등록',()=>invoke(options.onQuestion,M.getBlock(doc,id),doc),{disabled:readOnly});
      if(options.onConnection)button(acts,'자료 연결',()=>invoke(options.onConnection,M.getBlock(doc,id),doc,controller),{disabled:readOnly});
      // Direct Scripture and Wiki access is visible even with details collapsed.
      if(block.refs.length||block.wikiIds.length){
        const compact=el(row,'div',null,'bs20-editor-compact-links');
        for(const r of block.refs)button(compact,S.label?.(r,true)||'구절',()=>{details.open=true;openDetails.add(id);const found=rowMap.get(id);if(found)found.row.scrollIntoView?.({block:'nearest'});return expandPreview(r);});
        const labels=new Map(asList(block.wikiRefs).map(x=>[x.id,x.title]));
        if(options.onNavigateWiki)for(const wid of block.wikiIds)button(compact,labels.get(wid)||String(wid),()=>invoke(options.onNavigateWiki,wid));
      }
    }
    updateSelection();
  }
  function renderMetadata(){
    if(!metaContainer||!doc)return;clear(metaContainer);docInputs.clear();
    const title=field(metaContainer,doc.kind==='sermon'?'실제 말씀 제목':'문서 제목',doc.title,{placeholder:'제목 없음'});
    bindComposed(title,'doc:title',patchDocTitle);
    if(typeof options.onFilename==='function'){
      filenameInput=field(metaContainer,'저장 파일명 (선택)',options.filename||'',{placeholder:'자동 파일명'});
      filenameInput.addEventListener('change',()=>{if(!readOnly)invoke(options.onFilename,filenameInput.value);});
    }
    if(doc.kind==='sermon'){
      const date=field(metaContainer,'집회 날짜',doc.metadata.date||localDate(),{type:'date'});
      date.addEventListener('change',()=>patchMetadata({date:date.value},false));
      const eventType=field(metaContainer,'집회 유형',doc.metadata.eventType||'',{placeholder:'주일말씀, 수요말씀 등'});
      bindComposed(eventType,'doc:eventType',v=>patchMetadata({eventType:v}));
      const speaker=field(metaContainer,'설교자 (선택)',doc.metadata.speaker||'');bindComposed(speaker,'doc:speaker',v=>patchMetadata({speaker:v}));
    } else if(doc.kind==='question') {
      dropdown(metaContainer,'질문 상태',['미해결','해결','보류'],doc.metadata.status||'미해결',v=>patchMetadata({status:v},false));
      const l=el(metaContainer,'label','중요 표시'),i=el(l,'input');i.type='checkbox';i.checked=!!doc.metadata.important;i.disabled=readOnly;
      i.addEventListener('change',()=>patchMetadata({important:!!i.checked},false));
    } else if(doc.kind==='research'){
      const i=field(metaContainer,'연구 유형 (선택)',doc.metadata.researchType||'',{placeholder:'본문, 원어, 주제, 해석 비교 등'});
      bindComposed(i,'doc:researchType',v=>patchMetadata({researchType:v}));
    } else if(doc.kind==='wiki') {
      const i=field(metaContainer,'별칭 (쉼표 구분)',asList(doc.metadata.aliases).join(', '));
      i.addEventListener('change',()=>patchMetadata({aliases:unique(i.value.split(',').map(x=>x.trim()).filter(Boolean),x=>x)},false));
      const initialTypes=asList(doc.metadata.types);
      dropdown(metaContainer,'대표 분류',unique([...WIKI_TYPES,doc.metadata.primaryType||'사용자 정의'],x=>x),doc.metadata.primaryType||'사용자 정의',v=>patchMetadata({primaryType:v,types:unique([...asList(doc.metadata.types),v],x=>x)},false));
      const types=field(metaContainer,'위키 분류 (쉼표 구분)',initialTypes.join(', '));
      types.addEventListener('change',()=>patchMetadata({types:unique([...(doc.metadata.primaryType?[doc.metadata.primaryType]:[]),...types.value.split(',').map(x=>x.trim()).filter(Boolean)],x=>x)},false));
    }
  }
  const header=el(root,'div',null,'bs20-editor-header');
  if(options.onClose)button(header,'뒤로',async()=>{flushInputs();await invoke(options.onClose,doc);});
  statusEl=el(header,'span',pendingStatus,'bs20-editor-status');attr(statusEl,'aria-live','polite');
  errorEl=el(root,'p','', 'bs20-editor-warning');attr(errorEl,'role','status');
  if(options.onSave)button(header,'저장',async()=>{flushInputs();await invoke(options.onSave,doc);},{disabled:readOnly});
  metaContainer=el(root,'div',null,'bs20-editor-doc-meta');
  toolsContainer=el(root,'div',null,'bs20-editor-tools');attr(toolsContainer,'aria-label','블록 편집 도구');
  const toolButtons={};
  let selectionLabel,deletePanel;
  rowsContainer=el(root,'div',null,'bs20-editor-blocks');
  deletePanel=el(root,'div',null,'bs20-editor-confirm');
  function renderToolbar(){
    clear(toolsContainer);
    toolButtons.add=button(toolsContainer,'블록 추가',()=>add());
    toolButtons.child=button(toolsContainer,'하위 추가',()=>add(true));
    toolButtons.indent=button(toolsContainer,'들여쓰기',indent);
    toolButtons.outdent=button(toolsContainer,'내어쓰기',outdent);
    toolButtons.up=button(toolsContainer,'위로',()=>moveStep(-1));
    toolButtons.down=button(toolsContainer,'아래로',()=>moveStep(1));
    toolButtons.split=button(toolsContainer,'분리',split);
    toolButtons.multi=button(toolsContainer,'다중 선택',()=>{multi=!multi;selectionEpoch++;selection.clear();if(selected)selection.add(selected);updateSelection();});
    toolButtons.merge=button(toolsContainer,'병합',merge);
    toolButtons.del=button(toolsContainer,'삭제',confirmedDelete);
    toolButtons.undo=button(toolsContainer,'실행 취소',undo);
    toolButtons.redo=button(toolsContainer,'다시 실행',redo);
    selectionLabel=el(toolsContainer,'span','','bs20-editor-muted');
    updateSelection();
  }
  controller={
    getDocument:()=>doc?M.clone(doc):null,
    getSelectedBlock:()=>selectedBlock()?M.clone(selectedBlock()):null,
    selectBlock,
    replaceDocument(next,{resetHistory=false}={}){
      M.assertDocument(next);
      if(activeCompositions.size){fail('입력 중인 내용이 있습니다. 외부 변경을 다시 확인하세요.');return false;}
      if(doc&&M.equal(doc,next))return false;
      doc=M.clone(next);if(resetHistory){history.length=0;future.length=0;lastHistory=null;}
      if(!selected||!M.getBlock(doc,selected))selected=doc.blocks[0]?.id||null;
      selection.clear();if(selected)selection.add(selected);
      renderMetadata();renderBlocks();return true;
    },
    setReadOnly(value,diagnostics=[]){
      readOnly=!!value||!doc||!M.validateDocument(doc).ok;showStatus(readOnly?'읽기 전용':'편집 가능');if(diagnostics.length)fail(diagnostics.map(x=>typeof x==='string'?x:x.reason||x.message||'구조 확인 필요').join(' · '));if(doc&&M.validateDocument(doc).ok){renderMetadata();renderBlocks();updateSelection();}
    },
    setStatus:showStatus,
    flushInputs,
    destroy(){flushInputs();destroyed=true;epoch++;for(const timer of mentionTimers.values())clearTimeout(timer);mentionTimers.clear();rowMap.clear();clear(container);},
    undo,redo
  };
  if(!doc||!M.validateDocument(doc).ok){
    readOnly=true;showStatus('구조 확인 필요 · 읽기 전용','error');
    el(rowsContainer,'p','문서 구조를 확인할 수 없습니다. 원본은 변경하지 않습니다.');
    for(const d of asList(options.diagnostics))el(rowsContainer,'p',typeof d==='string'?d:d?.reason||d?.message||'구조 오류','bs20-editor-warning');
    if(typeof options.raw==='string')el(rowsContainer,'pre',options.raw,'bs20-editor-raw');
    return controller;
  }
  if(readOnly)showStatus('읽기 전용');
  if(asList(options.diagnostics).length)fail(options.diagnostics.map(x=>typeof x==='string'?x:x.reason||x.message||'구조 확인 필요').join(' · '));
  renderToolbar();renderMetadata();renderBlocks();
  return controller;
}
module.exports={renderEditor,BLOCK_TYPES,SOURCE_TYPES,WIKI_TYPES};
