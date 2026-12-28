import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { ApiError } from '../utils/ApiError.js';

export const UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads');
export const DONATION_UPLOAD_DIR = path.join(UPLOAD_ROOT, 'donations');

// Ensure upload directory exists
fs.mkdirSync(DONATION_UPLOAD_DIR, { recursive: true });

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const EXTENSION_BY_MIME = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(DONATION_UPLOAD_DIR, { recursive: true });
    cb(null, DONATION_UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = EXTENSION_BY_MIME[file.mimetype] || '.jpg';
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

function fileFilter(_req, file, cb) {
  if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
    return cb(
      ApiError.badRequest('Only JPEG, PNG, and WebP images are allowed for donation uploads.')
    );
  }
  return cb(null, true);
}

export const uploadDonationImage = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
    files: 1,
  },
}).single('image');

export function handleDonationImageUpload(req, res, next) {
  uploadDonationImage(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(ApiError.badRequest('Image file must be 5 MB or smaller.'));
      }
      return next(ApiError.badRequest(`Image upload error: ${err.message}`));
    }
    return next(err);
  });
}

// Verification document upload (PDF, JPEG, PNG, WebP up to 10 MB)
export const VERIFICATION_UPLOAD_DIR = path.join(UPLOAD_ROOT, 'verifications');
fs.mkdirSync(VERIFICATION_UPLOAD_DIR, { recursive: true });

const ALLOWED_DOC_MIMES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);
const DOC_EXT_BY_MIME = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const docStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(VERIFICATION_UPLOAD_DIR, { recursive: true });
    cb(null, VERIFICATION_UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = DOC_EXT_BY_MIME[file.mimetype] || '.pdf';
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const uploadVerificationDoc = multer({
  storage: docStorage,
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_DOC_MIMES.has(file.mimetype)) {
      return cb(
        ApiError.badRequest('Only PDF, JPEG, PNG, and WebP verification documents are allowed.')
      );
    }
    return cb(null, true);
  },
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB
    files: 1,
  },
}).single('document');

export function handleVerificationDocUpload(req, res, next) {
  uploadVerificationDoc(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(ApiError.badRequest('Document must be 10 MB or smaller.'));
      }
      return next(ApiError.badRequest(`Document upload error: ${err.message}`));
    }
    return next(err);
  });
}
