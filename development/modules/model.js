'use strict';

/*
 * Bible Study 2.x portable pure document model.
 * No filesystem, DOM or Obsidian dependencies. Callers must check decode.ok
 * before writing; a failed decode retains the full original string.
 */
const SCHEMA_VERSION = 2;
const KINDS = Object.freeze(['chapterSummary', 'bookSummary', 'rangeSummary', 'research', 'sermon', 'wiki', 'question', 'relation']);
const ARRAY_FIELDS = Object.freeze(['refs','wikiIds','tags','sources','relations']);
const OWN = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
const plain = x => x !== null && typeof x === 'object' && (Object.getPrototypeOf(x) === Object.prototype || Object.getPrototypeOf(x) === null);
const idOK = x => typeof x === 'string' && x.length > 0 && x.length <= 192 && /^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(x);
const dangerKeys = new Set(['__proto__','constructor','prototype']);

function jsonOK(x, seen = new Set()) {
  if (x === null || typeof x === 'string' || typeof x === 'boolean') return true;
  if (typeof x === 'number') return Number.isFinite(x);
  if (typeof x !== 'object' || seen.has(x)) return false;
  if (!Array.isArray(x) && !plain(x)) return false;
  seen.add(x);
  const ok = Array.isArray(x)
    ? x.every(y => jsonOK(y, seen)) && Object.keys(x).length === x.length
    : Object.entries(x).every(([k,v]) => !dangerKeys.has(k) && jsonOK(v,seen));
  seen.delete(x);
  return ok;
}
function clone(x) {
  if (x === undefined) return undefined;
  if (!jsonOK(x)) throw new Error('Only finite JSON-compatible data is supported');
  return JSON.parse(JSON.stringify(x));
}
function sorted(x) {
  if (Array.isArray(x)) return x.map(sorted);
  if (!plain(x)) return x;
  const out = Object.create(null);
  for (const k of Object.keys(x).sort()) out[k]=sorted(x[k]);
  return out;
}
function canonical(x) { return x === undefined ? undefined : JSON.stringify(sorted(x)); }
function equal(a,b) { return canonical(a) === canonical(b); }
let localSerial = 0;
function makeId(prefix = 'bs') {
  let suffix;
  const c = typeof globalThis !== 'undefined' && globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') suffix = c.randomUUID();
  else if (c && typeof c.getRandomValues === 'function') suffix = Array.from(c.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2,'0')).join('');
  else suffix = Date.now().toString(36) + '-' + (++localSerial).toString(36) + '-' + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
  return prefix + '-' + suffix;
}
function createDocument(kind, title = '', metadata = {}) {
  const doc = {schemaVersion:SCHEMA_VERSION, id:makeId('doc'), kind, title, metadata:clone(metadata), blocks:[]};
  assertDocument(doc);
  return doc;
}
function createBlock(text = '', props = {}) {
  if (!plain(props) || !jsonOK(props)) throw new Error('Invalid block properties');
  const block = {id:makeId('bs'),parentId:null,title:'',type:'general',text,refs:[],wikiIds:[],tags:[],sources:[],relations:[],...clone(props)};
  if (!idOK(block.id) || typeof block.text !== 'string') throw new Error('Invalid block identifier/text');
  return block;
}
function getBlock(doc,id) { return doc.blocks.find(b => b.id===id) || null; }

function childrenByParent(blocks) {
  const m = new Map();
  for (const b of blocks) {
    if (!m.has(b.parentId)) m.set(b.parentId,[]);
    m.get(b.parentId).push(b);
  }
  return m;
}
function ordered(blocks) {
  const children=childrenByParent(blocks), out=[], visiting=new Set(), seen=new Set();
  const stack = [...(children.get(null)||[])].reverse().map(b => [b,false]);
  while(stack.length) {
    const [b,leave]=stack.pop();
    if (leave) { visiting.delete(b.id); continue; }
    if (visiting.has(b.id) || seen.has(b.id)) throw new Error('Duplicate block or hierarchy cycle');
    seen.add(b.id); visiting.add(b.id); out.push(b);
    stack.push([b,true]);
    const kids = children.get(b.id)||[];
    for(let i=kids.length-1;i>=0;i--) stack.push([kids[i],false]);
  }
  if(out.length!==blocks.length) throw new Error('Orphan or cyclic hierarchy');
  return out;
}
function validateDocument(doc) {
  const errors=[];
  if(!plain(doc)) return {ok:false,errors:['Document must be a JSON object']};
  if(!jsonOK(doc)) return {ok:false,errors:['Document contains unsupported or cyclic JSON data']};
  if(doc.schemaVersion!==SCHEMA_VERSION) errors.push('Unsupported schemaVersion');
  if(!idOK(doc.id)) errors.push('Invalid document ID');
  if(!KINDS.includes(doc.kind)) errors.push('Unsupported document kind');
  if(typeof doc.title!=='string') errors.push('Invalid document title');
  if(!plain(doc.metadata)) errors.push('Invalid document metadata');
  if(!Array.isArray(doc.blocks)) return {ok:false,errors:[...errors,'Missing blocks array']};
  const ids=new Set();
  for(let i=0;i<doc.blocks.length;i++) {
    const b=doc.blocks[i];
    if(!plain(b)) { errors.push('Invalid block at '+i); continue; }
    if(!idOK(b.id) || ids.has(b.id) || b.id===doc.id) errors.push('Invalid/duplicate block ID at '+i);
    ids.add(b.id);
    if(b.parentId!==null && !idOK(b.parentId)) errors.push('Invalid parent ID for '+b.id);
    if(typeof b.text!=='string'||typeof b.title!=='string'||typeof b.type!=='string') errors.push('Invalid text/title/type for '+b.id);
    for(const key of ARRAY_FIELDS) if(!Array.isArray(b[key])) errors.push('Invalid '+key+' for '+b.id);
  }
  if(!errors.length) {
    try {
      const flat=ordered(doc.blocks);
      if(!flat.every((b,i)=>b.id===doc.blocks[i].id)) errors.push('Blocks are not in contiguous pre-order');
    } catch(e) { errors.push(e.message); }
  }
  // On-disk redirect targets may be in another document. IDs must never self-loop.
  const redirects = doc.metadata && doc.metadata.redirects;
  if(redirects!==undefined) {
    if(!Array.isArray(redirects)) errors.push('Invalid redirect list');
    else {
      const m=new Map();
      for(const r of redirects) {
        if(!plain(r)||!idOK(r.from)||!idOK(r.to)||r.from===r.to||m.has(r.from)||ids.has(r.from)) errors.push('Invalid/conflicting redirect');
        else m.set(r.from,r.to);
      }
      for(const id of m.keys()) {
        const seen=new Set(); let v=id;
        while(m.has(v)) { if(seen.has(v)) { errors.push('Redirect cycle'); break; } seen.add(v); v=m.get(v); }
      }
    }
  }
  if(doc._codec!==undefined) {
    const c=doc._codec;
    if(!plain(c)||!Array.isArray(c.frontmatterLines)||c.frontmatterLines.some(x=>typeof x!=='string'||x.includes('\n')||x.replace(/\r$/,'')==='---')||!['\n','\r\n'].includes(c.eol)) errors.push('Invalid preserved frontmatter/line endings');
  }
  return {ok:errors.length===0,errors};
}
function assertDocument(doc) {
  const v=validateDocument(doc);
  if(!v.ok) throw new Error(v.errors.join('; '));
  return doc;
}
function descendants(doc,id) {
  const groups=childrenByParent(doc.blocks), set=new Set(), queue=[id];
  while(queue.length) { const x=queue.pop(); if(set.has(x)) continue; set.add(x); for(const b of groups.get(x)||[]) queue.push(b.id); }
  return set;
}
function indexOK(index,count) {
  if(index===undefined || index===null) return count;
  if(!Number.isInteger(index)||index<0||index>count) throw new Error('Invalid sibling index');
  return index;
}
function rebuilt(doc, groups) {
  const out=[], stack=[...(groups.get(null)||[])].reverse();
  while(stack.length) {const b=stack.pop();out.push(b); const a=groups.get(b.id)||[]; for(let i=a.length-1;i>=0;i--)stack.push(a[i]);}
  doc.blocks=out;
  return assertDocument(doc);
}
function insertGroup(groups,b,parentId,index) {
  const siblings=groups.get(parentId)||[];
  siblings.splice(indexOK(index,siblings.length),0,b);
  groups.set(parentId,siblings);
}
function addBlock(doc,block,parentId=block.parentId===undefined?null:block.parentId,index) {
  assertDocument(doc);
  const d=clone(doc), b=clone(block);
  if(getBlock(d,b.id)||b.id===d.id) throw new Error('Duplicate block ID');
  if(parentId!==null&&!getBlock(d,parentId)) throw new Error('Unknown parent');
  b.parentId=parentId;
  const groups=childrenByParent(d.blocks);
  insertGroup(groups,b,parentId,index);
  return rebuilt(d,groups);
}
function updateBlock(doc,id,patch) {
  assertDocument(doc);
  if(!plain(patch)||!jsonOK(patch)) throw new Error('Invalid patch');
  if(OWN(patch,'id')&&patch.id!==id) throw new Error('Block ID cannot change');
  const d=clone(doc), i=d.blocks.findIndex(b=>b.id===id);
  if(i<0) throw new Error('Unknown block');
  if(OWN(patch,'parentId')&&patch.parentId!==d.blocks[i].parentId) throw new Error('Use moveBlock for hierarchy changes');
  d.blocks[i]={...d.blocks[i],...clone(patch)};
  return assertDocument(d);
}
function moveBlock(doc,id,parentId=null,index) {
  assertDocument(doc);
  const d=clone(doc), b=getBlock(d,id);
  if(!b) throw new Error('Unknown block');
  if(parentId!==null&&!getBlock(d,parentId)) throw new Error('Unknown parent');
  if(descendants(d,id).has(parentId)) throw new Error('Cannot move into own subtree');
  const groups=childrenByParent(d.blocks);
  groups.set(b.parentId,(groups.get(b.parentId)||[]).filter(x=>x.id!==id));
  b.parentId=parentId; insertGroup(groups,b,parentId,index);
  return rebuilt(d,groups);
}
function deleteBlock(doc,id,opts={}) {
  assertDocument(doc);
  const target=getBlock(doc,id);
  if(!target) throw new Error('Unknown block');
  const d=clone(doc);
  if(opts.reparentChildren) {
    // Keep children in the deleted parent's former sibling slot.
    const b=getBlock(d,id), groups=childrenByParent(d.blocks);
    const siblings=groups.get(b.parentId)||[], at=siblings.findIndex(x=>x.id===id), kids=groups.get(id)||[];
    for(const child of kids) child.parentId=b.parentId;
    siblings.splice(at,1,...kids); groups.delete(id);
    return rebuilt(d,groups);
  }
  const drop=descendants(doc,id);
  d.blocks=d.blocks.filter(b=>!drop.has(b.id));
  return assertDocument(d);
}
function splitBlock(doc,id,offset,opts={}) {
  assertDocument(doc);
  const b=getBlock(doc,id);
  if(!b||!Number.isInteger(offset)||offset<0||offset>b.text.length) throw new Error('Invalid split point');
  if(offset>0&&offset<b.text.length) {
    const a=b.text.charCodeAt(offset-1),c=b.text.charCodeAt(offset);
    if((a>=0xd800&&a<=0xdbff&&c>=0xdc00&&c<=0xdfff)||(a===13&&c===10)) throw new Error('Cannot split Unicode pair or CRLF');
  }
  const d=updateBlock(doc,id,{text:b.text.slice(0,offset)});
  // Explicit copies are conservative: associations are retained on both parts
  // unless caller intentionally changes the new part and/or the existing part.
  const props={...clone(b),...clone(opts.newProps||{}),id:opts.id||makeId('bs'),parentId:b.parentId,text:b.text.slice(offset)};
  if(!OWN(opts.newProps||{},'title')) props.title='';
  const next=createBlock(props.text,props);
  const siblings=childrenByParent(d.blocks).get(b.parentId)||[];
  let result=addBlock(d,next,b.parentId,siblings.findIndex(x=>x.id===id)+1);
  if(opts.originalPatch) result=updateBlock(result,id,opts.originalPatch);
  return result;
}
function unique(a) { const seen=new Set(); return a.filter(x => {const v=canonical(x); if(seen.has(v))return false; seen.add(v); return true;});}
function mergeBlocks(doc,ids,opts={}) {
  assertDocument(doc);
  if(!Array.isArray(ids)||new Set(ids).size<2||ids.some(id=>!getBlock(doc,id))) throw new Error('Select at least two existing blocks');
  const pick=new Set(ids), originals=doc.blocks.filter(b=>pick.has(b.id));
  const parent=originals[0].parentId;
  if(originals.some(b=>b.parentId!==parent)) throw new Error('Merge requires siblings; reparent explicitly first');
  const targetId=opts.targetId||originals[0].id;
  if(!pick.has(targetId)) throw new Error('Target must be selected');
  const d=clone(doc), groups=childrenByParent(d.blocks), chosen=d.blocks.filter(b=>pick.has(b.id)), target=chosen.find(b=>b.id===targetId);
  const separator=opts.separator===undefined?'\n\n':opts.separator;
  if(typeof separator!=='string')throw new Error('Invalid merge separator');
  target.text=chosen.map(b=>b.id!==targetId&&b.title?('### '+b.title.replace(/[\r\n]/g,' ')+'\n\n'+b.text):b.text).join(separator);
  for(const key of ARRAY_FIELDS) target[key]=unique(chosen.flatMap(b=>b[key]));
  // Keep all non-target metadata and raw content in a local lineage snapshot.
  target.mergedFrom=[...(Array.isArray(target.mergedFrom)?target.mergedFrom:[]),...chosen.filter(b=>b.id!==targetId).map(clone)];
  const siblings=groups.get(parent), first=siblings.findIndex(b=>pick.has(b.id));
  const left=siblings.filter(b=>!pick.has(b.id)); left.splice(first,0,target); groups.set(parent,left);
  const kids=chosen.flatMap(b=>groups.get(b.id)||[]);
  for(const child of kids) child.parentId=targetId;
  for(const b of chosen) groups.delete(b.id);
  groups.set(targetId,kids);
  const redirects=Array.isArray(d.metadata.redirects)?d.metadata.redirects:[];
  d.metadata.redirects=[...redirects,...chosen.filter(b=>b.id!==targetId).map(b=>({from:b.id,to:targetId,kind:'blockMerge'}))];
  return rebuilt(d,groups);
}

// Human-readable, framed Markdown. Machine-owned fields are URI-encoded JSON
// in comments; block body text remains ordinary Markdown. Reserved marker
// lines in body text are losslessly escaped. The codec rejects malformed,
// unknown or unowned structural regions rather than silently dropping text.
const MARKER_PREFIX='<!-- BS2:';
const marker=(name,payload)=>MARKER_PREFIX+name+(payload===undefined?'':':'+encodeURIComponent(JSON.stringify(payload)))+' -->';
const stripCR=x=>x.endsWith('\r')?x.slice(0,-1):x;
const parseMarker=(line,name)=>{
  const t=stripCR(line||'');
  const p=MARKER_PREFIX+name+':';
  if(!t.startsWith(p)||!t.endsWith(' -->'))throw new Error('Missing or malformed '+name+' marker');
  const x=JSON.parse(decodeURIComponent(t.slice(p.length,-4)));
  if(!jsonOK(x))throw new Error('Unsupported metadata in '+name);
  return x;
};
const headerFields=['bs_schema','bs_id','bs_kind','bs_title'];
const headerRegex=/^(bs_schema|bs_id|bs_kind|bs_title):[ \t]*(.*)$/;
function label(x) {
  if(typeof x==='string')return x.replace(/[\r\n]/g,' ').trim();
  if(x===null || typeof x!=='object')return '';
  const s=x.label||x.displayName||x.name||x.title||x.raw||x.input||x.original;
  if(typeof s==='string'&&s.trim())return label(s);
  if(x.bookId!==undefined) {
    const b=String(x.bookId), sc=x.startChapter,sv=x.startVerse,ec=x.endChapter,ev=x.endVerse;
    if(sc===undefined||sc===0)return b;
    const start=b+' '+sc+(sv?':'+sv:'');
    if(ec!==undefined&&(ec!==sc||ev!==sv))return start+'-'+(ec!==sc?ec+(ev?':'+ev:''):String(ev||''));
    return start;
  }
  return typeof x.id==='string'?x.id:'';
}
function visibleMeta(b) {
  const parts=[];
  for(const [field,name] of [['refs','관련 본문'],['wikiIds','위키'],['sources','출처'],['tags','태그']]) {
    const labels=(b[field]||[]).map(label).filter(Boolean);
    if(labels.length)parts.push(name+': '+labels.join(', '));
  }
  return parts.length?parts.join(' · '):'';
}
function docHeader(doc) {
  const m={bs_schema:String(SCHEMA_VERSION),bs_id:JSON.stringify(doc.id),bs_kind:JSON.stringify(doc.kind),bs_title:JSON.stringify(doc.title)};
  const preserved=doc._codec&&doc._codec.frontmatterLines||[];
  const seen=new Set(),out=[];
  for(const raw of preserved) {
    const r=headerRegex.exec(raw);
    if(r) {
      if(seen.has(r[1])) throw new Error('Duplicate preserved frontmatter field');
      out.push(r[1]+': '+m[r[1]]); seen.add(r[1]);
    } else out.push(raw);
  }
  for(const name of headerFields)if(!seen.has(name))out.push(name+': '+m[name]);
  return out;
}
function escapedBody(text,eol) {
  return text.split('\n').map(line=>line.startsWith(MARKER_PREFIX)?marker('literal',line):line).join('\n');
}
function encodeDocument(doc) {
  assertDocument(doc);
  const eol=doc._codec?doc._codec.eol:'\n', {schemaVersion,id,kind,title,blocks,_codec,...extras}=doc;
  let raw=['---',...docHeader(doc),'---',marker('doc',extras),'# '+(title||'(제목 없음)').replace(/[\r\n]/g,' '),''].join(eol)+eol;
  for(const b of blocks) {
    const {text,...meta}=b;
    raw+=marker('block',meta)+eol;
    if(b.title)raw+='### '+b.title.replace(/[\r\n]/g,' ')+eol+eol;
    const v=visibleMeta(b);
    if(v)raw+='> '+v+eol+eol;
    raw+=escapedBody(text,eol)+eol+marker('end')+eol+eol;
  }
  raw+=marker('done')+eol;
  return raw;
}
function parseScalar(value,key) {
  if(key==='bs_schema') {if(value!=='2')throw new Error('Unsupported schema');return 2;}
  // Our writer uses JSON strings (valid YAML double-quoted scalars). A simple
  // unquoted Obsidian rewrite is accepted; complicated YAML remains protected.
  if(value.startsWith('"')) {
    const x=JSON.parse(value);if(typeof x!=='string')throw new Error('Invalid frontmatter scalar');return x;
  }
  if(value.startsWith("'")&&value.endsWith("'"))return value.slice(1,-1).replace(/''/g,"'");
  if(!value || /[\r\n\[\]{}#]/.test(value)||/^[|>&*!]/.test(value))throw new Error('Unsupported frontmatter scalar');
  return value;
}
function decodeDocument(original) {
  if(typeof original!=='string')return {ok:false,doc:null,errors:['Not a Markdown string'],original};
  try {
    const lines=original.split('\n'),eol=lines[0].endsWith('\r')?'\r\n':'\n';
    let pos=0;
    const next=()=>stripCR(lines[pos++]||'');
    const expect=(s)=>{if(next()!==s)throw new Error('Unexpected or edited structural region (expected '+s.slice(0,80)+')');};
    expect('---');
    const preserved=[],head={};
    while(pos<lines.length&&stripCR(lines[pos])!=='---') {
      const raw=next(); preserved.push(raw);
      const r=headerRegex.exec(raw);
      if(r) {if(OWN(head,r[1]))throw new Error('Duplicate frontmatter field '+r[1]);head[r[1]]=parseScalar(r[2],r[1]);}
    }
    expect('---');
    for(const k of headerFields)if(!OWN(head,k))throw new Error('Missing frontmatter field '+k);
    const extras=parseMarker(next(),'doc');
    if(!plain(extras)||['schemaVersion','id','kind','title','blocks','_codec'].some(k=>OWN(extras,k)))throw new Error('Invalid document metadata marker');
    const doc={schemaVersion:head.bs_schema,id:head.bs_id,kind:head.bs_kind,title:head.bs_title,...extras,blocks:[],_codec:{frontmatterLines:preserved,eol}};
    expect('# '+(doc.title||'(제목 없음)').replace(/[\r\n]/g,' '));expect('');
    while(pos<lines.length&&stripCR(lines[pos])!==marker('done')) {
      const meta=parseMarker(next(),'block');
      if(!plain(meta)||OWN(meta,'text'))throw new Error('Invalid block marker');
      if(meta.title){expect('### '+meta.title.replace(/[\r\n]/g,' '));expect('');}
      const v=visibleMeta(meta);if(v){expect('> '+v);expect('');}
      const body=[];
      while(pos<lines.length&&stripCR(lines[pos])!==marker('end')) {
        const line=lines[pos++];
        if(line.startsWith(MARKER_PREFIX)) {
          const x=parseMarker(line,'literal');
          if(typeof x!=='string'||!x.startsWith(MARKER_PREFIX))throw new Error('Invalid escaped marker line');
          body.push({line:x,escaped:true});
        } else body.push({line,escaped:false});
      }
      if(!body.length)throw new Error('Missing framed block body');
      expect(marker('end'));expect('');
      // Strip only the formatter's final structural CR, preserving internal
      // mixed line endings and escaped text exactly.
      if(eol==='\r\n'&&!body[body.length-1].escaped)body[body.length-1].line=stripCR(body[body.length-1].line);
      doc.blocks.push({...meta,text:body.map(x=>x.line).join('\n')});
    }
    expect(marker('done'));
    if(lines.slice(pos).some(x=>stripCR(x)!==''))throw new Error('Unrecognized trailing content');
    assertDocument(doc);
    return {ok:true,doc,errors:[],original};
  } catch(e) {return {ok:false,doc:null,errors:[String(e.message||e)],original};}
}

function withCodec(doc) {
  const d=clone(doc);
  if(!d._codec)d._codec={frontmatterLines:['bs_schema: '+SCHEMA_VERSION,'bs_id: '+JSON.stringify(d.id),'bs_kind: '+JSON.stringify(d.kind),'bs_title: '+JSON.stringify(d.title)],eol:'\n'};
  // Known header values are redundant and can be stale while title is edited.
  // Compare only preserved unknown metadata and line endings.
  d._codec.frontmatterLines=d._codec.frontmatterLines.filter(line=>!headerRegex.test(line));
  return d;
}
function structural(d) {return d.blocks.map(b=>[b.id,b.parentId]);}
function movedIds(base,side) {
  const old=new Map(base.blocks.map(b=>[b.id,b])),now=new Map(side.blocks.map(b=>[b.id,b])),moved=new Set();
  for(const b of side.blocks) if(old.has(b.id)&&old.get(b.id).parentId!==b.parentId)moved.add(b.id);
  const a=childrenByParent(base.blocks), b=childrenByParent(side.blocks);
  for(const [parent,list] of a) {
    const oldIds=list.filter(x=>now.has(x.id)&&now.get(x.id).parentId===parent).map(x=>x.id);
    const newIds=(b.get(parent)||[]).filter(x=>old.has(x.id)&&old.get(x.id).parentId===parent).map(x=>x.id);
    if(!equal(oldIds,newIds))for(const id of [...oldIds,...newIds])moved.add(id);
  }
  return moved;
}
function mergeDocuments(base,local,remote) {
  const conflicts=[];
  const failure=()=>({ok:false,doc:null,conflicts,base,local,remote});
  for(const [name,d] of [['base',base],['local',local],['remote',remote]]) {
    const v=validateDocument(d);if(!v.ok)conflicts.push({type:'invalid',side:name,errors:v.errors});
  }
  if(conflicts.length)return failure();
  if(base.id!==local.id||base.id!==remote.id||base.kind!==local.kind||base.kind!==remote.kind) {
    conflicts.push({type:'identity',message:'Document identity differs'});return failure();
  }
  const b=withCodec(base),l=withCodec(local),r=withCodec(remote);
  const ls=structural(l),rs=structural(r),bs=structural(b);
  const lstruct=!equal(ls,bs),rstruct=!equal(rs,bs);
  if(lstruct&&rstruct&&!equal(ls,rs))conflicts.push({type:'structure',message:'Concurrent differing hierarchy/order/add/delete operations require review'});
  const lm=movedIds(b,l),rm=movedIds(b,r);
  function pick(a,x,y,details) {
    if(equal(x,y))return clone(x);
    if(equal(a,x))return clone(y);
    if(equal(a,y))return clone(x);
    conflicts.push(details);return undefined;
  }
  const docWithoutBlocks=({blocks,...head})=>head;
  const header=pick(docWithoutBlocks(b),docWithoutBlocks(l),docWithoutBlocks(r),{type:'documentMetadata'});
  const bm=new Map(b.blocks.map(x=>[x.id,x])),ll=new Map(l.blocks.map(x=>[x.id,x])),rr=new Map(r.blocks.map(x=>[x.id,x])), merged=new Map();
  const keys=new Set([...bm.keys(),...ll.keys(),...rr.keys()]);
  for(const id of keys) {
    const a=bm.get(id),x=ll.get(id),y=rr.get(id);
    // Reordering a block on one side while modifying it on the other
    // constitutes a same-block conflict even if parentId is unchanged.
    if (a && ((lm.has(id)&&!equal(a,y)&&!equal(x,y))||(rm.has(id)&&!equal(a,x)&&!equal(x,y)))) {
      conflicts.push({type:'moveEdit',blockId:id});continue;
    }
    const v=pick(a,x,y,{type:'block',blockId:id,base:a,local:x,remote:y});if(v!==undefined)merged.set(id,v);
  }
  if(conflicts.length)return failure();
  const order=lstruct?l:rstruct?r:b;
  const doc={...header,blocks:order.blocks.filter(x=>merged.has(x.id)).map(x=>merged.get(x.id))};
  if(doc.blocks.length!==merged.size){conflicts.push({type:'structure',message:'New blocks could not be ordered'});return failure();}
  const v=validateDocument(doc);if(!v.ok){conflicts.push({type:'validation',errors:v.errors});return failure();}
  return {ok:true,doc,conflicts:[]};
}

module.exports={SCHEMA_VERSION,KINDS,makeId,clone,equal,createDocument,createBlock,getBlock,validateDocument,assertDocument,addBlock,updateBlock,moveBlock,deleteBlock,splitBlock,mergeBlocks,encodeDocument,decodeDocument,mergeDocuments};
