const A=require('node:assert/strict');
const M=require('../modules/model'), S=require('../modules/scripture'), {Repository,pathFor,ROOT,RECOVERY,OLD}=require('../modules/repository');
class FakeVault{
 constructor(){this.map=new Map();}
 getFiles(){return [...this.map.values()].filter(f=>!f.children);}
 getMarkdownFiles(){return [...this.map.values()].filter(f=>!f.children&&f.path.endsWith('.md'));}
 getAbstractFileByPath(p){return this.map.get(p);}
 async createFolder(p){if(this.map.has(p))throw Error('exists');this.map.set(p,{path:p,children:[]});}
 async create(p,raw){if(this.map.has(p))throw Error('exists');const f={path:p,raw};this.map.set(p,f);return f;}
 async createBinary(p,raw){return this.create(p,raw.slice(0));}
 async readBinary(f){return f.raw.slice(0);}
 async read(f){return f.raw;}
 async cachedRead(f){return f.raw;}
 async process(f,transform){f.raw=transform(f.raw);return f.raw;}
 async trash(f,system){if(system)throw Error('local trash expected');if(!this.map.has(f.path))throw Error('missing');this.map.delete(f.path);this.map.set('.trash/'+f.path,{...f,path:'.trash/'+f.path});}
 async rename(f,p){if(this.map.has(p))throw Error('exists');this.map.delete(f.path);f.path=p;this.map.set(p,f);}
}
(async()=>{
 const {sha256}=require('../modules/hash');for(const str of ['', 'abc','가상 한글\r\n😀','x'.repeat(100000)])A.equal(sha256(str),require('node:crypto').createHash('sha256').update(str).digest('hex'));
 const v=new FakeVault(),app={vault:v,workspace:{iterateAllLeaves(){}}},repo=new Repository(app);
 await v.create('KoreanRevisedVersion/구약/01창세기/창1.md','###### 1\n가상 본문');repo.refreshChapters();
 const original=v.getAbstractFileByPath('KoreanRevisedVersion/구약/01창세기/창1.md').raw;
 const d=M.createDocument('chapterSummary','창세기 1장',{bookId:1,chapter:1});
 const b1=M.createBlock('첫 블록',{refs:[S.parseRef('창1:1')]}),b2=M.createBlock('다른 블록');
 let doc=M.addBlock(M.addBlock(d,b1),b2);
 A.equal(pathFor(doc),ROOT+'/01. 본문 정리/01. 창세기/001장.md');
 let saved=await repo.save(doc);const path=saved.path;
 const r2=new Repository(app);await r2.scan();
 const l=M.updateBlock(doc,b1.id,{text:'내 수정'}),r=M.updateBlock(doc,b2.id,{text:'원격 수정'});
 await r2.save(r);saved=await repo.save(l,{baseRaw:M.encodeDocument(doc)});
 A.equal(saved.doc.blocks[0].text,'내 수정');A.equal(saved.doc.blocks[1].text,'원격 수정');
 const a3=new Repository(app),a4=new Repository(app);await a3.scan();await a4.scan();
 const baseline=a3.documents.get(doc.id),left=M.updateBlock(baseline,b1.id,{text:'충돌 A'}),right=M.updateBlock(baseline,b1.id,{text:'충돌 B'});
 await a3.save(left);await A.rejects(a4.save(right),e=>!!(e.name==='ConflictError'&&e.data.localBackup&&e.data.remoteBackup));
 A.equal(M.decodeDocument(await v.read(v.getAbstractFileByPath(path))).doc.blocks[0].text,'충돌 A');
 A.ok(v.getMarkdownFiles().filter(f=>f.path.startsWith(RECOVERY+'/')).some(f=>f.raw.includes('충돌 B')));
 await A.rejects(repo.save(M.createDocument('chapterSummary','중복',{bookId:1,chapter:1})));
 const sermon=M.createDocument('sermon','제목',{date:'2027-01-03',eventType:'주일말씀'});
 A.match(pathFor(sermon),/2027\/01월\/270103_주일말씀\.md$/);
 await v.create(OLD+'/managed.md','---\nbs_version: 1\n---\n개인 자료 합성');
 await v.create(OLD+'/unmanaged.md','---\nproperty: 2\n---\nbs_version: 1');
 await v.create('노트/any.md','---\nbs_version: 1\n---\n범위 외');
 const plan=await repo.planReset();A.equal(plan.length,1);await A.rejects(repo.applyReset(plan,false));
 const res=await repo.applyReset(plan,true);A.equal(res.moved.length,1);A.ok(v.getAbstractFileByPath(OLD+'/unmanaged.md'));A.ok(v.getAbstractFileByPath('노트/any.md'));A.equal(v.getAbstractFileByPath('KoreanRevisedVersion/구약/01창세기/창1.md').raw,original);
 const journals=await repo.resetJournals();A.equal(journals.length,1);A.equal(journals[0].state,'complete');A.match(journals[0].rows[0].sha256,/^[0-9a-f]{64}$/);A.deepEqual(await repo.restoreReset(res.journal,true),[]);A.ok(v.getAbstractFileByPath(OLD+'/managed.md'));
 // Mid-operation failure must roll back already moved originals, with backups intact.
 await v.create(OLD+'/managed2.md','---\nbs_version: 1\n---\n두 번째 합성 자료');
 const secondPlan=await repo.planReset();const rename=v.rename.bind(v);let moves=0;
 v.rename=async(f,p)=>{if(f.path.startsWith(OLD+'/')&&++moves===2)throw Error('injected rename fail');return rename(f,p);};
 await A.rejects(repo.applyReset(secondPlan,true),/injected rename fail/);v.rename=rename;
 for(const row of secondPlan)A.equal(await v.read(v.getAbstractFileByPath(row.path)),row.raw);
 A.ok((await repo.resetJournals()).some(j=>j.state==='rolled-back'));
 // Stale selection must abort before any archive operations.
 const stale=await repo.planReset();v.getAbstractFileByPath(stale[0].path).raw+='\nchanged';
 await A.rejects(repo.applyReset(stale,true),/변경/);A.ok(v.getAbstractFileByPath(stale[1].path));
 await repo.scan();A.equal(repo.documents.size,1);
 // Archive/restore, draft recovery and revisions.
 const research=M.addBlock(M.createDocument('research','합성 자료'),M.createBlock('원래 내용'));
 const rs=await repo.save(research);await repo.renameDocument(research.id,'합성 파일',true);
 const change=M.updateBlock(research,research.blocks[0].id,{text:'수정'});
 await repo.save(change);const revs=await repo.revisionList(research.id);A.equal(revs.length,1);
 const restore=await repo.restoreRevision(research.id,revs[0].path,true);A.equal(restore.doc.blocks[0].text,'원래 내용');
 await repo.writeDraft(change,'draft-test');const drafts=await repo.recoverableDrafts();A.equal(drafts.length,1);
 const recovery=await repo.restoreDraft(drafts[0].path,true);A.notEqual(recovery.doc.id,research.id);A.notEqual(recovery.doc.blocks[0].id,research.blocks[0].id);
 const archived=await repo.archiveDocument(research.id,true);A.ok(repo.trashList().some(f=>f.path===archived.archive));
 const restored=await repo.restoreDocument(archived.archive,true);A.equal(restored.doc.id,research.id);A.ok(restored.path.endsWith('/합성 파일.md'));
 const firstJournal=await v.read(v.getAbstractFileByPath(archived.archive+'.json'));
 const rearchived=await repo.archiveDocument(research.id,true);A.notEqual(rearchived.archive,archived.archive);A.equal(await v.read(v.getAbstractFileByPath(archived.archive+'.json')),firstJournal);A.ok(v.getAbstractFileByPath(rearchived.archive+'.json'));const rerestored=await repo.restoreDocument(rearchived.archive,true);A.equal(rerestored.doc.id,research.id);A.equal(rerestored.path,restored.path);
 // The name check must also avoid case-only collisions in historical sidecar records on Windows/Dropbox.
 await v.create(RECOVERY+'/case-test.md.JSON','historical journal');A.equal(repo.uniquePath(RECOVERY+'/case-test.md',['.json']),RECOVERY+'/case-test (2).md');
 const fileBytes=Uint8Array.from([37,80,68,70,45,1,2,3]);const attachment=await repo.importAttachment({name:'합성.pdf',size:fileBytes.byteLength,arrayBuffer:async()=>fileBytes.buffer.slice(0)},research.id);A.deepEqual(new Uint8Array(await v.readBinary(v.getAbstractFileByPath(attachment.attachmentPath))),fileBytes);
 const exported=await repo.exportMarkdown(true);A.equal(exported.state,'complete');A.ok(exported.files.length>=3);A.ok(exported.files.every(f=>!f.path.includes('KoreanRevisedVersion')));A.ok(exported.files.some(f=>f.path.endsWith('합성.pdf')&&f.bytes===8&&f.sha256));
 const restorePlan=await repo.exportRestorePlan(exported.dir);A.equal(restorePlan.missing,0);
 await A.rejects(repo.restoreExport(exported.dir,false,restorePlan.manifestHash),/확인/);
 const savedPath=repo.files.get(research.id),savedRaw=await v.read(v.getAbstractFileByPath(savedPath)),attachmentRaw=await v.readBinary(v.getAbstractFileByPath(attachment.attachmentPath));
 v.map.delete(savedPath);v.map.delete(attachment.attachmentPath);
 const missing=await repo.exportRestorePlan(exported.dir);A.equal(missing.missing,2);
 const duplicate=await v.create(ROOT+'/다른 경로.md',savedRaw);await A.rejects(repo.exportRestorePlan(exported.dir),/동일 ID/);v.map.delete(duplicate.path);
 const corrupt=v.getAbstractFileByPath(exported.dir+'/'+savedPath);corrupt.raw+='변경';await A.rejects(repo.restoreExport(exported.dir,true,missing.manifestHash),/해시/);A.ok(!v.getAbstractFileByPath(savedPath));corrupt.raw=savedRaw;
 const conflict=await v.create(savedPath,savedRaw+'변경');await A.rejects(repo.restoreExport(exported.dir,true,missing.manifestHash),/덮어쓰지/);A.ok(!v.getAbstractFileByPath(attachment.attachmentPath));v.map.delete(conflict.path);
 const restoredExport=await repo.restoreExport(exported.dir,true,missing.manifestHash);A.equal(restoredExport.created,2);A.equal(await v.read(v.getAbstractFileByPath(savedPath)),savedRaw);A.deepEqual(await v.readBinary(v.getAbstractFileByPath(attachment.attachmentPath)),attachmentRaw);
 A.equal((await repo.restoreExport(exported.dir,true,missing.manifestHash)).created,0);await repo.scan();
 console.log('PASS verified export restore, duplicate-ID/corruption/conflict preflight, idempotent retry, binary restoration');
 const previousRev=await repo.revisionList(research.id);
 const duplicateBlock=M.addBlock(M.createDocument('research','복원 충돌'),M.createBlock('다른 파일',{id:research.blocks[0].id}));
 const dupFile=await v.create(ROOT+'/복원 충돌.md',M.encodeDocument(duplicateBlock));
 await A.rejects(repo.restoreRevision(research.id,previousRev[0].path,true),/동일 문서 또는 블록/);
 v.map.delete(dupFile.path);
 const W=require('../modules/wiki-ops'),I=require('../modules/indexer');
 const w1=M.addBlock(M.createDocument('wiki','가상 원본',{wikiId:'wiki-a',types:['인물']}),M.createBlock('원본 텍스트'));
 const w2=M.addBlock(M.createDocument('wiki','가상 대상',{wikiId:'wiki-b',types:['인물']}),M.createBlock('대상 텍스트'));
 await repo.save(w1);await repo.save(w2);let idx=I.createIndex({documents:[...repo.documents.values()]});
 const mergePlan=W.planWikiMerge({documents:repo.documents,sourceWiki:idx.getWiki('wiki-a'),targetWiki:idx.getWiki('wiki-b')});
 await A.rejects(repo.applyWikiPlan(mergePlan,false));await repo.applyWikiPlan(mergePlan,true);
 idx=I.createIndex({documents:[...repo.documents.values()]});A.equal(idx.getWiki('wiki-a').wikiId,'wiki-b');
 A.equal(repo.documents.get(w1.id).blocks[0].text,'원본 텍스트');
 A.ok(idx.wikiSummary('wiki-b').some(b=>b.text==='원본 텍스트'));
 // Move selected subtree across physical files, preserving block IDs and
 // references. Copy uses new IDs. Reversible journal handles partial failure.
 const T=require('../modules/transfer');
 const parent=M.createBlock('이동 대상',{refs:[S.parseRef('창1:1')],sources:[{kind:'개인 연구',title:'합성 출처'}]}),child=M.createBlock('하위 대상',{parentId:parent.id}),stay=M.createBlock('원본 유지');
 const source=M.addBlock(M.addBlock(M.addBlock(M.createDocument('research','이동 원본'),parent),child),stay);
 await repo.save(source);
 const pp=T.transferPlan(source,[parent.id],{kind:'research',title:'이동 결과'});
 A.equal(pp.blockCount,2);A.equal(pp.next.blocks[1].parentId,parent.id);A.equal(pp.next.blocks[0].id,parent.id);
 A.deepEqual(pp.next.blocks[0].sources,parent.sources);
 const cp=T.transferPlan(source,[parent.id],{mode:'copy',title:'복제 결과'});A.notEqual(cp.next.blocks[0].id,parent.id);A.equal(cp.next.blocks[1].parentId,cp.next.blocks[0].id);
 const tx=await repo.applyDocumentTransaction(pp.writes,{confirmed:true,requiresCurrent:pp.requiresCurrent});
 A.deepEqual(repo.documents.get(source.id).blocks.map(b=>b.id),[stay.id]);A.ok(repo.documents.get(pp.next.id));A.equal((await repo.documentJournals()).find(j=>j.path===tx.journal).state,'complete');
 await repo.restoreDocumentTransaction(tx.journal,true);A.deepEqual(repo.documents.get(source.id).blocks.map(b=>b.id),[parent.id,child.id,stay.id]);A.ok(!repo.documents.has(pp.next.id));
 const pp2=T.transferPlan(repo.documents.get(source.id),[parent.id],{title:'중간 실패'});
 const create=v.create.bind(v);v.create=async(p,raw)=>{if(p===pathFor(pp2.next))throw Error('인위적 새 파일 저장 실패');return create(p,raw);};
 await A.rejects(repo.applyDocumentTransaction(pp2.writes,{confirmed:true,requiresCurrent:pp2.requiresCurrent}),/인위적/);v.create=create;
 A.deepEqual(repo.documents.get(source.id).blocks.map(b=>b.id),[parent.id,child.id,stay.id]);A.equal(await v.read(v.getAbstractFileByPath(repo.files.get(source.id))),M.encodeDocument(source));
 A.ok((await repo.documentJournals()).some(j=>j.state==='rolled-back'));
 const pp3=T.transferPlan(repo.documents.get(source.id),[parent.id],{title:'외부 변경 복원 차단'});const tx3=await repo.applyDocumentTransaction(pp3.writes,{confirmed:true});
 const changedFile=v.getAbstractFileByPath(repo.files.get(pp3.next.id));changedFile.raw=M.encodeDocument(M.updateBlock(pp3.next,parent.id,{text:'외부에서 수정한 내용'}));
 await A.rejects(repo.restoreDocumentTransaction(tx3.journal,true),/다른 변경/);A.ok(repo.documents.has(pp3.next.id));A.equal(repo.documents.get(source.id).blocks.length,1);
 A.equal(M.decodeDocument(changedFile.raw).doc.blocks[0].text,'외부에서 수정한 내용');
 // The former wiki merge can be undone without losing the original summaries.
 const wikiJournal=(await repo.documentJournals()).find(x=>x.label==='위키 작업');await repo.restoreDocumentTransaction(wikiJournal.path,true);
 idx=I.createIndex({documents:[...repo.documents.values()]});A.equal(idx.getWiki('wiki-a').wikiId,'wiki-a');A.equal(repo.documents.get(w1.id).blocks[0].text,'원본 텍스트');
 // Retention is opt-in and strictly scoped; originals, unverified backups and
 // source documents cannot be moved even if provided as selected paths.
 const oldHistory=RECOVERY+'/2000-01-01/수정 이력/합성 이전.md';
 await v.create(oldHistory,M.encodeDocument(research));
 const oldPlan=await repo.retentionPlan({days:30,maxMiB:0});A.ok(oldPlan.chosen.some(r=>r.path===oldHistory));A.equal((await repo.retentionPlan()).chosen.length,0);
 await A.rejects(repo.applyRetention(oldPlan,[oldHistory],false),/확인/);await A.rejects(repo.applyRetention(oldPlan,[oldHistory,savedPath],true),/변경/);A.ok(v.getAbstractFileByPath(oldHistory));
 const oldFile=v.getAbstractFileByPath(oldHistory),oldRaw=oldFile.raw;oldFile.raw+='변경';
 await A.rejects(repo.applyRetention(oldPlan,[oldHistory],true),/변경/);oldFile.raw=oldRaw;
 const retained=await repo.applyRetention(oldPlan,[oldHistory],true);A.deepEqual(retained.moved,[oldHistory]);A.ok(v.getAbstractFileByPath('.trash/'+oldHistory));A.ok(v.getAbstractFileByPath(savedPath));A.equal(v.getAbstractFileByPath('KoreanRevisedVersion/구약/01창세기/창1.md').raw,original);
 console.log('PASS retention opt-in, managed recovery scope, stale preview protection and local trash');
 console.log('PASS stable-ID move/copy and transaction journal restoration, failed create rollback, external change protection, wiki merge undo');
 console.log('PASS guarded repository, independent block merge, conflict preservation, chapter uniqueness, safe reset scope, source unchanged');
})().catch(e=>{console.error(e);process.exitCode=1;});
