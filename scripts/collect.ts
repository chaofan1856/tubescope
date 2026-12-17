// 每周采集入口：npm run collect（GitHub Actions 每周一调用）
import { runCollect } from '../src/lib/collector';
import { db } from '../src/lib/db';

runCollect({ trigger: process.env.GITHUB_EVENT_NAME === 'workflow_dispatch' ? 'manual' : 'schedule' })
  .then((r) => {
    console.log(JSON.stringify(r));
  })
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
