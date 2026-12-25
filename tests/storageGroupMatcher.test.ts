import { describe, expect, it } from 'vitest';
import { STORAGE_GROUP_MARKER } from '../src/core/constants';
import {
  findExistingStorageGroup,
  normalizeChannelId,
  type CandidateChannel,
} from '../src/core/storageGroupMatcher';

describe('Private storage supergroup matcher', () => {
  const baseCandidates: CandidateChannel[] = [
    {
      id: '111',
      title: 'Saved Messages',
      about: STORAGE_GROUP_MARKER,
      isMegagroup: true,
      isForum: true,
      isCreatorOrAdmin: true,
      isSelf: true, // MUST NEVER MATCH
    },
    {
      id: '222',
      title: 'Public TGDrive Channel',
      about: STORAGE_GROUP_MARKER,
      username: 'public_tgdrive', // MUST NEVER MATCH
      isMegagroup: true,
      isForum: true,
      isCreatorOrAdmin: true,
    },
    {
      id: '333',
      title: 'TGDrive Cloud Storage',
      about: `${STORAGE_GROUP_MARKER} Private personal drive`,
      isMegagroup: true,
      isForum: true,
      isCreatorOrAdmin: true,
    },
  ];

  it('matches private supergroup by marker and ignores Saved Messages & public groups', () => {
    const found = findExistingStorageGroup(baseCandidates);
    expect(found?.id).toBe('333');
  });

  it('prioritizes savedGroupId when still valid and private', () => {
    const extra: CandidateChannel = {
      id: '444',
      title: 'My Custom Drive',
      about: '',
      isMegagroup: true,
      isForum: true,
      isCreatorOrAdmin: true,
    };
    const found = findExistingStorageGroup([...baseCandidates, extra], { savedGroupId: '444' });
    expect(found?.id).toBe('444');
  });

  it('returns null when only Saved Messages or public channels exist', () => {
    const found = findExistingStorageGroup(baseCandidates.slice(0, 2));
    expect(found).toBeNull();
  });

  it('normalizes Telegram channel IDs cleanly', () => {
    expect(normalizeChannelId('-1001234567890')).toBe('1234567890');
    expect(normalizeChannelId('-98765')).toBe('98765');
    expect(normalizeChannelId('555444')).toBe('555444');
  });
});
