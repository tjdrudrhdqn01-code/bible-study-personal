// Reproducible build without dependencies; Obsidian supplies the runtime API.
const fs=require('node:fs'),path=require('node:path');
const root=__dirname;
const parts=['books','core','repo','plugin'].map(n=>fs.readFileSync(path.join(root,'src',n+'.js'),'utf8'));
fs.writeFileSync(path.join(root,'main.js'),"// Bible Study "+JSON.parse(fs.readFileSync(path.join(root,"manifest.json"),"utf8")).version+" - generated with node build.js\n"+parts.join("\n"));
