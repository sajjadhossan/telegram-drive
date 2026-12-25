import { describe, expect, it } from 'vitest';
import {
  BIG_FILE_THRESHOLD_BYTES,
  FREE_MAX_FILE_SIZE_BYTES,
  MTPROTO_PART_SIZE_BYTES,
  PREMIUM_MAX_FILE_SIZE_BYTES,
} from '../src/core/constants';
import {
  calculatePartPlan,
  classifyFile,
  computeChunkRanges,
  formatBytes,
  validateFileSize,
} from '../src/core/chunking';

describe('MTProto multi-part chunking & size limits', () => {
  it('marks files <= 10 MiB as regular and > 10 MiB as big files', () => {
    const small = calculatePartPlan(5 * 1024 * 1024, false);
    expect(small.isBigFile).toBe(false);
    expect(small.partSizeBytes).toBe(MTPROTO_PART_SIZE_BYTES);
    expect(small.totalParts).toBe(10);

    const big = calculatePartPlan(BIG_FILE_THRESHOLD_BYTES + 1, false);
    expect(big.isBigFile).toBe(true);
    expect(big.totalParts).toBe(21);
  });

  it('enforces 2 GB free limit and 4 GB Premium limit', () => {
    expect(() => validateFileSize(FREE_MAX_FILE_SIZE_BYTES, false)).not.toThrow();
    expect(() => validateFileSize(FREE_MAX_FILE_SIZE_BYTES + 1, false)).toThrow(/Free/);
    expect(() => validateFileSize(FREE_MAX_FILE_SIZE_BYTES + 1, true)).not.toThrow();
    expect(() => validateFileSize(PREMIUM_MAX_FILE_SIZE_BYTES, true)).not.toThrow();
    expect(() => validateFileSize(PREMIUM_MAX_FILE_SIZE_BYTES + 1, true)).toThrow(/Premium/);
  });

  it('rejects empty files', () => {
    expect(() => validateFileSize(0, false)).toThrow();
  });

  it('computes contiguous chunk byte ranges covering entire file', () => {
    const size = MTPROTO_PART_SIZE_BYTES * 2 + 123;
    const plan = calculatePartPlan(size, false);
    const ranges = computeChunkRanges(plan);

    expect(ranges).toHaveLength(3);
    expect(ranges[0]).toEqual({ partIndex: 0, start: 0, end: MTPROTO_PART_SIZE_BYTES, length: MTPROTO_PART_SIZE_BYTES });
    expect(ranges[2]).toEqual({
      partIndex: 2,
      start: MTPROTO_PART_SIZE_BYTES * 2,
      end: size,
      length: 123,
    });
    const sum = ranges.reduce((acc, r) => acc + r.length, 0);
    expect(sum).toBe(size);
  });

  it('classifies common file types accurately', () => {
    expect(classifyFile('image/png', 'photo.png')).toBe('image');
    expect(classifyFile('video/mp4', 'movie.mp4')).toBe('video');
    expect(classifyFile('audio/mpeg', 'song.mp3')).toBe('audio');
    expect(classifyFile('application/pdf', 'doc.pdf')).toBe('document');
    expect(classifyFile('application/zip', 'backup.zip')).toBe('archive');
    expect(classifyFile('application/octet-stream', 'unknown.bin')).toBe('other');
  });

  it('formats byte sizes readably', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1024)).toBe('1.00 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.00 MB');
  });
});
