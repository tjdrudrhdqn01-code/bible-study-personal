// Bible Study 2.0 vault boundary. All mutation paths are guarded and use Obsidian API.
const M=require('./model');
const S=require('./scripture');
const W=require('./wiki-ops');
const T=require('./transfer');
const {sha256}=require('./hash');
const ROOT='Bible Study',RECOVERY='Bible Study 복구',OLD='Bible Study 연구';
const folders={chapterSummary:'01. 본문 정리',bookSummary:'01. 본문 정리',rangeSummary:'01. 본문 정리/복합 범위',research:'02. 개인 연구',sermon:'03. 말씀 필기',wiki:'04. 성경 위키',question:'05. 질문',relation:'06. 개인 관주'};
const allowedWiki=['주제·교리','인물','장소','사건','민족·집단','원어·용어','역사·문화','사물·상징','시대·연대','사용자 정의'];
const bytesEqual=(a,b)=>{const x=new Uint8Array(a),y=new Uint8Array(b);if(x.byteLength!==y.byteLength)return false;for(let i=0;i<x.length;i++)if(x[i]!==y[i])return false;return true;};
const ATTACH=ROOT+'/07. 첨부 자료';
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
 constructor(app,{bibleRoot='KoreanRevisedVersion'}={}){this.app=app;this.v=app.vault;this.bibleRoot=bibleRoot;this.documents=new Map();this.files=new Map();this.base=new Map();this.diagnostics=[];this.queues=new Map();this.chapters=new Map();this.cache=new Map();this.epoch=0;this.historyTimes=new Map();this.scanCache=new Map();this.refreshChapters();}
 refreshChapters(){const idx=S.chapterIndex(this.v.getMarkdownFiles(),this.bibleRoot);this.chapters=idx.map;this.cache.clear();return idx.duplicates;}
 async chapter(bookId,chapter){const key=bookId+':'+chapter,f=this.chapters.get(key);if(!isFile(f))return null;
  if(!this.cache.has(key)){const p={file:f,...S.parseChapter(await this.v.cachedRead(f))};this.cache.set(key,p);if(this.cache.size>32)this.cache.delete(this.cache.keys().next().value);}
  return this.cache.get(key);
 }
 async validateReference(r){if(!r.startVerse)return S.validateRef(r);const counts=new Map();for(const c of new Set([r.startChapter,r.endChapter])){const p=await this.chapter(r.bookId,c);if(!p||p.verses.some((v,i)=>v.number!==i+1))continue;counts.set(c,p.verses.length);}return S.validateRef(r,(_,c)=>counts.get(c));}
 invalidatePath(path){this.scanCache.delete(path);}
 async scan(onProgress=()=>{}){
  if(this.transaction)return [...this.documents.values()];
  const token=++this.epoch,rows=new Map(),files=new Map(),base=new Map(),diagnostics=[];
  const list=this.v.getMarkdownFiles().filter(f=>inRoot(f.path,ROOT));let done=0;
  const paths=new Set(list.map(f=>f.path));for(const p of this.scanCache.keys())if(!paths.has(p))this.scanCache.delete(p);
  for(const f of list){if(token!==this.epoch)return [...this.documents.values()];try{const cached=this.scanCache.get(f.path),stat=f.stat,valid=stat&&Number.isFinite(stat.mtime)&&Number.isFinite(stat.size),unchanged=valid&&cached?.mtime===stat.mtime&&cached?.size===stat.size;const raw=unchanged?cached.raw:await this.v.read(f),parsed=unchanged?cached.parsed:M.decodeDocument(raw);if(valid&&!unchanged)this.scanCache.set(f.path,{mtime:stat.mtime,size:stat.size,raw,parsed});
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
 uniquePath(path,sidecars=[]){const files=typeof this.v.getFiles==='function'?this.v.getFiles():this.v.getMarkdownFiles(),taken=new Set(files.map(f=>f.path.normalize('NFC').toLowerCase()));let p=path,i=2;const exists=target=>taken.has(target.normalize('NFC').toLowerCase())||!!this.v.getAbstractFileByPath(target);while(exists(p)||sidecars.some(suffix=>exists(p+suffix)))p=path.replace(/\.md$/,' ('+(i++)+').md');return p;}
 async snapshot(label,path,raw){
  if(typeof raw!=='string')throw Error('백업 원본 오류');
  const dir=RECOVERY+'/'+localDate()+'/'+stem(label);
  await this.ensureFolder(dir);const dst=this.uniquePath(dir+'/'+stem(path.split('/').pop())+'.md');
  const file=await this.v.create(dst,raw);if(await this.v.read(file)!==raw)throw Error('백업 검증 실패');
  return dst;
 }
 async save(doc,{filename,baseRaw,strict=false}={}){if(this.transaction)throw Error('자료 이동/복원 작업 중입니다.');return this.enqueue(doc.id,()=>this._save(doc,{filename,baseRaw,strict}));}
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
  const written=this.v.getAbstractFileByPath(path);if(!isFile(written)||await this.v.read(written)!==raw)throw Error('초안 기록 확인 실패');
  return path;
 }
 async recoverableDrafts(){
  const out=[];for(const f of this.v.getMarkdownFiles().filter(f=>inRoot(f.path,RECOVERY+'/미저장 초안'))){try{const raw=await this.v.read(f),x=M.decodeDocument(raw);if(!x.ok)continue;const live=this.documents.get(x.doc.id);if(!live||this.base.get(x.doc.id)!==raw&&!M.equal(live,x.doc))out.push({path:f.path,doc:x.doc,existing:!!live});}catch{}}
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
  const doc=this.recoveredCopy(old);
  return this.save(doc);
 }
 recoveredCopy(old){
  const info={source:{docId:old.id,title:old.title},refs:old.metadata?.refs||[],recoveredKind:old.kind,recoveredMetadata:old.metadata};
  if(!old.blocks.length)return M.createDocument('research',(old.title||'복구 자료')+' (복구 사본)',info);
  return T.transferPlan(old,old.blocks.filter(b=>!b.parentId).map(b=>b.id),{mode:'copy',title:(old.title||'복구 자료')+' (복구 사본)',metadata:info}).next;
 }
 async conflictList(){
  const labels=['내 편집 충돌','외부 편집 충돌','외부 병합 내 초안','외부 병합 저장본','저장 실패 초안','저장 확인 실패','구조 충돌','삭제 충돌','편집 복구','편집 병합 대기','세션 충돌 초안','열린 편집 충돌'];
  const rows=[];for(const f of this.v.getMarkdownFiles().filter(f=>inRoot(f.path,RECOVERY)&&labels.some(l=>f.path.split('/').includes(l)))){
   try{const raw=await this.v.read(f),d=M.decodeDocument(raw);if(d.ok)rows.push({path:f.path,doc:d.doc,raw});}catch{}
  }
  return rows;
 }
 async resolveConflict(path,{mode,expectedRaw,confirmed=false}={}){
  if(!confirmed||!['copy','replace'].includes(mode))throw Error('충돌 복구 선택 확인');
  const row=(await this.conflictList()).find(r=>r.path===path);if(!row)throw Error('충돌 사본을 찾을 수 없습니다.');
  if(mode==='copy')return this.save(this.recoveredCopy(row.doc));
  const live=this.documents.get(row.doc.id),livePath=this.files.get(row.doc.id);
  if(!live||typeof expectedRaw!=='string'||this.base.get(live.id)!==expectedRaw)throw new ConflictError('현재 파일이 미리보기 이후 변경되었거나 없습니다.',{path:livePath});
  const f=this.v.getAbstractFileByPath(livePath);if(!isFile(f)||await this.v.read(f)!==expectedRaw)throw new ConflictError('현재 파일 외부 변경',{path:livePath});
  // Explicit user choice; keep current raw snapshot, then use strict CAS.
  await this.snapshot('충돌 선택 이전',livePath,expectedRaw);
  return this.save(row.doc,{baseRaw:expectedRaw,strict:true});

 }
 async revisionList(id){
  const rows=[];for(const f of this.v.getMarkdownFiles().filter(f=>inRoot(f.path,RECOVERY)&&f.path.includes('/수정 이력/'))){try{const raw=await this.v.read(f),d=M.decodeDocument(raw);if(d.ok&&d.doc.id===id)rows.push({path:f.path,doc:d.doc});}catch{}}
  return rows;
 }
 async retentionPlan({days=0,maxMiB=0}={}){
  if(!Number.isInteger(days)||days<0||days>36500||!Number.isFinite(maxMiB)||maxMiB<0||maxMiB>1048576)throw Error('보존 기간 또는 용량 설정 오류');
  const rows=[],protectedRows=[];let totalBytes=0;
  for(const f of this.v.getMarkdownFiles()){
   if(!inRoot(f.path,RECOVERY))continue;
   const relative=f.path.slice(RECOVERY.length+1),parts=relative.split('/'),revision=parts.length===3&&validDate(parts[0])&&parts[1]==='수정 이력',archived=parts.length===3&&parts[0]==='휴지통';
   if(!revision&&!archived)continue;
   try{
    const raw=await this.v.read(f),bytes=new TextEncoder().encode(raw).byteLength,hash=sha256(raw),parsed=M.decodeDocument(raw);totalBytes+=bytes;
    if(!parsed.ok||this.activeNativeEditor(f.path))throw Error('구조 확인 또는 편집 중');
    let time=Number(f.stat?.mtime)||0,backup=null;
    if(revision){
     // Keep history when the live document is missing or ambiguous.
     const current=this.files.get(parsed.doc.id),live=current&&this.v.getAbstractFileByPath(current);
     if(!isFile(live)||!inRoot(current,ROOT)||this.diagnostics.some(x=>x.id===parsed.doc.id))throw Error('현재 원본 확인 불가');
     const decoded=M.decodeDocument(await this.v.read(live));if(!decoded.ok||decoded.doc.id!==parsed.doc.id)throw Error('현재 원본 구조 확인 불가');
     time=Math.max(time,+new Date(parts[0]+'T23:59:59'));
    }else{
     const journal=this.v.getAbstractFileByPath(f.path+'.json');if(!isFile(journal))throw Error('휴지통 기록 없음');
     const record=JSON.parse(await this.v.read(journal));
     if(record.version!==1||record.id!==parsed.doc.id||record.archive!==f.path||!inRoot(record.source,ROOT)||!inRoot(record.backup,RECOVERY)||!record.backup.includes('/휴지통 백업/'))throw Error('휴지통 기록 확인 불가');
     const saved=this.v.getAbstractFileByPath(record.backup);if(!isFile(saved)||sha256(await this.v.read(saved))!==hash)throw Error('독립 복구 사본 확인 불가');
     backup=record.backup;time=Math.max(time,Number(journal.stat?.mtime)||0);
    }
    if(!Number.isFinite(time)||time<=0)throw Error('보존 날짜를 확인할 수 없음');
    rows.push({path:f.path,bytes,hash,time,backup,kind:revision?'수정 이력':'휴지통'});
   }catch(e){protectedRows.push({path:f.path,reason:e.message});}
  }
  rows.sort((a,b)=>a.time-b.time||a.path.localeCompare(b.path));const chosen=[];let remaining=totalBytes;
  for(const r of rows){if(days>0&&Date.now()-r.time>=days*86400000||maxMiB>0&&remaining>maxMiB*1048576){chosen.push(r);remaining-=r.bytes;}}
  return {days,maxMiB,totalBytes,remainingBytes:remaining,chosen,protectedRows};
 }
 async applyRetention(plan,paths,confirmed=false){
  if(!confirmed||!Array.isArray(paths)||!paths.length||new Set(paths).size!==paths.length)throw Error('보존 정책 미리보기와 선택 확인 필요');
  if(typeof this.v.trash!=='function')throw Error('현재 Obsidian에서 휴지통 API를 사용할 수 없습니다.');
  if(this.transaction||this.queues.size||this.resetting)throw Error('다른 자료 작업을 먼저 완료하세요.');
  this.transaction=true;this.epoch++;const moved=[];
  try{
   const previous=new Map(plan.chosen.map(r=>[r.path,r])),fresh=await this.retentionPlan(plan),eligible=new Map(fresh.chosen.map(r=>[r.path,r]));
   const selected=paths.map(path=>{const a=previous.get(path),b=eligible.get(path);if(!a||!b||a.hash!==b.hash||a.backup!==b.backup)throw new ConflictError('미리보기 이후 파일 또는 복구 사본 변경',{path});return b;});
   for(const r of selected){const f=this.v.getAbstractFileByPath(r.path);if(!isFile(f)||this.activeNativeEditor(r.path)||sha256(await this.v.read(f))!==r.hash)throw Error('이동 직전 복구 파일 변경');if(r.backup){const b=this.v.getAbstractFileByPath(r.backup);if(!isFile(b)||sha256(await this.v.read(b))!==r.hash)throw Error('이동 직전 독립 복구 사본 변경');}
    // Local Obsidian trash, not permanent deletion. Journal/other backups stay.
    await this.v.trash(f,false);if(this.v.getAbstractFileByPath(r.path))throw Error('휴지통 이동 확인 실패');moved.push(r.path);
   }
   return {moved,failed:[]};
  }catch(e){if(!moved.length)throw e;return {moved,failed:[e.message]};}
  finally{this.transaction=false;this.epoch++;}
 }
 async assertRestoreIds(doc,target){
  // Include files excluded from the index due to duplicate IDs.
  const ids=new Set(doc.blocks.map(b=>b.id));
  for(const f of this.v.getMarkdownFiles())if(inRoot(f.path,ROOT)&&f.path!==target){
   const d=M.decodeDocument(await this.v.read(f));if(d.ok&&(d.doc.id===doc.id||d.doc.blocks.some(b=>ids.has(b.id))))throw new ConflictError('동일 문서 또는 블록 ID가 다른 파일에 있습니다. 복원하지 않습니다.',{path:f.path});
  }
 }
 async restoreRevision(id,path,confirmed=false){
  if(!confirmed||!inRoot(path,RECOVERY)||!path.includes('/수정 이력/'))throw Error('수정 이력 경로 확인');
  const f=this.v.getAbstractFileByPath(path);if(!isFile(f))throw Error('수정 이력 없음');
  const d=M.decodeDocument(await this.v.read(f));if(!d.ok||d.doc.id!==id||!this.documents.has(id))throw Error('다른 자료의 이력 또는 잘못된 구조');
  const current=this.base.get(id),target=this.files.get(id);await this.assertRestoreIds(d.doc,target);await this.snapshot('복원 이전',target,current);return this.save(d.doc,{baseRaw:current,strict:true});
 }
 async renameDocument(id,filename,confirmed=false){
  if(this.transaction)throw Error('자료 이동/복원 작업 중입니다.');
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
  if(this.transaction)throw Error('자료 이동/복원 작업 중입니다.');
  if(!confirmed)throw Error('원본 삭제 확인 필요');
  return this.enqueue(id,async()=>{const path=this.files.get(id),f=path&&this.v.getAbstractFileByPath(path);
   if(!isFile(f)||!inRoot(path,ROOT)||this.activeNativeEditor(path))throw Error('자료를 확인하세요.');
   const raw=await this.v.read(f);if(raw!==this.base.get(id))throw new ConflictError('외부 변경 감지',{path});
   const backup=await this.snapshot('휴지통 백업',path,raw);const dir=RECOVERY+'/휴지통/'+id;await this.ensureFolder(dir);
   // A restored archive's immutable journal remains; reserve both names for the next cycle.
   const archive=this.uniquePath(dir+'/'+stem(path.split('/').pop())+'.md',['.json']);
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
  if(this.transaction)throw Error('자료 이동/복원 작업 중입니다.');
  if(!confirmed||!inRoot(path,RECOVERY+'/휴지통'))throw Error('복원 경로 또는 확인 오류');
  const f=this.v.getAbstractFileByPath(path);if(!isFile(f))throw Error('복구 파일 없음');
  const raw=await this.v.read(f),parsed=M.decodeDocument(raw);if(!parsed.ok)throw Error('복구 파일 구조 확인 필요');
  if(this.documents.has(parsed.doc.id))throw new ConflictError('동일 ID 자료가 이미 있습니다.',{path});await this.assertRestoreIds(parsed.doc,null);
  await this.snapshot('복원 이전',path,raw);
  const d=parsed.doc;let target=pathFor(d);const journal=this.v.getAbstractFileByPath(path+'.json');if(isFile(journal)){const record=JSON.parse(await this.v.read(journal));if(record.version!==1||record.id!==d.id||record.archive!==path||!inRoot(record.source,ROOT))throw Error('휴지통 기록 오류');target=record.source;}
  if(['chapterSummary','bookSummary'].includes(d.kind)&&this.v.getAbstractFileByPath(target))throw new ConflictError('기존 본문 정리 파일이 있습니다.',{path:target});
  if(this.v.getAbstractFileByPath(target))throw new ConflictError('원래 위치에 다른 파일이 있습니다. 복원 전에 확인하세요.',{path:target});const dest=target;await this.ensureFolder(dest.slice(0,dest.lastIndexOf('/')));
  if(await this.v.read(f)!==raw)throw new ConflictError('복원 직전 변경',{path});
  await this.v.rename(f,dest);
  this.documents.set(d.id,d);this.files.set(d.id,dest);this.base.set(d.id,raw);return {doc:d,path:dest};
 }
 async importAttachment(file,docId){
  if(!file||typeof file.arrayBuffer!=='function'||!Number.isFinite(file.size)||file.size<=0||file.size>50*1024*1024)throw Error('50MB 이하의 PDF 또는 이미지 파일을 선택하세요.');
  const name=String(file.name||''),ext=name.split('.').pop().toLowerCase();if(!['pdf','png','jpg','jpeg','webp','heic','heif','gif'].includes(ext))throw Error('지원하지 않는 첨부 형식');
  if(typeof this.v.createBinary!=='function'||typeof this.v.readBinary!=='function')throw Error('현재 Obsidian에서 첨부 파일 저장 API를 사용할 수 없습니다.');
  const dir=ATTACH+'/'+stem(docId,true);await this.ensureFolder(dir);
  const base=stem(name.slice(0,-(ext.length+1))),raw=await file.arrayBuffer();if(raw.byteLength!==file.size)throw Error('첨부 크기 확인 실패');
  const taken=new Set((this.v.getFiles?.()||[]).map(f=>f.path.normalize('NFC').toLowerCase()));let i=1,path=dir+'/'+base+'.'+ext;
  while(taken.has(path.normalize('NFC').toLowerCase())||this.v.getAbstractFileByPath(path))path=dir+'/'+base+' ('+(++i)+').'+ext;
  if(!inRoot(path,ATTACH))throw Error('첨부 경로 오류');const saved=await this.v.createBinary(path,raw);if(!bytesEqual(raw,await this.v.readBinary(saved)))throw Error('첨부 저장 확인 실패');
  return {kind:'attachment',title:name,attachmentPath:path,bytes:raw.byteLength};
 }
 async exportWikiMarkdown(wiki,catalog,summaryRows=[]){
  if(!wiki||typeof wiki.wikiId!=='string'||!wiki.title)throw Error('위키 문서 확인 필요');
  // A human-readable local snapshot, not an import manifest. Only the
  // independently authored allowlisted catalog entries can be copied.
  const one=x=>String(x??'').replace(/[\r\n]+/g,' '),refs=rs=>(Array.isArray(rs)?rs:[]).map(r=>S.label(r)).filter(Boolean).join(', ');
  const list=xs=>(Array.isArray(xs)?xs:[]).map(one).filter(Boolean).join(', ');
  const ids=new Set([wiki.wikiId,...(wiki.mergedWikiIds||[])]);
  const entries=(catalog?.entries||[]).filter(e=>ids.has(e.wikiId)&&e.sourceId==='bs20-curated');
  const sources=(catalog?.sources||[]).filter(e=>e.id==='bs20-curated');
  const lines=['# '+one(wiki.title),'','> Bible Study 위키 읽기용 내보내기 — 원본을 대체하거나 자동으로 가져오지 않는 로컬 스냅샷입니다.','', '- 위키 ID: '+one(wiki.wikiId),'- 분류: '+list(wiki.types),'- 별칭: '+list(wiki.aliases),'- 관련 구절: '+refs(wiki.refs),'- 상위 위키 ID: '+list(wiki.parents),'- 숨김: '+(wiki.hidden?'예':'아니요'),'','## 기본 정보 (배포 권리 확인된 독립 작성 시드)',''];
  if(!entries.length)lines.push('등록된 내보내기 가능 기본 정보 없음','');
  for(const e of entries)lines.push('### '+one(e.title),'','- 위키 ID: '+one(e.wikiId),'- 참조: '+refs(e.refs),'- 정보 구분: '+one(e.confidence),'- 출처: '+JSON.stringify(e.source||{}),'',e.summary||'','');
  for(const src of sources)if(entries.length)lines.push('- 데이터 출처: '+one(src.title)+' / '+one(src.license)+' / '+one(src.version),'');
  lines.push('## 나의 종합 정리','');
  const verified=new Map();
  // Verify the exact persisted documents rather than copying stale search
  // excerpts or unrelated notes. No verse text, private config or attachments read.
  for(const row of summaryRows){
   if(!row?.docId||!row.blockId)continue;
   let d=verified.get(row.docId);
   if(!d){
    const path=this.files.get(row.docId),f=this.v.getAbstractFileByPath(path);
    if(!inRoot(path,ROOT)||!isFile(f)||this.activeNativeEditor(path))throw Error('위키 원본 저장 및 편집 종료 후 다시 시도하세요.');
    const raw=await this.v.read(f),parsed=M.decodeDocument(raw);
    if(raw!==this.base.get(row.docId)||!parsed.ok||parsed.doc.kind!=='wiki'||!ids.has(parsed.doc.metadata?.wikiId||parsed.doc.id))throw Error('위키 원본이 변경되었습니다. 새로고침 후 다시 시도하세요.');
    d=parsed.doc;verified.set(row.docId,d);
   }
   const b=d.blocks.find(x=>x.id===row.blockId);if(!b)throw Error('위키 블록이 변경되었습니다.');
   lines.push('### '+one(b.title||'정리 블록'),'','- 문서 ID: '+one(d.id),'- 블록 ID: '+one(b.id),'- 상위 블록 ID: '+one(b.parentId),'- 관련 구절: '+refs(row.refs),'- 위키 연결: '+list(row.wikiIds),'- 태그: '+list(row.tags),'- 출처: '+JSON.stringify(row.sources||[]),'',b.text,'');
  }
  if(!verified.size)lines.push('작성된 개인 정리 없음','');
  lines.push('---','','전체 개인 자료의 원본 Markdown 및 첨부는 설정의 별도 내보내기를 이용하세요. 성경 번역문과 인증·동기화 설정은 이 파일에 포함되지 않습니다. 사용자가 직접 입력한 인용문은 개인 정리 원문 그대로 보존합니다.','');
  const dir=RECOVERY+'/위키 내보내기';await this.ensureFolder(dir);
  const path=this.uniquePath(dir+'/'+stem(wiki.title)+'.md'),raw=lines.join('\n');
  const file=await this.v.create(path,raw);if(await this.v.read(file)!==raw)throw Error('위키 내보내기 저장 확인 실패');return {path,sha256:sha256(raw)};
 }
 async exportMarkdown(confirmed=false){
  if(!confirmed)throw Error('내보내기 범위 확인 필요');
  // Local, user-triggered copy. Never include scripture, .obsidian, credentials
  // or anything outside the managed data root.
  const dir=RECOVERY+'/내보내기/'+M.makeId('export'),list=this.v.getMarkdownFiles().filter(f=>inRoot(f.path,ROOT));
  await this.ensureFolder(dir);const files=[];let state='complete';
  for(const f of list){const relative=f.path.slice(ROOT.length+1),destination=dir+'/'+ROOT+'/'+relative;
   try{if(this.activeNativeEditor(f.path))throw Error('편집 중');const raw=await this.v.read(f);await this.ensureFolder(destination.slice(0,destination.lastIndexOf('/')));const copy=await this.v.create(destination,raw);if(await this.v.read(copy)!==raw||await this.v.read(f)!==raw)throw Error('복사 중 변경');files.push({path:relative,status:'verified',characters:raw.length,sha256:sha256(raw)});}
   catch(e){state='partial';files.push({path:relative,status:'failed',error:e.message});}
  }
  const attachments=(this.v.getFiles?.()||[]).filter(f=>inRoot(f.path,ATTACH)&&/\.(pdf|png|jpe?g|webp|heic|heif|gif)$/i.test(f.path));
  for(const f of attachments){const relative=f.path.slice(ROOT.length+1),destination=dir+'/'+ROOT+'/'+relative;
   try{if(typeof this.v.createBinary!=='function'||typeof this.v.readBinary!=='function')throw Error('첨부 내보내기 API 없음');const raw=await this.v.readBinary(f);await this.ensureFolder(destination.slice(0,destination.lastIndexOf('/')));const copy=await this.v.createBinary(destination,raw);if(!bytesEqual(raw,await this.v.readBinary(copy))||!bytesEqual(raw,await this.v.readBinary(f)))throw Error('첨부 복사 중 변경');files.push({path:relative,status:'verified',bytes:raw.byteLength,sha256:sha256(raw)});}catch(e){state='partial';files.push({path:relative,status:'failed',error:e.message});}
  }
  const raw=JSON.stringify({version:1,state,files},null,2);const manifest=await this.v.create(dir+'/manifest.json',raw);if(await this.v.read(manifest)!==raw)throw Error('내보내기 기록 확인 실패');return {dir,state,files};
 }
 async exportRestorePlan(dir){
  if(!inRoot(dir,RECOVERY+'/내보내기')||dir.slice((RECOVERY+'/내보내기/').length).includes('/'))throw Error('내보내기 폴더 경로 확인');
  const manifest=this.v.getAbstractFileByPath(dir+'/manifest.json');if(!isFile(manifest))throw Error('내보내기 기록 없음');
  const manifestRaw=await this.v.read(manifest),m=JSON.parse(manifestRaw);
  if(m.version!==1||m.state!=='complete'||!Array.isArray(m.files))throw Error('완료된 내보내기만 복원할 수 있습니다.');
  const key=p=>p.normalize('NFC').toLowerCase(),paths=new Map(),ids=new Map(),blocks=new Map(),rows=[];
  const register=(map,id,path)=>{const prior=map.get(id);if(prior&&prior!==path)throw new ConflictError('동일 ID 자료가 다른 경로에 있습니다.',{path,prior});map.set(id,path);};
  const registerDoc=(raw,path)=>{const parsed=M.decodeDocument(raw);if(parsed.ok){register(ids,parsed.doc.id,path);for(const b of parsed.doc.blocks)register(blocks,b.id,path);}};
  for(const f of this.v.getFiles?.()||this.v.getMarkdownFiles())if(inRoot(f.path,ROOT)){const k=key(f.path);if(paths.has(k)&&paths.get(k)!==f.path)throw Error('대소문자가 겹치는 관리 파일 경로');paths.set(k,f.path);if(f.path.endsWith('.md'))registerDoc(await this.v.read(f),f.path);}
  const seen=new Set();
  for(const row of m.files){
   if(!row||typeof row.path!=='string'||row.status!=='verified'||!/^[a-f0-9]{64}$/.test(row.sha256||''))throw Error('내보내기 항목 오류');
   const target=ROOT+'/'+row.path,source=dir+'/'+target,k=key(target),binary=!/\.md$/i.test(target);
   if(!inRoot(target,ROOT)||!inRoot(source,dir)||seen.has(k)||target.split('/').some(p=>/[<>:"|?*]/.test(p)||/[. ]$/.test(p)||/^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(p))||binary&&(!inRoot(target,ATTACH)||!/\.(pdf|png|jpe?g|webp|heic|heif|gif)$/i.test(target)))throw Error('내보내기 파일 경로 오류');
   seen.add(k);const existing=paths.get(k);if(existing&&existing!==target)throw new ConflictError('대소문자/유니코드 경로 충돌',{path:target});
   const read=async p=>{const f=this.v.getAbstractFileByPath(p);if(!isFile(f))throw Error('복원 파일 없음: '+p);return binary?this.v.readBinary(f):this.v.read(f);};
   const raw=await read(source);if(sha256(raw)!==row.sha256||(binary?raw.byteLength!==row.bytes:raw.length!==row.characters))throw Error('내보내기 해시 또는 크기 불일치: '+row.path);
   if(!binary)registerDoc(raw,target);
   const f=this.v.getAbstractFileByPath(target);if(f&&(this.activeNativeEditor(target)||sha256(await read(target))!==row.sha256))throw new ConflictError('현재 파일이 다르거나 편집 중입니다. 덮어쓰지 않습니다.',{path:target});
   rows.push({source,target,binary,hash:row.sha256,skip:!!f});
  }
  return {dir,manifestHash:sha256(manifestRaw),rows,missing:rows.filter(r=>!r.skip).length,unchanged:rows.filter(r=>r.skip).length};
 }
 async restoreExport(dir,confirmed=false,expectedHash){
  if(!confirmed||!expectedHash)throw Error('복원 미리보기 및 확인 필요');
  if(this.transaction||this.queues.size||this.resetting)throw Error('다른 자료 작업을 먼저 완료하세요.');
  this.transaction=true;this.epoch++;let created=0,skipped=0;
  try{
   const plan=await this.exportRestorePlan(dir);if(plan.manifestHash!==expectedHash)throw Error('미리보기 이후 내보내기 기록 변경');
   // Missing files only. Never overwrite, even on a partial failure; retry safely.
   for(const r of plan.rows){
    const source=this.v.getAbstractFileByPath(r.source),read=f=>r.binary?this.v.readBinary(f):this.v.read(f);
    if(!isFile(source))throw Error('내보내기 원본이 변경되었습니다.');
    const raw=await read(source);if(sha256(raw)!==r.hash)throw Error('복원 직전 해시 불일치');
    const live=this.v.getAbstractFileByPath(r.target);if(live){if(!isFile(live)||this.activeNativeEditor(r.target)||sha256(await read(live))!==r.hash)throw Error('복원 직전 대상 변경');skipped++;continue;}
    await this.ensureFolder(r.target.slice(0,r.target.lastIndexOf('/')));
    const f=await (r.binary?this.v.createBinary(r.target,raw):this.v.create(r.target,raw));if(sha256(await read(f))!==r.hash)throw Error('복원 저장 확인 실패');created++;
   }
   return {created,skipped};
  }finally{this.transaction=false;this.epoch++;}
 }
 async applyWikiPlan(plan,confirmed=false){
  const approval=W.confirmWikiPlan(plan,{confirmed,currentDocuments:this.documents});
  const result=await this.applyDocumentTransaction(approval.writes,{confirmed,label:'위키 작업'});
  return {...approval,journal:result.journal};
 }
 async readTransactionRows(j){
  if(j.version!==1||!Array.isArray(j.rows)||!j.rows.length||new Set(j.rows.map(r=>r.path)).size!==j.rows.length)throw Error('자료 작업 기록 오류');
  const directory=RECOVERY+'/자료 작업 기록/'+stem(j.id,true);
  const rows=[];for(const r of j.rows){
   if(!inRoot(r.path,ROOT)||!inRoot(r.afterPath,directory)||r.beforePath&&!inRoot(r.beforePath,directory))throw Error('작업 기록 경로 오류');
   const read=async path=>{const f=this.v.getAbstractFileByPath(path);if(!isFile(f))throw Error('자료 작업 백업이 없습니다.');const raw=await this.v.read(f),d=M.decodeDocument(raw);if(!d.ok||d.doc.id!==r.docId)throw Error('자료 작업 백업 구조 오류');return {raw,doc:d.doc};};
   const before=r.beforePath?await read(r.beforePath):null,after=await read(r.afterPath);if(r.beforeHash&&sha256(before.raw)!==r.beforeHash||r.afterHash&&sha256(after.raw)!==r.afterHash)throw Error('자료 작업 백업 해시 불일치');rows.push({...r,before,after});
  }
  return rows;
 }
 async transactionState(row){
  const f=this.v.getAbstractFileByPath(row.path);
  if(!f)return row.before===null?'before':'conflict';
  if(!isFile(f)||this.activeNativeEditor(row.path))return 'conflict';
  const raw=await this.v.read(f);
  if(raw===row.before?.raw)return 'before';
  if(raw===row.after.raw)return 'after';
  return 'conflict';
 }
 async applyDocumentTransaction(writes,{confirmed=false,label='자료 이동',requiresCurrent=[]}={}){
  if(!confirmed)throw Error('작업 범위 확인 필요');
  if(this.transaction||this.queues.size||this.resetting)throw Error('다른 저장 또는 자료 작업을 먼저 완료하세요.');
  if(typeof this.v.process!=='function'||typeof this.v.rename!=='function')throw Error('안전한 자료 작업 API가 없습니다.');
  if(!Array.isArray(writes)||!writes.length||new Set(writes.map(w=>w.docId)).size!==writes.length)throw Error('자료 작업 계획 오류');
  this.transaction=true;this.epoch++;
  const id=M.makeId('transfer'),dir=RECOVERY+'/자료 작업 기록/'+id;let journal=null,rows=[],record=null;
  try{
   for(const d of requiresCurrent){if(!M.equal(d,this.documents.get(d.id)))throw new ConflictError('미리보기 이후 원본 변경',{id:d.id});const f=this.v.getAbstractFileByPath(this.files.get(d.id));if(!isFile(f)||this.activeNativeEditor(f.path)||await this.v.read(f)!==this.base.get(d.id))throw new ConflictError('원본 외부 변경',{id:d.id});}
   const final=new Map(this.documents);
   for(const op of writes){
    M.assertDocument(op.after);if(op.after.id!==op.docId||op.before&&op.before.id!==op.docId||op.before&&!M.equal(op.before,this.documents.get(op.docId))||!op.before&&this.documents.has(op.docId))throw new ConflictError('작업 계획 원본 불일치',{id:op.docId});
    if(this.diagnostics.some(x=>x.id===op.docId))throw Error('구조가 손상된 자료를 먼저 복구하세요.');
    final.set(op.docId,op.after);
   }
   const blockIds=new Set(),wikiIds=new Set();for(const d of final.values()){
    for(const b of d.blocks){if(blockIds.has(b.id))throw Error('최종 블록 ID 중복');blockIds.add(b.id);}
    if(d.kind==='wiki'){const w=d.metadata?.wikiId||d.id;if(wikiIds.has(w))throw Error('최종 위키 ID 중복');wikiIds.add(w);}
   }
   await this.ensureFolder(dir);
   const reserved=new Set(),baseFiles=new Set(this.v.getMarkdownFiles().map(f=>f.path.normalize('NFC').toLowerCase()));
   for(const op of writes){
    const i=rows.length;let path=this.files.get(op.docId),before=null;
    if(op.before){
     const f=path&&this.v.getAbstractFileByPath(path),raw=this.base.get(op.docId);
     if(!isFile(f)||!inRoot(path,ROOT)||this.activeNativeEditor(path)||typeof raw!=='string'||await this.v.read(f)!==raw)throw new ConflictError('작업 원본 외부 변경',{path});
     before={raw,doc:op.before};
    }else{
     const wanted=pathFor(op.after);if(!inRoot(wanted,ROOT))throw Error('보호 영역 쓰기 금지');
     path=wanted;let n=2;while(baseFiles.has(path.normalize('NFC').toLowerCase())||reserved.has(path.normalize('NFC').toLowerCase())||this.v.getAbstractFileByPath(path)){
      if(['chapterSummary','bookSummary'].includes(op.after.kind))throw Error('이미 존재하는 본문 정리');
      path=wanted.replace(/\.md$/,' ('+(n++)+').md');
     }
     await this.ensureFolder(path.slice(0,path.lastIndexOf('/')));
    }
    if(reserved.has(path.normalize('NFC').toLowerCase()))throw Error('작업 경로 중복');reserved.add(path.normalize('NFC').toLowerCase());
    const after={raw:M.encodeDocument(op.after),doc:op.after},beforePath=before?dir+'/'+i+'-before.md':null,afterPath=dir+'/'+i+'-after.md';
    for(const [target,raw] of [[beforePath,before?.raw],[afterPath,after.raw]])if(target){const f=await this.v.create(target,raw);if(await this.v.read(f)!==raw)throw Error('자료 작업 백업 확인 실패');}
    rows.push({docId:op.docId,path,beforePath,afterPath,beforeHash:before?sha256(before.raw):null,afterHash:sha256(after.raw),before,after});
   }
   record={version:1,id,label,state:'prepared',rows:rows.map(({docId,path,beforePath,afterPath,beforeHash,afterHash})=>({docId,path,beforePath,afterPath,beforeHash,afterHash}))};
   journal=await this.v.create(dir+'/journal.json',JSON.stringify(record,null,2));if(await this.v.read(journal)!==JSON.stringify(record,null,2))throw Error('자료 작업 기록 검증 실패');
   for(const r of rows)if(await this.transactionState(r)!=='before')throw new ConflictError('작업 직전 원본 외부 변경',{path:r.path});
   await this.updateDocumentJournal(journal,record,'applying');
   for(const r of rows){
    if(await this.transactionState(r)!=='before')throw new ConflictError('자료 작업 중 외부 변경',{path:r.path});
    const f=this.v.getAbstractFileByPath(r.path);
    if(r.before)await this.v.process(f,raw=>{if(raw!==r.before.raw)throw Error('저장 직전 변경');return r.after.raw;});
    else await this.v.create(r.path,r.after.raw);
    if(await this.transactionState(r)!=='after')throw Error('자료 작업 저장 확인 실패');
   }
   // Finish only once every changed file is verified. Others cannot save during this operation.
   for(const r of rows)if(await this.transactionState(r)!=='after')throw Error('완료 직전 외부 변경');
   await this.updateDocumentJournal(journal,record,'complete');
   for(const r of rows){this.documents.set(r.docId,r.after.doc);this.files.set(r.docId,r.path);this.base.set(r.docId,r.after.raw);}
   return {journal:journal.path,docs:rows.map(r=>r.after.doc)};
  }catch(e){
   if(journal&&record?.state==='applying'){
    try{await this.rollbackDocumentRows(journal,record,rows);}catch(restoreError){throw new ConflictError('자료 작업 일부 복구 필요: 백업과 작업 기록을 보존했습니다.',{journal:journal.path,reason:restoreError.message});}
   }
   throw e;
  }finally{this.transaction=false;this.epoch++;}
 }
 async updateDocumentJournal(file,record,state){
  const previous=JSON.stringify(record,null,2),next={...record,state},raw=JSON.stringify(next,null,2);
  await this.v.process(file,x=>{if(x!==previous)throw Error('작업 기록 외부 변경');return raw;});
  if(await this.v.read(file)!==raw)throw Error('작업 기록 검증 실패');
  record.state=state;
 }
 async rollbackDocumentRows(journal,record,rows){
  // Full preflight: do not revert a subset when some live file was edited later.
  for(const r of rows)if(await this.transactionState(r)==='conflict')throw new ConflictError('다른 변경이 존재합니다. 현재 자료와 백업을 수동 비교하세요.',{path:r.path});
  await this.updateDocumentJournal(journal,record,'rolling-back');
  for(const r of [...rows].reverse()){
   const state=await this.transactionState(r);if(state==='before')continue;if(state!=='after')throw Error('복원 직전 외부 변경');
   const f=this.v.getAbstractFileByPath(r.path);
   if(r.before)await this.v.process(f,raw=>{if(raw!==r.after.raw)throw Error('복원 직전 외부 변경');return r.before.raw;});
   else{
    const dst=this.uniquePath(r.afterPath.replace(/\.md$/,'-보관.md'));
    await this.v.rename(f,dst);if(await this.v.read(this.v.getAbstractFileByPath(dst))!==r.after.raw)throw Error('생성 자료 보관 확인 실패');
   }
   if(await this.transactionState(r)!=='before')throw Error('복원 확인 실패');
  }
  await this.updateDocumentJournal(journal,record,'rolled-back');
  for(const r of rows)if(r.before){this.documents.set(r.docId,r.before.doc);this.files.set(r.docId,r.path);this.base.set(r.docId,r.before.raw);}else{this.documents.delete(r.docId);this.files.delete(r.docId);this.base.delete(r.docId);}
 }
 async documentJournals(){
  const files=this.v.getFiles?.()||[],out=[];
  for(const f of files.filter(f=>inRoot(f.path,RECOVERY+'/자료 작업 기록')&&f.path.endsWith('/journal.json'))){try{const j=JSON.parse(await this.v.read(f));if(j.version===1&&Array.isArray(j.rows))out.push({path:f.path,...j});}catch{}}
  return out;
 }
 async restoreDocumentTransaction(path,confirmed=false){
  if(!confirmed||!inRoot(path,RECOVERY+'/자료 작업 기록')||!path.endsWith('/journal.json'))throw Error('작업 복원 확인 필요');
  if(this.transaction||this.queues.size||this.resetting)throw Error('다른 저장 또는 자료 작업 중');
  this.transaction=true;this.epoch++;try{
   const f=this.v.getAbstractFileByPath(path);if(!isFile(f))throw Error('작업 기록 없음');const record=JSON.parse(await this.v.read(f));
   if(!['prepared','applying','complete','rolling-back'].includes(record.state)||path!==RECOVERY+'/자료 작업 기록/'+stem(record.id,true)+'/journal.json')throw Error('복원할 작업 기록 확인');
   const rows=await this.readTransactionRows(record);await this.rollbackDocumentRows(f,record,rows);return rows.length;
  }finally{this.transaction=false;this.epoch++;}
 }
 async planReset(){const rows=[];for(const f of this.v.getMarkdownFiles().filter(f=>inRoot(f.path,OLD))){try{const raw=await this.v.read(f);if(/^---\r?\n[\s\S]*?^bs_version:\s*1\s*$/m.test(raw)&&/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/.test(raw)){
    // Verify marker resides strictly within the frontmatter, not body.
    const fm=raw.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
    if(fm&&/^bs_version:\s*1\s*$/m.test(fm[1]))rows.push({path:f.path,raw});
  }}catch{}}
  return rows;
 }
 async applyReset(plan,confirmed=false){
  if(this.transaction)throw Error('자료 이동/복원 작업 중입니다.');
  if(!confirmed)throw Error('사용자 확인 필요');
  if(!Array.isArray(plan)||!plan.length||new Set(plan.map(r=>r.path)).size!==plan.length)throw Error('초기화 범위 확인 필요');
  if(this.resetting)throw Error('이전 초기화 작업이 진행 중입니다.');
  this.resetting=true;
  const rows=[];
  let journal=null,phase='preparing';
  const verify=async(row,path)=>{const f=this.v.getAbstractFileByPath(path);if(!isFile(f)||this.activeNativeEditor(path)||await this.v.read(f)!==row.raw)throw new ConflictError('자료 변경 또는 편집 중: '+path,{path});return f;};
  const update=async(state)=>{phase=state;if(journal){const value=JSON.stringify({version:1,state,rows:rows.map(({source,archive,backup,sha256})=>({source,archive,backup,sha256}))},null,2);await this.v.process(journal,()=>value);if(await this.v.read(journal)!==value)throw Error('초기화 작업 기록 확인 실패');}};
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
    rows.push({source:item.path,raw:item.raw,sha256:sha256(item.raw),backup,archive:this.uniquePath(backup.replace(/\.md$/,' (보관 원본).md'))});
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
    const raw=await this.v.read(backup),source=this.v.getAbstractFileByPath(row.source),arc=this.v.getAbstractFileByPath(row.archive);if(row.sha256&&sha256(raw)!==row.sha256)throw Error('백업 해시 불일치');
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
  if(this.transaction)throw Error('자료 이동/복원 작업 중입니다.');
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
module.exports={Repository,ConflictError,ROOT,RECOVERY,OLD,ATTACH,pathFor,stem,validDate,localDate,inRoot};
