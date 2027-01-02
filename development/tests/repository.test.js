const A=require('node:assert/strict');
const M=require('../modules/model'), S=require('../modules/scripture'), {Repository,pathFor,ROOT,RECOVERY,OLD}=require('../modules/repository');
class FakeVault{
 constructor(){this.map=new Map();}
 getFiles(){return [...this.map.values()].filter(f=>!f.children);}
 getMarkdownFiles(){return [...this.map.values()].filter(f=>!f.children&&f.path.endsWith('.md'));}
 getAbstractFileByPath(p){return this.map.get(p);}
 async createFolder(p){if(this.map.has(p))throw Error('exists');this.map.set(p,{path:p,children:[]});}
 async create(p,raw){if(this.map.has(p))throw Error('exists');const f={path:p,raw};this.map.set(p,f);return f;}
 async read(f){return f.raw;}
 async cachedRead(f){return f.raw;}
 async process(f,transform){f.raw=transform(f.raw);return f.raw;}
 async rename(f,p){if(this.map.has(p))throw Error('exists');this.map.delete(f.path);f.path=p;this.map.set(p,f);}
}
(async()=>{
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
 const journals=await repo.resetJournals();A.equal(journals.length,1);A.equal(journals[0].state,'complete');A.deepEqual(await repo.restoreReset(res.journal,true),[]);A.ok(v.getAbstractFileByPath(OLD+'/managed.md'));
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
 const exported=await repo.exportMarkdown(true);A.equal(exported.state,'complete');A.ok(exported.files.length>=3);A.ok(exported.files.every(f=>!f.path.includes('KoreanRevisedVersion')));
 const W=require('../modules/wiki-ops'),I=require('../modules/indexer');
 const w1=M.addBlock(M.createDocument('wiki','가상 원본',{wikiId:'wiki-a',types:['인물']}),M.createBlock('원본 텍스트'));
 const w2=M.addBlock(M.createDocument('wiki','가상 대상',{wikiId:'wiki-b',types:['인물']}),M.createBlock('대상 텍스트'));
 await repo.save(w1);await repo.save(w2);let idx=I.createIndex({documents:[...repo.documents.values()]});
 const mergePlan=W.planWikiMerge({documents:repo.documents,sourceWiki:idx.getWiki('wiki-a'),targetWiki:idx.getWiki('wiki-b')});
 await A.rejects(repo.applyWikiPlan(mergePlan,false));await repo.applyWikiPlan(mergePlan,true);
 idx=I.createIndex({documents:[...repo.documents.values()]});A.equal(idx.getWiki('wiki-a').wikiId,'wiki-b');
 A.equal(repo.documents.get(w1.id).blocks[0].text,'원본 텍스트');
 A.ok(idx.wikiSummary('wiki-b').some(b=>b.text==='원본 텍스트'));
 console.log('PASS guarded repository, independent block merge, conflict preservation, chapter uniqueness, safe reset scope, source unchanged');
})().catch(e=>{console.error(e);process.exitCode=1;});
