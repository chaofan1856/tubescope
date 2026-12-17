// 每周周报入口：npm run digest（采集完成后运行）
import { runDigest } from '../src/lib/digest';
import { db } from '../src/lib/db';

runDigest()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
