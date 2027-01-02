// Public metadata packaging only. Reconstructs the pinned OpenBible sample
// from compact numeric rows, without any Bible translation text.
function unpackCrossrefs(data){
 const ref=([bookId,startChapter,startVerse,endChapter,endVerse])=>({bookId,startChapter,startVerse,endChapter,endVerse});
 const crossrefs=data.rows.map(([row,votes,...r])=>({id:'openbible-xref-20241104:'+row,from:{type:'ref',ref:ref(r.slice(0,5))},to:{type:'ref',ref:ref(r.slice(5,10))},type:'관련 구절',directed:false,origin:'base',source:{kind:'dataset',sourceId:'openbible-crossrefs-20241104',row,votes}}));
 const {rows,...metadata}=data;return {...metadata,crossrefs};
}
module.exports={unpackCrossrefs};
