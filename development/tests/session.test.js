const assert=require('node:assert/strict'),M=require('../modules/model'),{EditorSession}=require('../modules/session');
(async()=>{
 let d=M.createDocument('research','테스트');d=M.addBlock(d,M.createBlock('a'));
 let resolve, calls=0;
 const r={save:async doc=>{calls++; if(calls===1)await new Promise(r=>resolve=r);return {doc,raw:M.encodeDocument(doc),path:'test.md'};}};
 const session=new EditorSession(r,d,{delay:10000});
 const edit=t=>M.updateBlock(session.doc,d.blocks[0].id,{text:t});
 session.edit(edit('b'));const p=session.flush();session.edit(edit('c'));while(!resolve)await Promise.resolve();resolve();await p;await session.close();
 assert.equal(session.doc.blocks[0].text,'c');assert.equal(calls,2);assert.equal(session.saved,session.revision);
 console.log('PASS autosave in-flight keystroke preservation and final flush');
})().catch(e=>{console.error(e);process.exitCode=1;});
