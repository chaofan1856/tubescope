import { db } from './db';
import { plain } from './format';

// Json 字段不能直接写 null，空值一律不写
const json = (v: unknown) => (v === undefined || v === null ? undefined : (plain(v) as any));

export async function audit(userId: string | null, action: string, entity: string, entityId: string | null, before?: unknown, after?: unknown) {
  await db.auditLog.create({ data: { userId, action, entity, entityId, before: json(before), after: json(after) } });
}
