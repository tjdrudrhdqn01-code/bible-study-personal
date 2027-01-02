// CI-only dry-run: never modifies the repository, refs, real vaults, or a release.
// Stage a candidate (not stable metadata) in a fresh temporary directory, preserve
// the exact 1.x baseline, and prove its old tests and the staged candidate build.
const fs=require('node:fs'),p=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process'),{createHash}=require('node:crypto');
const root=p.join(__dirname,'..'),baseline='5886ffcda100191a099c84e2d584167a3833adaa';
const git=(...args)=>execFileSync('git',args,{cwd:root,maxBuffer:16*1024*1024});
const list=ref=>git('ls-tree','-r','--name-only',ref).toString('utf8').trim().split('\n');
const hash=b=>createHash('sha256').update(b).digest('hex');
const oldFiles=list(baseline);
assert.equal(oldFiles.length,19,'Unexpected baseline count');
const trackedBefore=git('status','--porcelain','--untracked-files=no').toString();
const protectedMap=new Map(oldFiles.map(f=>[f,hash(git('show',baseline+':'+f))]));
for(const [f,expected] of protectedMap)assert.equal(hash(fs.readFileSync(p.join(root,f))),expected,'Original changed: '+f);
const tmp=fs.mkdtempSync(p.join(os.tmpdir(),'bs20-promotion-dry-run-'));
const legacy=p.join(tmp,'legacy','1.0.4'),stageDev=p.join(tmp,'development'),assets=['main.js','manifest.json','styles.css'];
const write=(base,f,b)=>{assert(!f.startsWith('/')&&!f.split('/').includes('..'));const dest=p.join(base,f);fs.mkdirSync(p.dirname(dest),{recursive:true});fs.writeFileSync(dest,b);};
const run=(cwd,file)=>execFileSync(process.execPath,[file],{cwd,stdio:'inherit'});
const stagedHashes=()=>Object.fromEntries(assets.map(f=>[f,hash(fs.readFileSync(p.join(tmp,f)))]));
try{
 for(const f of oldFiles)write(legacy,f,git('show',baseline+':'+f));
 for(const [f,expected] of protectedMap)assert.equal(hash(fs.readFileSync(p.join(legacy,f))),expected,'Legacy archive differs: '+f);
 run(legacy,'build.js');run(legacy,'tests/run.js');run(legacy,'scripts/verify-release.js');
 for(const [f,expected] of protectedMap)assert.equal(hash(fs.readFileSync(p.join(legacy,f))),expected,'Legacy regression changed archived file: '+f);
 // Copy only committed public development source, never local generated/private data.
 const devFiles=list('HEAD').filter(f=>f.startsWith('development/'));
 assert(devFiles.length>20);for(const f of devFiles)write(tmp,f,git('show','HEAD:'+f));
 assert(fs.existsSync(p.join(stageDev,'dev-build.js')));
 // A prospective root build wrapper; the stable release workflow is deliberately
 // absent in the sandbox. Exact candidate bytes and candidate description remain.
 write(tmp,'build.js',"const fs=require('node:fs'),p=require('node:path'),{execFileSync}=require('node:child_process');\nconst d=p.join(__dirname,'development');execFileSync(process.execPath,[p.join(d,'dev-build.js')],{stdio:'inherit'});for(const f of ['main.js','manifest.json','styles.css'])fs.copyFileSync(p.join(d,'dev',f),p.join(__dirname,f));\n");
 run(tmp,'build.js');
 const one=stagedHashes(),candidate=Object.fromEntries(assets.map(f=>[f,hash(fs.readFileSync(p.join(root,'development','dev',f)))]));
 assert.deepEqual(one,candidate,'Staged root differs from verified development candidate');
 run(tmp,'build.js');assert.deepEqual(stagedHashes(),one,'Staged build not reproducible');
 const m=JSON.parse(fs.readFileSync(p.join(tmp,'manifest.json'),'utf8')),oldVersions=JSON.parse(fs.readFileSync(p.join(legacy,'versions.json'),'utf8'));
 assert.equal(m.id,'bible-study-personal');assert.equal(m.version,'2.0.0');assert.equal(m.isDesktopOnly,false);assert(m.description.includes('development candidate'));assert(!oldVersions[m.version]);
 write(tmp,'versions.json',JSON.stringify({...oldVersions,[m.version]:m.minAppVersion},null,2)+'\n');
 write(tmp,'package.json',JSON.stringify({name:m.id,version:m.version,private:true,scripts:{build:'node build.js',test:'node legacy/1.0.4/tests/run.js && node development/run-tests.js'}},null,2)+'\n');
 const possibleVersions=JSON.parse(fs.readFileSync(p.join(tmp,'versions.json'),'utf8'));for(const [v,min] of Object.entries(oldVersions))assert.equal(possibleVersions[v],min);
 assert.equal(possibleVersions[m.version],m.minAppVersion);
 // Rehearse the future release workflow as inert text only in the disposable
 // staging directory. Even dispatch must fail without verified evidence.
 const gate=require(p.join(stageDev,'release-gate.js'));
 write(tmp,'.github/workflows/release.yml',gate.workflowTemplate);
 assert(gate.workflowTemplate.includes("github.event_name == 'workflow_dispatch'"));
 assert.throws(()=>gate.assertReleaseEvidence(tmp,m.version),/Development candidate/);
 const stable={...m,description:'Offline Bible study workspace'};
 write(tmp,'manifest.json',JSON.stringify(stable,null,2)+'\n');
 assert.throws(()=>gate.assertReleaseEvidence(tmp,m.version),/Mandatory release evidence missing/);
 // Intentionally incomplete evidence remains blocked; no pass claims written.
 write(tmp,'release-evidence.json',JSON.stringify({schemaVersion:1,version:m.version,minAppVersion:m.minAppVersion,reviewState:'pending'}));
 assert.throws(()=>gate.assertReleaseEvidence(tmp,m.version),/Release review has not completed/);
 fs.rmSync(p.join(tmp,'release-evidence.json'));
 write(tmp,'manifest.json',fs.readFileSync(p.join(root,'development','dev','manifest.json')));
 assert.deepEqual(stagedHashes(),one);
 console.log('PASS inert workflow rehearsal: unverified candidate, absent evidence and pending review cannot publish.');
 execFileSync(process.execPath,['--check',p.join(tmp,'main.js')]);
 console.log('PASS promotion dry-run: archived and re-tested all 19 exact legacy files; staged identical candidate assets; reproducible root build; backward version map and ID preserved');
 console.log('Dry-run candidate hashes:',JSON.stringify(one));
 console.log('NOT a stable release: minAppVersion, device/sync/BRAT gates and final release workflow remain unapproved/unverified; no publication performed.');
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
for(const [f,expected] of protectedMap)assert.equal(hash(fs.readFileSync(p.join(root,f))),expected,'Original changed after dry-run: '+f);
assert.equal(git('status','--porcelain','--untracked-files=no').toString(),trackedBefore,'Tracked repository changed');
