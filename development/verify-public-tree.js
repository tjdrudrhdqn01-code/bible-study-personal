// CI-only exact public allowlist. No private vault or settings are read.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const root=path.join(__dirname,'..');
const run=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
const allowed=[
  ".github/workflows/release.yml",
  ".github/workflows/v2-android-emulator.yml",
  ".github/workflows/v2-brat-smoke.yml",
  ".github/workflows/v2-development.yml",
  ".github/workflows/v2-real-desktop.yml",
  ".gitignore",
  "CHANGELOG.md",
  "README.md",
  "build.js",
  "development/DEVELOPMENT.md",
  "development/base-crossrefs-openbible-rows.json",
  "development/base-data-draft.json",
  "development/create-test-vault.js",
  "development/data-pack.js",
  "development/dev-build.js",
  "development/modules/application.js",
  "development/modules/books.js",
  "development/modules/editor-ui.js",
  "development/modules/editor-ui.test.js",
  "development/modules/explore-ui.js",
  "development/modules/explore-ui.test.js",
  "development/modules/hash.js",
  "development/modules/indexer.js",
  "development/modules/indexer.test.js",
  "development/modules/model.js",
  "development/modules/model.test.js",
  "development/modules/repository.js",
  "development/modules/scripture.js",
  "development/modules/session.js",
  "development/modules/transfer.js",
  "development/modules/wiki-ops.js",
  "development/modules/wiki-ops.test.js",
  "development/public-docs/DATA-PROVENANCE.md",
  "development/public-docs/INSTALL-MOBILE.md",
  "development/public-docs/QA-MATRIX.md",
  "development/public-docs/SCHEMA.md",
  "development/public-docs/TESTING.md",
  "development/rehearse-promotion.js",
  "development/release-gate.js",
  "development/run-tests.js",
  "development/styles.css",
  "development/tests/advanced-app.test.js",
  "development/tests/android-emulator-smoke.py",
  "development/tests/app.test.js",
  "development/tests/catalog-validation.test.js",
  "development/tests/feature-app.test.js",
  "development/tests/index-benchmark.js",
  "development/tests/real-desktop-smoke.js",
  "development/tests/repository.test.js",
  "development/tests/scripture.test.js",
  "development/tests/session.test.js",
  "development/verify-development.js",
  "development/verify-public-tree.js",
  "main.js",
  "manifest.json",
  "package.json",
  "scripts/verify-release.js",
  "src/books.js",
  "src/core.js",
  "src/plugin.js",
  "src/repo.js",
  "styles.css",
  "tests/core.test.js",
  "tests/fixture.js",
  "tests/run.js",
  "tests/ui.mock.test.js",
  "versions.json"
];
const actual=run('ls-tree','-r','--name-only','HEAD').split('\n').sort();
assert.deepEqual(actual,allowed,'Public tree differs from the audited file allowlist');
const baseline='5886ffcda100191a099c84e2d584167a3833adaa';
const changes=run('diff','--name-status',baseline,'HEAD').split('\n').filter(Boolean);
for(const line of changes){const [status,p]=line.split('\t');assert(status==='A'&&(p.startsWith('development/')||['.github/workflows/v2-android-emulator.yml','.github/workflows/v2-brat-smoke.yml','.github/workflows/v2-development.yml','.github/workflows/v2-real-desktop.yml'].includes(p)),'Existing baseline source changed: '+p);}
const patterns=[/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,/gh[pousr]_[A-Za-z0-9]{20,}/,/github_pat_[A-Za-z0-9_]{25,}/,/AKIA[A-Z0-9]{16}/];
for(const p of actual.filter(p=>p.startsWith('development/')||p.startsWith('.github/workflows/v2-'))){
 const content=fs.readFileSync(path.join(root,p),'utf8');
 for(const pattern of patterns)assert(!pattern.test(content),'Potential secret in public file: '+p);
}
if(process.argv[2]==='candidate'){
 const dir=path.join(root,'candidate'),walk=(d,prefix='')=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name),prefix+e.name+'/'):e.isFile()?[prefix+e.name]:['UNSUPPORTED:'+prefix+e.name]);
 const files=['DATA-PROVENANCE.md','INSTALL-MOBILE.md','QA-MATRIX.md','READ-ME-FIRST.txt','SCHEMA.md','SHA256SUMS.txt','TESTING.md','bible-study-personal/main.js','bible-study-personal/manifest.json','bible-study-personal/styles.css'].sort();assert.deepEqual(walk(dir).sort(),files);
 for(const p of files){const content=fs.readFileSync(path.join(dir,p),'utf8');for(const pattern of patterns)assert(!pattern.test(content),'Potential secret in packaged file: '+p);}
 const manifest=JSON.parse(fs.readFileSync(path.join(dir,'bible-study-personal','manifest.json'),'utf8'));assert.equal(manifest.id,'bible-study-personal');assert.equal(manifest.version,'2.0.0');assert.equal(manifest.isDesktopOnly,false);
}
console.log('PASS exact public allowlist, unchanged original baseline, basic secret patterns'+(process.argv[2]==='candidate'?', exact candidate contents, ID and version':'')+'; does not replace manual rights/privacy audit');
