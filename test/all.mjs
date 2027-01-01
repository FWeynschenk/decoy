// Runs every test that needs no screen, a few at a time.
import { spawn } from 'node:child_process'; import { cpus } from 'node:os';
const jobs = ['via', 'cafe1', 'bench1', 'kitchen1', 'felt1', 'cafe2', 'piano1', 'bench2', 'kitchen2', 'felt2', 'piano2', 'desk'], list = [['test/job.test.ts'], ['test/week.test.ts', 'rules'], ['test/few.test.ts'], ...jobs.map(j => ['test/week.test.ts', j])]; let bad = 0;
const next = async () => { for (let a; a = list.shift();) await new Promise(done => { let out = ''; const p = spawn(process.execPath, ['--experimental-strip-types', '--no-warnings', ...a]); p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d); p.on('close', c => { if (c) bad++; console.log(`${c ? 'FAIL' : 'ok  '} ${a.join(' ')}\n${out.trim().split('\n').map(l => '     ' + l).join('\n')}`); done(); }); }); };
await Promise.all(Array.from({ length: Math.min(4, cpus().length) }, next)); console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0);
