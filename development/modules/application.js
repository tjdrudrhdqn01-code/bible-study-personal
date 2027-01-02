// New view shell, no direct filesystem or external network access.
const {Plugin,ItemView,Notice,Modal}=require('obsidian');
const M=require('./model'),S=require('./scripture'),{Repository,localDate}=require('./repository'),{createIndex,normalizeRef}=require('./indexer'),{EditorSession}=require('./session');
const {renderEditor}=require('./editor-ui');
const Explore=require('./explore-ui');
const W=require('./wiki-ops');
const catalog=require('./base-data');
const VIEW='bible-study-mobile-view';
const labels={chapterSummary:'본문 정리',bookSummary:'권 개요',rangeSummary:'복합 본문 정리',research:'개인 연구',sermon:'말씀 필기',wiki:'위키',question:'질문',relation:'개인 관주'};
const mk=(p,tag,text,cls)=>{const e=p.ownerDocument.createElement(tag);if(text!=null)e.textContent=String(text);if(cls)e.className=cls;p.appendChild(e);return e;};
const clear=p=>{while(p.firstChild)p.removeChild(p.firstChild);};
const btn=(p,t,fn,cls='bs20-btn')=>{const b=mk(p,'button',t,cls);b.type='button';b.addEventListener('click',()=>Promise.resolve().then(fn).catch(e=>new Notice('Bible Study: '+e.message)));return b;};
const caption=(p,t)=>mk(p,'div',t,'bs20-caption');
const head=(p,t)=>mk(p,'h2',t,'bs20-title');
function input(p,name,value='',type='text'){const l=mk(p,'label',name,'bs20-label'),i=mk(l,'input',null,'bs20-input');i.type=type;i.value=value;return i;}
function selector(p,name,options,value){const l=mk(p,'label',name,'bs20-label'),s=mk(l,'select',null,'bs20-input');for(const [v,t] of options){const o=mk(s,'option',t);o.value=String(v);}s.value=String(value);return s;}
function dateLabel(doc){const m=doc.metadata||{};return [m.date,m.eventType,m.speaker].filter(Boolean).join(' · ');}
class StudyView extends ItemView{
 constructor(leaf,plugin){super(leaf);this.plugin=plugin;this.repo=plugin.repo;this.tab='home';this.ref=plugin.prefs?.lastRef&&S.makeRef(plugin.prefs.lastRef.bookId,plugin.prefs.lastRef.startChapter,plugin.prefs.lastRef.startVerse,plugin.prefs.lastRef.endChapter,plugin.prefs.lastRef.endVerse)||S.makeRef(1,1,1);this.selected=[];this.mode=plugin.prefs?.mode||'select';this.editor=null;this.session=null;this.epoch=0;this.searchQuery='';this.filter='all';this.returnTab='home';this.wikiId=null;this.graphNode=null;this.scrolls=new Map();}
 getViewType(){return VIEW;}getDisplayText(){return 'Bible Study';}getIcon(){return 'book-open';}
 get index(){return this.plugin.index;}
 async onOpen(){await this.plugin.refresh();await this.render();}
 async onClose(){this.epoch++;try{await this.closeEditor();}catch{new Notice('저장되지 않은 연구를 복구 영역에서 확인하세요.');}clear(this.contentEl);}
 async closeEditor(){
  if(!this.session)return;const current=this.session;this.editor?.flushInputs?.();
  if(this.pendingRemote){await this.repo.snapshot('편집 병합 대기',this.repo.files.get(current.doc.id)||current.doc.id+'.md',M.encodeDocument(this.editor.getDocument()));throw Error('입력 중 외부 변경이 있습니다. 입력을 완료하고 다시 시도하세요.');}
  try{await current.close();}catch(e){
   // Explicitly retain current input before returning error; no silent navigation/drop.
   await this.repo.snapshot('편집 복구',this.repo.files.get(current.doc.id)||current.doc.id+'.md',M.encodeDocument(current.doc));throw e;
  }
  this.editor?.destroy?.();this.editor=null;this.session=null;this.plugin.reindex();
 }
 async go(tab){if(this.session)await this.closeEditor();if(this.plugin.changed)await this.plugin.refresh();this.tab=tab;await this.render();}
 async jump(ref){if(typeof ref==='string')ref=S.parseRef(ref);if(!ref)throw Error('구절을 확인하세요.');const checked=await this.repo.validateReference(ref);if(checked.status==='invalid')throw Error('현재 성경 판본과 일치하지 않는 구절입니다. '+checked.reason);this.ref=ref;this.selected=[];this.plugin.setPrefs({lastRef:ref}).catch(()=>{});await this.go('bible');}
 async openRecord(record){
  if(record?.kind==='scripture'||record?.node?.startsWith('ref:'))return this.jump(record.refs?.[0]||record.ref);
  if(record?.wikiId&&!record.blockId&&record.kind==='wiki')return this.openWiki(record.wikiId);
  const d=this.repo.documents.get(record.docId||record.id);if(!d)throw Error('원본 자료를 찾을 수 없습니다. 새로고침하세요.');
  if(d.kind==='relation'){this.relationEdit=d.id;return this.go('relation');}
  return this.openEditor(d,record.blockId);
 }
 async openWiki(id){this.wikiId=id;await this.go('wikiDetail');}
 async openEditor(doc,selectedBlock,filename){
  if(this.session)await this.closeEditor();this.returnTab=this.tab==='editor'?this.returnTab:this.tab;this.tab='editor';
  this.pendingRemote=null;this.referencePanel=null;this.session=new EditorSession(this.repo,doc,{baseRaw:this.repo.base.get(doc.id),filename,onState:s=>this.editor?.setStatus?.(s),onDocument:d=>this.receiveRemote(d),onConflict:e=>new Notice(e.message)});
  await this.render(selectedBlock);
 }
 async newDoc(kind,metadata={},title='',refs=[]){
  let doc=M.createDocument(kind,title,metadata);
  doc=M.addBlock(doc,M.createBlock('',{refs}));
  await this.openEditor(doc,doc.blocks[0].id);
 }
 async summary(ref,allRefs=[ref]){
  const chapter=ref.startChapter,bookId=ref.bookId;
  const book=S.byId.get(bookId),kind=ref.startChapter!==ref.endChapter?(ref.startChapter===1&&ref.endChapter===book.chapters&&!ref.startVerse?'bookSummary':'rangeSummary'):'chapterSummary';
  const docs=[...this.repo.documents.values()];
  let doc=docs.find(d=>d.kind===kind&&d.metadata?.bookId===bookId&&(kind==='bookSummary'||(kind==='chapterSummary'?d.metadata?.chapter===chapter:d.metadata?.refs?.some(r=>S.refKey(r)===S.refKey(ref)))));
  if(!doc)doc=M.createDocument(kind,kind==='chapterSummary'?book.name+' '+chapter+'장':S.label(ref)+' 정리',{bookId,chapter,refs:[kind==='chapterSummary'?S.makeRef(bookId,chapter):ref]});
  const existing=doc.blocks.find(b=>allRefs.length===b.refs?.length&&allRefs.every(a=>b.refs.some(r=>S.refKey(r)===S.refKey(a))));
  if(existing)return this.openEditor(doc,existing.id);
  const block=M.createBlock('',{refs:allRefs});doc=M.addBlock(doc,block);await this.openEditor(doc,block.id);this.session.edit(doc);
 }
 async render(selectedBlock){
  const token=++this.epoch,root=this.contentEl;clear(root);root.classList.add('bs20-root');root.style?.setProperty?.('--bs20-bible-font',String(this.plugin.prefs.fontSize)+'px');root.style?.setProperty?.('--bs20-bible-line',String(this.plugin.prefs.lineHeight));if(this.plugin.prefs.accent)root.style?.setProperty?.('--bs20-accent',this.plugin.prefs.accent);
  const top=mk(root,'header',null,'bs20-top');mk(top,'h1',this.tab==='editor'?'Bible Study 편집':'Bible Study');
  if(this.tab==='editor'){btn(top,'뒤로',()=>this.go(this.returnTab));btn(top,'저장',()=>{this.editor?.flushInputs?.();return this.session.flush();});if(this.session?.doc.kind==='research'||this.session?.doc.kind==='question')btn(top,'GPT 질문 복사',()=>this.gptPrompt());}
  else{const q=input(top,'','');q.placeholder='구절·위키·연구 통합 검색';q.setAttribute('aria-label','통합 검색');q.value=this.searchQuery;q.addEventListener('keydown',e=>{if(e.key==='Enter'){this.searchQuery=q.value;this.go('search').catch(e=>new Notice(e.message));}});btn(top,'검색',()=>{this.searchQuery=q.value;return this.go('search');});btn(top,'새로고침',async()=>{await this.plugin.refresh();await this.render();});btn(top,'설정',()=>this.go('settings'));}
  if(this.tab!=='editor'){
   const nav=mk(root,'nav',null,'bs20-nav');
   for(const [id,t] of [['home','홈'],['bible','성경'],['wiki','위키'],['sermon','필기'],['library','자료']]){const b=btn(nav,t,()=>this.go(id));b.setAttribute('aria-current',this.tab===id?'page':'false');}
  }
  const p=mk(root,'main',null,'bs20-main');
  try{
   if(this.tab==='editor')this.renderEdit(p,selectedBlock);
   else if(this.tab==='home')this.home(p);
   else if(this.tab==='bible')await this.bible(p,token);
   else if(this.tab==='wiki')Explore.renderWiki(p,this.exploreArgs());
   else if(this.tab==='wikiDetail')Explore.renderWikiDetail(p,{...this.exploreArgs(),wikiId:this.wikiId,onBack:()=>this.go('wiki')});
   else if(this.tab==='search'){caption(p,'성경 본문 검색 인덱스 준비 중…');await this.plugin.ensureScriptureIndex();if(token===this.epoch){clear(p);Explore.renderSearch(p,{...this.exploreArgs(),query:this.searchQuery,...(this.savedSearch||{})});this.savedSearch=null;}}
   else if(this.tab==='sermon')this.library(p,'sermon');
   else if(this.tab==='library')this.library(p);
   else if(this.tab==='relation')this.relationForm(p);
   else if(this.tab==='graph')Explore.renderGraph(p,{...this.exploreArgs(),node:this.graphNode});
   else if(this.tab==='reset')await this.reset(p,token);
   else if(this.tab==='trash')this.trash(p);
   else if(this.tab==='settings')this.settings(p);
   else if(this.tab==='drafts')await this.drafts(p,token);
   else if(this.tab==='revisions')await this.revisions(p,token);
   else if(this.tab==='wikiMeta')this.wikiMeta(p);
   else if(this.tab==='wikiMerge'||this.tab==='wikiSplit')this.wikiOperationForm(p);
   else if(this.tab==='sermonNew')this.sermonForm(p);
   else if(this.tab==='compare')await this.compare(p,token);
   else if(this.tab==='timeline')Explore.renderTimeline(p,{...this.exploreArgs(),timeline:catalog.timeline});
  }catch(e){if(token===this.epoch)caption(p,'오류: '+e.message);}
 }
 renderEdit(p,selectedBlock){
  const s=this.session;if(!s)return;
  p.classList.add('bs20-edit-main');
  const workspace=mk(p,'div',null,'bs20-editor-workspace'),editorHost=mk(workspace,'section',null,'bs20-editor-host');
  this.editor=renderEditor(editorHost,{document:s.doc,selectedBlock,scripture:S,validateRef:r=>this.repo.validateReference(r),
   lookupWiki:q=>this.index.suggest(q,{limit:20}).map(x=>({id:x.wikiId,title:x.title,types:x.types})),
   previewRef:r=>this.previewRef(r),
   onChange:d=>this.editorChange(d),onClose:()=>this.go(this.returnTab),onSave:()=>s.flush(),
   filename:this.repo.files.get(s.doc.id)?.split('/').pop()?.replace(/\.md$/,''),onFilename:async name=>{if(!name.trim())return;if(this.repo.files.has(s.doc.id)){await s.flush();await this.repo.renameDocument(s.doc.id,name,true);}else s.filename=name;},
   onConnection:(block,doc,controller)=>this.connectBlock(block,doc,controller),
   onSourceNavigate:src=>{if(src?.docId)return this.openRecord(src);if(src?.ref)return this.jump(src.ref);if(src?.wikiId)return this.openWiki(src.wikiId);},
   onQuestion:async b=>{const refs=b.refs||[],id=s.doc.id,bid=b.id;await this.closeEditor();await this.newDoc('question',{status:'미해결',refs,source:{docId:id,blockId:bid}},'',refs);},
   onNavigateRef:r=>this.jump(r),onNavigateWiki:id=>this.openWiki(id),
   confirmDelete:()=>typeof window!=='undefined'&&window.confirm('원본 블록을 삭제하시겠습니까?')});
  if(s.doc.kind==='sermon'||s.doc.kind==='research'||s.doc.kind==='chapterSummary'||s.doc.kind==='question'){
   const controls=mk(p,'div',null,'bs20-row');btn(controls,'본문 참고',()=>{if(this.referencePanel){this.referencePanel.hidden=!this.referencePanel.hidden;workspace.className='bs20-editor-workspace'+(this.referencePanel.hidden?'':' bs20-editor-split');return;}this.referencePanel=mk(workspace,'section',null,'bs20-reference-pane');workspace.className='bs20-editor-workspace bs20-editor-split';this.editorReferencePane(this.referencePanel);});
   if(s.doc.kind==='sermon'&&(this.plugin.prefs.sermonSplit??true)){this.referencePanel=mk(workspace,'section',null,'bs20-reference-pane');workspace.className='bs20-editor-workspace bs20-editor-split';this.editorReferencePane(this.referencePanel);}
   if(s.doc.kind==='research'||s.doc.kind==='question')btn(controls,'연구 도구',()=>this.researchTools());
   btn(controls,'선택 블록으로 독립 연구',()=>this.extractResearch());
  }

 }
 editorReferencePane(panel){
  head(panel,'성경 본문 참고');const q=input(panel,'구절',S.label(this.ref,true)),content=mk(panel,'div',null,'bs20-reference-content');let generation=0,active=this.ref,page=0;const paint=async()=>{const id=++generation;clear(content);const book=S.byId.get(active.bookId),first=active.startChapter+page;if(first>active.endChapter)return;const chapter=await this.repo.chapter(active.bookId,first);const body=(chapter?.verses||[]).filter(v=>(first!==active.startChapter||!active.startVerse||v.number>=active.startVerse)&&(first!==active.endChapter||!active.endVerse||v.number<=active.endVerse)).map(v=>v.number+' '+v.body).join('\n');if(id!==generation||panel!==this.referencePanel)return;caption(content,book.name+' '+first+'장');mk(content,'p',body||'본문 없음');if(active.startChapter!==active.endChapter){btn(content,'이전 장',()=>{if(page>0){page--;return paint();}});btn(content,'다음 장',()=>{if(first<active.endChapter){page++;return paint();}});}};
  btn(panel,'본문 보기',async()=>{const r=S.parseRef(q.value);if(!r)throw Error('구절 확인');const checked=await this.repo.validateReference(r);if(checked.status==='invalid')throw Error(checked.reason);active=r;page=0;await paint();});
  btn(panel,'선택 블록 구절',()=>{const b=this.editor.getSelectedBlock();const r=b?.refs?.[0];if(!r)throw Error('연결된 구절 없음');q.value=S.label(r,true);active=r;page=0;return paint();});
  btn(panel,'현재 구절을 블록에 연결',async()=>{const r=active,checked=await this.repo.validateReference(r);if(checked.status!=='valid')throw Error('현재 판본에서 확인된 구절만 연결할 수 있습니다.');const cur=this.editor.getDocument(),b=this.editor.getSelectedBlock();if(!b)throw Error('블록 선택 필요');const refs=[...b.refs];if(!refs.some(x=>M.equal(x,r)))refs.push(r);const next=M.updateBlock(cur,b.id,{refs});if(!this.editor.replaceDocument(next))throw Error('입력 완료 후 연결하세요.');await this.editorChange(next);});
  paint().catch(e=>caption(content,e.message));
 }
 researchTools(){
  const modal=new Modal(this.app),p=modal.contentEl;head(p,'연구 도구');const options=['본문','원어','주제','인물','역사·문화','해석 비교','종합','자유 연구'];const kind=selector(p,'연구 유형',options.map(x=>[x,x]),this.session.doc.metadata?.researchType||'자유 연구');const names=['연구 질문','조사 내용','원어·문맥·배경','해석 견해 A','해석 견해 B','반론 및 불확실성','나의 판단','참고 자료'];const picks=new Set();
  for(const title of names){const l=mk(p,'label',null,'bs20-row'),c=mk(l,'input');c.type='checkbox';mk(l,'span',title);c.addEventListener('change',()=>c.checked?picks.add(title):picks.delete(title));}
  const custom=input(p,'사용자 정의 연구 유형 (선택)');btn(p,'선택 템플릿 추가',async()=>{let d=this.editor.getDocument();d={...d,metadata:{...d.metadata,researchType:custom.value.trim()||kind.value}};for(const title of picks)d=M.addBlock(d,M.createBlock('',{title,type:'메모'}));if(!this.editor.replaceDocument(d))throw Error('입력 완료 후 추가하세요.');await this.editorChange(d);modal.close();});
  head(p,'GPT 답변 직접 가져오기');const answer=mk(p,'textarea',null,'bs20-input');answer.placeholder='직접 복사한 답변 또는 검토 결과';const source=selector(p,'출처',[['GPT','GPT 답변 (검토 전)'],['개인 조사','직접 검토한 결론'],['기타','기타 출처']],'GPT');btn(p,'별도 블록으로 추가',async()=>{if(!answer.value.trim())throw Error('답변 입력 필요');const d=this.editor.getDocument(),b=this.editor.getSelectedBlock(),next=M.addBlock(d,M.createBlock(answer.value,{title:source.value==='GPT'?'GPT 답변':'검토 결과',refs:b?.refs||[],sources:[{kind:source.value,title:source.value}],type:'메모'}));if(!this.editor.replaceDocument(next))throw Error('입력 완료 후 추가하세요.');await this.editorChange(next);modal.close();});modal.open();
 }
 async extractResearch(){
  const s=this.session,source=this.editor.getDocument(),selected=this.editor.getSelectedBlock();if(!selected)throw Error('블록 선택 필요');if(!window.confirm('선택 블록과 하위 자료를 독립 연구로 복제하고 기존 블록은 유지할까요?'))return;
  const ids=new Set([selected.id]);let changed=true;while(changed){changed=false;for(const b of source.blocks)if(ids.has(b.parentId)&&!ids.has(b.id)){ids.add(b.id);changed=true;}}
  const subset=source.blocks.filter(b=>ids.has(b.id)),map=new Map(subset.map(b=>[b.id,M.makeId('bs')]));let next=M.createDocument('research',selected.title||'독립 연구',{refs:selected.refs,source:{docId:source.id,blockId:selected.id,title:source.title}});
  next.blocks=subset.map(b=>({...M.clone(b),id:map.get(b.id),parentId:map.get(b.parentId)||null,relations:[],copiedRelations:M.clone(b.relations||[]),sources:[...b.sources,{kind:source.kind,docId:source.id,blockId:b.id,title:source.title}]}));
  // Original document is saved first, never deleted. Source-linked copy keeps distinct IDs.
  if(!this.repo.files.has(source.id))s.edit(source);await s.flush();await this.closeEditor();await this.openEditor(next,next.blocks[0].id);this.session.edit(next);
 }
 receiveRemote(doc){
  if(!this.editor)return;
  const local=this.editor.getDocument();
  if(M.equal(local,doc)){this.pendingRemote=null;return;}
  if(this.editor.replaceDocument(doc)){this.pendingRemote=null;return;}
  this.pendingRemote={base:local,remote:doc};this.editor.setStatus('외부 변경 대기 — 현재 입력 보존');
 }
 async editorChange(doc){
  const s=this.session;
  if(!this.pendingRemote){s.edit(doc);return;}
  const {base,remote}=this.pendingRemote,merged=M.mergeDocuments(base,doc,remote);
  if(!merged.ok){
   const path=this.repo.files.get(doc.id)||doc.id+'.md';await this.repo.snapshot('외부 병합 내 초안',path,M.encodeDocument(doc));await this.repo.snapshot('외부 병합 저장본',path,M.encodeDocument(remote));
   s.failed=Error('입력 중 외부 수정과 충돌했습니다. 두 버전을 복구 영역에 보존했습니다.');this.editor.setStatus('충돌 — 복구 필요');throw s.failed;
  }
  if(!M.equal(doc,merged.doc)&&!this.editor.replaceDocument(merged.doc))throw Error('입력을 완료한 뒤 다시 저장하세요.');
  this.pendingRemote=null;s.edit(merged.doc);
 }
 async previewRef(r){if(typeof r==='string')r=S.parseRef(r);if(!r)return '';const check=await this.repo.validateReference(r);if(check.status==='invalid')return '현재 판본의 구절 범위와 일치하지 않습니다.';const parts=[];
  for(let c=r.startChapter;c<=r.endChapter&&c<r.startChapter+10;c++){const p=await this.repo.chapter(r.bookId,c);if(!p){parts.push('본문 없음');continue;}parts.push(...p.verses.filter(v=>(c!==r.startChapter||!r.startVerse||v.number>=r.startVerse)&&(c!==r.endChapter||!r.endVerse||v.number<=r.endVerse)).map(v=>c+':'+v.number+' '+v.body));}
  return parts.join('\n');
 }
 exploreArgs(){return {index:this.index,parseRef:S.parseRef,formatRef:r=>S.label(r),bookName:id=>S.byId.get(id)?.name,onOpenGraph:node=>{this.graphNode=node;return this.go('graph');},onOpenTimeline:()=>this.go('timeline'),onMergeWiki:id=>{this.wikiId=id;return this.go('wikiMerge');},onSplitWiki:id=>{this.wikiId=id;return this.go('wikiSplit');},onToggleWikiHidden:(id,hidden)=>this.toggleWiki(id,hidden),onEditWikiMetadata:id=>{this.wikiId=id;return this.go('wikiMeta');},onSaveSearch:async conditions=>{const items=[...(this.plugin.prefs.savedSearches||[]),conditions].slice(-20);await this.plugin.setPrefs({savedSearches:items});new Notice('검색 조건 저장됨');},onOpenRecord:r=>this.openRecord(r),onOpenRef:r=>this.jump(r),onOpenWiki:id=>this.openWiki(id),onNewWiki:()=>this.newDoc('wiki',{types:['사용자 정의']},''),onRefresh:()=>this.plugin.refresh(),onEditWiki:id=>this.editWiki(id)};}
 home(p){head(p,'이어서 연구하기');btn(p,S.label(this.ref),()=>this.go('bible'),'bs20-feature');const g=mk(p,'div',null,'bs20-grid');
  btn(g,'새 말씀 필기',()=>this.go('sermonNew'));btn(g,'새 개인 연구',()=>this.newDoc('research'));btn(g,'질문 등록',()=>this.newDoc('question',{status:'미해결'}));btn(g,'관주 추가',()=>{this.relationEdit=null;this.relationFrom=null;return this.go('relation');});
  head(p,'최근 작업');for(const d of [...this.repo.documents.values()].slice(-8).reverse())this.docCard(p,d);
  head(p,'관리');btn(p,'미해결 질문',()=>{this.filter='question';this.questionFilter='미해결';this.go('library');});btn(p,'이전 자료 초기화 검토',()=>this.go('reset'));btn(p,'미저장 초안 복구',()=>this.go('drafts'));for(const saved of this.plugin.prefs.savedSearches||[])btn(p,'저장 검색: '+(saved.query||saved.ref||saved.wiki||saved.kind||'상세 조건'),()=>{this.savedSearch=saved;this.searchQuery=saved.query||'';return this.go('search');});
  if(this.repo.diagnostics.length)caption(p,'확인 필요한 파일 '+this.repo.diagnostics.length+'개');
  const info=mk(p,'details');mk(info,'summary','기본 위키 자료 및 출처');caption(info,catalog.coverage?.note||'기본 데이터는 제한된 시드입니다.');if(catalog.expandedCoverage)caption(info,catalog.expandedCoverage.note);for(const x of catalog.sources||[])caption(info,[x.title,x.attribution||x.license,x.url,x.licenseUrl,x.mirror].filter(Boolean).join(' · '));
 }
 docCard(p,d){const row=mk(p,'div',null,'bs20-card');btn(row,d.title||dateLabel(d)||labels[d.kind]||'제목 없음',()=>this.openRecord({docId:d.id,kind:d.kind}),'bs20-title-btn');caption(row,labels[d.kind]+(d.kind==='sermon'?' · '+dateLabel(d):''));if(this.tab==='library'||this.tab==='sermon'){btn(row,'수정 이력',()=>{this.revisionDoc=d.id;return this.go('revisions');});btn(row,'보관 휴지통',async()=>{if(!window.confirm('원본 문서를 휴지통에 보관할까요? 연결된 화면에서도 사라집니다.'))return;await this.repo.archiveDocument(d.id,true);this.plugin.reindex();await this.render();},'bs20-danger');}}
 library(p,kind){head(p,kind==='sermon'?'말씀 필기':'자료 관리');if(kind==='sermon')btn(p,'새 말씀 필기',()=>this.go('sermonNew'),'bs20-primary');else{
    const filter=selector(p,'자료 유형',[['all','전체'],...Object.entries(labels)],this.filter);filter.addEventListener('change',()=>{this.filter=filter.value;this.render();});
    btn(p,'새 연구',()=>this.newDoc('research'));btn(p,'질문 추가',()=>this.newDoc('question',{status:'미해결'}));btn(p,'개인 관주',()=>{this.relationEdit=null;this.relationFrom=null;return this.go('relation');});btn(p,'연대표',()=>this.go('timeline'));btn(p,'휴지통',()=>this.go('trash'));btn(p,'미저장 초안',()=>this.go('drafts'));
  }
  let docs=[...this.repo.documents.values()].filter(d=>kind?d.kind===kind:this.filter==='all'||d.kind===this.filter);
  if(this.filter==='question'&&!kind){const status=selector(p,'질문 상태',[['','전체'],['미해결','미해결'],['해결','해결'],['보류','보류']],this.questionFilter||'');status.addEventListener('change',()=>{this.questionFilter=status.value;this.render();});if(this.questionFilter)docs=docs.filter(d=>(d.metadata?.status||'미해결')===this.questionFilter);}
  if(kind==='sermon'){const q=input(p,'제목·집회 종류·날짜 검색'),results=mk(p,'section');const paint=()=>{clear(results);const visible=docs.filter(d=>(d.title+' '+dateLabel(d)).toLowerCase().includes(q.value.trim().toLowerCase())).sort((a,b)=>String(b.metadata?.date||'').localeCompare(String(a.metadata?.date||'')));if(!visible.length)caption(results,'일치하는 말씀 필기 없음');for(const d of visible)this.docCard(results,d);};q.addEventListener('input',paint);paint();return;}
  if(!docs.length)caption(p,'아직 작성한 자료가 없습니다.');for(const d of docs)this.docCard(p,d);
 }
 sermonForm(p){head(p,'새 말씀 필기');const date=input(p,'집회 날짜',localDate(),'date'),event=input(p,'집회 유형','주일말씀'),title=input(p,'말씀 제목'),speaker=input(p,'설교자 (선택)');btn(p,'필기 시작',()=>this.newDoc('sermon',{date:date.value,eventType:event.value||'말씀필기',speaker:speaker.value},title.value),'bs20-primary');}
 async bible(p,token){
  const fast=mk(p,'div',null,'bs20-row'),refInput=input(fast,'구절 바로 이동',S.label(this.ref,true));btn(fast,'이동',()=>this.jump(refInput.value));btn(fast,'입력 범위 정리',async()=>{const r=S.parseList(refInput.value);if(!r.ok)throw Error('범위 또는 쉼표 구분 구절 확인');for(const item of r.refs){const v=await this.repo.validateReference(item);if(v.status!=='valid')throw Error(v.reason||'구절 확인 필요');}const same=r.refs.every(x=>x.bookId===r.refs[0].bookId&&x.startChapter===r.refs[0].startChapter&&x.endChapter===x.startChapter);if(r.refs.length===1||same)return this.summary(r.refs[0],r.refs);return this.newDoc('rangeSummary',{refs:r.refs},r.refs.map(x=>S.label(x)).join(', ')+' 정리',r.refs);});
  const nav=mk(p,'div',null,'bs20-row');const b=S.byId.get(this.ref.bookId);const book=selector(nav,'권',S.BOOKS.map(b=>[b.id,b.name]),b.id),chapter=selector(nav,'장',Array.from({length:b.chapters},(_,i)=>[i+1,(i+1)+'장']),this.ref.startChapter);
  book.addEventListener('change',()=>this.jump(S.makeRef(+book.value,1)));chapter.addEventListener('change',()=>this.jump(S.makeRef(+book.value,+chapter.value)));
  btn(nav,'이전 장',()=>{if(this.ref.startChapter>1)return this.jump(S.makeRef(b.id,this.ref.startChapter-1));});btn(nav,'다음 장',()=>{if(this.ref.startChapter<b.chapters)return this.jump(S.makeRef(b.id,this.ref.startChapter+1));});
  const mode=selector(p,'화면',[['read','읽기'],['inline','본문 삽입'],['select','구절 선택'],['split','분할']],this.mode);mode.addEventListener('change',()=>{this.mode=mode.value;this.plugin.setPrefs({mode:this.mode}).catch(()=>{});this.render();});
  const parsed=await this.repo.chapter(b.id,this.ref.startChapter);if(token!==this.epoch)return;
  if(!parsed){caption(p,'기존 성경 본문이 없습니다. 보관함 성경 경로를 확인하세요.');return;}
  const work=mk(p,'div',null,this.mode==='split'?'bs20-split':'bs20-stack');const left=mk(work,'section',null,'bs20-scripture');const right=this.mode==='split'?mk(work,'section',null,'bs20-details'):null;
  head(left,b.name+' '+this.ref.startChapter+'장');
  if(parsed.warnings.length)caption(left,'본문 형식 경고 '+parsed.warnings.length+'개 · 원본 변경 없음');
  const selectedSet=new Set(this.selected);
  for(const v of parsed.verses){
   const r=S.makeRef(b.id,this.ref.startChapter,v.number),row=mk(left,'div',null,'bs20-verse');
   if(this.mode!=='read'){
    const ch=mk(row,'input');ch.type='checkbox';ch.checked=selectedSet.has(v.number);ch.setAttribute('aria-label',v.number+'절 선택');ch.addEventListener('change',()=>{if(ch.checked)this.selected.push(v.number);else this.selected=this.selected.filter(x=>x!==v.number);});
   }
   if(this.mode==='read'){mk(row,'div',v.number+' '+v.body);}else btn(row,v.number+' '+v.body,()=>{this.ref=r;this.render();},'bs20-verse-btn');
   if(this.mode==='inline')this.related(row,r,true);
  }
  if(this.mode!=='read'){
   const d=right||mk(p,'section',null,'bs20-details');const r=this.ref;this.related(d,r,false);
   const actions=mk(d,'div',null,'bs20-row');
   const refs=()=>this.selected.length?[...new Set(this.selected)].sort((a,b)=>a-b).map(n=>S.makeRef(b.id,r.startChapter,n)):[r];
   btn(actions,'본문 정리',()=>{const a=refs();if(a.every(x=>x.bookId===a[0].bookId&&x.startChapter===a[0].startChapter&&x.endChapter===a[0].endChapter))return this.summary(a[0],a);return this.newDoc('rangeSummary',{refs:a},'본문 범위 정리',a);});
   btn(actions,'개인 연구',()=>this.newDoc('research',{refs:refs()},'',refs()));
   btn(actions,'질문 추가',()=>this.newDoc('question',{status:'미해결',refs:refs()},'',refs()));
   btn(actions,'관주 추가',()=>{this.relationEdit=null;this.relationFrom=S.label(r,true);return this.go('relation');});
   btn(actions,'관계 탐색',()=>{this.graphNode='ref:'+S.refKey(r);return this.go('graph');});
   btn(actions,'본문 비교',()=>{this.compareFrom=S.label(r,true);return this.go('compare');});
  }
 }
 related(p,r,compact){
  const rows=this.index.related(r,{limit:compact?4:50});
  const links=this.index.neighbors(r,{limit:compact?5:100}).filter(x=>x.node.startsWith('ref:'));
  if(compact&&!rows.total&&!links.length)return;
  const d=mk(p,'div',null,'bs20-related');caption(d,S.label(r)+' · 관련 '+rows.total+'개');
  for(const item of rows.results){
   if(item.kind==='scripture')continue;
   const row=mk(d,'div',null,'bs20-row');btn(row,(labels[item.kind]||'위키')+' · '+(item.title||item.docTitle||item.text?.slice(0,45)||'자료'),()=>this.openRecord(item),'bs20-link');
   if(!compact&&item.blockId&&['research','sermon'].includes(item.kind))btn(row,'정리에 반영',()=>this.reflect(item,r));
  }
  if(links.length){caption(d,'관주');for(const link of links){const rr=normalizeRef(link.node);if(!rr)continue;const row=mk(d,'div',null,'bs20-row');btn(row,S.label(rr),()=>this.jump(rr),'bs20-link');caption(row,(link.edge.origin==='base'?'기본':'개인')+' · '+link.edge.type+(link.edge.directed?(link.reverse?' · 역방향':' · 정방향'):'')+(link.edge.reason?' · '+link.edge.reason:'')+(link.edge.sourceDetails?.sourceId?' · '+link.edge.sourceDetails.sourceId:''));if(link.edge.origin!=='base'){const doc=[...this.repo.documents.values()].find(d=>d.kind==='relation'&&d.metadata?.relations?.some(r=>r.id===link.edge.id));if(doc)btn(row,'관주 수정',()=>{this.relationEdit=doc.id;return this.go('relation');});}}}
  if(compact&&(rows.total>4||links.length>=5))btn(d,'더 보기',()=>{this.mode='select';return this.jump(r);});if(!compact&&rows.total>50)btn(d,'전체 관련 자료 검색',()=>{this.savedSearch={ref:S.label(r,true)};this.searchQuery='';return this.go('search');});
 }
 async reflect(item,r){
  if(!window.confirm('원본 자료를 출처로 남기고 본문 정리에 추가할까요?'))return;
  const b=S.byId.get(r.bookId),kind=r.startChapter===r.endChapter?'chapterSummary':'rangeSummary';
  let doc=[...this.repo.documents.values()].find(x=>x.kind===kind&&x.metadata?.bookId===r.bookId&&(kind==='chapterSummary'?x.metadata.chapter===r.startChapter:x.metadata.refs?.some(a=>S.refKey(a)===S.refKey(r))));
  if(!doc)doc=M.createDocument(kind,S.label(r)+' 정리',{bookId:r.bookId,chapter:r.startChapter,refs:[kind==='chapterSummary'?S.makeRef(r.bookId,r.startChapter):r]});
  const block=M.createBlock(item.text||'',{title:item.title||item.docTitle||'',refs:[r],sources:[{kind:item.kind,docId:item.docId,blockId:item.blockId,title:item.docTitle||item.title||'원본 자료'}]});doc=M.addBlock(doc,block);await this.openEditor(doc,block.id);this.session.edit(doc);
 }
 connectBlock(block,doc,controller){
  const modal=new Modal(this.app),p=modal.contentEl;head(p,'자료 연결');caption(p,'기준 블록: '+(block.title||block.text.slice(0,40)||'메모'));
  const q=input(p,'대상 구절·위키·자료 검색'),choices=mk(p,'div'),type=input(p,'관계 유형 (선택)','관련'),reason=input(p,'연결 이유 (선택)');let target=null;
  function chosen(t,label){target=t;clear(choices);caption(choices,'선택: '+label);}
  const paint=()=>{clear(choices);target=null;const r=S.parseRef(q.value);if(r)btn(choices,S.label(r),()=>chosen(r,S.label(r)));
   for(const x of this.index.search(q.value,{limit:15}).results){if(x.node?.startsWith('ref:'))continue;btn(choices,(x.title||x.docTitle||x.text?.slice(0,30)||'자료'),()=>chosen(x.node,x.title||x.docTitle||x.node));}};
  q.addEventListener('input',paint);
  btn(p,'연결 저장',async()=>{if(!target)throw Error('연결할 구절 또는 자료를 선택하세요.');if(typeof target==='object'){const v=await this.repo.validateReference(target);if(v.status!=='valid')throw Error(v.reason||'참조 확인 필요');}
   const cur=controller.getDocument(),b=M.getBlock(cur,block.id);if(!b)throw Error('원본 블록이 변경되었습니다.');const next=M.updateBlock(cur,b.id,{relations:[...b.relations,{id:M.makeId('rel'),to:target,type:type.value||'관련',reason:reason.value,origin:'user'}]});if(!controller.replaceDocument(next))throw Error('편집 중인 입력을 완료하고 다시 연결하세요.');this.editorChange(next);modal.close();});
  modal.open();
 }
 async gptPrompt(){
  const d=this.session.doc,b=this.editor?.getSelectedBlock?.();const selected=typeof b==='string'?M.getBlock(d,b):b;const refs=selected?.refs||d.metadata?.refs||[];const body=[];
  for(const r of refs.slice(0,8))body.push(S.label(r)+'\n'+await this.previewRef(r));
  const prompt=['다음 성경 본문을 문맥·원어·역사적 배경에 근거해 분석하고, 사실과 해석, 서로 다른 견해의 근거 및 불확실성을 구분해 줘. 검증할 출처를 제시해 줘.',...body,'질문: '+(selected?.text||d.title||'본문의 의미를 설명해 줘.')].join('\n\n');
  const modal=new Modal(this.app),p=modal.contentEl;head(p,'GPT 질문');caption(p,'직접 확인 후 복사하세요. 외부 서비스로 자동 전송하지 않습니다.');const t=mk(p,'textarea',null,'bs20-input');t.value=prompt;t.rows=9;btn(p,'클립보드 복사',async()=>{if(!navigator.clipboard?.writeText)throw Error('텍스트를 길게 눌러 직접 복사하세요.');await navigator.clipboard.writeText(t.value);new Notice('복사됨');});modal.open();
 }
 async toggleWiki(id,hidden){const e=this.index.getWiki(id);if(!e)throw Error('위키 문서 없음');let d=[...this.repo.documents.values()].find(d=>d.kind==='wiki'&&d.metadata?.wikiId===id);if(!d)d=M.createDocument('wiki',e.title,{wikiId:id,primaryType:e.types?.[0],wiki:{}});d={...d,metadata:{...d.metadata,wiki:{...d.metadata.wiki,hidden}}};await this.repo.save(d);this.plugin.reindex();return this.render();}
 wikiOperationForm(p){
  const source=this.index.getWiki(this.wikiId,{followRedirect:false});if(!source)throw Error('원본 위키 없음');
  const merge=this.tab==='wikiMerge';head(p,merge?'위키 병합':'위키 복제 분리');caption(p,'원본: '+source.title);const target=input(p,merge?'대상 위키 이름 또는 ID':'새 위키 이름'),chosen=new Set();
  if(!merge){caption(p,'선택한 블록과 하위 블록을 새 위키에 복제합니다. 기존 원본 및 관계는 유지합니다. 이동 분리는 아직 제공하지 않습니다.');const d=[...this.repo.documents.values()].find(d=>d.kind==='wiki'&&(d.metadata?.wikiId||d.id)===source.wikiId);for(const b of d?.blocks||[]){const l=mk(p,'label',null,'bs20-card'),c=mk(l,'input');c.type='checkbox';mk(l,'span',b.title||b.text.slice(0,100)||'빈 블록');c.addEventListener('change',()=>c.checked?chosen.add(b.id):chosen.delete(b.id));}}
  const preview=mk(p,'section');
  btn(p,'계획 미리보기',()=>{clear(preview);let plan;const docs=this.repo.documents;
   if(merge){const candidate=this.index.getWiki(target.value.trim(),{followRedirect:false})||this.index.suggest(target.value.trim(),{limit:20}).filter(x=>x.title===target.value.trim());const t=Array.isArray(candidate)?candidate.length===1?this.index.getWiki(candidate[0].wikiId):null:candidate;if(!t)throw Error('대상 위키의 정확한 이름 또는 ID를 입력하세요.');plan=W.planWikiMerge({documents:docs,sourceWiki:source,targetWiki:t});}
   else plan=W.planWikiSplit({documents:docs,sourceWiki:source,newTitle:target.value,blockIds:[...chosen],types:source.types||[]});
   caption(preview,plan.details.note);caption(preview,plan.details.sourceTitle+' → '+plan.details.targetTitle);
   btn(preview,'백업 후 실행',async()=>{if(!window.confirm('위의 범위를 확인하고 실행할까요?'))return;await this.repo.applyWikiPlan(plan,true);this.plugin.reindex();this.wikiId=plan.details.to;await this.go('wikiDetail');});
  });
 }
 wikiMeta(p){const e=this.index.getWiki(this.wikiId);if(!e)throw Error('위키 문서 없음');head(p,'위키 정보 수정');const title=input(p,'대표 이름',e.title),alias=input(p,'별칭 (쉼표 구분)',(e.aliases||[]).join(', ')),types=input(p,'분류 (쉼표 구분)',(e.types||[]).join(', '));btn(p,'저장',async()=>{let d=[...this.repo.documents.values()].find(d=>d.kind==='wiki'&&d.metadata?.wikiId===e.wikiId);const ts=types.value.split(',').map(x=>x.trim()).filter(Boolean);if(!ts.length||!title.value.trim())throw Error('대표 이름 및 분류 입력');if(!d)d=M.createDocument('wiki',title.value,{wikiId:e.wikiId,primaryType:ts[0],wiki:{}});d={...d,title:title.value,metadata:{...d.metadata,wiki:{...d.metadata.wiki,title:title.value,aliases:alias.value.split(',').map(x=>x.trim()).filter(Boolean),types:ts}}};await this.repo.save(d);this.plugin.reindex();await this.go('wikiDetail');});}
 trash(p){head(p,'휴지통');for(const f of this.repo.trashList()) {const row=mk(p,'div',null,'bs20-card');caption(row,f.path.split('/').pop());btn(row,'복원',async()=>{if(!window.confirm('자료를 복원할까요?'))return;await this.repo.restoreDocument(f.path,true);this.plugin.reindex();await this.render();});}}
 settings(p){head(p,'표시 및 관리 설정');const font=input(p,'성경 본문 글자 크기 (px)',String(this.plugin.prefs.fontSize),'number'),line=input(p,'행간',String(this.plugin.prefs.lineHeight),'number'),accent=input(p,'포인트 색상',this.plugin.prefs.accent||'#9274db','color');btn(p,'표시 설정 적용',async()=>{await this.plugin.setPrefs({fontSize:Math.max(13,Math.min(32,+font.value||17)),lineHeight:Math.max(1.2,Math.min(2.5,+line.value||1.7)),accent:accent.value});await this.render();});caption(p,'라이트·다크 색상은 현재 Obsidian 테마를 따릅니다. 동기화 설정은 변경하지 않습니다.');const bibleRoot=input(p,'성경 읽기 전용 폴더',this.repo.bibleRoot);btn(p,'성경 경로 변경',async()=>{const path=bibleRoot.value.trim().replace(/\/+$/,'');if(!path||path.split('/').some(x=>!x||x==='.'||x==='..'||x.startsWith('.'))||path.startsWith('Bible Study'))throw Error('허용되지 않은 성경 폴더');const folder=this.repo.v.getAbstractFileByPath(path);if(!folder||!Array.isArray(folder.children))throw Error('보관함 내 폴더를 선택하세요.');await this.plugin.setPrefs({bibleRoot:path});this.repo.bibleRoot=path;this.repo.refreshChapters();this.plugin.scriptureGeneration=(this.plugin.scriptureGeneration||0)+1;this.plugin.scriptureLoaded=false;this.plugin.scriptureRows=[];this.plugin.reindex();await this.render();});btn(p,'관리 Markdown 로컬 내보내기',async()=>{if(!window.confirm('Bible Study 관리 Markdown을 보관함 복구 폴더에 복사합니다. 성경 원문, 기타 노트 및 설정은 포함하지 않습니다.'))return;const x=await this.repo.exportMarkdown(true);new Notice(x.state==='complete'?'내보내기 완료: '+x.dir:'일부 복사 실패 · 기록: '+x.dir);});head(p,'데이터 진단');caption(p,'성경 장 파일 '+this.repo.chapters.size+'개 · 구조 진단 '+this.repo.diagnostics.length+'개');for(const d of this.repo.diagnostics.slice(0,100))caption(p,d.path+' · '+d.reason);btn(p,'미저장 초안 복구',()=>this.go('drafts'));btn(p,'이전 자료 초기화 검토',()=>this.go('reset'));}
 async drafts(p,token){head(p,'미저장 초안 복구');const drafts=await this.repo.recoverableDrafts();if(token!==this.epoch)return;if(!drafts.length)caption(p,'복구할 미저장 초안이 없습니다.');for(const item of drafts){const row=mk(p,'div',null,'bs20-card');mk(row,'strong',item.doc.title||'제목 없음');caption(row,item.existing?'현재 문서와 다른 초안 — 복구 사본으로 생성':'저장된 원본 없음 — 초안 복구');btn(row,'복구',async()=>{if(!window.confirm('이 초안을 복구할까요? 현재 자료는 덮어쓰지 않습니다.'))return;const result=await this.repo.restoreDraft(item.path,true);this.plugin.reindex();await this.openEditor(result.doc);});}}
 async revisions(p,token){head(p,'수정 이력');const rows=await this.repo.revisionList(this.revisionDoc);if(token!==this.epoch)return;if(!rows.length)caption(p,'저장된 이력이 없습니다.');for(const item of rows){const row=mk(p,'div',null,'bs20-card');caption(row,item.path);mk(row,'p',item.doc.blocks.map(b=>b.text).join('\n').slice(0,300));btn(row,'이 버전 복원',async()=>{if(!window.confirm('현재 자료를 백업한 뒤 이 버전으로 복원할까요?'))return;await this.repo.restoreRevision(this.revisionDoc,item.path,true);this.plugin.reindex();await this.go('library');},'bs20-danger');}}
 async editWiki(id){const e=this.index.getWiki(id);if(!e)throw Error('위키 문서를 찾을 수 없습니다.');const existing=[...this.repo.documents.values()].find(d=>d.kind==='wiki'&&d.metadata?.wikiId===id);if(existing)return this.openEditor(existing);
  const doc=M.createDocument('wiki',e.title,{wikiId:id,primaryType:e.types?.[0],wiki:{title:e.title,types:e.types||[],aliases:e.aliases||[],refs:e.refs||[],sources:e.sources||[]}});const b=M.createBlock('',{refs:e.refs||[]});await this.openEditor(M.addBlock(doc,b),b.id);
 }
 wikiDetail(p){const e=this.index.getWiki(this.wikiId);if(!e){caption(p,'위키 문서 없음');return;}head(p,e.title);caption(p,(e.types||[]).join(' · '));if(e.aliases?.length)caption(p,'별칭: '+e.aliases.join(', '));mk(p,'p',e.summary||e.description||'');for(const r of e.refs||[])btn(p,S.label(r),()=>this.jump(r),'bs20-link');btn(p,'나의 종합 정리 편집',()=>this.editWiki(e.wikiId));btn(p,'관계 탐색',()=>{this.graphNode='wiki:'+e.wikiId;return this.go('graph');});head(p,'관련 자료');for(const row of this.index.related('wiki:'+e.wikiId,{limit:50}).results)btn(p,row.title||row.docTitle||row.text?.slice(0,50)||'자료',()=>this.openRecord(row),'bs20-link');}
 relationForm(p){
  const existing=this.relationEdit&&this.repo.documents.get(this.relationEdit),old=existing?.metadata?.relations?.[0];head(p,existing?'개인 관주 수정':'개인 관주 추가');
  const a=input(p,'기준 구절',old?S.label(old.from,true):this.relationFrom||''),b=input(p,'연결 구절',old?S.label(old.to,true):''),type=selector(p,'연결 유형',['미지정','직접 인용','예언과 성취','동일 사건','동일 주제','비교 및 대조','비유 및 상징','원어 및 표현','문맥','기타'].map(x=>[x,x]),old?.type||'미지정'),reason=input(p,'연결 이유 (선택)',old?.reason||''),direction=selector(p,'관계 방향',[['both','양방향'],['forward','기준 → 연결'] ],old?.directed?'forward':'both');
  const preview=mk(p,'div');btn(p,'양쪽 본문 확인',async()=>{clear(preview);for(const v of [a.value,b.value]){const ref=S.parseRef(v);if(!ref)throw Error('구절 확인');caption(preview,S.label(ref));mk(preview,'p',await this.previewRef(ref));}});
  btn(p,'관주 저장',async()=>{const x=S.parseRef(a.value),y=S.parseRef(b.value);if(!x||!y)throw Error('양쪽 구절을 확인하세요.');if(S.refKey(x)===S.refKey(y))throw Error('동일한 범위에 관주를 만들 수 없습니다.');for(const r of [x,y]){const v=await this.repo.validateReference(r);if(v.status!=='valid')throw Error(v.reason||'실제 절을 확인할 수 없습니다.');}
   const title=S.label(x,true)+(direction.value==='forward'?' → ':' ↔ ')+S.label(y,true),rel={id:old?.id||M.makeId('rel'),from:x,to:y,type:type.value,reason:reason.value,origin:'user',directed:direction.value==='forward'};
   let d=existing?{...existing,title,metadata:{...existing.metadata,refs:[x,y],relations:[rel]}}:M.createDocument('relation',title,{refs:[x,y],relations:[rel]});if(d.blocks.length)d=M.updateBlock(d,d.blocks[0].id,{text:reason.value,refs:[x,y]});else d=M.addBlock(d,M.createBlock(reason.value,{refs:[x,y]}));await this.repo.save(d);this.relationEdit=null;this.plugin.reindex();await this.go('library');
  },'bs20-primary');
  if(existing)btn(p,'관주 삭제 (휴지통)',async()=>{if(!window.confirm('이 개인 관주를 휴지통에 보관할까요? 기본 관주는 변경하지 않습니다.'))return;await this.repo.archiveDocument(existing.id,true);this.relationEdit=null;this.plugin.reindex();await this.go('library');},'bs20-danger');
 }

 async compare(p,token){head(p,'본문 비교');const a=input(p,'구절 A',this.compareFrom||''),b=input(p,'구절 B'),target=mk(p,'div',null,'bs20-split');btn(p,'비교',async()=>{clear(target);for(const value of [a.value,b.value]){const ref=S.parseRef(value);if(!ref)throw Error('구절 확인');const col=mk(target,'section');head(col,S.label(ref));mk(col,'p',await this.previewRef(ref));if(token!==this.epoch)return;this.related(col,ref,false);}});}
 timeline(p){head(p,'성경 사건 연대표');caption(p,'성경 서술 흐름 · 논쟁적 연대를 확정하지 않음');for(const item of catalog.timeline||[]){const card=mk(p,'div',null,'bs20-card');mk(card,'strong',item.title||item.name||item.wikiId||'사건');caption(card,item.note||item.description||'');for(const r of item.refs||[]){const ref=typeof r==='string'?S.parseRef(r):r;if(ref)btn(card,S.label(ref),()=>this.jump(ref),'bs20-link');}}}
 async reset(p,token){head(p,'기존 1.x 자료 초기화 검토');caption(p,'백업 후 승인된 관리 파일만 보관 영역으로 이동합니다. 성경 원문과 기타 노트는 변경하지 않습니다.');
  const plan=await this.repo.planReset(),journals=await this.repo.resetJournals();if(token!==this.epoch)return;caption(p,plan.length+'개 후보 · 개별 파일 선택');const chosen=new Set();
  for(const item of plan){const l=mk(p,'label',null,'bs20-card'),check=mk(l,'input');check.type='checkbox';mk(l,'span',item.path);caption(l,Math.ceil(new TextEncoder().encode(item.raw).length/1024)+' KB');check.addEventListener('change',()=>check.checked?chosen.add(item.path):chosen.delete(item.path));}
  if(plan.length)btn(p,'백업 후 선택 범위 보관',async()=>{const selected=plan.filter(x=>chosen.has(x.path));if(!selected.length)throw Error('보관할 파일을 먼저 선택하세요.');if(!window.confirm('선택한 '+selected.length+'개 1.x 관리 파일을 백업하고 보관할까요? 다른 기기를 먼저 동기화하고 편집을 종료하세요.'))return;const result=await this.repo.applyReset(selected,true);new Notice('보관 '+result.moved.length+'개 · 원본 복원 가능');await this.plugin.refresh();await this.go('reset');},'bs20-danger');
  if(journals.length)head(p,'이전 초기화 복원');for(const j of journals){if(j.state==='rolled-back')continue;caption(p,j.state+' · '+j.rows.length+'개');btn(p,'초기화 이전 위치로 복원',async()=>{if(!window.confirm('기존 파일을 덮어쓰지 않고 보관 위치에서 복원할까요?'))return;const failures=await this.repo.restoreReset(j.path,true);new Notice(failures.length?'복원 실패 '+failures.length+'개 · 백업 유지':'복원 완료');await this.go('reset');});}

 }
}
class BibleStudyPlugin extends Plugin{
 async onload(){const old=typeof this.loadData==='function'?await this.loadData():null;this.prefs={fontSize:17,lineHeight:1.7,savedSearches:[],...(old?.bs2||{})};this.repo=new Repository(this.app,{bibleRoot:this.prefs.bibleRoot||'KoreanRevisedVersion'});this.index=createIndex({catalog,parseRef:S.parseRef});this.scriptureRows=[];this.scriptureLoaded=false;
  this.registerView(VIEW,leaf=>new StudyView(leaf,this));
  this.addRibbonIcon('book-open','Bible Study',()=>this.open());
  this.addCommand({id:'open-bible-study',name:'성경 연구 열기',callback:()=>this.open()});
  this.addCommand({id:'bible-study-sermon',name:'말씀 필기',callback:async()=>{const view=await this.open();await view.go('sermonNew');}});
  for(const e of ['create','modify','rename','delete'])this.registerEvent(this.app.vault.on(e,(f,oldPath)=>{const paths=[f?.path,oldPath].filter(x=>typeof x==='string');if(paths.some(p=>p.startsWith(this.repo.bibleRoot+'/'))){this.repo.refreshChapters();this.scriptureGeneration=(this.scriptureGeneration||0)+1;this.scriptureLoaded=false;this.scriptureRows=[];this.changed=true;}if(paths.some(p=>p.startsWith('Bible Study/')))this.changed=true;}));
 }
 async setPrefs(patch){this.prefs={...this.prefs,...patch};if(typeof this.saveData==='function'&&typeof this.loadData==='function'){const current=await this.loadData()||{};await this.saveData({...current,bs2:this.prefs});}}
 reindex(){this.index=createIndex({documents:[...this.repo.documents.values()],catalog,parseRef:S.parseRef,scripture:this.scriptureRows});}
 async refresh(){await this.repo.scan();this.reindex();this.changed=false;}
 async ensureScriptureIndex(){if(this.scriptureLoaded)return;if(this.scriptureLoading)return this.scriptureLoading;this.scriptureLoading=(async()=>{const generation=this.scriptureGeneration||0,rows=[];let n=0;for(const [key] of this.repo.chapters){if(generation!==(this.scriptureGeneration||0))return;const [book,c]=key.split(':').map(Number);try{const ch=await this.repo.chapter(book,c);for(const v of ch?.verses||[]){const ref=S.makeRef(book,c,v.number);if(ref)rows.push({ref,title:S.label(ref),text:v.body,path:ch.file.path});}}catch{}if(++n%20===0)await new Promise(r=>setTimeout(r,0));}if(generation!==(this.scriptureGeneration||0))return;this.scriptureRows=rows;this.scriptureLoaded=true;this.reindex();})().finally(()=>{this.scriptureLoading=null;});return this.scriptureLoading;}
 async open(){if(this.changed)await this.refresh();let leaf=this.app.workspace.getLeavesOfType(VIEW)[0];if(!leaf){leaf=this.app.workspace.getLeaf(false);await leaf.setViewState({type:VIEW,active:true});}await this.app.workspace.revealLeaf(leaf);return leaf.view;}
}
module.exports=BibleStudyPlugin;
