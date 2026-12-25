import bigInt from 'big-integer';
import { Api, TelegramClient } from 'telegram';
import { StringSession } from 'telegram/sessions';
import { CustomFile } from 'telegram/client/uploads';
import {
  DEFAULT_STORAGE_GROUP_TITLE,
  DEFAULT_TOPIC_FOLDERS,
  STORAGE_GROUP_MARKER,
  TOPIC_ICON_COLORS,
} from './constants';
import { calculatePartPlan, classifyFile, computeChunkRanges } from './chunking';
import { parseFloodWaitSeconds, withFloodWaitRetry } from './floodWait';
import { findExistingStorageGroup, normalizeChannelId, type CandidateChannel } from './storageGroupMatcher';
import {
  type ApiCredentials,
  type AuthUser,
  type DriveFile,
  type DriveFolder,
  type StorageGroupInfo,
  TgDriveError,
} from './types';

export interface UploadProgressPayload {
  transferredBytes: number;
  totalBytes: number;
  currentPart: number;
  totalParts: number;
  speedBytesPerSec: number;
  status: 'running' | 'flood_wait' | 'paused';
  floodWaitSeconds?: number;
}

export interface UploadController {
  signal: AbortSignal;
  isPaused: () => boolean;
  waitWhilePaused: () => Promise<void>;
}

interface PendingAuth {
  phoneNumber: string;
  phoneCodeHash: string;
}

/**
 * Production MTProto Cloud Drive Client powered by GramJS.
 * - Uses Telegram MTProto Client API directly (NO Bot API).
 * - Auto-discovers or creates a dedicated private supergroup (never uses Saved Messages).
 * - Organizes every Drive folder as a Telegram Forum Topic inside that supergroup.
 * - Performs multi-part 512 KiB uploads with bounded parallel workers and FloodWait retry.
 */
export class TgDriveMtprotoService {
  private client: TelegramClient | null = null;
  private pendingAuth: PendingAuth | null = null;
  private storageChannelEntity: Api.Channel | null = null;
  private currentUser: AuthUser | null = null;

  public async connect(creds: ApiCredentials, sessionString: string): Promise<boolean> {
    if (!Number.isInteger(creds.apiId) || creds.apiId <= 0 || creds.apiHash.trim().length < 16) {
      throw new TgDriveError(
        'auth_invalid_credentials',
        'Please provide a valid Telegram API ID and API Hash from my.telegram.org.'
      );
    }

    const session = new StringSession(sessionString);
    this.client = new TelegramClient(session, creds.apiId, creds.apiHash.trim(), {
      connectionRetries: 5,
      autoReconnect: true,
    });

    await this.client.connect();
    const authorized = await this.client.checkAuthorization();
    if (authorized) {
      this.currentUser = await this.fetchMe();
    }
    return authorized;
  }

  public getSessionString(): string {
    if (!this.client) return '';
    return String(this.client.session.save() ?? '');
  }

  public getCurrentUser(): AuthUser | null {
    return this.currentUser;
  }

  private requireClient(): TelegramClient {
    if (!this.client) {
      throw new TgDriveError('network_offline', 'MTProto client is not connected.');
    }
    return this.client;
  }

  public async sendLoginCode(creds: ApiCredentials, phoneNumber: string): Promise<void> {
    const cleanPhone = phoneNumber.trim();
    if (!/^\+\d{7,15}$/.test(cleanPhone)) {
      throw new TgDriveError(
        'auth_phone_invalid',
        'Enter a valid phone number in international format (e.g. +8801XXXXXXXXX).'
      );
    }

    if (!this.client) {
      await this.connect(creds, '');
    }
    const client = this.requireClient();

    try {
      const res = await withFloodWaitRetry(() =>
        client.invoke(
          new Api.auth.SendCode({
            phoneNumber: cleanPhone,
            apiId: creds.apiId,
            apiHash: creds.apiHash.trim(),
            settings: new Api.CodeSettings({}),
          })
        )
      );
      if ('phoneCodeHash' in res && typeof res.phoneCodeHash === 'string') {
        this.pendingAuth = { phoneNumber: cleanPhone, phoneCodeHash: res.phoneCodeHash };
      } else {
        throw new TgDriveError('auth_invalid_code', 'Could not obtain phone code hash from Telegram.');
      }
    } catch (err) {
      throw this.mapRpcError(err, 'auth_invalid_credentials');
    }
  }

  public async verifyLoginCode(phoneCode: string): Promise<AuthUser> {
    const client = this.requireClient();
    if (!this.pendingAuth) {
      throw new TgDriveError('validation_error', 'Request an OTP code first.');
    }

    try {
      await withFloodWaitRetry(() =>
        client.invoke(
          new Api.auth.SignIn({
            phoneNumber: this.pendingAuth!.phoneNumber,
            phoneCodeHash: this.pendingAuth!.phoneCodeHash,
            phoneCode: phoneCode.trim(),
          })
        )
      );
      this.pendingAuth = null;
      this.currentUser = await this.fetchMe();
      return this.currentUser;
    } catch (err) {
      const msg = String((err as { errorMessage?: string; message?: string })?.errorMessage ?? (err as Error)?.message ?? '');
      if (msg.includes('SESSION_PASSWORD_NEEDED')) {
        throw new TgDriveError('auth_2fa_required', 'Two-step verification password required.');
      }
      throw this.mapRpcError(err, 'auth_invalid_code');
    }
  }

  public async verifyTwoFactorPassword(password: string): Promise<AuthUser> {
    const client = this.requireClient();
    if (!password) {
      throw new TgDriveError('validation_error', 'Enter your 2FA password.');
    }
    try {
      const pwdInfo = await client.invoke(new Api.account.GetPassword());
      const { computeCheck } = await import('telegram/Password');
      const passwordCheck = await computeCheck(pwdInfo, password);
      await client.invoke(new Api.auth.CheckPassword({ password: passwordCheck }));
      this.pendingAuth = null;
      this.currentUser = await this.fetchMe();
      return this.currentUser;
    } catch (err) {
      throw this.mapRpcError(err, 'auth_invalid_credentials');
    }
  }

  private async fetchMe(): Promise<AuthUser> {
    const client = this.requireClient();
    const me = await client.getMe();
    const user = me as Api.User;
    return {
      id: String(user.id),
      firstName: user.firstName ?? 'Telegram User',
      lastName: user.lastName ?? undefined,
      username: user.username ?? undefined,
      phone: user.phone ?? undefined,
      isPremium: Boolean(user.premium),
    };
  }

  public async logOut(): Promise<void> {
    if (this.client) {
      try {
        await this.client.invoke(new Api.auth.LogOut());
      } catch {
        // Ignore if session already expired
      }
      try {
        await this.client.disconnect();
      } catch {
        // Ignore disconnect error
      }
    }
    this.client = null;
    this.storageChannelEntity = null;
    this.currentUser = null;
    this.pendingAuth = null;
  }

  /**
   * Automatically checks if a dedicated private TGDrive supergroup exists.
   * If missing, creates a brand-new private supergroup with Forum Topics enabled
   * and populates starter folder topics. Never uses Saved Messages.
   */
  public async ensureStorageGroup(options?: {
    savedGroupId?: string;
    preferredTitle?: string;
  }): Promise<StorageGroupInfo> {
    const client = this.requireClient();
    const dialogs = await withFloodWaitRetry(() => client.getDialogs({ limit: 200 }));

    const candidates: CandidateChannel[] = [];
    const entityById = new Map<string, Api.Channel>();

    for (const dialog of dialogs) {
      const entity = dialog.entity;
      if (!(entity instanceof Api.Channel)) continue;
      if (!entity.megagroup) continue;

      const normId = normalizeChannelId(entity.id.toString());
      let about = '';
      // Fetch full info only for likely candidates or saved group ID
      if (
        normId === options?.savedGroupId ||
        (entity.title ?? '').toLowerCase().includes('tgdrive') ||
        (entity.title ?? '').toLowerCase().includes('cloud drive')
      ) {
        try {
          const full = await withFloodWaitRetry(() =>
            client.invoke(new Api.channels.GetFullChannel({ channel: entity }))
          );
          if (full.fullChat instanceof Api.ChannelFull) {
            about = full.fullChat.about ?? '';
          }
        } catch {
          // Non-fatal
        }
      }

      entityById.set(normId, entity);
      candidates.push({
        id: normId,
        title: entity.title,
        about,
        username: entity.username ?? undefined,
        isMegagroup: Boolean(entity.megagroup),
        isForum: Boolean(entity.forum),
        isCreatorOrAdmin: Boolean(entity.creator || entity.adminRights),
        isSelf: false,
      });
    }

    const matched = findExistingStorageGroup(candidates, {
      savedGroupId: options?.savedGroupId,
      marker: STORAGE_GROUP_MARKER,
    });

    if (matched) {
      const entity = entityById.get(matched.id)!;
      this.storageChannelEntity = entity;

      // Guarantee Forum Topics are enabled on the existing supergroup
      if (!entity.forum) {
        await withFloodWaitRetry(() =>
          client.invoke(new Api.channels.ToggleForum({ channel: entity, enabled: true }))
        );
      }

      return {
        id: matched.id,
        accessHash: entity.accessHash?.toString(),
        title: entity.title,
        about: matched.about ?? STORAGE_GROUP_MARKER,
        isForum: true,
        isPrivate: !entity.username,
        createdAt: new Date(entity.date * 1000).toISOString(),
        marker: STORAGE_GROUP_MARKER,
        wasAutoCreated: false,
      };
    }

    // Create a new dedicated private supergroup with Forum Topics enabled
    try {
      const title = options?.preferredTitle?.trim() || DEFAULT_STORAGE_GROUP_TITLE;
      const updates = await withFloodWaitRetry(() =>
        client.invoke(
          new Api.channels.CreateChannel({
            title,
            about: `${STORAGE_GROUP_MARKER} Private personal cloud drive storage managed by TGDrive MTProto.`,
            megagroup: true,
            forum: true,
            broadcast: false,
          })
        )
      );

      const chats = 'chats' in updates ? updates.chats : [];
      const createdChannel = chats.find((c): c is Api.Channel => c instanceof Api.Channel);
      if (!createdChannel) {
        throw new TgDriveError('group_create_failed', 'Telegram did not return the created supergroup.');
      }

      this.storageChannelEntity = createdChannel;

      if (!createdChannel.forum) {
        await withFloodWaitRetry(() =>
          client.invoke(new Api.channels.ToggleForum({ channel: createdChannel, enabled: true }))
        );
      }

      // Create starter Drive folders as Forum Topics inside the new supergroup
      for (let i = 0; i < DEFAULT_TOPIC_FOLDERS.length; i += 1) {
        const folderName = DEFAULT_TOPIC_FOLDERS[i];
        try {
          await this.createFolderTopic(folderName, TOPIC_ICON_COLORS[i % TOPIC_ICON_COLORS.length]);
        } catch {
          // Continue if individual starter topic hits transient rate limit
        }
      }

      return {
        id: normalizeChannelId(createdChannel.id.toString()),
        accessHash: createdChannel.accessHash?.toString(),
        title: createdChannel.title,
        about: STORAGE_GROUP_MARKER,
        isForum: true,
        isPrivate: true,
        createdAt: new Date().toISOString(),
        marker: STORAGE_GROUP_MARKER,
        wasAutoCreated: true,
      };
    } catch (err) {
      if (err instanceof TgDriveError) throw err;
      throw this.mapRpcError(err, 'group_create_failed');
    }
  }

  private requireStorageChannel(): Api.Channel {
    if (!this.storageChannelEntity) {
      throw new TgDriveError('group_not_found', 'Storage supergroup is not initialized yet.');
    }
    return this.storageChannelEntity;
  }

  /** Lists all Drive folders mapped to Telegram Forum Topics inside the private supergroup. */
  public async listFolders(): Promise<DriveFolder[]> {
    const client = this.requireClient();
    const channel = this.requireStorageChannel();

    const result = await withFloodWaitRetry(() =>
      client.invoke(
        new Api.channels.GetForumTopics({
          channel,
          offsetDate: 0,
          offsetId: 0,
          offsetTopic: 0,
          limit: 100,
        })
      )
    );

    const folders: DriveFolder[] = [];
    for (const topic of result.topics) {
      if (!(topic instanceof Api.ForumTopic)) continue;
      folders.push({
        id: topic.id,
        title: topic.title,
        iconColor: topic.iconColor,
        totalFiles: 0,
        isGeneral: topic.id === 1,
        createdAt: new Date((topic.date || 0) * 1000).toISOString(),
        updatedAt: new Date((topic.date || 0) * 1000).toISOString(),
      });
    }

    // Sort General first, then alphabetically
    return folders.sort((a, b) => {
      if (a.isGeneral !== b.isGeneral) return a.isGeneral ? -1 : 1;
      return a.title.localeCompare(b.title);
    });
  }

  /** Creates a new Drive folder as a Telegram Forum Topic inside the private supergroup. */
  public async createFolderTopic(title: string, iconColor?: number): Promise<DriveFolder> {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      throw new TgDriveError('validation_error', 'Folder name cannot be empty.');
    }

    const client = this.requireClient();
    const channel = this.requireStorageChannel();

    try {
      const updates = await withFloodWaitRetry(() =>
        client.invoke(
          new Api.channels.CreateForumTopic({
            channel,
            title: cleanTitle.slice(0, 128),
            iconColor: iconColor ?? TOPIC_ICON_COLORS[Math.floor(Math.random() * TOPIC_ICON_COLORS.length)],
            randomId: bigInt(Math.floor(Math.random() * Number.MAX_SAFE_INTEGER)),
          })
        )
      );

      let topicId = 1;
      if ('updates' in updates && Array.isArray(updates.updates)) {
        for (const u of updates.updates) {
          if (u instanceof Api.UpdateNewChannelMessage && u.message instanceof Api.MessageService) {
            topicId = u.message.id;
            break;
          }
          if (u instanceof Api.UpdateMessageID) {
            topicId = u.id;
            break;
          }
        }
      }

      const now = new Date().toISOString();
      return {
        id: topicId,
        title: cleanTitle,
        iconColor: iconColor ?? TOPIC_ICON_COLORS[0],
        totalFiles: 0,
        isGeneral: false,
        createdAt: now,
        updatedAt: now,
      };
    } catch (err) {
      throw this.mapRpcError(err, 'topic_create_failed');
    }
  }

  /** Lists all files stored inside a specific Forum Topic (or across the whole supergroup if omitted). */
  public async listFiles(folderId?: number, trashedIds: number[] = []): Promise<DriveFile[]> {
    const client = this.requireClient();
    const channel = this.requireStorageChannel();
    const trashedSet = new Set(trashedIds);

    const messages = await withFloodWaitRetry(() =>
      client.getMessages(channel, {
        limit: 100,
        ...(folderId && folderId > 1 ? { replyTo: folderId } : {}),
      })
    );

    const files: DriveFile[] = [];
    for (const msg of messages) {
      if (!(msg instanceof Api.Message)) continue;
      if (!msg.media || !(msg.media instanceof Api.MessageMediaDocument || msg.media instanceof Api.MessageMediaPhoto)) {
        continue;
      }

      const replyTopicId = this.extractTopicId(msg);
      if (folderId && folderId > 1 && replyTopicId !== folderId) continue;

      let fileName = `file_${msg.id}`;
      let mimeType = 'application/octet-stream';
      let sizeBytes = 0;

      if (msg.media instanceof Api.MessageMediaDocument && msg.media.document instanceof Api.Document) {
        const doc = msg.media.document;
        mimeType = doc.mimeType || mimeType;
        sizeBytes = Number(doc.size?.toString() ?? 0);
        for (const attr of doc.attributes) {
          if (attr instanceof Api.DocumentAttributeFilename && attr.fileName) {
            fileName = attr.fileName;
          }
        }
      } else if (msg.media instanceof Api.MessageMediaPhoto) {
        fileName = `photo_${msg.id}.jpg`;
        mimeType = 'image/jpeg';
        if (msg.media.photo instanceof Api.Photo && Array.isArray(msg.media.photo.sizes)) {
          const last = msg.media.photo.sizes[msg.media.photo.sizes.length - 1];
          if (last && 'size' in last && typeof last.size === 'number') {
            sizeBytes = last.size;
          }
        }
      }

      const partCount = Math.max(1, Math.ceil(sizeBytes / (512 * 1024)));
      files.push({
        id: msg.id,
        folderId: replyTopicId,
        name: fileName,
        mimeType,
        category: classifyFile(mimeType, fileName),
        sizeBytes,
        uploadedAt: new Date(msg.date * 1000).toISOString(),
        isDeleted: trashedSet.has(msg.id),
        partCount,
        isBigFile: sizeBytes > 10 * 1024 * 1024,
        caption: msg.message || undefined,
        messageRef: msg,
      });
    }

    return files;
  }

  private extractTopicId(msg: Api.Message): number {
    const reply = msg.replyTo;
    if (reply instanceof Api.MessageReplyHeader) {
      if (reply.forumTopic && typeof reply.replyToTopId === 'number') return reply.replyToTopId;
      if (typeof reply.replyToTopId === 'number') return reply.replyToTopId;
      if (typeof reply.replyToMsgId === 'number' && reply.forumTopic) return reply.replyToMsgId;
    }
    return 1; // General topic
  }

  /**
   * Multi-part MTProto upload engine:
   * - Validates 2 GB (Free) / 4 GB (Premium) Telegram limits.
   * - Splits file into 512 KiB parts.
   * - Uses `upload.SaveBigFilePart` (>10 MiB) or `upload.SaveFilePart` (≤10 MiB).
   * - Supports bounded parallel workers, pause/resume/cancel, and automatic FloodWait retry.
   * - Commits file into the target Forum Topic inside the private supergroup.
   */
  public async uploadFileToTopic(
    file: File,
    folderId: number,
    options: {
      concurrency?: number;
      maxRetries?: number;
      controller: UploadController;
      onProgress: (progress: UploadProgressPayload) => void;
    }
  ): Promise<DriveFile> {
    const client = this.requireClient();
    const channel = this.requireStorageChannel();
    const isPremium = Boolean(this.currentUser?.isPremium);

    const plan = calculatePartPlan(file.size, isPremium);
    const ranges = computeChunkRanges(plan);
    const fileId = bigInt(Math.floor(Math.random() * Number.MAX_SAFE_INTEGER));
    const concurrency = Math.min(4, Math.max(1, options.concurrency ?? 3));

    let nextIndex = 0;
    let completedParts = 0;
    let uploadedBytes = 0;
    const startTime = Date.now();

    const uploadWorker = async () => {
      while (true) {
        if (options.controller.signal.aborted) {
          throw new TgDriveError('cancelled', 'Upload cancelled.');
        }
        if (options.controller.isPaused()) {
          options.onProgress({
            transferredBytes: uploadedBytes,
            totalBytes: plan.sizeBytes,
            currentPart: completedParts,
            totalParts: plan.totalParts,
            speedBytesPerSec: 0,
            status: 'paused',
          });
          await options.controller.waitWhilePaused();
        }

        const idx = nextIndex;
        nextIndex += 1;
        if (idx >= ranges.length) return;

        const range = ranges[idx];
        const slice = await file.slice(range.start, range.end).arrayBuffer();
        const bytes = Buffer.from(slice);

        await withFloodWaitRetry(
          async () => {
            if (plan.isBigFile) {
              await client.invoke(
                new Api.upload.SaveBigFilePart({
                  fileId,
                  filePart: range.partIndex,
                  fileTotalParts: plan.totalParts,
                  bytes,
                })
              );
            } else {
              await client.invoke(
                new Api.upload.SaveFilePart({
                  fileId,
                  filePart: range.partIndex,
                  bytes,
                })
              );
            }
          },
          {
            maxRetries: options.maxRetries ?? 6,
            signal: options.controller.signal,
            onFloodWait: (seconds) => {
              options.onProgress({
                transferredBytes: uploadedBytes,
                totalBytes: plan.sizeBytes,
                currentPart: completedParts,
                totalParts: plan.totalParts,
                speedBytesPerSec: 0,
                status: 'flood_wait',
                floodWaitSeconds: seconds,
              });
            },
          }
        );

        completedParts += 1;
        uploadedBytes += range.length;
        const elapsedSec = Math.max(0.25, (Date.now() - startTime) / 1000);
        options.onProgress({
          transferredBytes: uploadedBytes,
          totalBytes: plan.sizeBytes,
          currentPart: completedParts,
          totalParts: plan.totalParts,
          speedBytesPerSec: uploadedBytes / elapsedSec,
          status: 'running',
        });
      }
    };

    const workers = Array.from({ length: Math.min(concurrency, ranges.length) }, () => uploadWorker());
    await Promise.all(workers);

    const inputFile = plan.isBigFile
      ? new Api.InputFileBig({
          id: fileId,
          parts: plan.totalParts,
          name: file.name,
        })
      : new Api.InputFile({
          id: fileId,
          parts: plan.totalParts,
          name: file.name,
          md5Checksum: '',
        });

    const sentMsg = await withFloodWaitRetry(
      () =>
        client.sendFile(channel, {
          file: inputFile ?? new CustomFile(file.name, file.size, ''),
          caption: file.name,
          forceDocument: true,
          replyTo: folderId > 1 ? folderId : undefined,
        }),
      {
        maxRetries: options.maxRetries ?? 6,
        signal: options.controller.signal,
        onFloodWait: (seconds) => {
          options.onProgress({
            transferredBytes: plan.sizeBytes,
            totalBytes: plan.sizeBytes,
            currentPart: plan.totalParts,
            totalParts: plan.totalParts,
            speedBytesPerSec: 0,
            status: 'flood_wait',
            floodWaitSeconds: seconds,
          });
        },
      }
    );

    const msgId = sentMsg.id;
    return {
      id: msgId,
      folderId,
      name: file.name,
      mimeType: file.type || 'application/octet-stream',
      category: classifyFile(file.type || '', file.name),
      sizeBytes: file.size,
      uploadedAt: new Date().toISOString(),
      isDeleted: false,
      partCount: plan.totalParts,
      isBigFile: plan.isBigFile,
      caption: file.name,
      messageRef: sentMsg,
    };
  }

  /** Downloads a file from the storage supergroup with FloodWait handling and triggers browser/OS save. */
  public async downloadFile(
    driveFile: DriveFile,
    onProgress: (downloadedBytes: number, totalBytes: number, floodWaitSeconds?: number) => void,
    signal?: AbortSignal
  ): Promise<Blob> {
    const client = this.requireClient();
    const msg = driveFile.messageRef as Api.Message;
    if (!msg) {
      throw new TgDriveError('download_failed', 'Message reference unavailable. Refresh the folder and try again.');
    }

    const result = await withFloodWaitRetry(
      () =>
        client.downloadMedia(msg, {
          progressCallback: (downloaded, total) => {
            onProgress(Number(downloaded.toString()), Number(total.toString()));
          },
        }),
      {
        signal,
        onFloodWait: (seconds) => {
          onProgress(0, driveFile.sizeBytes, seconds);
        },
      }
    );

    if (!result) {
      throw new TgDriveError('download_failed', 'Telegram returned empty media payload.');
    }

    const bytes = result instanceof Uint8Array ? result : Buffer.from(result as string);
    return new Blob([bytes as unknown as BlobPart], { type: driveFile.mimeType || 'application/octet-stream' });
  }

  /** Permanently deletes a message from the Telegram storage supergroup. */
  public async permanentlyDeleteFile(messageId: number): Promise<void> {
    const client = this.requireClient();
    const channel = this.requireStorageChannel();
    await withFloodWaitRetry(() =>
      client.deleteMessages(channel, [messageId], { revoke: true })
    );
  }

  private mapRpcError(err: unknown, fallback: TgDriveError['code']): TgDriveError {
    if (err instanceof TgDriveError) return err;
    const flood = parseFloodWaitSeconds(err);
    if (flood !== null) {
      return new TgDriveError('flood_wait', `Telegram FloodWait: retry after ${flood} seconds.`, {
        retryAfterSeconds: flood,
        details: err,
      });
    }
    const msg =
      typeof err === 'object' && err !== null
        ? String((err as Record<string, unknown>).errorMessage ?? (err as Record<string, unknown>).message ?? fallback)
        : String(err ?? fallback);
    return new TgDriveError(fallback, msg, { details: err });
  }
}

export const mtprotoService = new TgDriveMtprotoService();
