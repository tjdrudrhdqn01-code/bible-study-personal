// Bible Study 2.0 vault boundary. All mutation paths are guarded and use Obsidian API.
const M=require('./model');
const S=require('./scripture');
const W=require('./wiki-ops');
const ROOT='Bible Study',RECOVERY='Bible Study 복구',OLD='Bible Study 연구';
const folders={chapterSummary:'01. 본문 정리',bookSummary:'01. 본문 정리',rangeSummary:'01. 본문 정리/복합 범위',research:'02. 개인 연구',sermon:'03. 말씀 필기',wiki:'04. 성경 위키',question:'05. 질문',relation:'06. 개인 관주'};
const allowedWiki=['주제·교리','인물','장소','사건','민족·집단','원어·용어','역사·문화','사물·상징','시대·연대','사용자 정의'];
const isFile=f=>!!f&&!Array.isArray(f.children)&&typeof f.path==='string';
const inRoot=(path,root)=>typeof path==='string'&&path.startsWith(root+'/')&&!path.split('/').some(x=>x==='..'||x==='.'||x==='')&&!/[\\\x00-\x1f]/.test(path);
const stem=(name,strict=false)=>{
 const raw=String(name||'').normalize('NFC').trim().replace(/\.md$/i,'');
 let n=raw.replace(/[\\/:*?"<>|#\[\]^\x00-\x1f]/g,' ').trim().replace(/[. ]+$/g,'').slice(0,90).replace(/[. ]+$/g,'');
 if(!n||/^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(n))n='제목 없음';
 if(strict&&n!==raw)throw Error('안전한 파일명을 입력하세요.');
 return n;
};
const localDate=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
function validDate(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s||''))return false;const d=new Date(s+'T12:00:00');return !Number.isNaN(+d)&&localDate(d)===s;}
function pathFor(doc,filename){
 const folder=folders[doc.kind];if(!folder)throw Error('지원하지 않는 자료 유형');
 const meta=doc.metadata||{};
 if(doc.kind==='chapterSummary'||doc.kind==='bookSummary'){
  const b=S.byId.get(Number(meta.bookId));if(!b)throw Error('성경 권이 필요합니다.');
  const dir=ROOT+'/'+folder+'/'+String(b.id).padStart(2,'0')+'. '+b.name;
  if(doc.kind==='bookSummary')return dir+'/권 개요.md';
  if(!S.makeRef(b.id,meta.chapter))throw Error('장 번호 확인');
  return dir+'/'+String(meta.chapter).padStart(3,'0')+'장.md';
 }
 if(doc.kind==='sermon'){
  const date=meta.date||localDate();if(!validDate(date))throw Error('집회 날짜 확인');
  const yy=date.slice(2).replace(/-/g,'');
  return ROOT+'/'+folder+'/'+date.slice(0,4)+'/'+date.slice(5,7)+'월/'+stem(filename||yy+'_'+(meta.eventType||'말씀필기'),!!filename)+'.md';
 }
 if(doc.kind==='wiki')return ROOT+'/'+folder+'/'+(allowedWiki.includes(meta.primaryType)?meta.primaryType:'사용자 정의')+'/'+stem(filename||doc.title,!!filename)+'.md';
 return ROOT+'/'+folder+'/'+stem(filename||doc.title,!!filename)+'.md';
}
class ConflictError extends Error{constructor(message,data){super(message);this.name='ConflictError';this.data=data;}}
class Repository{
 constructor(app,{bibleRoot='KoreanRevisedVersion'}={}){this.app=app;this.v=app.vault;this.bibleRoot=bibleRoot;this.documents=new Map();this.files=new Map();this.base=new Map();this.diagnostics=[];this.queues=new Map();this.chapters=new Map();this.cache=new Map();this.epoch=0;this.historyTimes=new Map();this.refreshChapters();}
 refreshChapters(){const idx=S.chapterIndex(this.v.getMarkdownFiles(),this.bibleRoot);this.chapters=idx.map;this.cache.clear();return idx.duplicates;}
 async chapter(bookId,chapter){const key=bookId+':'+chapter,f=this.chapters.get(key);if(!isFile(f))return null;
  if(!this.cache.has(key)){const p={file:f,...S.parseChapter(await this.v.cachedRead(f))};this.cache.set(key,p);if(this.cache.size>32)this.cache.delete(this.cache.keys().next().value);}
  return this.cache.get(key);
 }
 async validateReference(r){if(!r.startVerse)return S.validateRef(r);const counts=new Map();for(const c of new Set([r.startChapter,r.endChapter])){const p=await this.chapter(r.bookId,c);if(!p||p.verses.some((v,i)=>v.number!==i+1))continue;counts.set(c,p.verses.length);}return S.validateRef(r,(_,c)=>counts.get(c));}
 async scan(onProgress=()=>{}){
  const token=++this.epoch,rows=new Map(),files=new Map(),base=new Map(),diagnostics=[];
  const list=this.v.getMarkdownFiles().filter(f=>inRoot(f.path,ROOT));let done=0;
  for(const f of list){try{const raw=await this.v.read(f);const parsed=M.decodeDocument(raw);
   if(!parsed.ok){diagnostics.push({path:f.path,reason:'구조 확인 필요'});continue;}
   const doc=parsed.doc;
   if(rows.has(doc.id)){diagnostics.push({path:f.path,reason:'중복 ID',id:doc.id});diagnostics.push({path:files.get(doc.id),reason:'중복 ID',id:doc.id}); rows.delete(doc.id);files.delete(doc.id);base.delete(doc.id);continue;}
   if(diagnostics.some(x=>x.id===doc.id&&x.reason==='중복 ID')){diagnostics.push({path:f.path,reason:'중복 ID',id:doc.id});continue;}
   rows.set(doc.id,doc);files.set(doc.id,f.path);base.set(doc.id,raw);
  }catch{diagnostics.push({path:f.path,reason:'읽기 실패'});}finally{if(++done%25===0){onProgress(done,list.length);await new Promise(r=>setTimeout(r,0));}}}
  const blockOwners=new Map(),duplicateDocs=new Set();for(const d of rows.values())for(const b of d.blocks){if(blockOwners.has(b.id)){duplicateDocs.add(d.id);duplicateDocs.add(blockOwners.get(b.id));}else blockOwners.set(b.id,d.id);}for(const id of duplicateDocs){diagnostics.push({path:files.get(id),reason:'문서 사이 중복 블록 ID',id});rows.delete(id);files.delete(id);base.delete(id);}
  if(token===this.epoch){this.documents=rows;this.files=files;this.base=base;this.diagnostics=diagnostics;}onProgress(list.length,list.length);return [...this.documents.values()];
 }
 async ensureFolder(path){let p='';for(const part of path.split('/')){p=p?p+'/'+part:part;let f=this.v.getAbstractFileByPath(p);if(!f){try{await this.v.createFolder(p);}catch(e){f=this.v.getAbstractFileByPath(p);if(!f||!Array.isArray(f.children))throw e;} }else if(!Array.isArray(f.children))throw Error('폴더 경로에 파일이 존재합니다.');}}
 activeNativeEditor(path){let active=false;this.app.workspace?.iterateAllLeaves?.(leaf=>{if(leaf.view?.file?.path===path&&leaf.view?.editor)active=true;});return active;}
 enqueue(id,fn){const prior=this.queues.get(id)||Promise.resolve();const work=prior.catch(()=>{}).then(fn);this.queues.set(id,work);work.finally(()=>{if(this.queues.get(id)===work)this.queues.delete(id);}).catch(()=>{});return work;}
 uniquePath(path){const taken=new Set(this.v.getMarkdownFiles().map(f=>f.path.normalize('NFC').toLowerCase()));let p=path,i=2;while(taken.has(p.normalize('NFC').toLowerCase())||this.v.getAbstractFileByPath(p))p=path.replace(/\.md$/,' ('+(i++)+').md');return p;}
 async snapshot(label,path,raw){
  if(typeof raw!=='string')throw Error('백업 원본 오류');
  const dir=RECOVERY+'/'+localDate()+'/'+stem(label);
  await this.ensureFolder(dir);const dst=this.uniquePath(dir+'/'+stem(path.split('/').pop())+'.md');
  const file=await this.v.create(dst,raw);if(await this.v.read(file)!==raw)throw Error('백업 검증 실패');
  return dst;
 }
 async save(doc,{filename,baseRaw,strict=false}={}){return this.enqueue(doc.id,()=>this._save(doc,{filename,baseRaw,strict}));}
 async _save(doc,{filename,baseRaw,strict=false}){
  this.epoch++;for(const d of this.documents.values())if(d.id!==doc.id&&d.blocks.some(b=>doc.blocks.some(a=>a.id===b.id)))throw new ConflictError('다른 문서와 블록 ID가 중복됩니다.',{id:doc.id});
  if(this.diagnostics.some(x=>x.id===doc.id))throw new ConflictError('문서가 중복되거나 구조 확인이 필요합니다.',{id:doc.id});
  const encoded=M.encodeDocument(doc);let path=this.files.get(doc.id),f=path&&this.v.getAbstractFileByPath(path);
  if(path&&!isFile(f)){await this.snapshot('삭제 충돌',path,encoded);throw new ConflictError('다른 기기에서 파일이 이동/삭제되었습니다. 초안을 보존했습니다.',{path});}
  if(!path){
   path=pathFor(doc,filename);if(!inRoot(path,ROOT))throw Error('보호 영역 쓰기 금지');
   // A second chapter summary must never create a parallel file for the same chapter.
   if((doc.kind==='chapterSummary'||doc.kind==='bookSummary')&&this.v.getAbstractFileByPath(path))throw new ConflictError('이미 본문 정리 파일이 있습니다. 다시 읽어주세요.',{path});
   path=this.uniquePath(path);await this.ensureFolder(path.slice(0,path.lastIndexOf('/')));
   f=await this.v.create(path,encoded);if(await this.v.read(f)!==encoded)throw Error('새 파일 저장 확인 실패');
   this.files.set(doc.id,path);this.base.set(doc.id,encoded);this.documents.set(doc.id,doc);return {doc,path,raw:encoded};
  }
  if(!inRoot(path,ROOT))throw Error('보호 영역 쓰기 금지');
  if(this.activeNativeEditor(path)){await this.snapshot('열린 편집 충돌',path,encoded);throw new ConflictError('Obsidian 기본 편집기에서 문서를 닫고 저장하세요. 초안은 보존했습니다.',{path});}
  if(typeof this.v.process!=='function')throw Error('안전한 저장 API가 없습니다.');
  const expected=baseRaw??this.base.get(doc.id);if(typeof expected!=='string')throw new ConflictError('기준 버전을 확인할 수 없습니다.',{path});
  const current=await this.v.read(f);let next=encoded,result=doc;
  if(current!==expected){
   if(strict)throw new ConflictError('작업 계획 이후 외부 변경',{path});
   const base=M.decodeDocument(expected),remote=M.decodeDocument(current);
   if(!base.ok||!remote.ok||remote.doc.id!==doc.id){await this.snapshot('구조 충돌',path,encoded);throw new ConflictError('외부 구조 변경: 초안을 보존했습니다.',{path});}
   const merged=M.mergeDocuments(base.doc,doc,remote.doc);
   if(!merged.ok){const localBackup=await this.snapshot('내 편집 충돌',path,encoded);const remoteBackup=await this.snapshot('외부 편집 충돌',path,current);throw new ConflictError('충돌한 양쪽 내용을 보존했습니다.',{path,localBackup,remoteBackup,conflicts:merged.conflicts});}
   result=merged.doc;next=M.encodeDocument(result);
  }
  if(next!==current){
   if(!this.historyTimes.has(doc.id)||Date.now()-this.historyTimes.get(doc.id)>60000){await this.snapshot('수정 이력',path,current);this.historyTimes.set(doc.id,Date.now());}
   if(this.activeNativeEditor(path)){await this.snapshot('열린 편집 충돌',path,next);throw new ConflictError('기본 편집기가 열렸습니다.',{path});}
   try{await this.v.process(f,raw=>{if(raw!==current)throw new ConflictError('저장 직전에 파일이 변경되었습니다.',{path});return next;});}
   catch(e){await this.snapshot('저장 실패 초안',path,next);throw e;}
   if(await this.v.read(f)!==next){await this.snapshot('저장 확인 실패',path,next);throw new ConflictError('저장 후 외부 변경 감지, 초안을 보존했습니다.',{path});}
  }
  this.base.set(doc.id,next);this.documents.set(doc.id,result);return {doc:result,path,raw:next};
 }
 async writeDraft(doc,sessionId){
  const id=stem(doc.id,true),session=stem(sessionId,true),dir=RECOVERY+'/미저장 초안/'+id;await this.ensureFolder(dir);
  const path=dir+'/'+session+'.md',raw=M.encodeDocument(doc),f=this.v.getAbstractFileByPath(path);
  if(f){if(!isFile(f)||typeof this.v.process!=='function')throw Error('초안 저장 경로 오류');await this.v.process(f,previous=>{const d=M.decodeDocument(previous);if(!d.ok||d.doc.id!==doc.id)throw Error('초안 파일 충돌');return raw;});}
  else await this.v.create(path,raw);
  return path;
 }
 async recoverableDrafts(){
  const out=[];for(const f of this.v.getMarkdownFiles().filter(f=>inRoot(f.path,RECOVERY+'/미저장 초안'))){try{const raw=await this.v.read(f),x=M.decodeDocument(raw);if(!x.ok)continue;const live=this.documents.get(x.doc.id);if(!live||!M.equal(live,x.doc))out.push({path:f.path,doc:x.doc,existing:!!live});}catch{}}
  return out;
 }
 async restoreDraft(path,confirmed=false){
  if(!confirmed||!inRoot(path,RECOVERY+'/미저장 초안'))throw Error('복구 자료 확인 필요');
  const f=this.v.getAbstractFileByPath(path);if(!isFile(f))throw Error('초안 없음');
  const parsed=M.decodeDocument(await this.v.read(f));if(!parsed.ok)throw Error('초안 구조 오류');
  const old=parsed.doc,live=this.documents.get(old.id);
  if(!live)return this.save(old);
  // Existing live version stays intact: recover an independent research copy
  // rather than overwriting current work or reusing stable IDs.
  const map=new Map(old.blocks.map(b=>[b.id,M.makeId('bs')]));
  const doc=M.createDocument('research',(old.title||'복구 자료')+' (복구 사본)',{source:{docId:old.id,title:old.title},refs:old.metadata?.refs||[],recoveredKind:old.kind,recoveredMetadata:old.metadata});
  doc.blocks=old.blocks.map(b=>({...M.clone(b),id:map.get(b.id),parentId:b.parentId?map.get(b.parentId):null,relations:[],recoveredRelations:M.clone(b.relations||[]),sources:[...b.sources,{docId:old.id,blockId:b.id,title:old.title}]}));
  return this.save(doc);
 }
 async revisionList(id){
  const rows=[];for(const f of this.v.getMarkdownFiles().filter(f=>inRoot(f.path,RECOVERY)&&f.path.includes('/수정 이력/'))){try{const raw=await this.v.read(f),d=M.decodeDocument(raw);if(d.ok&&d.doc.id===id)rows.push({path:f.path,doc:d.doc});}catch{}}
  return rows;
 }
 async restoreRevision(id,path,confirmed=false){
  if(!confirmed||!inRoot(path,RECOVERY)||!path.includes('/수정 이력/'))throw Error('수정 이력 경로 확인');
  const f=this.v.getAbstractFileByPath(path);if(!isFile(f))throw Error('수정 이력 없음');
  const d=M.decodeDocument(await this.v.read(f));if(!d.ok||d.doc.id!==id||!this.documents.has(id))throw Error('다른 자료의 이력 또는 잘못된 구조');
  const current=this.base.get(id);await this.snapshot('복원 이전',this.files.get(id),current);return this.save(d.doc,{baseRaw:current});
 }
 async renameDocument(id,filename,confirmed=false){
  if(!confirmed)throw Error('이름 변경 확인 필요');const path=this.files.get(id),f=path&&this.v.getAbstractFileByPath(path);
  if(!isFile(f)||!inRoot(path,ROOT)||this.activeNativeEditor(path))throw Error('문서 경로를 확인하세요.');
  const d=this.documents.get(id);if(['chapterSummary','bookSummary'].includes(d.kind))throw Error('본문 정리 파일명은 권·장 기준으로 고정됩니다.');
  const target=path.slice(0,path.lastIndexOf('/')+1)+stem(filename,true)+'.md';
  if(target===path)return path;
  if(this.v.getAbstractFileByPath(target)||this.v.getMarkdownFiles().some(x=>x.path.toLowerCase()===target.toLowerCase()))throw Error('동일한 파일명이 있습니다.');
  const raw=await this.v.read(f);if(raw!==this.base.get(id))throw new ConflictError('외부 변경 감지. 새로고침하세요.',{path});
  await this.snapshot('파일 이름 변경',path,raw);
  if(await this.v.read(f)!==raw)throw new ConflictError('이름 변경 직전 외부 변경',{path});
  await this.v.rename(f,target);this.files.set(id,target);return target;
 }
 async archiveDocument(id,confirmed=false){
  if(!confirmed)throw Error('원본 삭제 확인 필요');
  return this.enqueue(id,async()=>{const path=this.files.get(id),f=path&&this.v.getAbstractFileByPath(path);
   if(!isFile(f)||!inRoot(path,ROOT)||this.activeNativeEditor(path))throw Error('자료를 확인하세요.');
   const raw=await this.v.read(f);if(raw!==this.base.get(id))throw new ConflictError('외부 변경 감지',{path});
   const backup=await this.snapshot('휴지통 백업',path,raw);const dir=RECOVERY+'/휴지통/'+id;await this.ensureFolder(dir);
   const archive=this.uniquePath(dir+'/'+stem(path.split('/').pop())+'.md');
   const record=JSON.stringify({version:1,id,source:path,archive,backup},null,2);
   const journal=await this.v.create(archive+'.json',record);if(await this.v.read(journal)!==record)throw Error('휴지통 기록 확인 실패');
   if(await this.v.read(f)!==raw)throw new ConflictError('삭제 직전 외부 변경',{path});
   await this.v.rename(f,archive);
   if(!isFile(this.v.getAbstractFileByPath(archive))||await this.v.read(this.v.getAbstractFileByPath(archive))!==raw)throw Error('휴지통 검증 실패');
   this.files.delete(id);this.documents.delete(id);this.base.delete(id);return {archive,backup};
  });
 }
 trashList(){return this.v.getMarkdownFiles().filter(f=>inRoot(f.path,RECOVERY+'/휴지통'));}
 async restoreDocument(path,confirmed=false){
  if(!confirmed||!inRoot(path,RECOVERY+'/휴지통'))throw Error('복원 경로 또는 확인 오류');
  const f=this.v.getAbstractFileByPath(path);if(!isFile(f))throw Error('복구 파일 없음');
  const raw=await this.v.read(f),parsed=M.decodeDocument(raw);if(!parsed.ok)throw Error('복구 파일 구조 확인 필요');
  if(this.documents.has(parsed.doc.id))throw new ConflictError('동일 ID 자료가 이미 있습니다.',{path});
  await this.snapshot('복원 이전',path,raw);
  const d=parsed.doc;let target=pathFor(d);const journal=this.v.getAbstractFileByPath(path+'.json');if(isFile(journal)){const record=JSON.parse(await this.v.read(journal));if(record.version!==1||record.id!==d.id||record.archive!==path||!inRoot(record.source,ROOT))throw Error('휴지통 기록 오류');target=record.source;}
  if(['chapterSummary','bookSummary'].includes(d.kind)&&this.v.getAbstractFileByPath(target))throw new ConflictError('기존 본문 정리 파일이 있습니다.',{path:target});
  if(this.v.getAbstractFileByPath(target))throw new ConflictError('원래 위치에 다른 파일이 있습니다. 복원 전에 확인하세요.',{path:target});const dest=target;await this.ensureFolder(dest.slice(0,dest.lastIndexOf('/')));
  if(await this.v.read(f)!==raw)throw new ConflictError('복원 직전 변경',{path});
  await this.v.rename(f,dest);
  this.documents.set(d.id,d);this.files.set(d.id,dest);this.base.set(d.id,raw);return {doc:d,path:dest};
 }
 async exportMarkdown(confirmed=false){
  if(!confirmed)throw Error('내보내기 범위 확인 필요');
  // Local, user-triggered copy. Never include scripture, .obsidian, credentials
  // or anything outside the managed data root.
  const dir=RECOVERY+'/내보내기/'+M.makeId('export'),list=this.v.getMarkdownFiles().filter(f=>inRoot(f.path,ROOT));
  await this.ensureFolder(dir);const files=[];let state='complete';
  for(const f of list){const relative=f.path.slice(ROOT.length+1),destination=dir+'/'+ROOT+'/'+relative;
   try{if(this.activeNativeEditor(f.path))throw Error('편집 중');const raw=await this.v.read(f);await this.ensureFolder(destination.slice(0,destination.lastIndexOf('/')));const copy=await this.v.create(destination,raw);if(await this.v.read(copy)!==raw||await this.v.read(f)!==raw)throw Error('복사 중 변경');files.push({path:relative,status:'verified',characters:raw.length});}
   catch(e){state='partial';files.push({path:relative,status:'failed',error:e.message});}
  }
  const raw=JSON.stringify({version:1,state,files},null,2);const manifest=await this.v.create(dir+'/manifest.json',raw);if(await this.v.read(manifest)!==raw)throw Error('내보내기 기록 확인 실패');return {dir,state,files};
 }
 async applyWikiPlan(plan,confirmed=false){
  if(this.wikiOperation)throw Error('다른 위키 작업이 진행 중입니다.');
  this.wikiOperation=true;const applied=[],backups=[];
  try{
   const approval=W.confirmWikiPlan(plan,{confirmed,currentDocuments:this.documents});
   for(const op of approval.writes){
    if(this.queues.has(op.docId))throw Error('편집 중인 위키를 먼저 저장하세요.');
    if(op.before){const path=this.files.get(op.docId),f=this.v.getAbstractFileByPath(path),raw=this.base.get(op.docId);
     if(!isFile(f)||this.activeNativeEditor(path)||await this.v.read(f)!==raw)throw new ConflictError('위키 원본이 변경되었습니다.',{path});
     backups.push({id:op.docId,path,raw,backup:await this.snapshot('위키 변경 백업',path,raw)});
    }
   }
   // Retain the approved plan for recovery before applying writes.
   const dir=RECOVERY+'/위키 작업 기록';await this.ensureFolder(dir);
   const journal=await this.v.create(dir+'/'+stem(approval.planId,true)+'.json',JSON.stringify({version:1,state:'prepared',approval,backups},null,2));
   for(const op of approval.writes){
    const result=await this.save(op.after,{baseRaw:backups.find(b=>b.id===op.docId)?.raw,strict:true});applied.push({op,result});
   }
   await this.v.process(journal,x=>JSON.stringify({...JSON.parse(x),state:'complete'},null,2));
   return approval;
  }catch(e){
   // Never overwrite a file changed by a different device during rollback.
   const failures=[];
   for(const {op,result} of applied.reverse())try{
    const f=this.v.getAbstractFileByPath(result.path);if(!isFile(f)||this.activeNativeEditor(result.path)||await this.v.read(f)!==result.raw)throw Error('외부 변경');
    if(op.before){const original=backups.find(b=>b.id===op.docId);await this.v.process(f,x=>{if(x!==result.raw)throw Error('롤백 직전 변경');return original.raw;});this.documents.set(op.docId,op.before);this.base.set(op.docId,original.raw);}
    else await this.archiveDocument(op.docId,true);
   }catch(err){failures.push({id:op.docId,reason:err.message});}
   if(failures.length)throw new ConflictError('위키 일부 변경 복구 필요 — 백업과 작업 계획 보존',{failures});
   throw e;
  }finally{this.wikiOperation=false;}
 }
 async planReset(){const rows=[];for(const f of this.v.getMarkdownFiles().filter(f=>inRoot(f.path,OLD))){try{const raw=await this.v.read(f);if(/^---\r?\n[\s\S]*?^bs_version:\s*1\s*$/m.test(raw)&&/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/.test(raw)){
    // Verify marker resides strictly within the frontmatter, not body.
    const fm=raw.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
    if(fm&&/^bs_version:\s*1\s*$/m.test(fm[1]))rows.push({path:f.path,raw});
  }}catch{}}
  return rows;
 }
 async applyReset(plan,confirmed=false){
  if(!confirmed)throw Error('사용자 확인 필요');
  if(!Array.isArray(plan)||!plan.length||new Set(plan.map(r=>r.path)).size!==plan.length)throw Error('초기화 범위 확인 필요');
  if(this.resetting)throw Error('이전 초기화 작업이 진행 중입니다.');
  this.resetting=true;
  const rows=[];
  let journal=null,phase='preparing';
  const verify=async(row,path)=>{const f=this.v.getAbstractFileByPath(path);if(!isFile(f)||this.activeNativeEditor(path)||await this.v.read(f)!==row.raw)throw new ConflictError('자료 변경 또는 편집 중: '+path,{path});return f;};
  const update=async(state)=>{phase=state;if(journal){const value=JSON.stringify({version:1,state,rows:rows.map(({source,archive,backup})=>({source,archive,backup}))},null,2);await this.v.process(journal,()=>value);if(await this.v.read(journal)!==value)throw Error('초기화 작업 기록 확인 실패');}};
  try{
   if(typeof this.v.process!=='function'||typeof this.v.rename!=='function')throw Error('안전한 초기화 API 확인 필요');
   // All selected files must pass before any originals are moved.
   for(const item of plan){
    if(!inRoot(item.path,OLD)||typeof item.raw!=='string')throw Error('허용되지 않은 초기화 범위');
    const fm=item.raw.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
    if(!fm||!/^bs_version:\s*1\s*$/m.test(fm[1]))throw Error('관리 대상 파일이 아닙니다.');
    await verify(item,item.path);
   }
   for(const item of plan){
    const backup=await this.snapshot('1.x 초기화',item.path,item.raw);
    rows.push({source:item.path,raw:item.raw,backup,archive:this.uniquePath(backup.replace(/\.md$/,' (보관 원본).md'))});
   }
   const dir=RECOVERY+'/초기화 작업 기록';await this.ensureFolder(dir);
   journal=await this.v.create(dir+'/'+M.makeId('reset')+'.json','{}');
   await update('prepared');
   // Revalidate every source after complete backup. No partial approval.
   for(const row of rows)await verify(row,row.source);
   await update('moving');
   for(const row of rows){
    const f=await verify(row,row.source);
    if(this.v.getAbstractFileByPath(row.archive))throw Error('보관 대상 경로 충돌');
    await this.v.rename(f,row.archive);await verify(row,row.archive);
   }
   await update('complete');
   return {moved:rows.map(({source,archive,backup})=>({source,archive,backup})),skipped:[],journal:journal.path};
  }catch(e){
   if(journal&&(phase==='moving'||phase==='complete')){
    const failures=await this.rollbackResetRows(rows);
    try{await update(failures.length?'recovery-needed':'rolled-back');}catch{}
    if(failures.length)throw new ConflictError('일부 자료의 복구가 필요합니다. 백업과 작업 기록을 보존했습니다.',{journal:journal.path,failures});
   }
   throw e;
  }finally{this.resetting=false;}
 }
 async rollbackResetRows(rows){
  const failures=[];
  for(const row of [...rows].reverse()){
   try{
    if(!inRoot(row.source,OLD)||!inRoot(row.archive,RECOVERY)||!inRoot(row.backup,RECOVERY))throw Error('복구 경로 오류');
    const backup=this.v.getAbstractFileByPath(row.backup);if(!isFile(backup))throw Error('백업 없음');
    const raw=await this.v.read(backup),source=this.v.getAbstractFileByPath(row.source),arc=this.v.getAbstractFileByPath(row.archive);
    if(source){if(!isFile(source)||await this.v.read(source)!==raw)throw Error('원본 경로에 다른 자료가 있습니다.');continue;}
    if(!isFile(arc)||this.activeNativeEditor(row.archive)||await this.v.read(arc)!==raw)throw Error('보관 원본 변경 또는 없음');
    await this.ensureFolder(row.source.slice(0,row.source.lastIndexOf('/')));await this.v.rename(arc,row.source);
    if(await this.v.read(this.v.getAbstractFileByPath(row.source))!==raw)throw Error('복원 검증 실패');
   }catch(e){failures.push({source:row.source,reason:e.message});}
  }
  return failures;
 }
 async resetJournals(){
  const files=typeof this.v.getFiles==='function'?this.v.getFiles():[];
  const out=[];for(const f of files.filter(f=>inRoot(f.path,RECOVERY+'/초기화 작업 기록')&&f.path.endsWith('.json'))){try{const j=JSON.parse(await this.v.read(f));if(j.version===1&&Array.isArray(j.rows))out.push({path:f.path,...j});}catch{}}
  return out;
 }
 async restoreReset(path,confirmed=false){
  if(!confirmed||!inRoot(path,RECOVERY+'/초기화 작업 기록')||!path.endsWith('.json'))throw Error('초기화 복원 확인 필요');
  if(this.resetting)throw Error('다른 초기화 진행 중');
  this.resetting=true;try{
   const f=this.v.getAbstractFileByPath(path);if(!isFile(f))throw Error('작업 기록 없음');const raw=await this.v.read(f),j=JSON.parse(raw);
   if(j.version!==1||!Array.isArray(j.rows))throw Error('작업 기록 오류');
   const failures=await this.rollbackResetRows(j.rows);
   await this.v.process(f,x=>{if(x!==raw)throw Error('작업 기록 외부 변경');return JSON.stringify({...j,state:failures.length?'recovery-needed':'rolled-back'},null,2);});
   return failures;
  }finally{this.resetting=false;}
 }

}
module.exports={Repository,ConflictError,ROOT,RECOVERY,OLD,pathFor,stem,validDate,localDate,inRoot};
