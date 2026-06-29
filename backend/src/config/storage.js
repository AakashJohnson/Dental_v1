import fs from 'fs';
import path from 'path';
import env from './env.js';

// Resolve the absolute storage directory and ensure it exists.
export const STORAGE_ROOT = path.resolve(process.cwd(), env.storageDir);

export function ensureStorage() {
  if (!fs.existsSync(STORAGE_ROOT)) {
    fs.mkdirSync(STORAGE_ROOT, { recursive: true });
  }
  return STORAGE_ROOT;
}

export default ensureStorage;
