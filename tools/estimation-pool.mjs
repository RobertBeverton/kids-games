// How many different "About how much?" questions each rung has. Run: node tools/estimation-pool.mjs
import { STEPS, poolFor } from '../games/estimation/js/engine.js';

for (const rung of Object.keys(STEPS).map(Number)) {
  const pool = poolFor(rung), onBench = pool.filter((q) => q.exact % STEPS[rung] === 0).length;
  console.log(`rung ${rung}: ${pool.length} questions (${onBench} land on a benchmark)`);
  console.log('   e.g. ' + pool.filter((_, i) => i % Math.ceil(pool.length / 10) === 0).map((q) => q.text).join(' | '));
}
