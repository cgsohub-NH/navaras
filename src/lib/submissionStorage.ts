import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { resolveFileCategoryFromMime, type AllowedFileCategory } from './taskScheduling.ts';

const UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads', 'task-submissions');

const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.txt',
  '.zip',
]);

const MIME_TO_SAFE_EXT: Record<string, string> = {
  'application/pdf': '.pdf',
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'application/vnd.ms-powerpoint': '.ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': '.pptx',
  'text/plain': '.txt',
  'application/zip': '.zip',
  'application/x-zip-compressed': '.zip',
};

const HARD_MAX_BYTES = 4 * 1024 * 1024; // 4 MB absolute server cap

function ensureUploadRoot() {
  if (!fs.existsSync(UPLOAD_ROOT)) {
    fs.mkdirSync(UPLOAD_ROOT, { recursive: true });
  }
}

export function sanitizeDisplayFileName(raw: string): string {
  const base = path.basename(String(raw || 'submission')).replace(/[^a-zA-Z0-9._ -]/g, '_').trim();
  return (base || 'submission').slice(0, 120);
}

export interface SaveSubmissionFileResult {
  ok: boolean;
  error?: string;
  fileName?: string;
  mimeType?: string;
  sizeBytes?: number;
  storageKey?: string;
}

/**
 * Validates and persists a base64 data URL submission upload to protected server storage.
 * Never allows path traversal, disallowed extensions/MIME types, or oversized files.
 */
export function saveProtectedSubmissionFile(input: {
  rawDataUrl: string;
  declaredName: string;
  declaredMime: string;
  allowedCategories: string[];
  maxFileSizeKb: number;
}): SaveSubmissionFileResult {
  if (!input.rawDataUrl) {
    return { ok: true };
  }

  const match = /^data:([a-zA-Z0-9.+/-]+);base64,([A-Za-z0-9+/=]+)$/.exec(input.rawDataUrl.trim());
  if (!match) {
    return { ok: false, error: 'Invalid file upload format. Please re-select the file.' };
  }

  const actualMime = match[1].toLowerCase();
  const base64Payload = match[2];

  const safeName = sanitizeDisplayFileName(input.declaredName);
  const category = resolveFileCategoryFromMime(actualMime, safeName);
  if (!category) {
    return { ok: false, error: 'Unsupported file type. Allowed formats: PDF, PNG/JPG/WebP, DOC/DOCX/PPT/TXT, ZIP.' };
  }

  const allowedSet = new Set(
    (input.allowedCategories.length > 0 ? input.allowedCategories : ['pdf', 'image', 'doc', 'zip']) as AllowedFileCategory[]
  );
  if (!allowedSet.has(category)) {
    return {
      ok: false,
      error: `This task does not accept "${category.toUpperCase()}" files. Allowed: ${Array.from(allowedSet).join(', ').toUpperCase()}.`,
    };
  }

  // Enforce declared vs actual MIME sanity when both are present
  if (input.declaredMime && input.declaredMime.toLowerCase() !== actualMime) {
    const decCat = resolveFileCategoryFromMime(input.declaredMime, safeName);
    if (decCat !== category) {
      return { ok: false, error: 'File MIME type mismatch detected.' };
    }
  }

  const buffer = Buffer.from(base64Payload, 'base64');
  const maxBytes = Math.min(HARD_MAX_BYTES, Math.max(64 * 1024, Math.round((input.maxFileSizeKb || 2048) * 1024)));
  if (buffer.length === 0) {
    return { ok: false, error: 'Uploaded file is empty.' };
  }
  if (buffer.length > maxBytes) {
    const maxKb = Math.round(maxBytes / 1024);
    return { ok: false, error: `File exceeds the ${maxKb >= 1024 ? `${(maxKb / 1024).toFixed(1)} MB` : `${maxKb} KB`} limit for this task.` };
  }

  // Verify extension matches allowlist (fall back to MIME-derived extension)
  const rawExt = path.extname(safeName).toLowerCase();
  const safeExt = ALLOWED_EXTENSIONS.has(rawExt) ? rawExt : MIME_TO_SAFE_EXT[actualMime] || '.bin';
  if (!ALLOWED_EXTENSIONS.has(safeExt)) {
    return { ok: false, error: 'File extension is not permitted.' };
  }

  ensureUploadRoot();
  const storageKey = `${crypto.randomUUID()}${safeExt}`;
  const resolvedPath = path.resolve(UPLOAD_ROOT, storageKey);
  if (!resolvedPath.startsWith(UPLOAD_ROOT + path.sep)) {
    return { ok: false, error: 'Invalid upload destination.' };
  }

  fs.writeFileSync(resolvedPath, buffer);
  return {
    ok: true,
    fileName: safeName,
    mimeType: actualMime,
    sizeBytes: buffer.length,
    storageKey,
  };
}

/**
 * Safely resolves a stored file key inside UPLOAD_ROOT using strict boundary verification.
 */
export function resolveProtectedSubmissionPath(storageKey: string): string | null {
  if (!storageKey || typeof storageKey !== 'string') return null;
  const cleaned = path.basename(storageKey);
  if (cleaned !== storageKey || !/^[a-zA-Z0-9-]+\.[a-zA-Z0-9]+$/.test(cleaned)) {
    return null;
  }
  const resolved = path.resolve(UPLOAD_ROOT, cleaned);
  if (!resolved.startsWith(UPLOAD_ROOT + path.sep)) return null;
  return fs.existsSync(resolved) ? resolved : null;
}
