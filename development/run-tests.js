// Test runner for development branch; no real-device claims.
const {execFileSync}=require('node:child_process');
for(const p of ['modules/model.test.js','modules/editor-ui.test.js','modules/indexer.test.js','modules/explore-ui.test.js','modules/wiki-ops.test.js','tests/scripture.test.js','tests/catalog-validation.test.js','tests/repository.test.js','tests/session.test.js','dev-build.js','verify-development.js','tests/app.test.js','tests/advanced-app.test.js','tests/feature-app.test.js','tests/index-benchmark.js'])execFileSync(process.execPath,[p],{cwd:__dirname,stdio:'inherit'});
