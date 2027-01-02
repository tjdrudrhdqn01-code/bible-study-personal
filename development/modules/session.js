// Per-document autosave session. In-memory changes are never replaced by a stale save callback.
const M=require('./model');
class EditorSession {
 constructor(repo,doc,{baseRaw,delay=800,onState=()=>{},onDocument=()=>{},onConflict=()=>{},filename}={}){
  this.repo=repo;this.doc=doc;this.baseRaw=baseRaw;this.delay=delay;this.onState=onState;this.onDocument=onDocument;this.onConflict=onConflict;this.filename=filename;this.revision=0;this.saved=0;this.timer=null;this.inflight=null;this.failed=null;this.closed=false;this.draftTimer=null;this.draftFirst=null;this.draftChain=Promise.resolve();this.sessionId=M.makeId('draft');
 }
 edit(doc){if(this.closed)throw Error('편집 세션이 종료되었습니다.');if(doc.id!==this.doc.id)throw Error('문서 식별자가 변경되었습니다.');
  this.doc=doc;this.revision++;if(this.failed){this.onState('저장 실패 — 복구 초안 유지');this.queueDraft();return;}this.onState('저장 대기');this.schedule();this.queueDraft();}
 queueDraft(){
  if(!this.repo.writeDraft)return;clearTimeout(this.draftTimer);
  this.draftFirst??=Date.now();
  this.draftTimer=setTimeout(()=>{this.draftTimer=null;this.writeDraft().catch(()=>this.onState('초안 저장 실패 — 저장 확인 필요'));},Math.max(0,Math.min(300,1200-(Date.now()-this.draftFirst))));
 }
 writeDraft(override){if(!this.repo.writeDraft)return Promise.resolve();clearTimeout(this.draftTimer);this.draftTimer=null;this.draftFirst=null;
  const snapshot=override||this.doc;this.draftChain=this.draftChain.catch(()=>{}).then(()=>this.repo.writeDraft(snapshot,this.sessionId));return this.draftChain;}
 schedule(){clearTimeout(this.timer);this.timer=setTimeout(()=>{this.timer=null;this.flush().catch(()=>{});},this.delay);}
 async flush(){
  clearTimeout(this.timer);this.timer=null;
  if(this.inflight){await this.inflight;if(this.failed)throw this.failed;if(this.saved<this.revision)return this.flush();return;}
  if(this.failed)throw this.failed;
  if(this.saved===this.revision)return;
  const rev=this.revision,local=this.doc;this.onState('저장 중');
  this.inflight=(async()=>{
   try{try{await this.writeDraft();}catch(e){this.onState('초안 저장 실패 — 원본 저장 시도');}const result=await this.repo.save(local,{baseRaw:this.baseRaw,filename:this.filename});
    this.baseRaw=result.raw;this.saved=rev;
    if(rev===this.revision){
     const changed=!M.equal(this.doc,result.doc);this.doc=result.doc;if(changed)this.onDocument(this.doc);
    }else if(!M.equal(local,result.doc)){
     const merged=M.mergeDocuments(local,this.doc,result.doc);
     if(!merged.ok){const err=Error('동시 편집 내용을 자동으로 합칠 수 없습니다. 입력 내용을 보존하세요.');err.name='MergeConflict';this.failed=err;await this.repo.snapshot('세션 충돌 초안',result.path,M.encodeDocument(this.doc));throw err;}
     this.doc=merged.doc;this.onDocument(this.doc);
    }
    this.onState(this.saved===this.revision?'저장됨':'저장 대기');
   }catch(e){this.failed=e;this.onState('저장 실패 — 복구 필요');this.onConflict(e);throw e;}
  })();
  try{await this.inflight;}finally{this.inflight=null;}
  if(this.revision>this.saved&&!this.failed)this.schedule();
 }
 async retry(){if(this.failed){if(this.failed.name==='ConflictError'||this.failed.name==='MergeConflict')throw this.failed;this.failed=null;}return this.flush();}
 async abandon(draft){clearTimeout(this.timer);clearTimeout(this.draftTimer);this.timer=null;this.draftTimer=null;try{await this.inflight;}catch{}if(!this.repo.writeDraft)throw Error('복구 초안 저장 불가');await this.writeDraft(draft||this.doc);this.closed=true;this.onState('복구 초안 보존됨');}
 async close(){await this.flush();if(this.saved!==this.revision)await this.flush();if(this.saved!==this.revision)throw Error('저장되지 않은 입력이 있습니다.');this.closed=true;clearTimeout(this.timer);clearTimeout(this.draftTimer);}
}
module.exports={EditorSession};
