// 手动采集一次：npm run collect。每天的定时采集由 scripts/worker.ts 负责
import { runCollect } from '../src/lib/collector';
import { db } from '../src/lib/db';

runCollect({ trigger: 'manual' })
  .then((r) => {
    console.log(JSON.stringify(r));
  })
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
