// Development package/reproducible-build check, deliberately not a release gate.
const fs=require('node:fs'),p=require('node:path'),assert=require('node:assert/strict'),{createHash}=require('node:crypto'),{execFileSync}=require('node:child_process');
const root=__dirname,assets=['main.js','manifest.json','styles.css'],hash=f=>createHash('sha256').update(fs.readFileSync(p.join(root,'dev',f))).digest('hex');
const before=assets.map(hash);
execFileSync(process.execPath,['dev-build.js'],{cwd:root});
assert.deepEqual(assets.map(hash),before);
const m=require('./dev/manifest.json');assert.equal(m.id,'bible-study-personal');assert.equal(m.isDesktopOnly,false);
const js=fs.readFileSync(p.join(root,'dev','main.js'),'utf8');
assert(!/\brequire\(["'](?:fs|path|electron|node:)/.test(js));
assert(!/\b(?:fetch|XMLHttpRequest|WebSocket|requestUrl)\s*\(/.test(js));
assert(!/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|gh[pousr]_[A-Za-z0-9]{20,}/.test(js));
const data=require('./base-data-draft.json'),pack=require('./base-crossrefs-openbible-rows.json');
assert.equal(data.entries.length,data.coverage.entries);assert(pack.sources.some(s=>s.license==='CC BY 4.0'&&s.licenseUrl&&s.mirror&&s.commit));
assert.equal(pack.rows.length,pack.coverage.selected);
console.log('PASS deterministic development build, same plugin ID, no Node/network runtime import, bundle data source metadata, basic secret pattern check (not device verification)');
for(let i=0;i<assets.length;i++)console.log(assets[i],before[i]);
