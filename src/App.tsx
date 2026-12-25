import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Cloud,
  Download,
  File as FileIcon,
  FileText,
  Folder,
  FolderPlus,
  Globe,
  HardDrive,
  Image as ImageIcon,
  Loader2,
  LogOut,
  Moon,
  Music,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
  Video,
  WifiOff,
} from 'lucide-react';
import appVersion from '../app-version.json';
import { ConfirmModal } from './components/ConfirmModal';
import { LoginView, type LoginStep } from './components/LoginView';
import { TransfersPanel } from './components/TransfersPanel';
import { formatBytes } from './core/chunking';
import { getAccountLimits } from './core/constants';
import { getTranslations } from './core/i18n';
import { indexStore } from './core/indexStore';
import { mtprotoService, type UploadController } from './core/mtprotoClient';
import {
  type ApiCredentials,
  type AuthUser,
  type DriveFile,
  type DriveFolder,
  type FileCategory,
  type LocalSettings,
  type StorageGroupInfo,
  TgDriveError,
  type TransferTask,
} from './core/types';

type ActiveTab = 'files' | 'folders' | 'transfers' | 'trash' | 'settings';

interface RuntimeController {
  abort: AbortController;
  paused: boolean;
  resumeResolvers: Array<() => void>;
}

function getFileIcon(category: DriveFile['category']) {
  switch (category) {
    case 'image':
      return <ImageIcon className="h-5 w-5 text-emerald-500" />;
    case 'video':
      return <Video className="h-5 w-5 text-violet-500" />;
    case 'audio':
      return <Music className="h-5 w-5 text-pink-500" />;
    case 'document':
      return <FileText className="h-5 w-5 text-blue-500" />;
    case 'archive':
      return <Archive className="h-5 w-5 text-amber-500" />;
    default:
      return <FileIcon className="h-5 w-5 text-slate-400" />;
  }
}

export default function App() {
  const [settings, setSettings] = useState<LocalSettings>(() => indexStore.loadSettings());
  const t = useMemo(() => getTranslations(settings.language), [settings.language]);

  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [storageGroup, setStorageGroup] = useState<StorageGroupInfo | null>(null);

  // Auth flow state
  const [loginStep, setLoginStep] = useState<LoginStep>('phone');
  const [authBusy, setAuthBusy] = useState(false);
  const [authStatus, setAuthStatus] = useState<string | undefined>();
  const [authError, setAuthError] = useState<string | undefined>();

  // Drive data state
  const [activeTab, setActiveTab] = useState<ActiveTab>('files');
  const [folders, setFolders] = useState<DriveFolder[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<number>(1);
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [trashedIds, setTrashedIds] = useState<number[]>(() => indexStore.loadTrashedIds());
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<FileCategory>('all');
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [driveError, setDriveError] = useState<string | undefined>();

  // Transfers
  const [transfers, setTransfers] = useState<TransferTask[]>([]);
  const runtimeControllers = useRef<Map<string, RuntimeController>>(new Map());
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Modals / dialogs
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DriveFile | null>(null);
  const [permanentDeleteTarget, setPermanentDeleteTarget] = useState<DriveFile | null>(null);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  // Theme sync
  useEffect(() => {
    const root = document.documentElement;
    const prefersDark =
      typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const useDark = settings.theme === 'dark' || (settings.theme === 'system' && prefersDark);
    root.classList.toggle('dark', useDark);
    indexStore.saveSettings(settings);
  }, [settings]);

  // Network listener
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const loadWorkspaceData = useCallback(
    async (folderIdOverride?: number, currentTrash?: number[]) => {
      setLoadingFiles(true);
      setDriveError(undefined);
      try {
        const fetchedFolders = await mtprotoService.listFolders();
        setFolders(fetchedFolders);
        const targetFolderId =
          folderIdOverride ??
          (fetchedFolders.some((f) => f.id === selectedFolderId)
            ? selectedFolderId
            : fetchedFolders[0]?.id ?? 1);
        setSelectedFolderId(targetFolderId);

        const fetchedFiles = await mtprotoService.listFiles(undefined, currentTrash ?? trashedIds);
        setFiles(fetchedFiles);
      } catch (err) {
        setDriveError(err instanceof Error ? err.message : t.errorTitle);
      } finally {
        setLoadingFiles(false);
      }
    },
    [selectedFolderId, trashedIds, t.errorTitle]
  );

  const initializeStorageAndDrive = useCallback(
    async (authedUser: AuthUser) => {
      setUser(authedUser);
      setAuthStatus(t.checkingGroup);
      const group = await mtprotoService.ensureStorageGroup({
        savedGroupId: settings.storageGroupId,
        preferredTitle: settings.storageGroupTitle,
      });
      setStorageGroup(group);
      setSettings((prev) => ({ ...prev, storageGroupId: group.id }));
      setAuthStatus(undefined);
      await loadWorkspaceData();
    },
    [loadWorkspaceData, settings.storageGroupId, settings.storageGroupTitle, t.checkingGroup]
  );

  // Restore existing MTProto session on startup
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const creds = indexStore.loadCredentials();
      const session = indexStore.loadSession();
      if (creds && session) {
        try {
          const authorized = await mtprotoService.connect(creds, session);
          if (!cancelled && authorized) {
            const me = mtprotoService.getCurrentUser();
            if (me) {
              await initializeStorageAndDrive(me);
            }
          }
        } catch {
          // Stay on login screen if saved session expired or network unavailable
        }
      }
      if (!cancelled) setBooting(false);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSendOtp = async (creds: ApiCredentials, phone: string) => {
    setAuthBusy(true);
    setAuthError(undefined);
    setAuthStatus(t.loggingIn);
    try {
      await mtprotoService.sendLoginCode(creds, phone);
      indexStore.saveCredentials(creds);
      setLoginStep('otp');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : t.errorTitle);
    } finally {
      setAuthBusy(false);
      setAuthStatus(undefined);
    }
  };

  const handleVerifyOtp = async (code: string) => {
    setAuthBusy(true);
    setAuthError(undefined);
    setAuthStatus(t.loggingIn);
    try {
      const me = await mtprotoService.verifyLoginCode(code);
      indexStore.saveSession(mtprotoService.getSessionString());
      setAuthStatus(t.creatingGroup);
      await initializeStorageAndDrive(me);
    } catch (err) {
      if (err instanceof TgDriveError && err.code === 'auth_2fa_required') {
        setLoginStep('2fa');
      } else {
        setAuthError(err instanceof Error ? err.message : t.errorTitle);
      }
    } finally {
      setAuthBusy(false);
      setAuthStatus(undefined);
    }
  };

  const handleVerify2FA = async (password: string) => {
    setAuthBusy(true);
    setAuthError(undefined);
    setAuthStatus(t.loggingIn);
    try {
      const me = await mtprotoService.verifyTwoFactorPassword(password);
      indexStore.saveSession(mtprotoService.getSessionString());
      setAuthStatus(t.creatingGroup);
      await initializeStorageAndDrive(me);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : t.errorTitle);
    } finally {
      setAuthBusy(false);
      setAuthStatus(undefined);
    }
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    setCreatingFolder(true);
    setDriveError(undefined);
    try {
      const created = await mtprotoService.createFolderTopic(newFolderName.trim());
      setFolders((prev) => [...prev, created]);
      setSelectedFolderId(created.id);
      setNewFolderName('');
      setNewFolderOpen(false);
      setActiveTab('files');
    } catch (err) {
      setDriveError(err instanceof Error ? err.message : t.errorTitle);
    } finally {
      setCreatingFolder(false);
    }
  };

  const handleFileSelection = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (selected.length === 0) return;

    const folderObj = folders.find((f) => f.id === selectedFolderId);
    const folderTitle = folderObj?.title ?? 'General';
    setActiveTab('transfers');

    for (const file of selected) {
      const taskId = `up-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const now = new Date().toISOString();
      const rt: RuntimeController = {
        abort: new AbortController(),
        paused: false,
        resumeResolvers: [],
      };
      runtimeControllers.current.set(taskId, rt);

      const initialTask: TransferTask = {
        id: taskId,
        type: 'upload',
        fileName: file.name,
        folderId: selectedFolderId,
        folderTitle,
        totalBytes: file.size,
        transferredBytes: 0,
        speedBytesPerSec: 0,
        currentPart: 0,
        totalParts: Math.max(1, Math.ceil(file.size / (512 * 1024))),
        status: 'running',
        createdAt: now,
        updatedAt: now,
      };
      setTransfers((prev) => [initialTask, ...prev]);

      const controller: UploadController = {
        signal: rt.abort.signal,
        isPaused: () => rt.paused,
        waitWhilePaused: () =>
          new Promise<void>((resolve) => {
            if (!rt.paused) return resolve();
            rt.resumeResolvers.push(resolve);
          }),
      };

      try {
        const uploaded = await mtprotoService.uploadFileToTopic(file, selectedFolderId, {
          concurrency: settings.concurrency,
          maxRetries: settings.maxRetries,
          controller,
          onProgress: (prog) => {
            setTransfers((prev) =>
              prev.map((item) =>
                item.id === taskId
                  ? {
                      ...item,
                      transferredBytes: prog.transferredBytes,
                      currentPart: prog.currentPart,
                      totalParts: prog.totalParts,
                      speedBytesPerSec: prog.speedBytesPerSec,
                      status: prog.status,
                      floodWaitSeconds: prog.floodWaitSeconds,
                      updatedAt: new Date().toISOString(),
                    }
                  : item
              )
            );
          },
        });

        setFiles((prev) => [uploaded, ...prev]);
        setTransfers((prev) =>
          prev.map((item) =>
            item.id === taskId
              ? {
                  ...item,
                  transferredBytes: item.totalBytes,
                  currentPart: item.totalParts,
                  status: 'completed',
                  speedBytesPerSec: 0,
                  updatedAt: new Date().toISOString(),
                }
              : item
          )
        );
      } catch (err) {
        const cancelled = err instanceof TgDriveError && err.code === 'cancelled';
        setTransfers((prev) =>
          prev.map((item) =>
            item.id === taskId
              ? {
                  ...item,
                  status: cancelled ? 'cancelled' : 'failed',
                  errorMessage: cancelled ? undefined : err instanceof Error ? err.message : t.errorTitle,
                  updatedAt: new Date().toISOString(),
                }
              : item
          )
        );
      } finally {
        runtimeControllers.current.delete(taskId);
      }
    }
  };

  const handleDownload = async (driveFile: DriveFile) => {
    const taskId = `dl-${Date.now()}-${driveFile.id}`;
    const folderTitle = folders.find((f) => f.id === driveFile.folderId)?.title ?? 'General';
    const rt: RuntimeController = {
      abort: new AbortController(),
      paused: false,
      resumeResolvers: [],
    };
    runtimeControllers.current.set(taskId, rt);

    setTransfers((prev) => [
      {
        id: taskId,
        type: 'download',
        fileName: driveFile.name,
        folderId: driveFile.folderId,
        folderTitle,
        totalBytes: driveFile.sizeBytes,
        transferredBytes: 0,
        speedBytesPerSec: 0,
        currentPart: 0,
        totalParts: driveFile.partCount,
        status: 'running',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    setActiveTab('transfers');

    try {
      const blob = await mtprotoService.downloadFile(
        driveFile,
        (downloaded, total, floodSecs) => {
          setTransfers((prev) =>
            prev.map((item) =>
              item.id === taskId
                ? {
                    ...item,
                    transferredBytes: downloaded,
                    totalBytes: total || item.totalBytes,
                    status: floodSecs ? 'flood_wait' : 'running',
                    floodWaitSeconds: floodSecs,
                    updatedAt: new Date().toISOString(),
                  }
                : item
            )
          );
        },
        rt.abort.signal
      );

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = driveFile.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 3000);

      setTransfers((prev) =>
        prev.map((item) =>
          item.id === taskId
            ? { ...item, transferredBytes: item.totalBytes, status: 'completed' }
            : item
        )
      );
    } catch (err) {
      const cancelled = err instanceof TgDriveError && err.code === 'cancelled';
      setTransfers((prev) =>
        prev.map((item) =>
          item.id === taskId
            ? {
                ...item,
                status: cancelled ? 'cancelled' : 'failed',
                errorMessage: cancelled ? undefined : err instanceof Error ? err.message : t.errorTitle,
              }
            : item
        )
      );
    } finally {
      runtimeControllers.current.delete(taskId);
    }
  };

  const handlePauseTransfer = (taskId: string) => {
    const rt = runtimeControllers.current.get(taskId);
    if (rt) rt.paused = true;
    setTransfers((prev) => prev.map((x) => (x.id === taskId ? { ...x, status: 'paused' } : x)));
  };

  const handleResumeTransfer = (taskId: string) => {
    const rt = runtimeControllers.current.get(taskId);
    if (rt) {
      rt.paused = false;
      rt.resumeResolvers.splice(0).forEach((fn) => fn());
    }
    setTransfers((prev) => prev.map((x) => (x.id === taskId ? { ...x, status: 'running' } : x)));
  };

  const handleCancelTransfer = (taskId: string) => {
    const rt = runtimeControllers.current.get(taskId);
    if (rt) {
      rt.abort.abort();
      rt.resumeResolvers.splice(0).forEach((fn) => fn());
    }
  };

  const handleSoftDelete = (file: DriveFile) => {
    const nextTrash = Array.from(new Set([...trashedIds, file.id]));
    setTrashedIds(nextTrash);
    indexStore.saveTrashedIds(nextTrash);
    setFiles((prev) => prev.map((f) => (f.id === file.id ? { ...f, isDeleted: true } : f)));
    setDeleteTarget(null);
  };

  const handleRestore = (file: DriveFile) => {
    const nextTrash = trashedIds.filter((id) => id !== file.id);
    setTrashedIds(nextTrash);
    indexStore.saveTrashedIds(nextTrash);
    setFiles((prev) => prev.map((f) => (f.id === file.id ? { ...f, isDeleted: false } : f)));
  };

  const handlePermanentDelete = async (file: DriveFile) => {
    try {
      await mtprotoService.permanentlyDeleteFile(file.id);
      const nextTrash = trashedIds.filter((id) => id !== file.id);
      setTrashedIds(nextTrash);
      indexStore.saveTrashedIds(nextTrash);
      setFiles((prev) => prev.filter((f) => f.id !== file.id));
    } catch (err) {
      setDriveError(err instanceof Error ? err.message : t.errorTitle);
    } finally {
      setPermanentDeleteTarget(null);
    }
  };

  const handleLogout = async () => {
    await mtprotoService.logOut();
    indexStore.clearSession();
    setUser(null);
    setStorageGroup(null);
    setFolders([]);
    setFiles([]);
    setTransfers([]);
    setLoginStep('phone');
    setLogoutConfirmOpen(false);
  };

  const visibleFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return files.filter((f) => {
      if (activeTab === 'trash') return f.isDeleted;
      if (f.isDeleted) return false;
      if (activeTab === 'files' && selectedFolderId > 1 && f.folderId !== selectedFolderId) {
        return false;
      }
      if (categoryFilter !== 'all' && f.category !== categoryFilter) return false;
      if (q && !f.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [files, activeTab, selectedFolderId, categoryFilter, searchQuery]);

  const activeTransferCount = useMemo(
    () => transfers.filter((x) => x.status === 'running' || x.status === 'paused' || x.status === 'flood_wait').length,
    [transfers]
  );

  const limits = useMemo(() => getAccountLimits(Boolean(user?.isPremium)), [user?.isPremium]);

  if (booting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3 text-slate-500">
          <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
          <p className="text-sm font-medium">{t.loading}</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginView
        t={t}
        language={settings.language}
        onToggleLanguage={() =>
          setSettings((prev) => ({ ...prev, language: prev.language === 'bn' ? 'en' : 'bn' }))
        }
        initialCreds={indexStore.loadCredentials()}
        step={loginStep}
        busy={authBusy}
        statusMessage={authStatus}
        error={authError}
        onSendOtp={handleSendOtp}
        onVerifyOtp={handleVerifyOtp}
        onVerify2FA={handleVerify2FA}
        onBackToPhone={() => {
          setLoginStep('phone');
          setAuthError(undefined);
        }}
      />
    );
  }

  const navItems: Array<{ id: ActiveTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'files', label: t.navFiles, icon: <HardDrive className="h-5 w-5" /> },
    { id: 'folders', label: t.navFolders, icon: <Folder className="h-5 w-5" /> },
    {
      id: 'transfers',
      label: t.navTransfers,
      icon: <Upload className="h-5 w-5" />,
      badge: activeTransferCount || undefined,
    },
    { id: 'trash', label: t.navTrash, icon: <Trash2 className="h-5 w-5" /> },
    { id: 'settings', label: t.navSettings, icon: <Settings className="h-5 w-5" /> },
  ];

  const currentFolderTitle = folders.find((f) => f.id === selectedFolderId)?.title ?? 'General';

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Hidden file picker */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        onChange={handleFileSelection}
        className="hidden"
      />

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-64 shrink-0 flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="flex items-center gap-3 px-2 mb-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white">
            <Cloud className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base font-bold truncate">{t.appName}</h1>
            <p className="text-[11px] text-slate-500 truncate">v{appVersion.version}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="mb-4 flex items-center justify-center gap-2 rounded-xl bg-brand-600 hover:bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition"
        >
          <Upload className="h-4 w-4" />
          {t.uploadFile}
        </button>

        <nav className="space-y-1 flex-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                activeTab === item.id
                  ? 'bg-brand-50 text-brand-700 dark:bg-blue-950/60 dark:text-blue-300'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <span className="flex items-center gap-3">
                {item.icon}
                {item.label}
              </span>
              {item.badge && (
                <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-bold text-white">
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </nav>

        {storageGroup && (
          <div className="mt-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-900 p-3 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span className="truncate">{storageGroup.title}</span>
            </div>
            <p className="mt-1 text-[11px] text-emerald-700/80 dark:text-emerald-400">
              {t.forumTopicsEnabled}
            </p>
          </div>
        )}
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 pb-20 md:pb-6">
        {!isOnline && (
          <div className="flex items-center justify-center gap-2 bg-amber-500 px-4 py-2 text-xs font-semibold text-white">
            <WifiOff className="h-4 w-4" />
            <span>{t.offlineBanner}</span>
          </div>
        )}

        {/* Header */}
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur px-4 sm:px-6 py-3">
          <div className="flex items-center gap-3 min-w-0 flex-1 max-w-md">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 py-2 text-sm outline-none focus:border-brand-500"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setNewFolderOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <FolderPlus className="h-4 w-4" />
              <span className="hidden sm:inline">{t.newFolder}</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="md:hidden inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3 py-2 text-xs font-semibold text-white"
            >
              <Upload className="h-4 w-4" />
              {t.uploadFile}
            </button>
            <button
              type="button"
              onClick={() => loadWorkspaceData()}
              className="rounded-xl border border-slate-200 dark:border-slate-700 p-2 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              title={t.refresh}
            >
              <RefreshCw className={`h-4 w-4 ${loadingFiles ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6 space-y-5 max-w-6xl w-full mx-auto">
          {driveError && (
            <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 p-3 text-sm text-red-700 dark:text-red-300">
              {driveError}
            </div>
          )}

          {/* FILES & TRASH */}
          {(activeTab === 'files' || activeTab === 'trash') && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold">
                    {activeTab === 'trash' ? t.navTrash : currentFolderTitle}
                  </h2>
                  {storageGroup && activeTab === 'files' && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {storageGroup.wasAutoCreated
                        ? t.storageGroupAutoCreated
                        : t.storageGroupFound}{' '}
                      · ID: {storageGroup.id}
                    </p>
                  )}
                </div>

                {activeTab === 'files' && (
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ['all', t.catAll],
                        ['document', t.catDocument],
                        ['image', t.catImage],
                        ['video', t.catVideo],
                        ['audio', t.catAudio],
                        ['archive', t.catArchive],
                      ] as Array<[FileCategory, string]>
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setCategoryFilter(key)}
                        className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                          categoryFilter === key
                            ? 'bg-brand-600 text-white'
                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {loadingFiles ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="surface-card h-28 animate-pulse bg-slate-200/60 dark:bg-slate-800/60" />
                  ))}
                </div>
              ) : visibleFiles.length === 0 ? (
                <div className="surface-card p-10 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400">
                    {activeTab === 'trash' ? <Trash2 className="h-6 w-6" /> : <Folder className="h-6 w-6" />}
                  </div>
                  <h3 className="mt-3 text-base font-semibold">
                    {activeTab === 'trash' ? t.emptyTrashTitle : t.emptyFilesTitle}
                  </h3>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {activeTab === 'trash' ? t.emptyTrashDesc : t.emptyFilesDesc}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {visibleFiles.map((file) => (
                    <div key={file.id} className="surface-card p-4 flex flex-col justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800">
                          {getFileIcon(file.category)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">{file.name}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {formatBytes(file.sizeBytes)} · {file.partCount} {t.partProgress}
                            {file.isBigFile ? ' (Big)' : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        {activeTab === 'trash' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleRestore(file)}
                              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              {t.restore}
                            </button>
                            <button
                              type="button"
                              onClick={() => setPermanentDeleteTarget(file)}
                              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              {t.delete}
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => handleDownload(file)}
                              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-brand-600 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                            >
                              <Download className="h-3.5 w-3.5" />
                              {t.download}
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(file)}
                              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              {t.delete}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {/* FOLDERS (FORUM TOPICS) */}
          {activeTab === 'folders' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold">{t.navFolders}</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t.forumTopicsEnabled}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setNewFolderOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white"
                >
                  <FolderPlus className="h-4 w-4" />
                  {t.newFolder}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {folders.map((folder) => {
                  const count = files.filter((f) => !f.isDeleted && f.folderId === folder.id).length;
                  return (
                    <button
                      key={folder.id}
                      type="button"
                      onClick={() => {
                        setSelectedFolderId(folder.id);
                        setActiveTab('files');
                      }}
                      className={`surface-card p-4 text-left flex items-center gap-3 hover:border-brand-500 transition ${
                        selectedFolderId === folder.id ? 'ring-2 ring-brand-500/40 border-brand-500' : ''
                      }`}
                    >
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/50 text-brand-600 dark:text-blue-400">
                        <Folder className="h-6 w-6" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-sm">{folder.title}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Topic #{folder.id} · {count} files
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* TRANSFERS */}
          {activeTab === 'transfers' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold">{t.navTransfers}</h2>
              <TransfersPanel
                t={t}
                tasks={transfers}
                onPause={handlePauseTransfer}
                onResume={handleResumeTransfer}
                onCancel={handleCancelTransfer}
              />
            </div>
          )}

          {/* SETTINGS */}
          {activeTab === 'settings' && (
            <div className="space-y-4 max-w-2xl">
              <h2 className="text-xl font-bold">{t.navSettings}</h2>

              <div className="surface-card p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold">{t.language}</p>
                    <p className="text-xs text-slate-500">বাংলা / English</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setSettings((prev) => ({
                        ...prev,
                        language: prev.language === 'bn' ? 'en' : 'bn',
                      }))
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold"
                  >
                    <Globe className="h-4 w-4" />
                    {settings.language === 'bn' ? 'বাংলা' : 'English'}
                  </button>
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-4">
                  <p className="text-sm font-semibold">{t.theme}</p>
                  <div className="flex gap-1.5">
                    {(['light', 'dark', 'system'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setSettings((prev) => ({ ...prev, theme: mode }))}
                        className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-medium ${
                          settings.theme === mode
                            ? 'bg-brand-600 text-white'
                            : 'border border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {mode === 'light' && <Sun className="h-3.5 w-3.5" />}
                        {mode === 'dark' && <Moon className="h-3.5 w-3.5" />}
                        {mode === 'light'
                          ? t.themeLight
                          : mode === 'dark'
                            ? t.themeDark
                            : t.themeSystem}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-4">
                  <p className="text-sm font-semibold">{t.concurrencyLabel}</p>
                  <select
                    value={settings.concurrency}
                    onChange={(e) =>
                      setSettings((prev) => ({ ...prev, concurrency: Number(e.target.value) }))
                    }
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs font-semibold"
                  >
                    {[1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>
                        {n} workers
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-slate-100 dark:border-slate-800 pt-4 text-xs">
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3">
                    <p className="text-slate-500">{t.accountTierLabel}</p>
                    <p className="mt-1 font-semibold">
                      {user.isPremium ? t.tierPremium : t.tierFree}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3">
                    <p className="text-slate-500">{t.maxFileSizeLabel}</p>
                    <p className="mt-1 font-semibold">{formatBytes(limits.maxFileSizeBytes)}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3">
                    <p className="text-slate-500">{t.storageGroupLabel}</p>
                    <p className="mt-1 font-semibold truncate">
                      {storageGroup?.title ?? '-'} ({storageGroup?.id ?? '-'})
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3">
                    <p className="text-slate-500">{t.appVersionLabel}</p>
                    <p className="mt-1 font-semibold">
                      v{appVersion.version} (build {appVersion.versionCode})
                    </p>
                  </div>
                </div>

                <div className="border-t border-slate-100 dark:border-slate-800 pt-4">
                  <button
                    type="button"
                    onClick={() => setLogoutConfirmOpen(true)}
                    className="inline-flex items-center gap-2 rounded-xl bg-red-600 hover:bg-red-700 px-4 py-2 text-sm font-semibold text-white transition"
                  >
                    <LogOut className="h-4 w-4" />
                    {t.logout}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Mobile Bottom Nav (5 items max) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 flex items-center justify-around border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur py-2 px-1">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveTab(item.id)}
            className={`relative flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] font-medium ${
              activeTab === item.id ? 'text-brand-600 dark:text-blue-400' : 'text-slate-500'
            }`}
          >
            {item.icon}
            <span className="truncate max-w-[64px]">{item.label}</span>
            {item.badge && (
              <span className="absolute -top-0.5 right-0 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand-600 px-1 text-[9px] font-bold text-white">
                {item.badge}
              </span>
            )}
          </button>
        ))}
      </nav>

      {/* Create Folder Topic Modal */}
      {newFolderOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <form onSubmit={handleCreateFolder} className="surface-card w-full max-w-sm p-6 space-y-4">
            <h3 className="text-base font-semibold">{t.newFolder}</h3>
            <input
              type="text"
              required
              autoFocus
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder={t.folderNamePlaceholder}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm outline-none focus:border-brand-500"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewFolderOpen(false)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={creatingFolder}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 px-4 py-2 text-sm font-semibold text-white"
              >
                {creatingFolder && <Loader2 className="h-4 w-4 animate-spin" />}
                {t.create}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={t.deleteConfirmTitle}
        description={t.deleteConfirmDesc}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        onConfirm={() => deleteTarget && handleSoftDelete(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmModal
        open={Boolean(permanentDeleteTarget)}
        title={t.deleteConfirmTitle}
        description={t.deleteConfirmDesc}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        onConfirm={() => permanentDeleteTarget && handlePermanentDelete(permanentDeleteTarget)}
        onCancel={() => setPermanentDeleteTarget(null)}
      />

      <ConfirmModal
        open={logoutConfirmOpen}
        title={t.logoutConfirmTitle}
        description={t.logoutConfirmDesc}
        confirmLabel={t.logout}
        cancelLabel={t.cancel}
        onConfirm={handleLogout}
        onCancel={() => setLogoutConfirmOpen(false)}
      />
    </div>
  );
}
