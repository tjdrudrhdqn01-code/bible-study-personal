// Development-only bundle, never updates public 1.x.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=__dirname,mods=path.join(root,'modules'),out=path.join(root,'dev');
const names=['books','scripture','model','indexer','wiki-ops','repository','session','editor-ui','explore-ui','application'];
const catalog=require('./base-data-draft.json');
const data=require('./base-crossrefs-openbible-rows.json');
const ref=([bookId,startChapter,startVerse,endChapter,endVerse])=>({bookId,startChapter,startVerse,endChapter,endVerse});
const edges=data.rows.map(([row,votes,...r])=>({id:'openbible-xref-20241104:'+row,from:{type:'ref',ref:ref(r.slice(0,5))},to:{type:'ref',ref:ref(r.slice(5,10))},type:'관련 구절',directed:false,origin:'base',source:{kind:'dataset',sourceId:'openbible-crossrefs-20241104',row,votes}}));
catalog.crossrefs=[...(catalog.crossrefs||[]),...edges];catalog.sources=[...(catalog.sources||[]),...(data.sources||[])];catalog.expandedCoverage=data.coverage;

const factories=names.map(n=>{const code=fs.readFileSync(path.join(mods,n+'.js'),'utf8');return JSON.stringify(n)+':function(module,exports,require){\n'+code+'\n}';});
factories.push('"base-data":function(module){module.exports='+JSON.stringify(catalog)+';}');
fs.mkdirSync(out,{recursive:true});
const bundle='// Bible Study 2.0 development candidate - not a release\n(function(){\nconst factories={'+factories.join(',\n')+'};\nconst cache={};\nfunction load(name){if(name==="obsidian")return require("obsidian");const id=name.replace(/^\\.\\//,"").replace(/\\.js$/,"");if(cache[id])return cache[id].exports;if(!factories[id])throw Error("Unknown module: "+id);const m={exports:{}};cache[id]=m;factories[id](m,m.exports,load);return m.exports;}\nmodule.exports=load("application");\n})();\n';
fs.writeFileSync(path.join(out,'main.js'),bundle);
const manifest={id:'bible-study-personal',name:'Bible Study',version:'2.0.0',minAppVersion:'1.5.0',description:'Offline Bible study workspace (development candidate)',author:'Personal Bible Study',isDesktopOnly:false};
fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
fs.copyFileSync(path.join(root,'styles.css'),path.join(out,'styles.css'));
assert(!/\brequire\(["'](?:fs|path|electron|node:)/.test(bundle),'Node runtime import');
assert(!/\b(?:fetch|XMLHttpRequest|WebSocket|requestUrl)\s*\(/.test(bundle),'Unexpected network call');
console.log('Development bundle, NOT RELEASED:',fs.statSync(path.join(out,'main.js')).size,'bytes');
