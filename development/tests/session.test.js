const assert=require('node:assert/strict'),M=require('../modules/model'),{EditorSession}=require('../modules/session');
(async()=>{
 let d=M.createDocument('research','테스트');d=M.addBlock(d,M.createBlock('a'));
 let resolve, calls=0;
 const r={save:async doc=>{calls++; if(calls===1)await new Promise(r=>resolve=r);return {doc,raw:M.encodeDocument(doc),path:'test.md'};}};
 const session=new EditorSession(r,d,{delay:10000});
 const edit=t=>M.updateBlock(session.doc,d.blocks[0].id,{text:t});
 session.edit(edit('b'));const p=session.flush();session.edit(edit('c'));while(!resolve)await Promise.resolve();resolve();await p;await session.close();
 assert.equal(session.doc.blocks[0].text,'c');assert.equal(calls,2);assert.equal(session.saved,session.revision);
 // Storage failure keeps local edits/draft, never reports success, and
 // permits explicit retry after capacity is restored.
 let full=true,latestDraft=null,states=[],attempts=0;
 const failing={writeDraft:async x=>{latestDraft=M.clone(x);},save:async doc=>{attempts++;if(full)throw Error('disk full');return {doc,raw:M.encodeDocument(doc),path:'test.md'};}};
 const x=new EditorSession(failing,d,{delay:10000,onState:s=>states.push(s)});
 x.edit(M.updateBlock(d,d.blocks[0].id,{text:'저장 실패'}));await assert.rejects(x.flush(),/disk full/);assert.equal(x.saved,0);assert.equal(latestDraft.blocks[0].text,'저장 실패');assert(!states.includes('저장됨'));
 x.edit(M.updateBlock(x.doc,d.blocks[0].id,{text:'이후 작성'}));assert.equal(attempts,1);full=false;await x.retry();assert.equal(x.saved,x.revision);assert.equal(x.doc.blocks[0].text,'이후 작성');await x.close();
 const conflict=new EditorSession({writeDraft:failing.writeDraft,save:async()=>{const e=Error('remote collision');e.name='ConflictError';throw e;}},d,{delay:10000});
 conflict.edit(M.updateBlock(d,d.blocks[0].id,{text:'편집 충돌'}));await assert.rejects(conflict.flush(),/remote collision/);
 conflict.edit(M.updateBlock(conflict.doc,d.blocks[0].id,{text:'충돌 이후에도 보존'}));await assert.rejects(conflict.retry(),/remote collision/);
 await conflict.abandon(M.updateBlock(conflict.doc,d.blocks[0].id,{text:'실제 DOM 초안'}));assert.equal(conflict.closed,true);assert.equal(latestDraft.blocks[0].text,'실제 DOM 초안');
 console.log('PASS storage failure state, durable draft, explicit retry and conflict recovery exit');
 console.log('PASS autosave in-flight keystroke preservation and final flush');
})().catch(e=>{console.error(e);process.exitCode=1;});
