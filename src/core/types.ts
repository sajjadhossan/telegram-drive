export type AppLanguage = 'bn' | 'en';

export type AppErrorCode =
  | 'auth_invalid_credentials'
  | 'auth_invalid_code'
  | 'auth_2fa_required'
  | 'auth_phone_invalid'
  | 'flood_wait'
  | 'group_create_failed'
  | 'group_not_found'
  | 'topic_create_failed'
  | 'file_size_exceeded'
  | 'upload_failed'
  | 'download_failed'
  | 'network_offline'
  | 'permission_denied'
  | 'validation_error'
  | 'cancelled';

export class TgDriveError extends Error {
  public readonly code: AppErrorCode;
  public readonly retryAfterSeconds?: number;
  public readonly details?: unknown;

  constructor(
    code: AppErrorCode,
    message: string,
    options?: { retryAfterSeconds?: number; details?: unknown }
  ) {
    super(message);
    this.name = 'TgDriveError';
    this.code = code;
    this.retryAfterSeconds = options?.retryAfterSeconds;
    this.details = options?.details;
  }
}

export interface ApiCredentials {
  apiId: number;
  apiHash: string;
}

export interface AuthUser {
  id: string;
  firstName: string;
  lastName?: string;
  username?: string;
  phone?: string;
  isPremium: boolean;
}

export interface AccountLimits {
  isPremium: boolean;
  maxFileSizeBytes: number;
  maxParts: number;
  partSizeBytes: number;
  bigFileThresholdBytes: number;
}

export interface StorageGroupInfo {
  id: string;
  accessHash?: string;
  title: string;
  about: string;
  isForum: boolean;
  isPrivate: boolean;
  createdAt: string;
  marker: string;
  wasAutoCreated?: boolean;
}

export interface DriveFolder {
  id: number; // Telegram Forum Topic ID (1 = General topic)
  title: string;
  iconColor?: number;
  totalFiles: number;
  isGeneral: boolean;
  createdAt: string;
  updatedAt: string;
}

export type FileCategory = 'all' | 'image' | 'video' | 'audio' | 'document' | 'archive' | 'other';

export interface DriveFile {
  id: number; // Telegram Message ID inside storage group
  folderId: number; // Forum Topic ID
  name: string;
  mimeType: string;
  category: Exclude<FileCategory, 'all'>;
  sizeBytes: number;
  uploadedAt: string;
  isDeleted: boolean;
  deletedAt?: string;
  partCount: number;
  isBigFile: boolean;
  caption?: string;
  messageRef: unknown; // GramJS Message reference for download (runtime only)
}

export type TransferStatus =
  | 'queued'
  | 'running'
  | 'paused'
  | 'flood_wait'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface TransferTask {
  id: string;
  type: 'upload' | 'download';
  fileName: string;
  folderId: number;
  folderTitle: string;
  totalBytes: number;
  transferredBytes: number;
  speedBytesPerSec: number;
  currentPart: number;
  totalParts: number;
  status: TransferStatus;
  floodWaitSeconds?: number;
  errorCode?: AppErrorCode;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LocalSettings {
  language: AppLanguage;
  theme: 'light' | 'dark' | 'system';
  concurrency: number; // Parallel part uploads (1-4)
  viewMode: 'grid' | 'list';
  storageGroupId?: string;
  storageGroupTitle: string;
  maxRetries: number;
}
