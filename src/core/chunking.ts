import {
  BIG_FILE_THRESHOLD_BYTES,
  MTPROTO_PART_SIZE_BYTES,
  getAccountLimits,
} from './constants';
import { type FileCategory, TgDriveError } from './types';

export interface PartPlan {
  sizeBytes: number;
  partSizeBytes: number;
  totalParts: number;
  isBigFile: boolean;
}

export interface ChunkRange {
  partIndex: number;
  start: number;
  end: number; // exclusive
  length: number;
}

/** Validates file size against Telegram MTProto account limit (2 GB free / 4 GB Premium). */
export function validateFileSize(sizeBytes: number, isPremium: boolean): void {
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    throw new TgDriveError('validation_error', 'File must not be empty.');
  }
  const limits = getAccountLimits(isPremium);
  if (sizeBytes > limits.maxFileSizeBytes) {
    const tier = isPremium ? 'Premium (4 GB)' : 'Free (2 GB)';
    throw new TgDriveError(
      'file_size_exceeded',
      `File size ${formatBytes(sizeBytes)} exceeds Telegram ${tier} limit of ${formatBytes(limits.maxFileSizeBytes)}.`
    );
  }
}

/** Computes exact MTProto multi-part upload plan adhering to Telegram's 512 KiB part size rule. */
export function calculatePartPlan(sizeBytes: number, isPremium: boolean): PartPlan {
  validateFileSize(sizeBytes, isPremium);
  const limits = getAccountLimits(isPremium);
  const partSizeBytes = MTPROTO_PART_SIZE_BYTES;
  const totalParts = Math.ceil(sizeBytes / partSizeBytes);

  if (totalParts > limits.maxParts) {
    throw new TgDriveError(
      'file_size_exceeded',
      `File requires ${totalParts} parts, exceeding Telegram limit of ${limits.maxParts} parts.`
    );
  }

  return {
    sizeBytes,
    partSizeBytes,
    totalParts,
    isBigFile: sizeBytes > BIG_FILE_THRESHOLD_BYTES,
  };
}

/** Generates ordered byte ranges for multi-part chunked upload. */
export function computeChunkRanges(plan: PartPlan): ChunkRange[] {
  const ranges: ChunkRange[] = [];
  for (let i = 0; i < plan.totalParts; i += 1) {
    const start = i * plan.partSizeBytes;
    const end = Math.min(plan.sizeBytes, start + plan.partSizeBytes);
    ranges.push({
      partIndex: i,
      start,
      end,
      length: end - start,
    });
  }
  return ranges;
}

/** Detects drive file category from MIME type or filename extension. */
export function classifyFile(mimeType: string, fileName: string): Exclude<FileCategory, 'all'> {
  const mime = mimeType.toLowerCase();
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';

  if (mime.startsWith('image/') || /^(png|jpe?g|gif|webp|svg|bmp|heic|avif)$/.test(ext)) {
    return 'image';
  }
  if (mime.startsWith('video/') || /^(mp4|mkv|webm|mov|avi|flv|m4v)$/.test(ext)) {
    return 'video';
  }
  if (mime.startsWith('audio/') || /^(mp3|wav|ogg|m4a|aac|flac|opus)$/.test(ext)) {
    return 'audio';
  }
  if (
    mime.includes('zip') ||
    mime.includes('rar') ||
    mime.includes('7z') ||
    mime.includes('tar') ||
    mime.includes('gzip') ||
    /^(zip|rar|7z|tar|gz|bz2|xz)$/.test(ext)
  ) {
    return 'archive';
  }
  if (
    mime.startsWith('text/') ||
    mime.includes('pdf') ||
    mime.includes('word') ||
    mime.includes('sheet') ||
    mime.includes('presentation') ||
    mime.includes('json') ||
    /^(pdf|docx?|xlsx?|pptx?|txt|md|csv|json|xml|rtf|odt)$/.test(ext)
  ) {
    return 'document';
  }
  return 'other';
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const exp = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / 1024 ** exp;
  return `${value >= 100 || exp === 0 ? value.toFixed(0) : value.toFixed(2)} ${units[exp]}`;
}

export function formatSpeed(bytesPerSec: number): string {
  if (!Number.isFinite(bytesPerSec) || bytesPerSec <= 0) return '0 B/s';
  return `${formatBytes(bytesPerSec)}/s`;
}
