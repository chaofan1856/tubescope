// 后台填写的 Resend API Key、Webhook 密钥等敏感配置，用 AES-256-GCM 加密后存库
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';

// 优先使用独立的 ENCRYPTION_KEY；未配置时沿用 SESSION_SECRET（与旧版本兼容）
function key() {
  const k = process.env.ENCRYPTION_KEY || process.env.SESSION_SECRET;
  if (!k && process.env.NODE_ENV === 'production') throw new Error('ENCRYPTION_KEY or SESSION_SECRET is required');
  return createHash('sha256').update(k || 'dev-only-change-me-to-a-long-random-string').digest();
}

export function encrypt(text: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key(), iv);
  const data = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), data].map((b) => b.toString('base64')).join('.');
}

export function decrypt(payload?: string | null): string | null {
  if (!payload) return null;
  try {
    const [iv, tag, data] = payload.split('.').map((s) => Buffer.from(s, 'base64'));
    const d = createDecipheriv('aes-256-gcm', key(), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(data), d.final()]).toString('utf8');
  } catch {
    return null;
  }
}

export function mask(secret?: string | null): string {
  if (!secret) return '';
  if (secret.length <= 8) return '••••';
  return `${secret.slice(0, 3)}••••••••${secret.slice(-4)}`;
}
