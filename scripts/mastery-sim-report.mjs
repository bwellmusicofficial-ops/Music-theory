/**
 * Runs the mastery simulation and writes docs/mastery-sim-report.md.
 *
 *   node scripts/mastery-sim-report.mjs
 *
 * The TypeScript is loaded through Vite (already installed for the tests). Work is shared between one child
 * process per CPU. Trials replace text in params.ts or review.ts as they are loaded; neither file is ever written.
 */

import { fork } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const self = fileURLToPath(import.meta.url);
process.chdir(root);

/** A module loader in which params.ts (and, for a rule trial, review.ts) have had `edits` applied. */
function loader(edits = []) {
  return createServer({
    configFile: false,
    root,
    logLevel: 'error',
    resolve: { alias: { '@': `${root}src`, 'server-only': `${root}src/test/server-only-stub.ts` } },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    plugins: [
      {
        name: 'mastery-trial-params',
        enforce: 'pre',
        transform(code, id) {
          const file = ['params.ts', 'review.ts'].find((f) => id.endsWith(`/src/mastery/${f}`));
          if (!file) return null;
          let out = code;
          for (const [from, to, target = 'params.ts'] of edits) {
            if (target !== file) continue;
            if (out.split(from).length !== 2) throw new Error(`${file}: expected exactly one "${from}"`);
            out = out.replace(from, to);
          }
          return out === code ? null : out;
        },
      },
    ],
  });
}

async function worker(index, count) {
  const base = await loader();
  const { allJobs, VARIANTS } = await base.ssrLoadModule('/src/mastery/sim/jobs.ts');
  const mine = allJobs().filter((_, i) => i % count === index);
  const results = [];
  for (const variant of VARIANTS) {
    const jobs = mine.filter((j) => j.variant === variant.id);
    if (jobs.length === 0) continue;
    const server = variant.edits.length === 0 ? base : await loader(variant.edits);
    const { runJob } = await server.ssrLoadModule('/src/mastery/sim/jobs.ts');
    for (const job of jobs) results.push(runJob(job));
    if (server !== base) await server.close();
  }
  await base.close();
  process.send(results, () => process.disconnect());
}

async function main() {
  const started = Date.now();
  const count = Math.min(8, availableParallelism());
  const parts = await Promise.all(
    Array.from(
      { length: count },
      (_, i) =>
        new Promise((resolve, reject) => {
          const child = fork(self, ['--worker', String(i), String(count)], { serialization: 'advanced' });
          let results;
          child.on('message', (m) => (results = m));
          child.on('exit', (code) => (code === 0 && results ? resolve(results) : reject(new Error(`worker ${i} failed (${code})`))));
        }),
    ),
  );
  const server = await loader();
  const { renderReport } = await server.ssrLoadModule('/src/mastery/sim/report.ts');
  const { allJobs } = await server.ssrLoadModule('/src/mastery/sim/jobs.ts');
  // Back into job order, so the report does not depend on how many processes ran it.
  const key = (j) => `${j.group}|${j.variant}|${j.curve}|${j.profile}|${j.seed}`;
  const byKey = new Map(parts.flat().map((r) => [key(r), r]));
  writeFileSync(`${root}docs/mastery-sim-report.md`, renderReport(allJobs().map((j) => byKey.get(key(j)))));
  await server.close();
  console.log(`docs/mastery-sim-report.md written from ${byKey.size} runs in ${Math.round((Date.now() - started) / 1000)} s`);
}

if (process.argv[2] === '--worker') await worker(Number(process.argv[3]), Number(process.argv[4]));
else await main();
