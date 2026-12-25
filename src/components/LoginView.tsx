import React, { useState } from 'react';
import { Cloud, Globe, KeyRound, Loader2, Lock, Phone, ShieldCheck } from 'lucide-react';
import type { Translations } from '../core/i18n';
import type { ApiCredentials, AppLanguage } from '../core/types';

export type LoginStep = 'phone' | 'otp' | '2fa';

interface LoginViewProps {
  t: Translations;
  language: AppLanguage;
  onToggleLanguage: () => void;
  initialCreds: ApiCredentials | null;
  step: LoginStep;
  busy: boolean;
  statusMessage?: string;
  error?: string;
  onSendOtp: (creds: ApiCredentials, phone: string) => Promise<void>;
  onVerifyOtp: (code: string) => Promise<void>;
  onVerify2FA: (password: string) => Promise<void>;
  onBackToPhone: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  t,
  language,
  onToggleLanguage,
  initialCreds,
  step,
  busy,
  statusMessage,
  error,
  onSendOtp,
  onVerifyOtp,
  onVerify2FA,
  onBackToPhone,
}) => {
  const [apiId, setApiId] = useState(initialCreds?.apiId ? String(initialCreds.apiId) : '');
  const [apiHash, setApiHash] = useState(initialCreds?.apiHash ?? '');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 'phone') {
      await onSendOtp({ apiId: Number(apiId.trim()), apiHash: apiHash.trim() }, phone.trim());
    } else if (step === 'otp') {
      await onVerifyOtp(otp.trim());
    } else {
      await onVerify2FA(password);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50/40 to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 p-4">
      <div className="surface-card w-full max-w-md p-6 sm:p-8 shadow-xl">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-md shadow-blue-500/20">
              <Cloud className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white leading-tight">
                {t.appName}
              </h1>
              <span className="text-xs font-medium text-brand-600 dark:text-blue-400">
                MTProto Client API
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleLanguage}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <Globe className="h-3.5 w-3.5" />
            {language === 'bn' ? 'EN' : 'বাংলা'}
          </button>
        </div>

        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{t.loginTitle}</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          {t.loginSubtitle}
        </p>

        <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200/70 dark:border-blue-900 p-3 text-xs text-blue-800 dark:text-blue-300">
          <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{t.noSavedMessagesNote}</span>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {step === 'phone' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  {t.apiIdLabel}
                </label>
                <div className="relative">
                  <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="number"
                    required
                    value={apiId}
                    onChange={(e) => setApiId(e.target.value)}
                    placeholder="12345678"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 pl-10 pr-3 py-2.5 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  {t.apiHashLabel}
                </label>
                <input
                  type="text"
                  required
                  value={apiHash}
                  onChange={(e) => setApiHash(e.target.value)}
                  placeholder="0123456789abcdef..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{t.apiIdHint}</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  {t.phoneLabel}
                </label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+8801XXXXXXXXX"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 pl-10 pr-3 py-2.5 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 outline-none"
                  />
                </div>
              </div>
            </>
          )}

          {step === 'otp' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t.otpLabel}
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                autoFocus
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="12345"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-center text-lg tracking-widest font-semibold focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 outline-none"
              />
            </div>
          )}

          {step === '2fa' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t.twoFactorLabel}
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  required
                  autoFocus
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 pl-10 pr-3 py-2.5 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 outline-none"
                />
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 p-3 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {statusMessage && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 p-3 text-xs text-emerald-700 dark:text-emerald-300">
              <Loader2 className="h-4 w-4 animate-spin shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-60 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {step === 'phone' ? t.sendOtp : step === 'otp' ? t.verifyOtp : t.submitPassword}
          </button>

          {step !== 'phone' && (
            <button
              type="button"
              disabled={busy}
              onClick={onBackToPhone}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              {t.backToPhone}
            </button>
          )}
        </form>
      </div>
    </div>
  );
};
