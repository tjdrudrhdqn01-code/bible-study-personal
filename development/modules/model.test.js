'use strict';
const assert=require('node:assert/strict');
const M=require('./model');
let checks=0;
function check(name,fn){fn();console.log('PASS '+name);checks++;}
const ref={bookId:'GEN',startChapter:1,startVerse:1,endChapter:1,endVerse:1};
function base(){
  const a=M.createBlock('첫 블록\n\nhello',{title:' 첫 제목',refs:[ref],wikiIds:['wiki-creation'],tags:['핵심'],sources:[{kind:'book',title:'Source A'}]});
  const b=M.createBlock('둘째 블록');
  const c=M.createBlock('자식',{parentId:a.id});
  const d=M.createBlock('손자',{parentId:c.id});
  let doc=M.createDocument('research','연구 제목',{refs:[ref],unknown:{nested:['a',true,null]}});
  doc=M.addBlock(doc,a);doc=M.addBlock(doc,b);doc=M.addBlock(doc,c,a.id);doc=M.addBlock(doc,d,c.id);
  return {doc,a,b,c,d};
}
const ids=d=>d.blocks.map(x=>x.id);
const withoutCodec=doc=>{const {_codec,...d}=doc;return d;};
check('hierarchy, contiguous order, immutable nested operations',()=>{
  const {doc,a,b,c,d}=base();assert.deepEqual(ids(doc),[a.id,c.id,d.id,b.id]);assert(M.validateDocument(doc).ok);
  const moved=M.moveBlock(doc,a.id,null,1);assert.deepEqual(ids(moved),[b.id,a.id,c.id,d.id]);assert.deepEqual(ids(doc),[a.id,c.id,d.id,b.id]);
  const moved2=M.moveBlock(doc,c.id,b.id);assert.deepEqual(ids(moved2),[a.id,b.id,c.id,d.id]);assert.equal(M.getBlock(moved2,c.id).parentId,b.id);
  assert.throws(()=>M.moveBlock(doc,a.id,d.id),/subtree/);assert.throws(()=>M.moveBlock(doc,a.id,'missing'),/Unknown parent/);assert.throws(()=>M.moveBlock(doc,a.id,null,999),/index/);
});
check('identity, uniqueness, JSON and hierarchy validation',()=>{
  const {doc,a,b,c}=base();assert.throws(()=>M.addBlock(doc,a),/Duplicate/);
  assert.throws(()=>M.updateBlock(doc,a.id,{id:b.id}),/cannot change/);assert.throws(()=>M.updateBlock(doc,a.id,{parentId:b.id}),/moveBlock/);
  assert.throws(()=>M.createDocument('unknown','title'),/Unsupported document kind/);
  assert.throws(()=>M.createDocument('research','title',{nan:NaN}),/JSON/);
  let bad=M.clone(doc);bad.blocks[0].parentId=c.id;assert(!M.validateDocument(bad).ok);
  bad=M.clone(doc);bad.blocks=[...bad.blocks,bad.blocks[0]];assert(!M.validateDocument(bad).ok);
  bad=M.clone(doc);bad.blocks.reverse();assert(!M.validateDocument(bad).ok);
  bad=M.clone(doc);bad.blocks[0].refs=undefined;assert(!M.validateDocument(bad).ok);
  bad=M.clone(doc);bad.blocks[0].parentId='missing';assert(!M.validateDocument(bad).ok);
});
check('Markdown round-trip: arbitrary Unicode/CRLF/LF, trailing blank lines, marker escape, extras',()=>{
  const {doc,a}=base();
  const cases=['', 'single', '\n', '\r', 'a\r\nb\n', '한글 구성😀\r\n\n', 'a\n\n\n', '<!-- BS2:end -->\nhello\n<!-- BS2:done -->','<!-- BS2:literal:bad -->\r\n', '---\n# raw title\n```md\n<!-- BS2:end -->\n```','\ud800'];
  for(const body of cases){
    const d=M.updateBlock(doc,a.id,{text:body,custom:{extra:['v',1]}});
    const md=M.encodeDocument(d);const got=M.decodeDocument(md);
    assert(got.ok,got.errors.join('; '));assert.deepEqual(withoutCodec(got.doc),d);assert.equal(M.encodeDocument(got.doc),md);
  }
});
check('external body edit preserved, unknown YAML and nested property kept',()=>{
  const {doc,a}=base();let md=M.encodeDocument(doc).replace('---\n<!-- BS2:doc','custom: foo\nextra:\n  a: 1\n---\n<!-- BS2:doc').replace('첫 블록','새 외부 블록');
  let got=M.decodeDocument(md);assert(got.ok,got.errors.join('; '));assert.equal(M.getBlock(got.doc,a.id).text,'새 외부 블록\n\nhello');
  assert.equal(M.encodeDocument(got.doc),md);
  let edited=M.updateBlock(got.doc,a.id,{text:'사용자 수정'});assert(M.encodeDocument(edited).includes('extra:\n  a: 1'));
});
check('CRLF whole file round trip; edited body exact mixed line endings',()=>{
  const {doc,a}=base();const md=M.encodeDocument(doc).replace(/\n/g,'\r\n'), got=M.decodeDocument(md);
  assert(got.ok,got.errors.join('; '));assert(M.getBlock(got.doc,a.id).text.includes('\r\n'));assert.equal(M.encodeDocument(got.doc),md);
  const edited=M.updateBlock(got.doc,a.id,{text:'a\r\nb\nc\r'});
  const again=M.decodeDocument(M.encodeDocument(edited));assert(again.ok);assert.equal(M.getBlock(again.doc,a.id).text,'a\r\nb\nc\r');
});
check('invalid external structures are rejected, original Markdown returned verbatim',()=>{
  const {doc}=base();const md=M.encodeDocument(doc);
  for(const bad of [md.replace('<!-- BS2:end -->','<!-- unknown -->'),md.replace('bs_schema: 2','bs_schema: 9'),md+'extra data',md.replace('# 연구 제목','# 외부 제목'),md.replace('<!-- BS2:done -->',''),md.replace('bs_schema: 2','bs_schema: 2\nbs_id: "duplicate"'),md.replace('<!-- BS2:block:','<!-- BS2:unknown:')]) {
    const x=M.decodeDocument(bad);assert.equal(x.ok,false);assert.equal(x.original,bad);assert.equal(x.doc,null);assert(x.errors.length);
  }
});
check('split association preservation and Unicode guard',()=>{
  const {doc,a,c}=base();const d=M.updateBlock(doc,a.id,{text:'A😀B\r\nC'});
  assert.throws(()=>M.splitBlock(d,a.id,2),/Unicode/);
  assert.throws(()=>M.splitBlock(d,a.id,5),/CRLF/);
  let split=M.splitBlock(d,a.id,3,{id:'bs-split-result'});assert.equal(M.getBlock(split,a.id).text,'A😀');
  assert.equal(M.getBlock(split,'bs-split-result').text,'B\r\nC');
  assert.deepEqual(M.getBlock(split,'bs-split-result').refs,a.refs);
  assert.equal(M.getBlock(split,c.id).parentId,a.id);assert.equal(doc.blocks.length+1,split.blocks.length);
});
check('merge sibling text, metadata, children, stable redirect, no implicit hierarchy',()=>{
  const {doc,a,b,c,d}=base();
  const x=M.addBlock(doc,M.createBlock('다른 자식',{id:'bs-other-child'}),b.id);
  const merged=M.mergeBlocks(x,[a.id,b.id],{targetId:b.id});
  assert.deepEqual(ids(merged),[b.id,c.id,d.id,'bs-other-child']);
  const t=M.getBlock(merged,b.id);assert(t.text.includes(a.text));assert(t.text.includes(b.text));assert.deepEqual(t.refs,a.refs);
  assert.equal(t.mergedFrom[0].id,a.id);assert.deepEqual(merged.metadata.redirects,[{from:a.id,to:b.id,kind:'blockMerge'}]);
  assert.equal(M.getBlock(merged,c.id).parentId,b.id);
  assert.throws(()=>M.mergeBlocks(doc,[a.id,c.id]),/siblings/);
  assert(M.decodeDocument(M.encodeDocument(merged)).ok);
});
check('delete cascade vs reparent children explicit',()=>{
  const {doc,a,b,c,d}=base();
  const gone=M.deleteBlock(doc,a.id);assert.deepEqual(ids(gone),[b.id]);
  const kept=M.deleteBlock(doc,a.id,{reparentChildren:true});assert.deepEqual(ids(kept),[c.id,d.id,b.id]);assert.equal(M.getBlock(kept,c.id).parentId,null);
});
check('three-way independent edits; metadata and one-sided structure changes',()=>{
  const {doc,a,b,c}=base();
  let l=M.updateBlock(doc,a.id,{text:'local'}),r=M.updateBlock(doc,b.id,{text:'remote'});
  let out=M.mergeDocuments(doc,l,r);assert(out.ok);assert.equal(M.getBlock(out.doc,a.id).text,'local');assert.equal(M.getBlock(out.doc,b.id).text,'remote');
  l=M.addBlock(doc,M.createBlock('new',{id:'bs-new'}),b.id);r=M.updateBlock(doc,a.id,{text:'remote'});out=M.mergeDocuments(doc,l,r);
  assert(out.ok);assert.equal(M.getBlock(out.doc,'bs-new').parentId,b.id);assert.equal(M.getBlock(out.doc,a.id).text,'remote');
  l=M.clone(doc);l.title='새 제목';r=M.updateBlock(doc,c.id,{text:'remote'});out=M.mergeDocuments(doc,l,r);assert(out.ok);assert.equal(out.doc.title,'새 제목');
  const canonical=M.decodeDocument(M.encodeDocument(doc));assert(canonical.ok);l=M.updateBlock(canonical.doc,a.id,{text:'local'});r=M.updateBlock(doc,b.id,{text:'remote'});assert(M.mergeDocuments(doc,l,r).ok);
});
check('three-way same-block edits/deletion/order/addition conflicts preserve both sides',()=>{
  const {doc,a,b,c}=base();
  const cases=[
    [M.updateBlock(doc,a.id,{text:'local'}),M.updateBlock(doc,a.id,{text:'remote'})],
    [M.deleteBlock(doc,a.id),M.updateBlock(doc,c.id,{text:'remote child'})],
    [M.moveBlock(doc,a.id,null,1),M.updateBlock(doc,a.id,{text:'remote move edit'})],
    [M.addBlock(doc,M.createBlock('x',{id:'bs-new-x'})),M.addBlock(doc,M.createBlock('y',{id:'bs-new-y'}))]
  ];
  for(const [l,r] of cases){const out=M.mergeDocuments(doc,l,r);assert(!out.ok);assert.deepEqual(out.local,l);assert.deepEqual(out.remote,r);assert(out.conflicts.length);}
});
check('three-way identical change is safe; conflicting metadata is protected',()=>{
  const {doc,a}=base();const l=M.updateBlock(doc,a.id,{text:'same'});assert(M.mergeDocuments(doc,l,l).ok);
  const x=M.clone(doc),y=M.clone(doc);x.title='x';y.title='y';const r=M.mergeDocuments(doc,x,y);assert(!r.ok);assert(r.conflicts.some(c=>c.type==='documentMetadata'));
});
check('preserve absent final newline and trailing whitespace-only lines',()=>{
  const {doc}=base();const md=M.encodeDocument(doc);
  for(const raw of [md.slice(0,-1),md+'\n\n',md.replace(/\n/g,'\r\n')+'\r\n\r\n']){
    const got=M.decodeDocument(raw);assert(got.ok,got.errors.join('; '));assert.equal(M.encodeDocument(got.doc),raw);
  }
});
check('Markdown formatting preserves Unicode and mixed line endings; selection toggle',()=>{
  let x=M.markdownFormat('한글😀',0,2,'bold');assert.deepEqual(x,{text:'**한글**😀',selectionStart:2,selectionEnd:4});
  assert.equal(M.markdownFormat(x.text,x.selectionStart,x.selectionEnd,'bold').text,'한글😀');
  x=M.markdownFormat('**abc**',2,5,'italic');assert.equal(x.text,'***abc***');
  x=M.markdownFormat('a\r\nb\n',0,5,'bullet');assert.equal(x.text,'- a\r\n- b\n');
  assert.equal(M.markdownFormat(x.text,x.selectionStart,x.selectionEnd,'bullet').text,'a\r\nb\n');
  x=M.markdownFormat('a`b',0,3,'inlineCode');assert.equal(x.text,'``a`b``');
  x=M.markdownFormat('hello',2,4,'divider');assert(x.text.includes('llo'));assert.equal(x.text.replace('\n---\n',''),'hello');
  assert.throws(()=>M.markdownFormat('😀',1,1,'bold'),/Unicode/);
});
check('readable projection includes wiki titles, attachment path and relation reason without altering IDs',()=>{
  const {doc,a}=base();
  const edited=M.updateBlock(doc,a.id,{wikiIds:['wiki-ab','wiki-fallback'],wikiRefs:[{id:'wiki-ab',title:'창조 [주제]'}],sources:[{kind:'attachment',title:'참고 자료',attachmentPath:'Bible Study 첨부/복잡한#파일(1)` 한글.pdf'}],relations:[{id:'r-1',to:'wiki:wiki-ab',targetTitle:'창조 관련',type:'관련',reason:'창세기 해석 <검토>'}]});
  const raw=M.encodeDocument(edited);
  assert(raw.includes('bs_projection: 2'));
  const visible=raw.split('\n').find(x=>x.startsWith('> 관련 본문'));
  assert(visible.includes('위키: 창조 \\[주제\\], wiki-fallback'),visible);
  assert(!visible.includes('wiki-ab'),visible);
  assert(visible.includes('참고 자료 (`` Bible Study 첨부/복잡한#파일(1)` 한글.pdf ``)'),visible);
  assert(visible.includes('관계: 관련 → 창조 관련 (근거: 창세기 해석 \\<검토\\>)'),visible);
  const result=M.decodeDocument(raw);assert(result.ok,result.errors.join('; '));
  assert.deepEqual(withoutCodec(result.doc),edited);assert.equal(M.encodeDocument(result.doc),raw);
  assert(!M.decodeDocument(raw.replace('창조 관련','수정')).ok);
  const b=edited.blocks.at(-1);const merged=M.mergeBlocks(edited,[a.id,b.id],{targetId:b.id});
  assert(M.encodeDocument(merged).includes('위키: 창조 \\[주제\\], wiki-fallback'));
  assert(M.getBlock(merged,b.id).wikiIds.includes('wiki-ab'));
});
check('legacy projection without a version remains byte-identical and upgrades on metadata change',()=>{
  const {doc,a,b}=base();
  const edited=M.updateBlock(doc,a.id,{wikiRefs:[{id:'wiki-creation',title:'창조'}],relations:[{to:'wiki:wiki-creation',targetTitle:'창조',reason:'연결 근거'}]});
  // The legacy formatter only projected refs, raw wiki IDs, source and tags.
  const newRaw=M.encodeDocument(edited);
  const oldRaw=newRaw.replace('bs_projection: 2\n','').replace(/^> 관련 본문.*$/m,'> 관련 본문: GEN 1:1 · 위키: wiki-creation · 출처: Source A · 태그: 핵심');
  const result=M.decodeDocument(oldRaw);assert(result.ok,result.errors.join('; '));
  assert.deepEqual(withoutCodec(result.doc),edited);assert.equal(M.encodeDocument(result.doc),oldRaw);
  const bodyEdit=M.updateBlock(result.doc,b.id,{text:'본문 수정'});assert(!M.encodeDocument(bodyEdit).includes('bs_projection: 2'));
  const metadataEdit=M.updateBlock(result.doc,a.id,{wikiRefs:[{id:'wiki-creation',title:'창조 연구'}]});const upgraded=M.encodeDocument(metadataEdit);
  assert(upgraded.includes('bs_projection: 2'));assert(upgraded.includes('위키: 창조 연구'));assert(M.decodeDocument(upgraded).ok);
  const merge=M.mergeDocuments(result.doc,bodyEdit,M.decodeDocument(upgraded).doc);assert(merge.ok);assert.equal(M.getBlock(merge.doc,b.id).text,'본문 수정');assert(M.encodeDocument(merge.doc).includes('위키: 창조 연구'));
  assert(!M.decodeDocument(newRaw.replace('bs_projection: 2','bs_projection: 3')).ok);
});
console.log('PASS '+checks+' model test groups');
