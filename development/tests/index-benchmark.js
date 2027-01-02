"use strict";
// Synthetic data only. Executes on Node host, not on Obsidian/Android/iPadOS.
// Run: node tests/index-benchmark.js
const assert=require("node:assert/strict");
const {performance}=require("node:perf_hooks");
const {createIndex}=require("../modules/indexer");
const {BOOKS,parseRef}=require("../modules/scripture");
const scripture=[],chapters=[];
for(const b of BOOKS)for(let c=1;c<=b.chapters;c++){
  const count=26+(chapters.length<186?1:0),chapter={bookId:b.id,startChapter:c,startVerse:0,endChapter:c,endVerse:0};
  chapters.push(chapter);
  for(let v=1;v<=count;v++){
    const ref={bookId:b.id,startChapter:c,startVerse:v,endChapter:c,endVerse:v};
    scripture.push({ref,title:b.name+" "+c+":"+v,text:"합성 본문 테스트 표식 "+(scripture.length%100)+" marker"+(scripture.length%100)});
  }
}
assert.equal(chapters.length,1189);assert.equal(scripture.length,31100);
const entries=Array.from({length:5000},(_,n)=>({wikiId:"w"+n,title:"Synthetic wiki "+n,aliases:["exactalias_"+n],types:[n%2?"인물":"주제·교리"],refs:[scripture[(n*7)%scripture.length].ref]}));
const relations=Array.from({length:30000},(_,n)=>({id:"r"+n,from:"wiki:w"+(n%5000),to:"wiki:w"+((n+1+Math.floor(n/5000))%5000),type:"synthetic"+(Math.floor(n/5000)%3),directed:n%2===0,source:{kind:"synthetic",ref:"row "+n}}));
const documents=Array.from({length:1000},(_,n)=>({id:"d"+n,kind:"research",title:"Synthetic doc "+n,blocks:Array.from({length:10},(_,b)=>{const j=n*10+b;return {id:"block"+j,text:"researchmarker_"+(j%100)+" 합성 연구",refs:[scripture[(j*3)%scripture.length].ref],wikiIds:["w"+(j%5000)],tags:["tag"+(j%5)]};})}));
const before=process.memoryUsage().heapUsed,t0=performance.now();
const index=createIndex({documents,scripture,catalog:{entries,relations},parseRef});
const build=performance.now()-t0,heapDelta=process.memoryUsage().heapUsed-before;
assert.equal(index.stats.blocks,10000);assert.equal(index.stats.wiki,5000);
assert.equal(index.diagnostics.length,0,JSON.stringify(index.diagnostics.slice(0,5)));
assert.equal(index.search('"researchmarker_99"',{kind:"research"}).total,100);
assert.equal(index.search('"marker99"',{kind:"scripture"}).total,311);
assert.equal(index.search('"exactalias_4999"',{kind:"wiki"}).total,1);
assert(index.search("",{refs:[scripture[0].ref],kind:"scripture"}).total===1);
const scenarios={
  exactReference:n=>index.search("",{refs:[scripture[n*97].ref],kind:"scripture",limit:30}),
  verseText:n=>index.search('"marker'+(n%100)+'"',{kind:"scripture",limit:30}),
  wikiAlias:n=>index.search('"exactalias_'+(4900+n)+'"',{kind:"wiki",limit:30}),
  compound:n=>index.search('"researchmarker_'+(n%100)+'"',{kind:"research",testament:n%2?"NT":"OT",wikiTypes:n%2?"인물":"주제·교리",tags:["tag"+(n%5)],limit:30}),
  relation:n=>index.search("",{kind:"relation",relationTypes:["synthetic"+(n%3)],relationOrigin:"base",limit:30}),
  graph:n=>index.neighbors("wiki:w"+(n*97),{types:["synthetic"+(n%3)],source:"base",depth:3,limit:100})
};
const stats={};
for(const [name,call] of Object.entries(scenarios)){
  for(let n=0;n<3;n++)call(n);
  const times=[];
  for(let n=0;n<30;n++){const a=performance.now();call(n);times.push(performance.now()-a);}
  times.sort((a,b)=>a-b);
  stats[name]={p50Ms:+times[Math.ceil(.50*times.length)-1].toFixed(2),p95Ms:+times[Math.ceil(.95*times.length)-1].toFixed(2),maxMs:+times.at(-1).toFixed(2),samples:times.length};
}
console.log(JSON.stringify({host:"Node "+process.version+" "+process.platform+" "+process.arch,synthetic:{books:66,chapters:chapters.length,verses:scripture.length,researchBlocks:10000,wiki:5000,explicitRelations:30000},index:index.stats,buildMs:+build.toFixed(2),heapDeltaMiB:+(heapDelta/1048576).toFixed(2),scenarios:stats,deviceLimit:"Host only; not device, rendering, storage or end-to-end latency."},null,2));
