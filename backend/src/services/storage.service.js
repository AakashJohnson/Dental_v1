import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { STORAGE_ROOT, ensureStorage } from '../config/storage.js';
import env from '../config/env.js';

ensureStorage();

const EXT_BY_MIME = {
  'application/pdf': '.pdf',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

export function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

// Persist a buffer under a subfolder; returns storage metadata.
export function saveBuffer(buffer, { folder = 'misc', mimeType, originalName } = {}) {
  const dir = path.join(STORAGE_ROOT, folder);
  fs.mkdirSync(dir, { recursive: true });

  const hash = sha256(buffer);
  const ext = EXT_BY_MIME[mimeType] || path.extname(originalName || '') || '';
  const filename = `${Date.now()}-${hash.slice(0, 12)}${ext}`;
  const storageKey = path.posix.join(folder, filename);
  fs.writeFileSync(path.join(dir, filename), buffer);

  return {
    storageKey,
    fileUrl: `${env.publicBaseUrl}/files/${storageKey}`,
    sha256: hash,
    sizeBytes: buffer.length,
    mimeType,
  };
}

// Decode a data: URL (base64 snapshot from the frontend) into a buffer.
export function dataUrlToBuffer(dataUrl) {
  const match = /^data:(.+);base64,(.*)$/.exec(dataUrl || '');
  if (!match) return null;
  return { mimeType: match[1], buffer: Buffer.from(match[2], 'base64') };
}

export { STORAGE_ROOT };
