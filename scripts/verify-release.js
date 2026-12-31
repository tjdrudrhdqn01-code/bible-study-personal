// Fail closed: only reviewed source, synthetic tests, docs and release metadata may be tracked.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),cp=require('node:child_process');
const root=path.join(__dirname,'..');
const allowed=['.github/workflows/release.yml','.gitignore','CHANGELOG.md','README.md','build.js','main.js','manifest.json','package.json','scripts/verify-release.js','src/books.js','src/core.js','src/plugin.js','src/repo.js','styles.css','tests/core.test.js','tests/fixture.js','tests/run.js','tests/ui.mock.test.js','versions.json'].sort();
const list=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.name==='.git'?[]:e.isDirectory()?list(path.join(d,e.name)):[path.relative(root,path.join(d,e.name)).split(path.sep).join('/')]);
assert.deepEqual(list(root).sort(),allowed,'Unreviewed file in release directory');
if(fs.existsSync(path.join(root,'.git'))){
 const tracked=cp.execFileSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8'}).split('\0').filter(Boolean).sort();
 assert.deepEqual(tracked,allowed,'Unreviewed or missing tracked file');
}
const m=require('../manifest.json'),p=require('../package.json'),v=require('../versions.json');
assert.equal(m.id,'bible-study-personal');assert.equal(m.isDesktopOnly,false);
assert.match(m.version,/^\d+\.\d+\.\d+$/);assert.match(m.minAppVersion,/^\d+\.\d+\.\d+$/);
assert.equal(p.version,m.version);assert.equal(v[m.version],m.minAppVersion);
const parts=['books','core','repo','plugin'].map(n=>fs.readFileSync(path.join(root,'src',n+'.js'),'utf8'));
const expected='// Bible Study '+m.version+' - generated with node build.js\n'+parts.join('\n');
const js=fs.readFileSync(path.join(root,'main.js'),'utf8');assert.equal(js,expected);
const requires=[...js.matchAll(/\brequire\(["']([^"']+)["']\)/g)].map(x=>x[1]);
assert.deepEqual(requires,['obsidian']);
assert.ok(!/\b(?:fetch|XMLHttpRequest|WebSocket|requestUrl)\s*\(/.test(js),'Unexpected network API');
assert.ok(fs.statSync(path.join(root,'styles.css')).size>0);
cp.execFileSync(process.execPath,['--check',path.join(root,'main.js')]);
console.log('PASS reviewed file allowlist, manifest ID/version, reproducible build, runtime imports, no network calls, CSS present');
