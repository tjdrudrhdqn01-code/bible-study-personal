// Release gate prototype; the development branch has NO active 2.0 publication workflow.
// Evidence must be recorded only after actual verification, never pre-filled by tests.
const fs=require('node:fs'),p=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const assets=['main.js','manifest.json','styles.css'];
const required=[
 'requirements-complete','automated-regressions','public-tree-and-rights','source-and-reset-safety',
 'galaxy-physical','ipad-physical','windows-physical','korean-ime-all-platforms',
 'device-nfr','dropbox-roundtrip-and-conflicts','actual-2.0-brat-isolated','minimum-version',
 'rollback-and-portable-markdown','final-candidate-bytes'
];
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const shaPattern=/^[a-f0-9]{64}$/;
function assertReleaseEvidence(root,expectedVersion){
 const m=JSON.parse(fs.readFileSync(p.join(root,'manifest.json'),'utf8'));
 const pkg=JSON.parse(fs.readFileSync(p.join(root,'package.json'),'utf8'));
 const versions=JSON.parse(fs.readFileSync(p.join(root,'versions.json'),'utf8'));
 assert.equal(m.id,'bible-study-personal');assert.equal(m.isDesktopOnly,false);
 assert.match(m.version,/^\d+\.\d+\.\d+$/);assert.match(m.minAppVersion,/^\d+\.\d+\.\d+$/);
 assert.equal(pkg.version,m.version);assert.equal(versions[m.version],m.minAppVersion);
 assert.equal(m.version,expectedVersion,'Release version must be explicitly selected');
 assert(!/development candidate|test.only/i.test(m.description||''),'Development candidate must not be released');
 const file=p.join(root,'release-evidence.json');assert(fs.existsSync(file),'Mandatory release evidence missing');
 const e=JSON.parse(fs.readFileSync(file,'utf8'));
 assert.equal(e.schemaVersion,1);assert.equal(e.version,m.version);assert.equal(e.minAppVersion,m.minAppVersion);
 assert.equal(e.reviewState,'verified-for-stable-publication','Release review has not completed');
 assert.match(e.testedSourceCommit,/^[a-f0-9]{40}$/);
 assert.deepEqual(Object.keys(e.assetHashes||{}).sort(),assets.slice().sort());
 for(const f of assets){assert.match(e.assetHashes[f],shaPattern);assert.equal(sha(fs.readFileSync(p.join(root,f))),e.assetHashes[f],'Release asset differs from verified bytes: '+f);}
 assert(Array.isArray(e.checks));assert.deepEqual(e.checks.map(c=>c.id).sort(),required.slice().sort(),'Missing, duplicate or extra required check');
 for(const c of e.checks){assert.equal(c.status,'pass','Release blocked: '+c.id);assert(typeof c.reference==='string'&&c.reference.trim().length>=8&&c.reference.length<=500,'Missing sanitized evidence reference: '+c.id);assert(typeof c.scope==='string'&&c.scope.trim().length>=8&&c.scope.length<=500,'Missing verification scope: '+c.id);assert(!/\/\.obsidian\/|data\.json|token=|Authorization:/i.test(c.reference),'Evidence must not contain private settings or credentials');}
 return {version:m.version,hashes:e.assetHashes};
}
const workflowTemplate=`# INERT TEMPLATE from development/release-gate.js; activate only after all release gates.
name: Bible Study verified stable release
on:
  push:
    branches: [main]
  workflow_dispatch:
    inputs:
      release_version:
        description: Exact verified stable version; no automatic publication on push
        required: true
        type: string
permissions:
  contents: read
jobs:
  validate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          persist-credentials: false
      - uses: actions/setup-node@v4
        with:
          node-version: '22'
      - run: node build.js
      - run: npm test
      - run: node build.js
      - run: git diff --exit-code -- main.js manifest.json styles.css
      - name: Verify stable-publication evidence (dispatch only)
        if: github.event_name == 'workflow_dispatch'
        env:
          RELEASE_VERSION: \${{ inputs.release_version }}
        run: node development/release-gate.js "$RELEASE_VERSION"
  release:
    if: github.ref == 'refs/heads/main' && github.event_name == 'workflow_dispatch'
    needs: validate
    runs-on: ubuntu-latest
    permissions:
      contents: write
    concurrency:
      group: bible-study-release
      cancel-in-progress: false
    steps:
      - uses: actions/checkout@v4
        with:
          persist-credentials: false
      - uses: actions/setup-node@v4
        with:
          node-version: '22'
      - run: node build.js
      - name: Verify and publish exact reviewed bytes; never overwrite release
        env:
          GH_TOKEN: \${{ github.token }}
          RELEASE_VERSION: \${{ inputs.release_version }}
        shell: bash
        run: |
          set -euo pipefail
          node development/release-gate.js "$RELEASE_VERSION"
          git diff --exit-code -- main.js manifest.json styles.css
          if ! gh release view "$RELEASE_VERSION" >/dev/null 2>&1; then
            gh release create "$RELEASE_VERSION" main.js manifest.json styles.css --target "$GITHUB_SHA" --title "Bible Study $RELEASE_VERSION" --notes "See CHANGELOG.md and validation report." --latest
          fi
          dir=$(mktemp -d)
          gh release download "$RELEASE_VERSION" --dir "$dir" --pattern main.js --pattern manifest.json --pattern styles.css
          for f in main.js manifest.json styles.css; do cmp "$f" "$dir/$f"; done
          gh release view "$RELEASE_VERSION" --json url,tagName,isDraft,isPrerelease,assets
`;
if(require.main===module){const result=assertReleaseEvidence(p.join(__dirname,'..'),process.argv[2]);console.log('Verified release evidence and exact assets',JSON.stringify(result));}
module.exports={required,assertReleaseEvidence,workflowTemplate};
