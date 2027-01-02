// New view shell, no direct filesystem or external network access.
const {Plugin,ItemView,Notice,Modal}=require('obsidian');
const M=require('./model'),S=require('./scripture'),{Repository,localDate,ATTACH,inRoot}=require('./repository'),{createIndex,normalizeRef}=require('./indexer'),{EditorSession}=require('./session');
const {renderEditor}=require('./editor-ui');
const Explore=require('./explore-ui');
const W=require('./wiki-ops');
const T=require('./transfer');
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
 constructor(leaf,plugin){super(leaf);this.plugin=plugin;this.repo=plugin.repo;this.tab='home';this.ref=plugin.prefs?.lastRef&&S.makeRef(plugin.prefs.lastRef.bookId,plugin.prefs.lastRef.startChapter,plugin.prefs.lastRef.startVerse,plugin.prefs.lastRef.endChapter,plugin.prefs.lastRef.endVerse)||S.makeRef(1,1,1);this.selected=[];this.mode=plugin.prefs?.mode||'select';this.editor=null;this.session=null;this.epoch=0;this.searchQuery='';this.filter='all';this.returnTab='home';this.wikiId=null;this.wikiBrowse={};this.graphNode=null;this.scrolls=new Map();}
 getViewType(){return VIEW;}getDisplayText(){return 'Bible Study';}getIcon(){return 'book-open';}
 get index(){return this.plugin.index;}
 async onOpen(){if(!this.plugin.prefs.mode&&this.contentEl.clientWidth>=760)this.mode='split';this.visibilityHandler=()=>{if(this.contentEl.ownerDocument?.visibilityState==='hidden')this.preserveOnHide().catch(e=>new Notice('초안 저장 실패: '+e.message));};this.contentEl.ownerDocument?.addEventListener?.('visibilitychange',this.visibilityHandler);await this.plugin.refresh();await this.render();}
 async onClose(){this.epoch++;this.contentEl.ownerDocument?.removeEventListener?.('visibilitychange',this.visibilityHandler);try{await this.closeEditor();}catch{try{await this.rescueEditor();new Notice('저장되지 않은 연구를 복구 영역에 보존했습니다.');}catch(e){new Notice('복구 저장 실패: '+e.message);}}clear(this.contentEl);}
 async preserveOnHide(){const s=this.session;if(!s)return;const draft=this.editor?.getDraftDocument?.()||this.editor?.getDocument()||s.doc;await s.writeDraft(draft);if(!this.editor?.hasActiveComposition?.()&&!this.pendingRemote&&!s.failed){this.editor?.flushInputs?.();await s.flush();}}
 async rescueEditor(){if(!this.session)return;const s=this.session;const draft=this.editor?.getDraftDocument?.()||this.editor?.getDocument()||s.doc;await s.abandon(draft);this.editor?.destroy?.({flush:false});this.editor=null;this.session=null;this.pendingRemote=null;this.plugin.reindex();}
 async closeEditor(){
  if(!this.session)return;const current=this.session;if(this.editor?.hasActiveComposition?.()){await current.writeDraft(this.editor.getDraftDocument());throw Error('입력 중입니다. 입력을 완료하거나 복구 초안을 보존하고 나가세요.');}this.editor?.flushInputs?.();
  if(this.pendingRemote){await this.repo.snapshot('편집 병합 대기',this.repo.files.get(current.doc.id)||current.doc.id+'.md',M.encodeDocument(this.editor.getDocument()));throw Error('입력 중 외부 변경이 있습니다. 입력을 완료하고 다시 시도하세요.');}
  try{await current.close();}catch(e){
   // Explicitly retain current input before returning error; no silent navigation/drop.
   await this.repo.snapshot('편집 복구',this.repo.files.get(current.doc.id)||current.doc.id+'.md',M.encodeDocument(current.doc));throw e;
  }
  this.editor?.destroy?.();this.editor=null;this.session=null;this.plugin.reindex();
 }
 async go(tab){const oldPanel=this.contentEl.querySelector?.('.bs20-main');if(oldPanel)this.scrolls.set(this.tab,oldPanel.scrollTop);if(this.session)await this.closeEditor();if(this.plugin.changed)await this.plugin.refresh();this.tab=tab;await this.render();const panel=this.contentEl.querySelector?.('.bs20-main');if(panel)panel.scrollTop=this.scrolls.get(tab)||0;}
 async jump(ref){if(this.session)this.rememberEditor();if(typeof ref==='string')ref=S.parseRef(ref);if(!ref)throw Error('구절을 확인하세요.');const checked=await this.repo.validateReference(ref);if(checked.status==='invalid')throw Error('현재 성경 판본과 일치하지 않는 구절입니다. '+checked.reason);this.ref=ref;this.selected=[];this.plugin.setPrefs({lastRef:ref}).catch(()=>{});await this.go('bible');}
 async openRecord(record){
  if(record?.kind==='scripture'||record?.node?.startsWith('ref:'))return this.jump(record.refs?.[0]||record.ref);
  if(record?.wikiId&&!record.blockId&&record.kind==='wiki')return this.openWiki(record.wikiId);
  if(record.blockId){const resolved=this.index.getResult(record.docId||record.id,record.blockId);if(resolved)record={...record,...resolved};}
  if(this.session&&record.docId!==this.session.doc.id)this.rememberEditor();
  const d=this.repo.documents.get(record.docId||record.id);if(!d)throw Error('원본 자료를 찾을 수 없습니다. 새로고침하세요.');
  if(d.kind==='relation'){if(d.metadata?.baseCrossrefOverride){this.baseCrossrefId=d.metadata.baseCrossrefOverride.id;return this.go('baseCrossref');}this.relationEdit=d.id;return this.go('relation');}
  return this.openEditor(d,record.blockId);
 }
 rememberEditor(){if(this.session)this.editorReturn={docId:this.session.doc.id,blockId:this.editor?.getSelectedBlock()?.id,position:this.editor?.capturePosition?.(),scroll:this.contentEl.querySelector?.('.bs20-main')?.scrollTop||0};}
 async returnToEditor(){const target=this.editorReturn;if(!target)return;await this.openRecord(target);this.editorReturn=null;this.editor?.restorePosition?.(target.position);const panel=this.contentEl.querySelector?.('.bs20-main');if(panel)panel.scrollTop=target.scroll;}
 async openWiki(id){if(this.session)this.rememberEditor();const wiki=this.index?.getWiki(id);this.wikiId=wiki?.wikiId||id;if(wiki&&!wiki.hidden){const recent=[wiki.wikiId,...(Array.isArray(this.plugin.prefs.recentWikiIds)?this.plugin.prefs.recentWikiIds:[]).filter(x=>x!==wiki.wikiId)].slice(0,12);this.plugin.setPrefs({recentWikiIds:recent}).catch(()=>{});}await this.go('wikiDetail');}
 async openEditor(doc,selectedBlock,filename){
  if(this.session)await this.closeEditor();this.returnTab=this.tab==='editor'?this.returnTab:this.tab;this.tab='editor';
  this.pendingRemote=null;this.referencePanel=null;this.session=new EditorSession(this.repo,doc,{baseRaw:this.repo.base.get(doc.id),filename,onState:s=>this.editor?.setStatus?.(s),onDocument:d=>this.receiveRemote(d),onConflict:e=>new Notice(e.message)});
  await this.render(selectedBlock);
 }
 async newDoc(kind,metadata={},title='',refs=[]){
  let doc=M.createDocument(kind,title,metadata);
  if(kind==='wiki'&&!doc.metadata.wikiId)doc.metadata.wikiId=doc.id;
  doc=M.addBlock(doc,M.createBlock('',{refs,wikiIds:metadata.wikiIds||[],sources:metadata.source?[metadata.source]:[]}));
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
  if(this.searchController){this.searchController.destroy?.();this.searchController=null;}
  const token=++this.epoch,root=this.contentEl;clear(root);root.classList.add('bs20-root');root.style?.setProperty?.('--bs20-bible-font',String(this.plugin.prefs.fontSize)+'px');root.style?.setProperty?.('--bs20-bible-line',String(this.plugin.prefs.lineHeight));if(this.plugin.prefs.accent)root.style?.setProperty?.('--bs20-accent',this.plugin.prefs.accent);
  const top=mk(root,'header',null,'bs20-top');mk(top,'h1',this.tab==='editor'?'Bible Study 편집':'Bible Study');
  if(this.tab==='editor'){btn(top,'통합 검색 열기',()=>{this.rememberEditor();return this.go('search');});btn(top,'뒤로',()=>this.go(this.returnTab));btn(top,'저장',()=>{if(this.editor?.hasActiveComposition?.())throw Error('입력을 완료한 뒤 저장하세요.');this.editor?.flushInputs?.();if(this.pendingRemote)throw Error('외부 변경과 충돌했습니다. 복구 초안을 보존하고 나가세요.');return this.session.retry();});btn(top,'Markdown으로 열기',()=>this.openNativeMarkdown());btn(top,'복구 후 나가기',async()=>{if(!window.confirm('현재 입력을 복구 초안으로 보존하고 편집을 종료할까요? 현재 저장 파일은 덮어쓰지 않습니다.'))return;await this.rescueEditor();await this.go('drafts');});if(this.session?.doc.kind==='research'||this.session?.doc.kind==='question')btn(top,'GPT 질문 복사',()=>this.gptPrompt());}
  else{if(this.editorReturn)btn(top,'이전 편집으로',()=>this.returnToEditor());const q=input(top,'','');q.placeholder='구절·위키·연구 통합 검색';q.setAttribute('aria-label','통합 검색');q.value=this.searchQuery;q.addEventListener('keydown',e=>{if(e.key==='Enter'){this.searchConditions=null;this.savedSearch=null;this.searchQuery=q.value;this.rememberRecentSearch(q.value);this.go('search').catch(e=>new Notice(e.message));}});btn(top,'검색',()=>{this.searchConditions=null;this.savedSearch=null;this.searchQuery=q.value;this.rememberRecentSearch(q.value);return this.go('search');});btn(top,'새로고침',async()=>{await this.plugin.refresh();await this.render();});btn(top,'설정',()=>this.go('settings'));}
  if(this.tab!=='editor'){
   const nav=mk(root,'nav',null,'bs20-nav');
   for(const [id,t] of [['home','홈'],['bible','성경'],['wiki','위키'],['sermon','필기'],['library','자료']]){const b=btn(nav,t,()=>this.go(id));b.setAttribute('aria-current',this.tab===id?'page':'false');}
  }
  const p=mk(root,'main',null,'bs20-main');
  try{
   if(this.tab==='editor')this.renderEdit(p,selectedBlock);
   else if(this.tab==='home')this.home(p);
   else if(this.tab==='bible')await this.bible(p,token);
   else if(this.tab==='wiki')Explore.renderWiki(p,{...this.exploreArgs(),...this.wikiBrowse,onBrowseChange:s=>{this.wikiBrowse=s;}});
   else if(this.tab==='wikiDetail')Explore.renderWikiDetail(p,{...this.exploreArgs(),wikiId:this.wikiId,onBack:()=>this.go('wiki')});
   else if(this.tab==='search'){
    const load=mk(p,'section',null,'bs20-card'),progress=caption(load,this.plugin.scriptureLoaded?'성경 본문 검색 준비됨':'성경 본문 준비 중 — 위키·개인 자료부터 검색 가능');const searchPanel=mk(p,'section');
    if(!this.plugin.scriptureLoaded)btn(load,'본문 인덱싱 중단',()=>{this.plugin.cancelScriptureIndex();progress.textContent='준비 중단 — 현재까지 읽은 부분만 검색';});
    const opts={...this.exploreArgs(),query:this.searchQuery,...(this.savedSearch||this.searchConditions||{}),onConditionsChange:c=>{this.searchConditions=c;this.searchQuery=c.query;}};
    this.savedSearch=null;this.searchController=Explore.renderSearch(searchPanel,opts);
    this.plugin.ensureScriptureIndex((done,total)=>{if(token===this.epoch)progress.textContent='성경 본문 준비 '+done+'/'+total+'장';}).then(()=>{if(token!==this.epoch)return;progress.textContent=this.plugin.scriptureLoaded?'성경 본문 준비 완료':'일부 본문 미포함 — 다시 검색에서 재시도할 수 있습니다.';this.searchController?.replaceIndex?.(this.index);}).catch(e=>{if(token===this.epoch)progress.textContent='본문 준비 실패: '+e.message;});
   }

   else if(this.tab==='sermon')this.library(p,'sermon');
   else if(this.tab==='library')this.library(p);
   else if(this.tab==='uncategorized'){head(p,'미분류 자료');let count=0;for(const d of this.repo.documents.values())for(const b of d.blocks)if(!b.wikiIds?.length&&b.text.trim()){if(++count<=200)btn(p,(d.title||labels[d.kind])+' · '+(b.title||b.text.slice(0,70)),()=>this.openRecord({docId:d.id,blockId:b.id}));}caption(p,count+'개 · 최대 200개 표시');}
   else if(this.tab==='relation')this.relationForm(p);
   else if(this.tab==='baseCrossref')this.baseCrossrefForm(p);
   else if(this.tab==='baseCrossrefs')this.baseCrossrefList(p);
   else if(this.tab==='graph')Explore.renderGraph(p,{...this.exploreArgs(),node:this.graphNode});
   else if(this.tab==='reset')await this.reset(p,token);
   else if(this.tab==='trash')this.trash(p);
   else if(this.tab==='settings')this.settings(p);
   else if(this.tab==='retention')await this.retention(p,token);
   else if(this.tab==='referenceReview')await this.referenceReview(p,token);
   else if(this.tab==='drafts')await this.drafts(p,token);
   else if(this.tab==='revisions')await this.revisions(p,token);
   else if(this.tab==='transactions')await this.transactions(p,token);
   else if(this.tab==='conflicts')await this.conflicts(p,token);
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
   onChange:d=>this.editorChange(d),onClose:()=>this.go(this.returnTab),onSave:()=>s.retry(),
   filename:this.repo.files.get(s.doc.id)?.split('/').pop()?.replace(/\.md$/,''),onFilename:async name=>{if(!name.trim())return;if(this.repo.files.has(s.doc.id)){await s.flush();await this.repo.renameDocument(s.doc.id,name,true);}else s.filename=name;},
   onConnection:(block,doc,controller)=>this.connectBlock(block,doc,controller),
   describeRelationTarget:t=>{if(typeof t==='string'&&t.startsWith('wiki:'))return this.index.getWiki(t.slice(5))?.title||t;if(typeof t==='string'&&t.startsWith('doc:'))return this.repo.documents.get(t.slice(4))?.title||t;if(typeof t==='string'&&t.startsWith('block:'))return this.index.getResult(null,t.slice(6))?.title||t;return null;},
   onRelationNavigate:t=>{if(typeof t==='string'&&t.startsWith('wiki:'))return this.openWiki(t.slice(5));if(typeof t==='string'&&t.startsWith('doc:'))return this.openRecord({docId:t.slice(4)});if(typeof t==='string'&&t.startsWith('block:'))return this.openRecord({blockId:t.slice(6)});const r=normalizeRef(t);if(r)return this.jump(r);throw Error('연결된 원본 확인 필요');},
   onSourceNavigate:src=>{if(src?.attachmentPath)return this.openAttachment(src.attachmentPath);if(src?.docId)return this.openRecord(src);if(src?.ref)return this.jump(src.ref);if(src?.wikiId)return this.openWiki(src.wikiId);},
   onQuestion:async b=>{await this.createLinkedQuestion(s,b);},
   onNavigateRef:r=>this.jump(r),onNavigateWiki:id=>this.openWiki(id),
   confirmDelete:()=>typeof window!=='undefined'&&window.confirm('원본 블록을 삭제하시겠습니까?')});
  if(s.doc.kind==='sermon'||s.doc.kind==='research'||s.doc.kind==='chapterSummary'||s.doc.kind==='question'){
   const controls=mk(p,'div',null,'bs20-row');this.splitWidth(controls,workspace,'editorSplitWidth',58);btn(controls,'본문 참고',()=>{if(this.referencePanel){this.referencePanel.hidden=!this.referencePanel.hidden;workspace.className='bs20-editor-workspace'+(this.referencePanel.hidden?'':' bs20-editor-split');return;}this.referencePanel=mk(workspace,'section',null,'bs20-reference-pane');workspace.className='bs20-editor-workspace bs20-editor-split';this.editorReferencePane(this.referencePanel);});
   if(s.doc.kind==='sermon'&&(this.plugin.prefs.sermonSplit??true)){this.referencePanel=mk(workspace,'section',null,'bs20-reference-pane');workspace.className='bs20-editor-workspace bs20-editor-split';this.editorReferencePane(this.referencePanel);}
   if(s.doc.kind==='research'||s.doc.kind==='question')btn(controls,'연구 도구',()=>this.researchTools());
   if(s.doc.kind==='question'){btn(controls,'하위 질문',()=>this.createLinkedQuestion(s,this.editor.getSelectedBlock()));btn(controls,'새 연구로 조사',()=>this.questionResearch(s));btn(controls,'기존 연구 연결',()=>this.linkQuestionStudy(s));}
   btn(controls,'선택 블록으로 독립 연구',()=>this.extractResearch());
  }
  btn(p,'PDF·이미지 첨부',()=>this.attachmentDialog());btn(p,'분류 추천·일괄 연결',()=>this.classificationDialog());

 }
 classificationDialog(){
  const modal=new Modal(this.app),p=modal.contentEl;head(p,'분류 추천·일괄 연결');caption(p,'문서 전체 분류는 하위 블록에 자동 확정되지 않습니다. 선택한 블록에만 직접 연결합니다.');
  const s=this.session,initial=this.editor.getDocument(),chosen=new Map(),blocks=new Set();
  for(const id of initial.metadata?.wikiIds||[]){const w=this.index.getWiki(id);if(w)chosen.set(id,w);}
  const q=input(p,'위키 이름·별칭 검색'),chips=mk(p,'div'),suggestions=mk(p,'div');
  const refresh=()=>{clear(chips);for(const [id,w] of chosen)btn(chips,w.title+' ×',()=>{chosen.delete(id);refresh();});};
  const paint=()=>{clear(suggestions);if(!q.value.trim())return;for(const w of this.index.suggest(q.value,{limit:15}))btn(suggestions,w.title+' · '+w.types.join(', '),()=>{chosen.set(w.wikiId,w);refresh();});};
  q.addEventListener('input',paint);refresh();
  for(const b of initial.blocks){const l=mk(p,'label',null,'bs20-row'),c=mk(l,'input');c.type='checkbox';mk(l,'span',b.title||b.text.slice(0,80)||'빈 블록');c.addEventListener('change',()=>c.checked?blocks.add(b.id):blocks.delete(b.id));}
  const apply=async(mode)=>{if(this.session!==s)throw Error('편집 화면 변경');let d=this.editor.getDocument();if(mode==='doc'){d={...d,metadata:{...d.metadata,wikiIds:[...chosen.keys()],wikiRefs:[...chosen.values()].map(w=>({id:w.wikiId,title:w.title,types:w.types}))}};}else{if(!blocks.size||!chosen.size)throw Error('블록과 위키를 선택하세요.');for(const id of blocks){const b=M.getBlock(d,id);if(!b)continue;const map=new Map((b.wikiRefs||[]).map(x=>[x.id,x])),ids=new Set(b.wikiIds||[]);for(const [wid,w] of chosen){if(mode==='add'){ids.add(wid);map.set(wid,{id:wid,title:w.title,types:w.types});}else{ids.delete(wid);map.delete(wid);}}d=M.updateBlock(d,id,{wikiIds:[...ids],wikiRefs:[...map.values()]});}}
   if(M.equal(this.editor.getDocument(),d)){modal.close();return;}if(!this.editor.replaceDocument(d))throw Error('입력 완료 후 적용하세요.');await this.editorChange(d);modal.close();};
  btn(p,'문서 전체 분류 저장',()=>apply('doc'));btn(p,'선택 블록에 직접 연결',()=>apply('add'));btn(p,'선택 블록 직접 연결 해제',()=>apply('remove'));modal.open();
 }
 async openNativeMarkdown(){
  const session=this.session;if(!session)throw Error('편집 문서를 선택하세요.');if(this.pendingRemote)throw Error('저장 충돌을 먼저 해결하세요.');
  await this.persistEditorSource(session);const path=this.repo.files.get(session.doc.id);if(!inRoot(path,ROOT))throw Error('관리 자료 경로 확인 필요');
  const f=this.repo.v.getAbstractFileByPath(path);if(!f)throw Error('저장된 Markdown 파일 없음');
  this.rememberEditor();await this.go(this.returnTab);const leaf=this.app.workspace.getLeaf(true);if(typeof leaf.openFile!=='function')throw Error('현재 환경에서 Markdown을 열 수 없습니다.');await leaf.openFile(f);
 }
 async openAttachment(path){if(!inRoot(path,ATTACH))throw Error('관리 첨부 경로 확인 필요');const f=this.repo.v.getAbstractFileByPath(path);if(!f)throw Error('첨부 파일 없음');const leaf=this.app.workspace.getLeaf(true);if(typeof leaf.openFile!=='function')throw Error('현재 환경에서 첨부 파일을 직접 열 수 없습니다.');await leaf.openFile(f);}
 attachmentDialog(){const modal=new Modal(this.app),p=modal.contentEl;head(p,'PDF·이미지 첨부');caption(p,'Goodnotes 등에서 직접 내보낸 PDF·이미지 파일 (50MB 이하). 선택한 파일만 보관함에 복사하고 자동 인식하거나 업로드하지 않습니다.');const file=mk(p,'input');file.type='file';file.accept='.pdf,.png,.jpg,.jpeg,.webp,.heic,.heif,.gif';btn(p,'선택 블록에 첨부',async()=>{const chosen=file.files?.[0];if(!chosen)throw Error('첨부 파일 선택');if(this.editor.hasActiveComposition?.())throw Error('입력을 완료하고 첨부하세요.');const s=this.session,block=this.editor.getSelectedBlock();if(!block)throw Error('첨부할 블록 선택');const source=await this.repo.importAttachment(chosen,s.doc.id);if(this.session!==s||!this.editor)throw Error('편집 화면 변경 — 파일만 첨부 폴더에 보존되었습니다.');const cur=this.editor.getDocument(),b=M.getBlock(cur,block.id);if(!b)throw Error('블록 변경 — 파일만 첨부 폴더에 보존되었습니다.');const next=M.updateBlock(cur,b.id,{sources:[...b.sources,source]});if(!this.editor.replaceDocument(next))throw Error('입력 완료 후 연결하세요. 파일은 첨부 폴더에 보존됩니다.');await this.editorChange(next);modal.close();});modal.open();}
 async persistEditorSource(session){if(this.editor?.hasActiveComposition?.())throw Error('입력을 완료한 뒤 진행하세요.');this.editor?.flushInputs?.();if(!this.repo.files.has(session.doc.id))session.edit(this.editor.getDocument());await session.flush();return session.doc;}
 async createLinkedQuestion(session,b){const source=await this.persistEditorSource(session);const block=b&&M.getBlock(source,b.id),refs=block?.refs||source.metadata?.refs||[],link={docId:source.id,title:source.title,kind:source.kind,...(block?{blockId:block.id}:{})};await this.closeEditor();let doc=M.createDocument('question','',{status:'미해결',refs,source:link,...(source.kind==='question'?{parentQuestionId:source.id}:{})});doc=M.addBlock(doc,M.createBlock('',{refs,sources:[link],relations:[{id:M.makeId('rel'),to:block?'block:'+block.id:'doc:'+source.id,type:source.kind==='question'?'하위 질문':'질문 근거',origin:'user',directed:true}]}));await this.openEditor(doc,doc.blocks[0].id);this.session.edit(doc);}
 async questionResearch(session){const source=await this.persistEditorSource(session),refs=source.metadata?.refs||source.blocks.flatMap(b=>b.refs);await this.closeEditor();let doc=M.createDocument('research','질문 연구: '+(source.title||'제목 없음'),{refs,questionIds:[source.id]});doc=M.addBlock(doc,M.createBlock('',{refs,sources:[{docId:source.id,title:source.title,kind:'question'}],relations:[{id:M.makeId('rel'),to:'doc:'+source.id,type:'질문 조사',origin:'user'}]}));await this.openEditor(doc,doc.blocks[0].id);this.session.edit(doc);}
 linkQuestionStudy(session){const modal=new Modal(this.app),p=modal.contentEl;head(p,'기존 연구 연결');const q=input(p,'연구 검색'),results=mk(p,'section');const paint=()=>{clear(results);for(const d of [...this.repo.documents.values()].filter(x=>x.kind==='research'&&(x.title+' '+x.blocks.map(b=>b.text).join(' ')).includes(q.value)).slice(0,30))btn(results,d.title||'제목 없음',async()=>{const cur=this.editor.getDocument(),b=this.editor.getSelectedBlock();if(!b)throw Error('질문 블록을 선택하세요.');const next=M.updateBlock(cur,b.id,{relations:[...b.relations,{id:M.makeId('rel'),to:'doc:'+d.id,type:'질문 조사',origin:'user'}],sources:[...b.sources,{docId:d.id,title:d.title,kind:'research'}]});if(!this.editor.replaceDocument(next))throw Error('편집 완료 후 다시 시도하세요.');await this.editorChange(next);modal.close();});};q.addEventListener('input',paint);paint();modal.open();}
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
  const session=this.session,source=this.editor.getDocument(),selected=this.editor.getSelectedBlock();if(!selected)throw Error('블록 선택 필요');
  const modal=new Modal(this.app),p=modal.contentEl;head(p,'독립 연구 분리');caption(p,'선택 블록과 하위 블록을 새 연구 문서로 분리합니다.');
  const title=input(p,'새 연구 제목',selected.title||'독립 연구'),mode=selector(p,'처리 방식',[['move','이동 — 기존 블록 ID·연결 유지'],['copy','복제 — 원본 유지 및 새 ID']],'move');
  const chosen=new Set([selected.id]);for(const b of source.blocks){const l=mk(p,'label',null,'bs20-row'),c=mk(l,'input');c.type='checkbox';c.checked=chosen.has(b.id);mk(l,'span',b.title||b.text.slice(0,80)||'빈 블록');c.addEventListener('change',()=>c.checked?chosen.add(b.id):chosen.delete(b.id));}
  btn(p,'범위 확인 및 실행',async()=>{if(!chosen.size)throw Error('선택한 블록 없음');if(!window.confirm('선택한 블록과 하위 블록을 '+(mode.value==='move'?'이동':'복제')+'합니다. 변경 전 상태를 복구 영역에 저장합니다. 계속할까요?'))return;
   this.editor.flushInputs?.();if(!this.repo.files.has(source.id))session.edit(this.editor.getDocument());await session.flush();await this.closeEditor();
   const latest=this.repo.documents.get(source.id);if(!latest)throw Error('원본 저장 확인 필요');
   const plan=T.transferPlan(latest,[...chosen],{title:title.value.trim(),mode:mode.value});const result=await this.repo.applyDocumentTransaction(plan.writes,{confirmed:true,requiresCurrent:plan.requiresCurrent,label:'독립 연구 분리'});
   modal.close();this.plugin.reindex();await this.openEditor(result.docs.at(-1),plan.next.blocks[0].id);
  });modal.open();
 }

 receiveRemote(doc){
  if(!this.editor)return;
  const local=this.editor.getDocument();
  if(M.equal(local,doc)){this.pendingRemote=null;return;}
  if(this.editor.replaceDocument(doc,{origin:'external'})){this.pendingRemote=null;return;}
  this.pendingRemote={base:local,remote:doc};this.editor.setStatus('외부 변경 대기 — 현재 입력 보존');
 }
 async editorChange(doc){
  const s=this.session;if(!s||s.closed)return;
  if(!this.pendingRemote){s.edit(doc);return;}
  const {base,remote}=this.pendingRemote,merged=M.mergeDocuments(base,doc,remote);
  if(!merged.ok){
   const path=this.repo.files.get(doc.id)||doc.id+'.md';await this.repo.snapshot('외부 병합 내 초안',path,M.encodeDocument(doc));await this.repo.snapshot('외부 병합 저장본',path,M.encodeDocument(remote));
   s.failed=Error('입력 중 외부 수정과 충돌했습니다. 두 버전을 복구 영역에 보존했습니다.');s.failed.name='MergeConflict';this.editor.setStatus('충돌 — 복구 필요');throw s.failed;
  }
  if(!M.equal(doc,merged.doc)&&!this.editor.replaceDocument(merged.doc,{origin:'external'}))throw Error('입력을 완료한 뒤 다시 저장하세요.');
  this.pendingRemote=null;s.edit(merged.doc);
 }
 async previewRef(r){if(typeof r==='string')r=S.parseRef(r);if(!r)return '';const check=await this.repo.validateReference(r);if(check.status==='invalid')return '현재 판본의 구절 범위와 일치하지 않습니다.';const parts=[];
  for(let c=r.startChapter;c<=r.endChapter&&c<r.startChapter+10;c++){const p=await this.repo.chapter(r.bookId,c);if(!p){parts.push('본문 없음');continue;}parts.push(...p.verses.filter(v=>(c!==r.startChapter||!r.startVerse||v.number>=r.startVerse)&&(c!==r.endChapter||!r.endVerse||v.number<=r.endVerse)).map(v=>c+':'+v.number+' '+v.body));}
  if(r.endChapter>=r.startChapter+10)parts.push('… 처음 10장만 미리 표시합니다. 나머지는 성경 탐색 또는 본문 참고에서 장별로 확인하세요.');
  return parts.join('\n');
 }
 exploreArgs(){return {index:this.index,recentWikiIds:this.plugin.prefs.recentWikiIds,parseRef:S.parseRef,formatRef:r=>S.label(r),bookName:id=>S.byId.get(id)?.name,onNewQuestion:w=>this.newDoc('question',{status:'미해결',wikiIds:[w.wikiId],source:{wikiId:w.wikiId,title:w.title}},'',w.refs||[]),onOpenGraph:node=>{this.graphNode=node;return this.go('graph');},onOpenTimeline:()=>this.go('timeline'),onBrowseChildren:id=>{this.wikiBrowse={category:'*',parentId:id};return this.go('wiki');},onMergeWiki:id=>{this.wikiId=id;return this.go('wikiMerge');},onSplitWiki:id=>{this.wikiId=id;return this.go('wikiSplit');},onToggleWikiHidden:(id,hidden)=>this.toggleWiki(id,hidden),onEditWikiMetadata:id=>{this.wikiId=id;return this.go('wikiMeta');},onSaveSearch:async conditions=>{this.rememberRecentSearch(conditions.query);const items=[...(this.plugin.prefs.savedSearches||[]),conditions].slice(-20);await this.plugin.setPrefs({savedSearches:items});new Notice('검색 조건 저장됨');},onOpenRecord:r=>this.openRecord(r),onOpenRef:r=>this.jump(r),onOpenWiki:id=>this.openWiki(id),onNewWiki:()=>this.newDoc('wiki',{types:['사용자 정의']},''),onRefresh:()=>this.plugin.refresh(),onEditWiki:id=>this.editWiki(id),onExportWiki:id=>this.exportWiki(id)};}
 rememberRecentSearch(q){q=String(q||'').trim();if(!q)return;const recent=[q,...(this.plugin.prefs.recentSearches||[]).filter(x=>x!==q)].slice(0,10);this.plugin.setPrefs({recentSearches:recent}).catch(()=>{});}
 async toggleBookmark(ref){const current=this.plugin.prefs.bookmarks||[],k=S.refKey(ref),has=current.some(r=>S.refKey(r)===k);await this.plugin.setPrefs({bookmarks:has?current.filter(r=>S.refKey(r)!==k):[...current,ref]});new Notice(has?'즐겨찾기 제거':'즐겨찾기 추가');await this.render();}
 home(p){head(p,'이어서 연구하기');btn(p,S.label(this.ref),()=>this.go('bible'),'bs20-feature');const g=mk(p,'div',null,'bs20-grid');
  btn(g,'새 말씀 필기',()=>this.go('sermonNew'));btn(g,'새 개인 연구',()=>this.newDoc('research'));btn(g,'질문 등록',()=>this.newDoc('question',{status:'미해결'}));btn(g,'관주 추가',()=>{this.relationEdit=null;this.relationFrom=null;return this.go('relation');});
  const bookmarks=this.plugin.prefs.bookmarks||[];if(bookmarks.length){head(p,'즐겨찾기 구절');for(const r of bookmarks)btn(p,S.label(r),()=>this.jump(r));}const searches=this.plugin.prefs.recentSearches||[];if(searches.length){head(p,'최근 검색');for(const q of searches)btn(p,q,()=>{this.searchConditions=null;this.savedSearch=null;this.searchQuery=q;return this.go('search');});}
  head(p,'최근 작업');for(const d of [...this.repo.documents.values()].slice(-8).reverse())this.docCard(p,d);
  head(p,'관리');btn(p,'구절 연결 검토',()=>this.go('referenceReview'));btn(p,'미분류 자료',()=>this.go('uncategorized'));btn(p,'미해결 질문',()=>{this.filter='question';this.questionFilter='미해결';this.go('library');});btn(p,'이전 자료 초기화 검토',()=>this.go('reset'));btn(p,'미저장 초안 복구',()=>this.go('drafts'));for(const saved of this.plugin.prefs.savedSearches||[])btn(p,'저장 검색: '+(saved.query||saved.ref||saved.wiki||saved.kind||'상세 조건'),()=>{this.savedSearch=saved;this.searchQuery=saved.query||'';return this.go('search');});
  if(this.repo.diagnostics.length)caption(p,'확인 필요한 파일 '+this.repo.diagnostics.length+'개');
  const info=mk(p,'details');mk(info,'summary','기본 위키 자료 및 출처');caption(info,catalog.coverage?.note||'기본 데이터는 제한된 시드입니다.');if(catalog.expandedCoverage)caption(info,catalog.expandedCoverage.note);for(const x of catalog.sources||[])caption(info,[x.title,x.attribution||x.license,x.url,x.licenseUrl,x.mirror].filter(Boolean).join(' · '));
 }
 docCard(p,d){const row=mk(p,'div',null,'bs20-card');btn(row,d.title||dateLabel(d)||labels[d.kind]||'제목 없음',()=>this.openRecord({docId:d.id,kind:d.kind}),'bs20-title-btn');caption(row,labels[d.kind]+(d.kind==='sermon'?' · '+dateLabel(d):''));if(this.tab==='library'||this.tab==='sermon'){btn(row,'수정 이력',()=>{this.revisionDoc=d.id;return this.go('revisions');});btn(row,'보관 휴지통',async()=>{if(!window.confirm('원본 문서를 휴지통에 보관할까요? 연결된 화면에서도 사라집니다.'))return;await this.repo.archiveDocument(d.id,true);this.plugin.reindex();await this.render();},'bs20-danger');}}
 library(p,kind){head(p,kind==='sermon'?'말씀 필기':'자료 관리');if(kind==='sermon')btn(p,'새 말씀 필기',()=>this.go('sermonNew'),'bs20-primary');else{
    const filter=selector(p,'자료 유형',[['all','전체'],...Object.entries(labels)],this.filter);filter.addEventListener('change',()=>{this.filter=filter.value;this.render();});
    btn(p,'새 연구',()=>this.newDoc('research'));btn(p,'질문 추가',()=>this.newDoc('question',{status:'미해결'}));btn(p,'개인 관주',()=>{this.relationEdit=null;this.relationFrom=null;return this.go('relation');});btn(p,'연대표',()=>this.go('timeline'));btn(p,'기본 관주 개인 설정',()=>this.go('baseCrossrefs'));btn(p,'휴지통',()=>this.go('trash'));btn(p,'미저장 초안',()=>this.go('drafts'));btn(p,'구절 연결 검토',()=>this.go('referenceReview'));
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
  btn(nav,'즐겨찾기 '+((this.plugin.prefs.bookmarks||[]).some(r=>S.refKey(r)===S.refKey(this.ref))?'해제':'추가'),()=>this.toggleBookmark(this.ref));
  btn(nav,'이전 장',()=>{if(this.ref.startChapter>1)return this.jump(S.makeRef(b.id,this.ref.startChapter-1));});btn(nav,'다음 장',()=>{if(this.ref.startChapter<b.chapters)return this.jump(S.makeRef(b.id,this.ref.startChapter+1));});
  const mode=selector(p,'화면',[['read','읽기'],['inline','본문 삽입'],['select','구절 선택'],['split','분할']],this.mode);mode.addEventListener('change',()=>{this.mode=mode.value;this.plugin.setPrefs({mode:this.mode}).catch(()=>{});this.render();});
  const parsed=await this.repo.chapter(b.id,this.ref.startChapter);if(token!==this.epoch)return;
  if(!parsed){caption(p,'기존 성경 본문이 없습니다. 보관함 성경 경로를 확인하세요.');return;}
  const sizing=this.mode==='split'?mk(p,'div',null,'bs20-row'):null;const work=mk(p,'div',null,this.mode==='split'?'bs20-split bs20-bible-split':'bs20-stack');if(sizing)this.splitWidth(sizing,work,'bibleSplitWidth',50);const left=mk(work,'section',null,'bs20-scripture');const right=this.mode==='split'?mk(work,'section',null,'bs20-details'):null;
  head(left,b.name+' '+this.ref.startChapter+'장');
  if(parsed.warnings.length)caption(left,'본문 형식 경고 '+parsed.warnings.length+'개 · 원본 변경 없음');
  const selectedSet=new Set(this.selected);
  for(const v of parsed.verses){
   const r=S.makeRef(b.id,this.ref.startChapter,v.number),row=mk(left,'div',null,'bs20-verse');
   if(this.mode!=='read'){
    const ch=mk(row,'input');ch.type='checkbox';ch.checked=selectedSet.has(v.number);ch.setAttribute('aria-label',v.number+'절 선택');ch.addEventListener('change',()=>{if(ch.checked)this.selected.push(v.number);else this.selected=this.selected.filter(x=>x!==v.number);});
   }
   if(this.mode==='read'){mk(row,'div',v.number+' '+v.body);}else btn(row,v.number+' '+v.body,()=>{this.ref=r;this.render();},'bs20-verse-btn');
   if(this.mode==='inline'){const detail=mk(row,'details',null,'bs20-inline-details');mk(detail,'summary','관련 정리·연구·관주');let loaded=false;detail.addEventListener('toggle',()=>{if(detail.open&&!loaded){loaded=true;const target=mk(detail,'section');this.related(target,r,true);}});}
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
 splitWidth(p,target,key,initial){
  const current=Math.max(30,Math.min(70,Number(this.plugin.prefs[key])||initial));target.style?.setProperty?.('--bs20-split-left',current+'%');
  const label=mk(p,'label',null,'bs20-split-control'),text=mk(label,'span','왼쪽 패널 '+current+'%'),slider=mk(label,'input');slider.type='range';slider.min='30';slider.max='70';slider.step='5';slider.value=String(current);slider.setAttribute('aria-label','분할 패널 너비');
  slider.addEventListener('input',()=>{const n=Math.max(30,Math.min(70,Number(slider.value)||initial));target.style?.setProperty?.('--bs20-split-left',n+'%');text.textContent='왼쪽 패널 '+n+'%';});slider.addEventListener('change',()=>this.plugin.setPrefs({[key]:Math.max(30,Math.min(70,Number(slider.value)||initial))}).catch(e=>new Notice(e.message)));
 }
 related(p,r,compact,scope=''){
  if(!compact){const controls=mk(p,'div',null,'bs20-row'),scopeField=selector(controls,'관련 자료 범위',[['','직접·간접 모두'],['direct','직접 연결'],['indirect','간접 연결']],scope),content=mk(p,'section');scopeField.addEventListener('change',()=>{clear(content);this.relatedRows(content,r,false,scopeField.value);});return this.relatedRows(content,r,false,scope);}
  return this.relatedRows(p,r,true,'direct');
 }
 relatedRows(p,r,compact,scope){
  const rows=this.index.related(r,{kinds:Object.keys(labels),includeIndirect:scope!=='direct',connectionScope:scope,limit:compact?4:80});
  const links=this.index.neighbors(r,{limit:compact?5:100}).filter(x=>x.node.startsWith('ref:'));
  if(compact&&!rows.total&&!links.length)return;
  const d=mk(p,'div',null,'bs20-related');caption(d,S.label(r)+' · 관련 '+rows.total+'개');const picked=new Map(),groups=new Map();
  for(const item of rows.results){
   if(item.kind==='scripture')continue;
   if(!groups.has(item.kind)){const section=mk(d,'section',null,'bs20-related-group');caption(section,(labels[item.kind]||'위키')+' · '+rows.results.filter(x=>x.kind===item.kind).length+'개');groups.set(item.kind,section);}
   const row=mk(groups.get(item.kind),'div',null,'bs20-related-item');btn(row,(labels[item.kind]||'위키')+' · '+(item.title||item.docTitle||item.text?.slice(0,45)||'자료'),()=>this.openRecord(item),'bs20-link');if(item.text)mk(row,'p',String(item.text).slice(0,compact?160:360),'bs20-related-text');caption(row,item.direct===false?'간접 연결':'직접 연결');
   if(!compact&&item.blockId&&item.docId){const source=this.repo.documents.get(item.docId),block=source&&M.getBlock(source,item.blockId);if(block?.refs.some(x=>S.overlaps(x,r)))btn(row,'구절 연결 해제',()=>this.unlinkVerse(item,r));btn(row,'원본 블록 삭제',()=>this.deleteRelatedBlock(item),'bs20-danger');}
   if(!compact&&item.blockId&&['research','sermon'].includes(item.kind)){const c=mk(row,'input');c.type='checkbox';c.setAttribute('aria-label','정리 반영 후보 선택');c.addEventListener('change',()=>c.checked?picked.set(item.blockId,item):picked.delete(item.blockId));btn(row,'정리에 반영',()=>this.reflect(item,r));btn(row,'원본 참조만',()=>this.reflectSources([item],r,'reference'));btn(row,'기존 주석 근거',()=>this.reflectSources([item],r,'evidence'));}
  }
  if(!compact&&rows.results.some(x=>x.blockId&&['research','sermon'].includes(x.kind)))btn(d,'선택 자료 모아 정리',()=>{if(!picked.size)throw Error('반영할 자료를 선택하세요.');return this.reflectSources([...picked.values()],r,'reference');});
  if(links.length){caption(d,'관주');for(const link of links){const rr=normalizeRef(link.node);if(!rr)continue;const row=mk(d,'div',null,'bs20-row');btn(row,S.label(rr),()=>this.jump(rr),'bs20-link');caption(row,(link.edge.origin==='base'?'기본':'개인')+' · '+link.edge.type+(link.edge.directed?(link.reverse?' · 역방향':' · 정방향'):'')+(link.edge.reason?' · '+link.edge.reason:'')+(link.edge.sourceDetails?.sourceId?' · '+link.edge.sourceDetails.sourceId:''));if(link.edge.personalNote)caption(row,'개인 설명: '+link.edge.personalNote);if(link.edge.origin==='base'&&this.index.baseCrossref(link.edge.id))btn(row,'기본 관주 설정',()=>{this.baseCrossrefId=link.edge.id;return this.go('baseCrossref');});if(link.edge.origin!=='base'){const doc=[...this.repo.documents.values()].find(d=>d.kind==='relation'&&d.metadata?.relations?.some(r=>r.id===link.edge.id));if(doc)btn(row,'관주 수정',()=>{this.relationEdit=doc.id;return this.go('relation');});}}}
  if(compact&&(rows.total>4||links.length>=5))btn(d,'더 보기',()=>{this.mode='select';return this.jump(r);});if(!compact&&rows.total>80)btn(d,'전체 관련 자료 검색',()=>{this.savedSearch={ref:S.label(r,true),includeIndirect:scope!=='direct'};this.searchQuery='';return this.go('search');});
 }
 async unlinkVerse(item,r){const doc=this.repo.documents.get(item.docId),b=doc&&M.getBlock(doc,item.blockId);if(!b)throw Error('원본 블록 없음');const matches=b.refs.filter(x=>S.overlaps(x,r));if(!matches.length)throw Error('직접 구절 연결 없음. 문서나 위키의 간접 연결을 확인하세요.');const modal=new Modal(this.app),p=modal.contentEl;head(p,'구절 연결 해제');caption(p,'연결된 범위 전체를 해제합니다. 메모 본문과 다른 연결은 삭제하지 않습니다.');for(const ref of matches)btn(p,S.label(ref),async()=>{if(!window.confirm(S.label(ref)+' 연결을 해제할까요? 해당 범위 전체에서 연결이 사라질 수 있습니다.'))return;const live=this.repo.documents.get(doc.id);if(!M.equal(live,doc))throw Error('다른 변경을 먼저 확인하세요.');const next=M.updateBlock(doc,b.id,{refs:b.refs.filter(x=>S.refKey(x)!==S.refKey(ref))});await this.repo.save(next,{baseRaw:this.repo.base.get(doc.id),strict:true});modal.close();this.plugin.reindex();await this.render();});modal.open();}
 async deleteRelatedBlock(item){const doc=this.repo.documents.get(item.docId),b=doc&&M.getBlock(doc,item.blockId);if(!b)throw Error('원본 블록 없음');if(!window.confirm('이 블록 원문을 삭제하면 연결된 모든 성경·위키·검색 화면에서도 사라집니다. 하위 블록은 유지하고 수정 이력을 남깁니다. 삭제할까요?'))return;const raw=this.repo.base.get(doc.id);await this.repo.snapshot('수정 이력',this.repo.files.get(doc.id),raw);const next=M.deleteBlock(doc,b.id,{reparentChildren:true});await this.repo.save(next,{baseRaw:raw,strict:true});this.plugin.reindex();await this.render();}
 async reflectSources(items,r,mode){if(!items.length)return;const title=S.label(r)+' 정리',kind=r.startChapter===r.endChapter?'chapterSummary':'rangeSummary';let doc=[...this.repo.documents.values()].find(x=>x.kind===kind&&x.metadata?.bookId===r.bookId&&(kind==='chapterSummary'?x.metadata.chapter===r.startChapter:x.metadata.refs?.some(a=>S.refKey(a)===S.refKey(r))));
  if(!doc)doc=M.createDocument(kind,title,{bookId:r.bookId,chapter:r.startChapter,refs:[kind==='chapterSummary'?S.makeRef(r.bookId,r.startChapter):r]});
  const sources=items.map(item=>({kind:item.kind,docId:item.docId,blockId:item.blockId,title:item.docTitle||item.title||'원본 자료'}));
  if(mode==='evidence'){const modal=new Modal(this.app),p=modal.contentEl;head(p,'기존 주석에 근거 연결');const matches=doc.blocks.filter(b=>b.refs.some(x=>S.overlaps(x,r)));if(!matches.length)caption(p,'현재 범위에 기존 주석이 없습니다. 원본 참조 블록으로 추가하세요.');for(const b of matches)btn(p,b.title||b.text.slice(0,80)||'빈 주석',async()=>{const next=M.updateBlock(doc,b.id,{sources:[...new Map([...b.sources,...sources].map(x=>[JSON.stringify(x),x])).values()]});modal.close();await this.openEditor(next,b.id);this.session.edit(next);});modal.open();return;}
  if(!window.confirm('원문을 복제하지 않고 선택한 '+items.length+'개 자료를 출처로만 연결할까요?'))return;
  const b=M.createBlock('',{title:'관련 자료 정리',refs:[r],sources});doc=M.addBlock(doc,b);await this.openEditor(doc,b.id);this.session.edit(doc);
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
  const q=input(p,'대상 구절·위키·자료 검색'),choices=mk(p,'div'),type=input(p,'관계 유형 (선택)','관련'),reason=input(p,'연결 이유 (선택)');let target=null,targetTitle='';
  function chosen(t,label){target=t;targetTitle=label;clear(choices);caption(choices,'선택: '+label);}
  const paint=()=>{clear(choices);target=null;const r=S.parseRef(q.value);if(r)btn(choices,S.label(r),()=>chosen(r,S.label(r)));
   for(const x of this.index.search(q.value,{limit:15}).results){if(x.node?.startsWith('ref:'))continue;btn(choices,(x.title||x.docTitle||x.text?.slice(0,30)||'자료'),()=>chosen(x.node,x.title||x.docTitle||x.node));}};
  q.addEventListener('input',paint);
  btn(p,'연결 저장',async()=>{if(!target)throw Error('연결할 구절 또는 자료를 선택하세요.');if(typeof target==='object'){const v=await this.repo.validateReference(target);if(v.status!=='valid')throw Error(v.reason||'참조 확인 필요');}
   const cur=controller.getDocument(),b=M.getBlock(cur,block.id);if(!b)throw Error('원본 블록이 변경되었습니다.');const next=M.updateBlock(cur,b.id,{relations:[...b.relations,{id:M.makeId('rel'),to:target,targetTitle,type:type.value||'관련',reason:reason.value,origin:'user'}]});if(!controller.replaceDocument(next))throw Error('편집 중인 입력을 완료하고 다시 연결하세요.');this.editorChange(next);modal.close();});
  modal.open();
 }
 async gptPrompt(){
  const d=this.session.doc,b=this.editor?.getSelectedBlock?.();const selected=typeof b==='string'?M.getBlock(d,b):b;const refs=selected?.refs||d.metadata?.refs||[];const body=[];
  for(const r of refs.slice(0,8))body.push(S.label(r)+'\n'+await this.previewRef(r));
  const prompt=['다음 성경 본문을 문맥·원어·역사적 배경에 근거해 분석하고, 사실과 해석, 서로 다른 견해의 근거 및 불확실성을 구분해 줘. 검증할 출처를 제시해 줘.',...body,'질문: '+(selected?.text||d.title||'본문의 의미를 설명해 줘.')].join('\n\n');
  const modal=new Modal(this.app),p=modal.contentEl;head(p,'GPT 질문');caption(p,'직접 확인 후 복사하세요. 외부 서비스로 자동 전송하지 않습니다.');const t=mk(p,'textarea',null,'bs20-input');t.value=prompt;t.rows=9;btn(p,'클립보드 복사',async()=>{if(!navigator.clipboard?.writeText)throw Error('텍스트를 길게 눌러 직접 복사하세요.');await navigator.clipboard.writeText(t.value);new Notice('복사됨');});modal.open();
 }
 async toggleWiki(id,hidden){const e=this.index.getWiki(id);if(!e)throw Error('위키 문서 없음');let d=[...this.repo.documents.values()].find(d=>d.kind==='wiki'&&(d.metadata?.wikiId||d.id)===id);if(!d)d=M.createDocument('wiki',e.title,{wikiId:id,primaryType:e.types?.[0],wiki:{}});d={...d,metadata:{...d.metadata,hidden,wiki:{...d.metadata.wiki,hidden}}};await this.repo.save(d);this.plugin.reindex();return this.render();}
 wikiOperationForm(p){
  const source=this.index.getWiki(this.wikiId,{followRedirect:false});if(!source)throw Error('원본 위키 없음');
  const merge=this.tab==='wikiMerge';head(p,merge?'위키 병합':'위키 복제 분리');caption(p,'원본: '+source.title);const target=input(p,merge?'대상 위키 이름 또는 ID':'새 위키 이름'),chosen=new Set();
  if(!merge){caption(p,'선택 블록과 하위 블록을 새 위키로 이동하거나 복제할 수 있습니다.');const d=[...this.repo.documents.values()].find(d=>d.kind==='wiki'&&(d.metadata?.wikiId||d.id)===source.wikiId);for(const b of d?.blocks||[]){const l=mk(p,'label',null,'bs20-card'),c=mk(l,'input');c.type='checkbox';mk(l,'span',b.title||b.text.slice(0,100)||'빈 블록');c.addEventListener('change',()=>c.checked?chosen.add(b.id):chosen.delete(b.id));}}
  const splitMode=merge?null:selector(p,'처리 방식',[['move','이동 — ID·연결 유지'],['copy','복제 — 새 ID']],'move');
  const preview=mk(p,'section');
  btn(p,'계획 미리보기',()=>{clear(preview);let plan;const docs=this.repo.documents;
   if(merge){const candidate=this.index.getWiki(target.value.trim(),{followRedirect:false})||this.index.suggest(target.value.trim(),{limit:20}).filter(x=>x.title===target.value.trim());const t=Array.isArray(candidate)?candidate.length===1?this.index.getWiki(candidate[0].wikiId):null:candidate;if(!t)throw Error('대상 위키의 정확한 이름 또는 ID를 입력하세요.');plan=W.planWikiMerge({documents:docs,sourceWiki:source,targetWiki:t});}
   else if(splitMode.value==='move'){const d=[...docs.values()].find(d=>d.kind==='wiki'&&(d.metadata?.wikiId||d.id)===source.wikiId);if(!d||!target.value.trim())throw Error('원본 위키와 새 이름을 확인하세요.');const move=T.transferPlan(d,[...chosen],{kind:'wiki',title:target.value.trim(),mode:'move',metadata:{types:source.types||[],primaryType:source.types?.[0]||'사용자 정의'}});plan={transfer:move,details:{from:source.wikiId,to:move.next.metadata.wikiId,note:move.blockCount+'개 블록 및 하위 블록을 이동. 원본 ID를 유지하고 작업 전 백업을 보관합니다.',sourceTitle:source.title,targetTitle:target.value}};}
   else plan=W.planWikiSplit({documents:docs,sourceWiki:source,newTitle:target.value,blockIds:[...chosen],types:source.types||[]});
   caption(preview,plan.details.note);caption(preview,plan.details.sourceTitle+' → '+plan.details.targetTitle);
   btn(preview,'백업 후 실행',async()=>{if(!window.confirm('위의 범위를 확인하고 실행할까요?'))return;if(plan.transfer)await this.repo.applyDocumentTransaction(plan.transfer.writes,{confirmed:true,label:'위키 분리',requiresCurrent:plan.transfer.requiresCurrent});else await this.repo.applyWikiPlan(plan,true);this.plugin.reindex();this.wikiId=plan.details.to;await this.go('wikiDetail');});
  });
 }
 wikiMeta(p){
  const e=this.index.getWiki(this.wikiId);if(!e)throw Error('위키 문서 없음');head(p,'위키 정보 수정');
  const title=input(p,'대표 이름',e.title),alias=input(p,'별칭 (쉼표 구분)',(e.aliases||[]).join(', ')),types=input(p,'분류 (쉼표 구분)',(e.types||[]).join(', ')),refs=input(p,'관련 구절 (쉼표 구분)',(e.refs||[]).map(r=>S.label(r,true)).join(', ')),evidence=input(p,'추가 근거·출처 (선택)');
  const parents=new Set(e.parents||[]),parentList=mk(p,'section'),parentQ=input(p,'상위 위키 검색'),candidates=mk(p,'section');
  function uniq(list){return [...new Set(list.filter(Boolean))];}
  const showParents=()=>{clear(parentList);caption(parentList,'상위 분류 '+parents.size+'개');for(const id of parents)btn(parentList,(this.index.getWiki(id)?.title||id)+' ×',()=>{parents.delete(id);showParents();});};
  const findParents=()=>{clear(candidates);if(!parentQ.value.trim())return;for(const w of this.index.suggest(parentQ.value,{limit:12}))btn(candidates,w.title+' · '+w.types.join(', '),()=>{const target=this.index.getWiki(w.wikiId);if(!target||target.wikiId===e.wikiId)throw Error('자기 자신을 상위 분류로 지정할 수 없습니다.');const q=[target.wikiId],seen=new Set();while(q.length){const at=q.shift();if(at===e.wikiId)throw Error('상위 분류 순환은 허용되지 않습니다.');if(seen.has(at))continue;seen.add(at);q.push(...(this.index.getWiki(at)?.parents||[]));}parents.add(target.wikiId);showParents();clear(candidates);parentQ.value='';});};
  parentQ.addEventListener('input',findParents);showParents();
  btn(p,'저장',async()=>{
   let d=[...this.repo.documents.values()].find(d=>d.kind==='wiki'&&(d.metadata?.wikiId||d.id)===e.wikiId);const ts=uniq(types.value.split(',').map(x=>x.trim()));if(!ts.length||!title.value.trim())throw Error('대표 이름 및 분류 입력');
   let ranges=e.refs||[];const original=ranges.map(r=>S.label(r,true)).join(', ');if(refs.value.trim()!==original){if(!refs.value.trim())ranges=[];else{const parsed=S.parseList(refs.value);if(!parsed.ok)throw Error('관련 구절 확인');for(const r of parsed.refs){const valid=await this.repo.validateReference(r);if(valid.status!=='valid')throw Error(valid.reason||'실제 구절 확인 필요');}ranges=parsed.refs;}}
   if(!d)d=M.createDocument('wiki',title.value,{wikiId:e.wikiId,primaryType:ts[0],wiki:{}});const sources=[...(e.sources||[])];if(evidence.value.trim())sources.push({kind:'개인 근거',title:evidence.value.trim()});
   const patch={title:title.value.trim(),aliases:uniq(alias.value.split(',').map(x=>x.trim())),types:ts,parents:[...parents],refs:ranges,sources};
   d={...d,title:patch.title,metadata:{...d.metadata,...patch,wiki:{...d.metadata.wiki,...patch}}};
   const docs=[...this.repo.documents.values()].filter(x=>x.id!==d.id).concat(d),trial=createIndex({documents:docs,catalog,parseRef:S.parseRef});const oldErrors=new Set(this.index.diagnostics.filter(x=>x.code==='WIKI_PARENT_CYCLE').map(x=>x.id+'|'+x.parent));
   if(trial.diagnostics.some(x=>x.code==='WIKI_PARENT_CYCLE'&&!oldErrors.has(x.id+'|'+x.parent)))throw Error('상위 분류 순환은 허용되지 않습니다.');
   await this.repo.save(d);this.plugin.reindex();await this.go('wikiDetail');
  });
 }

 trash(p){head(p,'휴지통');for(const f of this.repo.trashList()) {const row=mk(p,'div',null,'bs20-card');caption(row,f.path.split('/').pop());btn(row,'복원',async()=>{if(!window.confirm('자료를 복원할까요?'))return;await this.repo.restoreDocument(f.path,true);this.plugin.reindex();await this.render();});}}
 settings(p){head(p,'표시 및 관리 설정');const font=input(p,'성경 본문 글자 크기 (px)',String(this.plugin.prefs.fontSize),'number'),line=input(p,'행간',String(this.plugin.prefs.lineHeight),'number'),accent=input(p,'포인트 색상',this.plugin.prefs.accent||'#9274db','color');btn(p,'표시 설정 적용',async()=>{await this.plugin.setPrefs({fontSize:Math.max(13,Math.min(32,+font.value||17)),lineHeight:Math.max(1.2,Math.min(2.5,+line.value||1.7)),accent:accent.value});await this.render();});caption(p,'라이트·다크 색상은 현재 Obsidian 테마를 따릅니다. 동기화 설정은 변경하지 않습니다.');const bibleRoot=input(p,'성경 읽기 전용 폴더',this.repo.bibleRoot);btn(p,'성경 경로 변경',async()=>{const path=bibleRoot.value.trim().replace(/\/+$/,'');if(!path||path.split('/').some(x=>!x||x==='.'||x==='..'||x.startsWith('.'))||path.startsWith('Bible Study'))throw Error('허용되지 않은 성경 폴더');const folder=this.repo.v.getAbstractFileByPath(path);if(!folder||!Array.isArray(folder.children))throw Error('보관함 내 폴더를 선택하세요.');await this.plugin.setPrefs({bibleRoot:path});this.repo.bibleRoot=path;this.repo.refreshChapters();this.plugin.scriptureGeneration=(this.plugin.scriptureGeneration||0)+1;this.plugin.scriptureLoaded=false;this.plugin.scriptureRows=[];this.plugin.reindex();await this.render();});btn(p,'전체 관리 자료 로컬 내보내기',async()=>{if(!window.confirm('Bible Study 관리 Markdown과 첨부를 보관함 복구 폴더에 복사합니다. 성경 원문, 기타 노트 및 설정은 포함하지 않습니다.'))return;const x=await this.repo.exportMarkdown(true);new Notice(x.state==='complete'?'내보내기 완료: '+x.dir:'일부 복사 실패 · 기록: '+x.dir);});const restoreDir=input(p,'내보내기 복원 폴더 경로');btn(p,'내보내기 복원 미리보기',async()=>{const dir=restoreDir.value.trim(),plan=await this.repo.exportRestorePlan(dir);if(!window.confirm('누락 파일 '+plan.missing+'개 복원, 동일 파일 '+plan.unchanged+'개 유지. 기존 파일을 덮어쓰지 않습니다. 동기화를 잠시 멈추고 진행하세요.'))return;try{const result=await this.repo.restoreExport(dir,true,plan.manifestHash);new Notice('복원 '+result.created+'개 · 동일 '+result.skipped+'개');}finally{await this.plugin.refresh();await this.render();}});btn(p,'복구 자료 보존 정책',()=>this.go('retention'));head(p,'데이터 진단');caption(p,'성경 장 파일 '+this.repo.chapters.size+'개 · 구조 진단 '+this.repo.diagnostics.length+'개');for(const d of this.repo.diagnostics.slice(0,100))caption(p,d.path+' · '+d.reason);btn(p,'미저장 초안 복구',()=>this.go('drafts'));btn(p,'자료 이동·위키 작업 복원',()=>this.go('transactions'));btn(p,'저장 충돌 비교',()=>this.go('conflicts'));btn(p,'이전 자료 초기화 검토',()=>this.go('reset'));}
 referenceReviewRows(block){
  const seen=new Map(),linked=new Set((block.refs||[]).map(S.refKey)),dismissed=new Set(block.dismissedReferenceKeys||[]);
  const add=(e,raw,manual)=>{const text=String(e.raw||raw||'').trim(),ref=e.ref||null,key=JSON.stringify([text,ref?S.refKey(ref):null]);if(ref&&linked.has(S.refKey(ref))||!manual&&dismissed.has(key))return;
   if(!seen.has(key)||manual)seen.set(key,{key,raw:text,ref,status:e.status||'unverified',reason:e.reason||'',manual});
  };
  for(const mention of S.findMentions(block.text||'')){for(const e of mention.entries||[])add(e,mention.text,false);for(const e of mention.errors||[])if(!(mention.entries||[]).some(x=>x.raw===e.raw))add({...e,status:'invalid'},mention.text,false);}
  for(const pending of block.pendingRefs||[])add(pending,pending.raw,true);
  return [...seen.values()];
 }
 async referenceReview(p,token){
  head(p,'구절 연결 검토');caption(p,'직접 연결하지 않은 구절 언급과 검토 대기 항목입니다. 원문을 수정하지 않으며, 확인 후 직접 선택한 연결만 저장합니다.');
  const progress=caption(p,'구절 언급 점검 중…'),result=mk(p,'section'),items=[],docs=[...this.repo.documents.values()];let done=0;
  for(const d of docs){for(const b of d.blocks){const rows=this.referenceReviewRows(b);if(rows.length)items.push({doc:d,block:b,rows});}if(++done%25===0){progress.textContent='검토 '+done+'/'+docs.length+'개 문서';await new Promise(r=>setTimeout(r,0));if(token!==this.epoch)return;}}
  if(token!==this.epoch)return;progress.textContent='대상 블록 '+items.length+'개';let page=0;
  const paint=async()=>{
   clear(result);const start=page*20;
   for(const item of items.slice(start,start+20)){
    if(token!==this.epoch)return;
    const card=mk(result,'section',null,'bs20-card');btn(card,item.doc.title||labels[item.doc.kind]||'제목 없음',()=>this.openRecord({docId:item.doc.id,blockId:item.block.id}),'bs20-title-btn');caption(card,item.block.text.slice(0,150));
    for(const row of item.rows){
     const line=mk(card,'div',null,'bs20-row');const status=row.ref&&row.status!=='invalid'?await this.repo.validateReference(row.ref):{status:row.status,reason:row.reason};if(token!==this.epoch)return;
     caption(line,row.raw+' · '+(status.status==='valid'?'판본 확인됨 · 미연결':status.status==='invalid'?'잘못된 참조':'검토 필요')+(status.reason?' · '+status.reason:''));
     const change=async(connect)=>{
      const current=this.repo.documents.get(item.doc.id),b=current&&M.getBlock(current,item.block.id);if(!b||!this.referenceReviewRows(b).some(x=>x.key===row.key))throw Error('자료 변경 — 다시 검토하세요.');
      const expected=this.repo.base.get(current.id);
      const patch={pendingRefs:(b.pendingRefs||[]).filter(x=>JSON.stringify([String(x.raw||'').trim(),x.ref?S.refKey(x.ref):null])!==row.key)};
      if(connect){if(!row.ref||(await this.repo.validateReference(row.ref)).status!=='valid')throw Error('현재 판본에서 확인되지 않은 구절');patch.refs=[...b.refs,row.ref];}
      else patch.dismissedReferenceKeys=[...new Set([...(b.dismissedReferenceKeys||[]),row.key])];
      await this.repo.save(M.updateBlock(current,b.id,patch),{baseRaw:expected,strict:true});this.plugin.reindex();await this.render();
     };
     if(status.status==='valid')btn(line,'확인하고 연결',()=>change(true));
     btn(line,'검토 제외',()=>change(false));
    }
   }
   caption(result,(items.length?start+1:0)+'–'+Math.min(start+20,items.length)+' / '+items.length);
   if(page>0)btn(result,'이전 목록',()=>{page--;return paint();});if(start+20<items.length)btn(result,'다음 목록',()=>{page++;return paint();});
  };
  await paint();
 }
 async retention(p,token){
  head(p,'복구 자료 보존 정책');caption(p,'기본은 무제한 보존입니다. 자동 삭제하지 않습니다. 수정 이력과 별도 사본이 확인된 휴지통만 대상이며, 충돌·초안·내보내기·초기화 백업은 제외합니다.');
  const days=input(p,'보존 기간 (일, 0은 무제한)',String(this.plugin.prefs.retentionDays||0),'number'),limit=input(p,'관리 이력·휴지통 용량 (MiB, 0은 무제한)',String(this.plugin.prefs.retentionMiB||0),'number'),out=mk(p,'section');
  btn(p,'정책 저장 및 대상 미리보기',async()=>{
   const opts={days:Number(days.value),maxMiB:Number(limit.value)},plan=await this.repo.retentionPlan(opts);if(token!==this.epoch)return;
   await this.plugin.setPrefs({retentionDays:opts.days,retentionMiB:opts.maxMiB});clear(out);
   caption(out,'검토 범위 '+(plan.totalBytes/1048576).toFixed(2)+' MiB · 후보 '+plan.chosen.length+'개 · 보호 '+plan.protectedRows.length+'개');
   caption(out,'전체 후보 이동 시 관리 용량 '+(plan.remainingBytes/1048576).toFixed(2)+' MiB. Obsidian 로컬 휴지통으로 이동하므로 실제 디스크 여유 확보를 보장하지 않습니다.');
   const selected=new Set();for(const r of plan.chosen){const l=mk(out,'label',null,'bs20-card'),c=mk(l,'input');c.type='checkbox';mk(l,'span',r.kind+' · '+r.path);caption(l,Math.ceil(r.bytes/1024)+' KB');c.addEventListener('change',()=>c.checked?selected.add(r.path):selected.delete(r.path));}
   for(const r of plan.protectedRows.slice(0,50))caption(out,'보호: '+r.path+' · '+r.reason);
   if(plan.chosen.length)btn(out,'선택한 복구 파일을 Obsidian 휴지통으로 이동',async()=>{if(!selected.size)throw Error('이동할 파일 없음');if(!window.confirm('선택한 '+selected.size+'개에 대한 플러그인 내 복원 접근이 사라집니다. 독립 백업을 먼저 확인하고 동기화를 일시 중단하세요. Obsidian 로컬 휴지통으로 이동할까요?'))return;const result=await this.repo.applyRetention(plan,[...selected],true);new Notice('이동 '+result.moved.length+'개'+(result.failed.length?' · 일부 실패: '+result.failed.join(', '):''));await this.render();},'bs20-danger');
  });
 }
 async conflicts(p,token){head(p,'저장 충돌 비교');caption(p,'현재 파일과 보관한 초안을 비교합니다. 이전 버전은 자동으로 삭제하지 않습니다.');const items=await this.repo.conflictList();if(token!==this.epoch)return;const describe=d=>d.blocks.map(b=>(b.title?b.title+'\n':'')+b.text).join('\n\n');for(const x of items){const details=mk(p,'details',null,'bs20-card');mk(details,'summary',x.doc.title||x.path.split('/').pop());caption(details,x.path);const live=this.repo.documents.get(x.doc.id),expected=this.repo.base.get(x.doc.id);const grid=mk(details,'div',null,'bs20-split');const a=mk(grid,'section'),b=mk(grid,'section');head(a,'현재 저장 파일');mk(a,'pre',live?describe(live):'현재 원본 없음');head(b,'보관 사본');mk(b,'pre',describe(x.doc));btn(details,'독립 복구 사본 생성',async()=>{if(!window.confirm('현재 파일은 그대로 두고 복구 사본을 추가할까요?'))return;const result=await this.repo.resolveConflict(x.path,{mode:'copy',confirmed:true});this.plugin.reindex();await this.openEditor(result.doc);});if(live)btn(details,'이 사본을 현재 버전으로 선택',async()=>{if(!window.confirm('현재 파일을 별도 백업한 다음 이 사본으로 바꿀까요? 미리보기 이후 변경되면 중단합니다.'))return;const result=await this.repo.resolveConflict(x.path,{mode:'replace',expectedRaw:expected,confirmed:true});this.plugin.reindex();await this.openEditor(result.doc);},'bs20-danger');}if(!items.length)caption(p,'보관된 충돌 자료가 없습니다.');}
 async transactions(p,token){head(p,'자료 이동·위키 작업 복원');caption(p,'다른 기기와 동기화를 잠시 멈추고 작업하세요. 작업 이후 수정된 파일은 자동 덮어쓰지 않습니다.');const items=await this.repo.documentJournals();if(token!==this.epoch)return;for(const j of items){const row=mk(p,'div',null,'bs20-card');mk(row,'strong',j.label||'자료 작업');caption(row,j.state+' · '+j.rows.length+'개 파일');if(j.state!=='rolled-back')btn(row,'작업 이전 상태 복원',async()=>{if(!window.confirm('이 작업 전체를 이전 상태로 되돌릴까요? 후속 수정이 있으면 자동 복원하지 않습니다.'))return;await this.repo.restoreDocumentTransaction(j.path,true);await this.plugin.refresh();await this.render();},'bs20-danger');}if(!items.length)caption(p,'복원할 작업 기록이 없습니다.');}
 async drafts(p,token){head(p,'미저장 초안 복구');const drafts=await this.repo.recoverableDrafts();if(token!==this.epoch)return;if(!drafts.length)caption(p,'복구할 미저장 초안이 없습니다.');for(const item of drafts){const row=mk(p,'div',null,'bs20-card');mk(row,'strong',item.doc.title||'제목 없음');caption(row,item.existing?'현재 문서와 다른 초안 — 복구 사본으로 생성':'저장된 원본 없음 — 초안 복구');btn(row,'복구',async()=>{if(!window.confirm('이 초안을 복구할까요? 현재 자료는 덮어쓰지 않습니다.'))return;const result=await this.repo.restoreDraft(item.path,true);this.plugin.reindex();await this.openEditor(result.doc);});}}
 async revisions(p,token){head(p,'수정 이력');const rows=await this.repo.revisionList(this.revisionDoc);if(token!==this.epoch)return;if(!rows.length)caption(p,'저장된 이력이 없습니다.');for(const item of rows){const row=mk(p,'div',null,'bs20-card');caption(row,item.path);mk(row,'p',item.doc.blocks.map(b=>b.text).join('\n').slice(0,300));btn(row,'이 버전 복원',async()=>{if(!window.confirm('현재 자료를 백업한 뒤 이 버전으로 복원할까요?'))return;await this.repo.restoreRevision(this.revisionDoc,item.path,true);this.plugin.reindex();await this.go('library');},'bs20-danger');}}
 async exportWiki(id){const wiki=this.index.getWiki(id);if(!wiki)throw Error('위키 문서 없음');const result=await this.repo.exportWikiMarkdown(wiki,catalog,this.index.wikiSummary(wiki.wikiId));new Notice('위키 Markdown 저장: '+result.path);return result;}
 async editWiki(id){const e=this.index.getWiki(id);if(!e)throw Error('위키 문서를 찾을 수 없습니다.');const existing=[...this.repo.documents.values()].find(d=>d.kind==='wiki'&&(d.metadata?.wikiId||d.id)===id);if(existing)return this.openEditor(existing);
  const doc=M.createDocument('wiki',e.title,{wikiId:id,primaryType:e.types?.[0],wiki:{title:e.title,types:e.types||[],aliases:e.aliases||[],refs:e.refs||[],sources:e.sources||[]}});const b=M.createBlock('',{refs:e.refs||[]});await this.openEditor(M.addBlock(doc,b),b.id);
 }
 wikiDetail(p){const e=this.index.getWiki(this.wikiId);if(!e){caption(p,'위키 문서 없음');return;}head(p,e.title);caption(p,(e.types||[]).join(' · '));if(e.aliases?.length)caption(p,'별칭: '+e.aliases.join(', '));mk(p,'p',e.summary||e.description||'');for(const r of e.refs||[])btn(p,S.label(r),()=>this.jump(r),'bs20-link');btn(p,'나의 종합 정리 편집',()=>this.editWiki(e.wikiId));btn(p,'관계 탐색',()=>{this.graphNode='wiki:'+e.wikiId;return this.go('graph');});head(p,'관련 자료');for(const row of this.index.related('wiki:'+e.wikiId,{limit:50}).results)btn(p,row.title||row.docTitle||row.text?.slice(0,50)||'자료',()=>this.openRecord(row),'bs20-link');}
 baseCrossrefList(p){head(p,'기본 관주 개인 설정');const list=this.index.baseCrossrefOverrides||[];if(!list.length)caption(p,'별도 설정한 기본 관주가 없습니다. 본문 관련 관주에서 설정하세요.');for(const o of list){const edge=this.index.baseCrossref(o.id),refs=[normalizeRef(edge?.from?.ref||edge?.from),normalizeRef(edge?.to?.ref||edge?.to)].filter(Boolean);const row=mk(p,'div',null,'bs20-card');caption(row,refs.map(r=>S.label(r)).join(' ↔ ')+' · '+(o.hidden?'숨김':'표시'));if(o.note)mk(row,'p',o.note);btn(row,'설정 수정',()=>{this.baseCrossrefId=o.id;return this.go('baseCrossref');});}}
 baseCrossrefForm(p){const edge=this.index.baseCrossref(this.baseCrossrefId);if(!edge)throw Error('기본 관주 원본 없음');head(p,'기본 관주 개인 설정');const a=normalizeRef(edge.from?.ref||edge.from),b=normalizeRef(edge.to?.ref||edge.to);caption(p,[a,b].filter(Boolean).map(r=>S.label(r)).join(' ↔ '));caption(p,edge.type+' · '+(edge.source?.sourceId||edge.source?.title||'기본 자료'));const show=selector(p,'표시 여부',[['show','표시'],['hide','숨김']],edge.override?.hidden?'hide':'show'),note=mk(p,'textarea',null,'bs20-input');note.placeholder='개인 설명 또는 연결 의문';note.value=edge.override?.note||'';
  btn(p,'개인 설정 저장',async()=>{const existing=edge.override?.docId&&this.repo.documents.get(edge.override.docId),refs=[a,b].filter(Boolean),title='기본 관주: '+refs.map(r=>S.label(r,true)).join(' ↔ '),baseCrossrefOverride={id:edge.id,hidden:show.value==='hide',note:note.value},meta={refs,baseCrossrefOverride};let doc=existing?{...existing,title,metadata:{...existing.metadata,...meta}}:M.createDocument('relation',title,meta);if(doc.blocks.length)doc=M.updateBlock(doc,doc.blocks[0].id,{text:note.value,refs});else doc=M.addBlock(doc,M.createBlock(note.value,{refs}));await this.repo.save(doc);this.plugin.reindex();await this.go('baseCrossrefs');});
 }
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

 async compare(p,token){head(p,'본문 비교');const fields=mk(p,'section'),values=[input(fields,'구절 A',this.compareFrom||''),input(fields,'구절 B')],target=mk(p,'div',null,'bs20-split');btn(p,'비교 구절 추가',()=>values.push(input(fields,'구절 '+(values.length+1))));btn(p,'비교',async()=>{clear(target);const refs=[];for(const v of values){if(!v.value.trim())continue;const parsed=S.parseList(v.value);if(!parsed.ok)throw Error('구절 확인');refs.push(...parsed.refs);}if(refs.length<2)throw Error('비교할 두 개 이상의 범위를 입력하세요.');for(const ref of refs){const col=mk(target,'section');head(col,S.label(ref));mk(col,'p',await this.previewRef(ref));if(token!==this.epoch)return;this.related(col,ref,false);}});}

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
  this.changeSerial=0;
  for(const e of ['create','modify','rename','delete'])this.registerEvent(this.app.vault.on(e,(f,oldPath)=>{
   const paths=[f?.path,oldPath].filter(x=>typeof x==='string');let dirty=false;
   if(paths.some(p=>p.startsWith(this.repo.bibleRoot+'/'))){this.scriptureDirty=true;this.scriptureGeneration=(this.scriptureGeneration||0)+1;this.scriptureLoaded=false;this.scriptureRows=[];dirty=true;}
   for(const p of paths)if(p.startsWith('Bible Study/')){this.repo.invalidatePath(p);dirty=true;}
   if(dirty){this.changed=true;this.changeSerial++;this.scheduleExternalRefresh();}
  }));

 }
 async setPrefs(patch){this.prefs={...this.prefs,...patch};if(typeof this.saveData==='function'&&typeof this.loadData==='function'){this.prefQueue=(this.prefQueue||Promise.resolve()).catch(()=>{}).then(async()=>{const current=await this.loadData()||{};await this.saveData({...current,bs2:this.prefs});});await this.prefQueue;}}
 reindex(){this.index=createIndex({documents:[...this.repo.documents.values()],catalog,parseRef:S.parseRef,scripture:this.scriptureRows});}
 async refresh(){
  if(this.refreshPromise){await this.refreshPromise;if(!this.changed)return;}
  if(this.repo.transaction)return;
  const serial=this.changeSerial;this.refreshPromise=(async()=>{if(this.scriptureDirty){this.repo.refreshChapters();this.scriptureDirty=false;}await this.repo.scan();this.reindex();this.changed=this.changeSerial!==serial;})().finally(()=>{this.refreshPromise=null;});await this.refreshPromise;
 }
 scheduleExternalRefresh(){clearTimeout(this.externalTimer);this.externalTimer=setTimeout(async()=>{try{const views=(this.app.workspace.getLeavesOfType(VIEW)||[]).map(l=>l.view).filter(Boolean);if(!this.changed||this.repo.transaction||this.repo.queues.size||views.some(v=>v.session))return;await this.refresh();for(const v of views){if(v.tab==='search')v.searchController?.replaceIndex?.(this.index);else if(['home','bible','wikiDetail'].includes(v.tab)){const active=v.contentEl.ownerDocument?.activeElement;if(!['INPUT','TEXTAREA','SELECT'].includes(active?.tagName))await v.render();}}}catch(e){console.warn('Bible Study local refresh failed:',e.message);}},400);}
 onunload(){clearTimeout(this.externalTimer);this.cancelScriptureIndex();}

 cancelScriptureIndex(){this.scriptureCancel=true;}
 async ensureScriptureIndex(onProgress=()=>{}){
  if(this.scriptureDirty){this.repo.refreshChapters();this.scriptureDirty=false;}
  if(this.scriptureLoaded)return;if(this.scriptureLoading)return this.scriptureLoading;
  this.scriptureCancel=false;this.scriptureLoading=(async()=>{const generation=this.scriptureGeneration||0,rows=[],total=this.repo.chapters.size;let n=0;for(const [key] of this.repo.chapters){
   if(generation!==(this.scriptureGeneration||0))return;if(this.scriptureCancel)break;const [book,c]=key.split(':').map(Number);try{const ch=await this.repo.chapter(book,c);for(const v of ch?.verses||[]){const ref=S.makeRef(book,c,v.number);if(ref)rows.push({ref,title:S.label(ref),text:v.body,path:ch.file.path});}}catch{}if(++n%20===0){onProgress(n,total);await new Promise(r=>setTimeout(r,0));}
  }if(generation!==(this.scriptureGeneration||0))return;this.scriptureRows=rows;this.scriptureLoaded=!this.scriptureCancel&&n===total;this.reindex();onProgress(n,total);})().finally(()=>{this.scriptureLoading=null;});return this.scriptureLoading;
 }

 async open(){if(this.openingPromise)return this.openingPromise;const ws=this.app.workspace;this.openingPromise=(async()=>{if(ws.layoutReady===false&&typeof ws.onLayoutReady==='function')await new Promise(resolve=>ws.onLayoutReady(resolve));if(this.changed)await this.refresh();let leaf=ws.getLeavesOfType(VIEW)[0];if(!leaf){leaf=ws.getLeaf(false);await leaf.setViewState({type:VIEW,active:true});}await ws.revealLeaf(leaf);return leaf.view;})().finally(()=>{this.openingPromise=null;});return this.openingPromise;}
}
module.exports=BibleStudyPlugin;
