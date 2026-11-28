import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const suites=['test.mjs','release-test.mjs','support-test.mjs','notification-test.mjs','onboarding-test.mjs','staff-test.mjs','diagnostics-test.mjs','layout-test.mjs','deployment-smoke-test.mjs','deferred-response-test.mjs','workers-network-test.mjs','changelog-test.mjs','auto-changelog-test.mjs'];
for(const name of suites){console.log('\n--- '+name+' ---');const p=spawnSync(process.execPath,[fileURLToPath(new URL(name,import.meta.url))],{stdio:'inherit'});if(p.status!==0){console.error('Regression gate FAILED: '+name);process.exit(1);}}
console.log('\nRegression gate: '+suites.length+'/'+suites.length+' suites passed. Live Discord checks still required.');
