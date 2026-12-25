import {
  DEFAULT_MAX_RETRIES,
  DEFAULT_STORAGE_GROUP_TITLE,
  DEFAULT_UPLOAD_CONCURRENCY,
} from './constants';
import type { ApiCredentials, LocalSettings } from './types';

const KEYS = {
  SESSION: 'tgdrive_mtproto_session_v1',
  CREDS: 'tgdrive_mtproto_creds_v1',
  SETTINGS: 'tgdrive_settings_v1',
  TRASH_IDS: 'tgdrive_soft_deleted_ids_v1',
  GROUP_CACHE: 'tgdrive_storage_group_v1',
} as const;

export const DEFAULT_SETTINGS: LocalSettings = {
  language: 'bn',
  theme: 'system',
  concurrency: DEFAULT_UPLOAD_CONCURRENCY,
  viewMode: 'grid',
  storageGroupTitle: DEFAULT_STORAGE_GROUP_TITLE,
  maxRetries: DEFAULT_MAX_RETRIES,
};

function safeGet(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function safeRemove(key: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

export const indexStore = {
  loadSession(): string {
    return safeGet(KEYS.SESSION) ?? '';
  },
  saveSession(session: string): void {
    safeSet(KEYS.SESSION, session);
  },
  clearSession(): void {
    safeRemove(KEYS.SESSION);
    safeRemove(KEYS.GROUP_CACHE);
  },

  loadCredentials(): ApiCredentials | null {
    const raw = safeGet(KEYS.CREDS);
    if (!raw) {
      const envId = Number(import.meta.env.VITE_TG_API_ID ?? '');
      const envHash = String(import.meta.env.VITE_TG_API_HASH ?? '').trim();
      if (Number.isInteger(envId) && envId > 0 && envHash.length >= 16) {
        return { apiId: envId, apiHash: envHash };
      }
      return null;
    }
    try {
      const parsed = JSON.parse(raw) as Partial<ApiCredentials>;
      if (
        typeof parsed.apiId === 'number' &&
        parsed.apiId > 0 &&
        typeof parsed.apiHash === 'string' &&
        parsed.apiHash.length >= 16
      ) {
        return { apiId: parsed.apiId, apiHash: parsed.apiHash };
      }
      return null;
    } catch {
      return null;
    }
  },
  saveCredentials(creds: ApiCredentials): void {
    safeSet(KEYS.CREDS, JSON.stringify(creds));
  },

  loadSettings(): LocalSettings {
    const raw = safeGet(KEYS.SETTINGS);
    if (!raw) return { ...DEFAULT_SETTINGS };
    try {
      const parsed = JSON.parse(raw) as Partial<LocalSettings>;
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        concurrency: Math.min(4, Math.max(1, Number(parsed.concurrency) || DEFAULT_UPLOAD_CONCURRENCY)),
        maxRetries: Math.min(12, Math.max(1, Number(parsed.maxRetries) || DEFAULT_MAX_RETRIES)),
      };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  },
  saveSettings(settings: LocalSettings): void {
    safeSet(KEYS.SETTINGS, JSON.stringify(settings));
  },

  /** Soft-deleted Telegram message IDs tracked in local cache until permanently removed. */
  loadTrashedIds(): number[] {
    const raw = safeGet(KEYS.TRASH_IDS);
    if (!raw) return [];
    try {
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.filter((x) => typeof x === 'number') : [];
    } catch {
      return [];
    }
  },
  saveTrashedIds(ids: number[]): void {
    safeSet(KEYS.TRASH_IDS, JSON.stringify(Array.from(new Set(ids))));
  },
};
