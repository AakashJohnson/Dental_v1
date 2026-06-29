import multer from 'multer';
import { badRequest } from '../utils/ApiError.js';

// Memory storage — we hash + persist via storage.service so we control
// filenames, dedupe and SHA-256 hashing in one place.
const storage = multer.memoryStorage();

const DOC_MIME = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/jpeg',
  'image/png',
]);

const IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);

function makeFilter(allowed) {
  return (req, file, cb) => {
    if (allowed.has(file.mimetype)) return cb(null, true);
    cb(badRequest(`Unsupported file type: ${file.mimetype}`));
  };
}

// Documents (PDF/DOC/DOCX/JPG/PNG) up to 15MB
export const uploadDocument = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: makeFilter(DOC_MIME),
}).single('file');

// Bulk document upload — up to 50 files in one request (field "files").
export const uploadDocuments = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024, files: 50 },
  fileFilter: makeFilter(DOC_MIME),
}).array('files', 50);

// Inspection evidence snapshots (images) up to 10MB
export const uploadEvidence = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: makeFilter(IMAGE_MIME),
}).single('file');

const VIDEO_MIME = new Set(['video/webm', 'video/mp4', 'video/quicktime', 'video/x-matroska']);

// Self-walkthrough recordings up to 200MB
export const uploadVideo = multer({
  storage,
  limits: { fileSize: 200 * 1024 * 1024 },
  fileFilter: makeFilter(VIDEO_MIME),
}).single('file');
