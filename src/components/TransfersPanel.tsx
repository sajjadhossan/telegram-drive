import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  Pause,
  Play,
  Upload,
  X,
} from 'lucide-react';
import { formatBytes, formatSpeed } from '../core/chunking';
import type { Translations } from '../core/i18n';
import type { TransferTask } from '../core/types';

interface TransfersPanelProps {
  t: Translations;
  tasks: TransferTask[];
  onPause: (taskId: string) => void;
  onResume: (taskId: string) => void;
  onCancel: (taskId: string) => void;
}

export const TransfersPanel: React.FC<TransfersPanelProps> = ({
  t,
  tasks,
  onPause,
  onResume,
  onCancel,
}) => {
  if (tasks.length === 0) {
    return (
      <div className="surface-card p-10 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400">
          <Upload className="h-6 w-6" />
        </div>
        <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
          {t.emptyTransfersTitle}
        </h3>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t.emptyTransfersDesc}</p>
      </div>
    );
  }

  const statusLabel = (task: TransferTask) => {
    switch (task.status) {
      case 'queued':
        return t.statusQueued;
      case 'running':
        return t.statusRunning;
      case 'paused':
        return t.statusPaused;
      case 'flood_wait':
        return `${t.statusFloodWait} (${task.floodWaitSeconds ?? 0}s)`;
      case 'completed':
        return t.statusCompleted;
      case 'failed':
        return t.statusFailed;
      case 'cancelled':
        return t.statusCancelled;
    }
  };

  return (
    <div className="space-y-3">
      {tasks.map((task) => {
        const pct = task.totalBytes > 0 ? Math.min(100, (task.transferredBytes / task.totalBytes) * 100) : 0;
        const active = task.status === 'running' || task.status === 'paused' || task.status === 'flood_wait';

        return (
          <div key={task.id} className="surface-card p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    task.status === 'completed'
                      ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
                      : task.status === 'failed'
                        ? 'bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400'
                        : task.status === 'flood_wait'
                          ? 'bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400'
                          : 'bg-blue-100 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400'
                  }`}
                >
                  {task.status === 'completed' ? (
                    <CheckCircle2 className="h-5 w-5" />
                  ) : task.status === 'failed' ? (
                    <AlertCircle className="h-5 w-5" />
                  ) : task.status === 'flood_wait' ? (
                    <Clock className="h-5 w-5" />
                  ) : task.type === 'upload' ? (
                    <Upload className="h-4 w-4" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                </div>

                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {task.fileName}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {task.folderTitle} · {formatBytes(task.transferredBytes)} / {formatBytes(task.totalBytes)}
                    {task.totalParts > 0 && ` · ${t.partProgress} ${task.currentPart}/${task.totalParts}`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {task.type === 'upload' && task.status === 'running' && (
                  <button
                    type="button"
                    onClick={() => onPause(task.id)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    title={t.pause}
                  >
                    <Pause className="h-4 w-4" />
                  </button>
                )}
                {task.type === 'upload' && task.status === 'paused' && (
                  <button
                    type="button"
                    onClick={() => onResume(task.id)}
                    className="rounded-lg p-1.5 text-brand-600 hover:bg-blue-50 dark:hover:bg-slate-800"
                    title={t.resume}
                  >
                    <Play className="h-4 w-4" />
                  </button>
                )}
                {active && (
                  <button
                    type="button"
                    onClick={() => onCancel(task.id)}
                    className="rounded-lg p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                    title={t.cancel}
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  task.status === 'completed'
                    ? 'bg-emerald-500'
                    : task.status === 'failed'
                      ? 'bg-red-500'
                      : task.status === 'flood_wait'
                        ? 'bg-amber-500'
                        : 'bg-brand-600'
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>

            <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>{statusLabel(task)}</span>
              <span>
                {task.status === 'running' ? `${formatSpeed(task.speedBytesPerSec)} · ` : ''}
                {pct.toFixed(0)}%
              </span>
            </div>

            {task.errorMessage && (
              <p className="mt-2 rounded-lg bg-red-50 dark:bg-red-950/40 px-2.5 py-1.5 text-xs text-red-700 dark:text-red-300">
                {task.errorMessage}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
};
