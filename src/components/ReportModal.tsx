import React from 'react';
import { X } from 'lucide-react';
import { api } from '../lib/api';
import type { LanguageCode } from '../types';

interface ReportModalProps {
  target: { type: 'recipe' | 'comment' | 'user'; id: number; label: string } | null;
  lang: LanguageCode;
  onClose: () => void;
  onRequireAuth: () => void;
  isSignedIn: boolean;
}

export const ReportModal: React.FC<ReportModalProps> = ({
  target,
  lang,
  onClose,
  onRequireAuth,
  isSignedIn,
}) => {
  const [reason, setReason] = React.useState('spam');
  const [details, setDetails] = React.useState('');
  const [done, setDone] = React.useState(false);
  const [error, setError] = React.useState('');

  if (!target) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!target) return;
    if (!isSignedIn) {
      onRequireAuth();
      return;
    }
    setError('');
    try {
      await api.submitReport({
        targetType: target.type,
        targetId: target.id,
        reason,
        details,
      });
      setDone(true);
      setTimeout(() => {
        setDone(false);
        setDetails('');
        onClose();
      }, 1200);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Report failed');
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-title"
    >
      <div className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h2 id="report-title" className="font-display text-xl font-semibold">
            {lang === 'de' ? 'Inhalt melden' : 'Report Content'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {done ? (
          <p className="text-sm text-emerald-700 dark:text-emerald-400 font-medium py-4">
            {lang === 'de'
              ? 'Vielen Dank. Deine Meldung wurde an die Moderation übermittelt.'
              : 'Thank you. Your report has been recorded for moderation.'}
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">{target.label}</p>
            {error && <p className="text-xs text-rose-600">{error}</p>}
            <div>
              <label
                htmlFor="report-reason"
                className="block text-sm font-medium mb-1 text-zinc-700 dark:text-zinc-300"
              >
                {lang === 'de' ? 'Grund' : 'Reason'}
              </label>
              <select
                id="report-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
              >
                <option value="spam">
                  {lang === 'de' ? 'Spam oder Fake-Account' : 'Spam or fake account'}
                </option>
                <option value="copyright">
                  {lang === 'de' ? 'Urheberrechtsverletzung' : 'Copyright / stolen photo'}
                </option>
                <option value="harassment">
                  {lang === 'de' ? 'Unangemessenes Verhalten' : 'Harassment or abusive content'}
                </option>
                <option value="safety">
                  {lang === 'de' ? 'Fehlende Allergen-/Sicherheitshinweise' : 'Safety / allergen concern'}
                </option>
              </select>
            </div>
            <div>
              <label
                htmlFor="report-details"
                className="block text-sm font-medium mb-1 text-zinc-700 dark:text-zinc-300"
              >
                {lang === 'de' ? 'Details (optional)' : 'Details (optional)'}
              </label>
              <textarea
                id="report-details"
                rows={3}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-sm border border-zinc-300 dark:border-zinc-700"
              >
                {lang === 'de' ? 'Abbrechen' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-sm font-medium bg-rose-700 hover:bg-rose-800 text-white"
              >
                {lang === 'de' ? 'Meldung senden' : 'Submit Report'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
