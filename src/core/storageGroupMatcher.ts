import { STORAGE_GROUP_MARKER } from './constants';

export interface CandidateChannel {
  id: string;
  title: string;
  about?: string;
  username?: string;
  isMegagroup: boolean;
  isForum: boolean;
  isCreatorOrAdmin: boolean;
  isSelf?: boolean;
}

/**
 * Pure matcher to locate the dedicated TGDrive private supergroup.
 * Explicitly NEVER matches Saved Messages (`isSelf`) or public channels (`username` set).
 */
export function findExistingStorageGroup(
  candidates: CandidateChannel[],
  options?: { savedGroupId?: string; marker?: string }
): CandidateChannel | null {
  const marker = options?.marker ?? STORAGE_GROUP_MARKER;
  const savedGroupId = options?.savedGroupId?.trim();

  // First priority: exact match on previously saved group ID (must still be a private megagroup)
  if (savedGroupId) {
    const byId = candidates.find(
      (c) => c.id === savedGroupId && !c.isSelf && c.isMegagroup && !c.username
    );
    if (byId) return byId;
  }

  // Second priority: private supergroup whose description carries the TGDrive marker
  const byMarker = candidates.find(
    (c) =>
      !c.isSelf &&
      c.isMegagroup &&
      !c.username &&
      c.isCreatorOrAdmin &&
      (c.about ?? '').includes(marker)
  );
  if (byMarker) return byMarker;

  return null;
}

/** Normalizes Telegram channel/group IDs to consistent string representation (strips leading `-100`). */
export function normalizeChannelId(rawId: string | number | bigint): string {
  const str = String(rawId).trim();
  if (str.startsWith('-100')) return str.slice(4);
  if (str.startsWith('-')) return str.slice(1);
  return str;
}
