import type { AccountLimits } from './types';

/** Telegram MTProto max single part size = 512 KiB (524,288 bytes). */
export const MTPROTO_PART_SIZE_BYTES = 512 * 1024;

/** Files strictly larger than 10 MiB MUST use upload.saveBigFilePart. */
export const BIG_FILE_THRESHOLD_BYTES = 10 * 1024 * 1024;

/** Telegram MTProto free account limit: 4000 parts × 512 KiB = 2,000 MiB (~2 GB). */
export const MAX_PARTS_FREE = 4000;
export const FREE_MAX_FILE_SIZE_BYTES = MAX_PARTS_FREE * MTPROTO_PART_SIZE_BYTES;

/** Telegram MTProto Premium account limit: 8000 parts × 512 KiB = 4,000 MiB (~4 GB). */
export const MAX_PARTS_PREMIUM = 8000;
export const PREMIUM_MAX_FILE_SIZE_BYTES = MAX_PARTS_PREMIUM * MTPROTO_PART_SIZE_BYTES;

/** Unique marker stored in the private supergroup description ("about") for reliable auto-detection. */
export const STORAGE_GROUP_MARKER = '[TGDrive-Storage-v1]';
export const DEFAULT_STORAGE_GROUP_TITLE = 'TGDrive Cloud Storage';

/** Default starter folders created as Forum Topics on first setup. */
export const DEFAULT_TOPIC_FOLDERS = [
  'Documents',
  'Photos',
  'Videos',
  'Audio',
  'Archives',
] as const;

/** Safe default icon colors accepted by Telegram ForumTopic API. */
export const TOPIC_ICON_COLORS = [
  0x6fb9f0, // Blue
  0xffd67e, // Yellow
  0xcb86db, // Violet
  0x8eee98, // Green
  0xff93b2, // Pink
  0xfb6f5f, // Red
] as const;

export const DEFAULT_UPLOAD_CONCURRENCY = 3;
export const DEFAULT_MAX_RETRIES = 6;

/** Builds exact MTProto upload limits for the signed-in account tier. */
export function getAccountLimits(isPremium: boolean): AccountLimits {
  return {
    isPremium,
    maxFileSizeBytes: isPremium ? PREMIUM_MAX_FILE_SIZE_BYTES : FREE_MAX_FILE_SIZE_BYTES,
    maxParts: isPremium ? MAX_PARTS_PREMIUM : MAX_PARTS_FREE,
    partSizeBytes: MTPROTO_PART_SIZE_BYTES,
    bigFileThresholdBytes: BIG_FILE_THRESHOLD_BYTES,
  };
}
