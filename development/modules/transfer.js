// Pure block transfer planner. Movement preserves globally unique block IDs;
// copy gives fresh IDs and keeps explicit links to the original evidence.
const M=require('./model');
const unique=(xs)=>[...new Map(xs.map(x=>[JSON.stringify(x),x])).values()];
function transferPlan(source,blockIds,{kind='research',title='',mode='move',metadata={}}={}){
 M.assertDocument(source);if(!['move','copy'].includes(mode))throw Error('이동 또는 복제 선택');
 if(!['research','wiki'].includes(kind))throw Error('지원하지 않는 대상 유형');
 const ids=new Set(blockIds);if(!ids.size||[...ids].some(id=>!M.getBlock(source,id)))throw Error('분리할 블록 확인');
 for(const b of source.blocks)if(ids.has(b.parentId))ids.add(b.id);
 const subset=source.blocks.filter(b=>ids.has(b.id)),map=new Map(subset.map(b=>[b.id,mode==='move'?b.id:M.makeId('bs')]));
 const refs=unique(subset.flatMap(b=>b.refs)),origin={docId:source.id,title:source.title,kind:source.kind};
 const next=M.createDocument(kind,title||subset[0].title||'독립 연구',{...metadata,refs,transferFrom:{...origin,mode,blockIds:[...ids]}});
 if(kind==='wiki'&&!next.metadata.wikiId)next.metadata.wikiId=M.makeId('wiki');
 const remap=(value)=>{
  if(typeof value==='string'&&value.startsWith('block:')&&map.has(value.slice(6)))return 'block:'+map.get(value.slice(6));
  if(Array.isArray(value))return value.map(remap);
  if(!value||typeof value!=='object')return value;
  const v=M.clone(value);
  if((v.kind==='block'||v.type==='block')&&map.has(v.id))v.id=map.get(v.id);
  if(map.has(v.blockId)){v.blockId=map.get(v.blockId);if(v.docId===source.id)v.docId=next.id;}
  for(const k of ['from','to','target','sourceNode','targetNode'])if(k in v)v[k]=remap(v[k]);
  return v;
 };
 next.blocks=subset.map(b=>{const x=M.clone(b);x.id=map.get(b.id);x.parentId=map.get(b.parentId)||null;
  // Existing evidence remains unchanged. For copies, retain source link; for
  // moves, document provenance is separate from the live block's source links.
  x.transferFrom={...origin,blockId:b.id,mode};
  if(mode==='copy')x.sources=unique([...x.sources,{...origin,blockId:b.id}]);
  x.relations=x.relations.map(r=>{const y=remap(r);if(mode==='copy'&&y&&typeof y==='object'&&typeof y.id==='string')return {...y,id:M.makeId('rel'),copiedFromRelationId:y.id};return y;});
  return x;
 });
 M.assertDocument(next);
 const writes=[];
 if(mode==='move'){
  const after=M.clone(source);after.blocks=after.blocks.filter(b=>!ids.has(b.id));
  after.metadata={...after.metadata,blockTransfers:[...(after.metadata.blockTransfers||[]),{toDocId:next.id,blockIds:[...ids],title:next.title}]};
  M.assertDocument(after);writes.push({docId:source.id,before:source,after});
 }
 writes.push({docId:next.id,before:null,after:next});
 return {writes,next,requiresCurrent:[source],mode,blockCount:subset.length};
}
module.exports={transferPlan};
