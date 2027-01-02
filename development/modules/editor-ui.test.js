'use strict';
const assert=require('node:assert/strict');
const M=require('./model');
const S=require('./scripture');
const {renderEditor}=require('./editor-ui');
class Element {
  constructor(doc,tag){this.ownerDocument=doc;this.tag=tag;this.children=[];this.events={};this.attrs={};this.textContent='';this.value='';this.className='';this.style={};this.selectionStart=0;this.selectionEnd=0;this.disabled=false;this.checked=false;this.open=false;}
  appendChild(x){this.children.push(x);return x;}
  replaceChildren(){this.children=[];}
  setAttribute(k,v){this.attrs[k]=String(v);}
  addEventListener(k,fn){(this.events[k]??=[]).push(fn);}
  fire(k,props={}){for(const fn of this.events[k]||[])fn({preventDefault(){},...props});}
  focus(){this.ownerDocument.activeElement=this;this.fire('focus');}
  setSelectionRange(a,b){this.selectionStart=a;this.selectionEnd=b;}
  scrollIntoView(){}
}
const dom={createElement:tag=>new Element(dom,tag)},root=dom.createElement('div');
const arr=x=>[x,...x.children.flatMap(arr)];
function node(tag,text,under=root){const n=arr(under).find(x=>x.tag===tag&&x.textContent===text);assert(n,tag+': '+text);return n;}
function field(tag,label,under=root){const n=arr(under).find(x=>x.tag===tag&&x.attrs['aria-label']===label);assert(n,tag+': '+label);return n;}
function row(id){const n=arr(root).find(x=>x.attrs['data-block-id']===id);assert(n,id);return n;}
function type(x,v,props={}){x.value=v;x.selectionStart=x.selectionEnd=v.length;x.fire('input',props);}
const pause=()=>new Promise(r=>setImmediate(r));
async function click(label,under=root){node('button',label,under).fire('click');await pause();await pause();}
function fixture(kind='sermon'){
  const a=M.createBlock('',{id:'bs-first'}),b=M.createBlock('두 번째',{id:'bs-second'});
  let d=M.createDocument(kind,'샘플',{date:'2027-01-03',eventType:'주일말씀'});d=M.addBlock(d,a);d=M.addBlock(d,b);
  return {d,a,b};
}
async function main(){
  const {d,a,b}=fixture(),changes=[];
  const e=renderEditor(root,{document:d,onChange:(doc,detail)=>changes.push({doc,detail}),countLookup:()=>31,validateRef:r=>S.validateRef(r,()=>31)});
  let body=field('textarea','내용',row(a.id));
  body.focus();type(body,'한');type(body,'한글');
  assert.equal(field('textarea','내용',row(a.id)),body);assert.equal(e.getDocument().blocks[0].text,'한글');assert.equal(changes.length,2);
  body.fire('compositionstart');type(body,'한글 조',{isComposing:true});type(body,'한글 조합',{isComposing:true});
  assert.equal(changes.length,2);assert.equal(e.getDocument().blocks[0].text,'한글');assert.equal(field('textarea','내용',row(a.id)),body);
  body.fire('compositionend');assert.equal(changes.length,3);assert.equal(e.getDocument().blocks[0].text,'한글 조합');
  assert(!changes.some(x=>x.doc.blocks[0].text==='한글 조'));
  await click('실행 취소');assert.equal(e.getDocument().blocks[0].text,'');await click('다시 실행');assert.equal(e.getDocument().blocks[0].text,'한글 조합');
  console.log('PASS stable textarea, composition pending, coalesced undo/redo');
  body=field('textarea','내용',row(a.id));body.focus();type(body,'메모\n창1:1\n',{inputType:'insertLineBreak'});
  const after=e.getDocument();assert.equal(after.blocks.length,3);assert.equal(after.blocks[0].text,'메모\n');
  assert.equal(after.blocks[1].text,'창1:1\n');assert.deepEqual(after.blocks[1].refs,[S.makeRef(1,1,1)]);
  const newId=after.blocks[1].id;
  body=field('textarea','내용',row(newId));type(body,body.value+'창1:99\n',{inputType:'insertLineBreak'});
  assert.equal(e.getDocument().blocks.length,3);
  assert(e.getDocument().blocks[1].text.endsWith('창1:99\n'));
  console.log('PASS conservative automatic header creation, invalid raw text preserved');
  e.selectBlock(b.id);
  await click('들여쓰기');assert.equal(M.getBlock(e.getDocument(),b.id).parentId,newId);
  await click('내어쓰기');assert.equal(M.getBlock(e.getDocument(),b.id).parentId,null);
  await click('하위 추가');let child=e.getSelectedBlock();assert.equal(child.parentId,b.id);
  await click('내어쓰기');assert.equal(e.getSelectedBlock().parentId,null);
  e.selectBlock(b.id);body=field('textarea','내용',row(b.id));type(body,'분리해야 하는 문자열');body.setSelectionRange(4,4);await click('분리');
  assert.equal(M.getBlock(e.getDocument(),b.id).text,'분리해야');
  console.log('PASS block add, indent/outdent, explicit splitting');
  const other=e.getSelectedBlock().id;
  await click('다중 선택');
  const checkbox=field('input','블록 선택',row(b.id));checkbox.checked=true;checkbox.fire('change');
  await click('병합');await click('병합 확인');assert(!M.getBlock(e.getDocument(),other)||!M.getBlock(e.getDocument(),b.id));
  console.log('PASS explicit multi-selection and confirmed merge');
  const id=e.getSelectedBlock().id;
  const refs=field('input','구절 추가',row(id));type(refs,'창1:2, 창1:99');
  await click('구절 확인',row(id));await click('유효 구절 1개 연결',row(id));
  assert(M.getBlock(e.getDocument(),id).refs.some(r=>r.startVerse===2));assert(!M.getBlock(e.getDocument(),id).refs.some(r=>r.startVerse===99));
  const prev=M.getBlock(e.getDocument(),id).refs.length;await click('연결 해제',row(id));assert.equal(M.getBlock(e.getDocument(),id).refs.length,prev-1);
  console.log('PASS validate-before-explicit-reference-link, connection removal');
  e.destroy();

  const {d:d2,a:a2}=fixture('research');let resolveOld, resolveFresh;
  const c=renderEditor(root,{document:d2,lookupWiki:q=>new Promise(r=>{if(q==='old')resolveOld=r;else resolveFresh=r;})});
  const wf=field('input','위키 연결 검색',row(a2.id));type(wf,'old');await click('위키 검색',row(a2.id));type(wf,'fresh');await click('위키 검색',row(a2.id));
  resolveOld([{id:'wiki-old',title:'Old'}]);await pause();assert(!arr(root).some(x=>x.textContent==='Old'));
  resolveFresh([{id:'wiki-fresh',title:'Fresh',types:['인물']}]);await pause();assert(arr(root).some(x=>x.textContent==='Fresh · 인물'));
  await click('연결',row(a2.id));assert.deepEqual(M.getBlock(c.getDocument(),a2.id).wikiIds,['wiki-fresh']);assert.equal(M.getBlock(c.getDocument(),a2.id).wikiRefs[0].title,'Fresh');
  console.log('PASS stale async wiki search ignored, user explicit confirmation required');
  c.destroy();

  // No loaded count cache: asynchronous actual verse validation must not
  // hold the keystroke or split anything until all range candidates pass.
  const a3=fixture('sermon');let awaiting=[],navigationCount=0;
  const ec=renderEditor(root,{document:a3.d,validateRef:r=>new Promise(resolve=>awaiting.push({r,resolve})),previewRef:async()=> '합성 본문',onNavigateRef:()=>navigationCount++});
  let asyncBody=field('textarea','내용',row(a3.a.id));asyncBody.focus();
  type(asyncBody,'선행 메모\n창1:1, 요1:1-3\n',{inputType:'insertLineBreak'});
  assert.equal(ec.getDocument().blocks.length,2);assert.equal(M.getBlock(ec.getDocument(),a3.a.id).text,'선행 메모\n창1:1, 요1:1-3\n');
  assert.equal(awaiting.length,2);
  awaiting[0].resolve({status:'valid'});await pause();assert.equal(ec.getDocument().blocks.length,2);
  awaiting[1].resolve({status:'valid'});await pause();await pause();
  assert.equal(ec.getDocument().blocks.length,3);const newAsync=ec.getDocument().blocks[1];assert.equal(newAsync.refs.length,2);assert.equal(newAsync.text,'창1:1, 요1:1-3\n');
  const chip=arr(row(newAsync.id)).find(x=>x.className==='bs20-editor-compact-links');
  assert(chip);await click('창1:1',chip);assert.equal(navigationCount,0);assert(arr(row(newAsync.id)).some(x=>x.textContent==='합성 본문'));await click('창1:1',chip);assert(!arr(row(newAsync.id)).some(x=>x.textContent==='합성 본문'));
  awaiting=[];asyncBody=field('textarea','내용',row(newAsync.id));asyncBody.focus();
  type(asyncBody,newAsync.text+'창1:2\n',{inputType:'insertLineBreak'});assert.equal(awaiting.length,1);
  type(asyncBody,asyncBody.value+'계속 작성');awaiting[0].resolve({status:'valid'});await pause();await pause();
  assert.equal(ec.getDocument().blocks.length,3);assert(M.getBlock(ec.getDocument(),newAsync.id).text.endsWith('계속 작성'));
  awaiting=[];type(asyncBody,asyncBody.value+'\n창1:3\n',{inputType:'insertLineBreak'});assert.equal(awaiting.length,1);
  asyncBody.setSelectionRange(1,1);asyncBody.fire('select');awaiting[0].resolve({status:'valid'});await pause();
  assert.equal(ec.getDocument().blocks.length,3);assert(M.getBlock(ec.getDocument(),newAsync.id).text.endsWith('창1:3\n'));
  // A proven invalid range stays raw even without other interaction.
  awaiting=[];asyncBody.setSelectionRange(asyncBody.value.length,asyncBody.value.length);
  type(asyncBody,asyncBody.value+'창1:99\n',{inputType:'insertLineBreak'});assert.equal(awaiting.length,1);
  awaiting[0].resolve({status:'invalid',reason:'범위 오류'});await pause();assert.equal(ec.getDocument().blocks.length,3);
  ec.destroy();
  console.log('PASS async header validation preserves raw-first writes, cancels stale text/caret, compact chip previews without navigation');
  const q=renderEditor(root,{document:fixture('question').d});const sel=field('select','질문 상태');sel.value='해결';sel.fire('change');assert.equal(q.getDocument().metadata.status,'해결');
  q.destroy();const invalid=renderEditor(root,{document:null,diagnostics:['원문 구조 확인'],raw:'original'});assert(arr(root).some(x=>x.tag==='pre'&&x.textContent==='original'));assert.equal(invalid.getDocument(),null);invalid.destroy();
  console.log('PASS question metadata, invalid read-only diagnostic with raw preview');
  console.log('PASS editor mocked DOM event tests (not real UI/IME/device evidence)');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
