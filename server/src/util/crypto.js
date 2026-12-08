/* Текст резюме хранится зашифрованным (AES-256-GCM), ключ RESUME_KEY только в окружении сервера.
   Файл резюме не храним вовсе: приложение само достаёт текст из PDF/.docx, как сейчас. */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

const keyOf = secret => createHash('sha256').update(String(secret)).digest();

export function seal(text, secret) {
  if (!secret) return 'plain:' + text; /* только для разработки: в проде config требует ключ */
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', keyOf(secret), iv);
  const enc = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return 'v1:' + Buffer.concat([iv, c.getAuthTag(), enc]).toString('base64');
}

export function open(blob, secret) {
  if (!blob) return '';
  if (blob.startsWith('plain:')) return blob.slice(6);
  if (!blob.startsWith('v1:')) throw new Error('Неизвестный формат резюме');
  const raw = Buffer.from(blob.slice(3), 'base64');
  const d = createDecipheriv('aes-256-gcm', keyOf(secret), raw.subarray(0, 12));
  d.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8');
}

/* Контакты и имя из резюме вырезаем до сохранения: ни база, ни нейросеть их не видят */
export function stripContacts(text) {
  return String(text || '')
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[почта]')
    .replace(/(?:\+|\b)\d[\d\s().-]{8,}\d/g, '[телефон]')
    .replace(/\b(?:https?:\/\/)?(?:www\.)?(?:t\.me|telegram\.me|wa\.me|vk\.com|linkedin\.com\/in|instagram\.com|facebook\.com)\/[\w./-]+/gi, '[ссылка]')
    .replace(/(^|\s)@[A-Za-z0-9_]{4,}/g, '$1[ник]')
    .replace(/\b(?:telegram|телеграм|whatsapp|ватсап|skype|скайп)\s*[:\-]?\s*\S+/gi, '[мессенджер]');
}
