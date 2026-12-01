import React from 'react';
import { Bell, Check, X } from 'lucide-react';
import type { TranslationDict } from '../i18n/translations';
import type { NotificationItem } from '../types';
import { Avatar } from './Avatar';

interface NotificationsPanelProps {
  isOpen: boolean;
  notifications: NotificationItem[];
  t: TranslationDict;
  onClose: () => void;
  onMarkAllRead: () => void;
  onOpenRecipe: (recipeId: number) => void;
  onOpenProfile: (username: string) => void;
}

export const NotificationsPanel: React.FC<NotificationsPanelProps> = ({
  isOpen,
  notifications,
  t,
  onClose,
  onMarkAllRead,
  onOpenRecipe,
  onOpenProfile,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={t.notificationsTitle}
    >
      <div className="w-full max-w-md bg-white dark:bg-zinc-900 h-full border-l border-zinc-200 dark:border-zinc-800 flex flex-col shadow-2xl">
        <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <h2 className="font-display text-lg font-semibold">{t.notificationsTitle}</h2>
          </div>
          <div className="flex items-center gap-2">
            {notifications.some((n) => !n.isRead) && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" />
                {t.markAllRead}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="p-2 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800">
          {notifications.length === 0 ? (
            <p className="p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
              {t.noNotifications}
            </p>
          ) : (
            notifications.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  if (n.recipeId) {
                    onOpenRecipe(n.recipeId);
                  } else {
                    onOpenProfile(n.actorUsername);
                  }
                  onClose();
                }}
                className={`w-full text-left p-4 flex items-start gap-3 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition-colors ${
                  !n.isRead ? 'bg-emerald-50/50 dark:bg-emerald-950/20' : ''
                }`}
              >
                <Avatar src={n.actorAvatar} name={n.actorName} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-zinc-800 dark:text-zinc-200 leading-snug">
                    {n.message}
                  </p>
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                    {new Date(n.createdAt).toLocaleDateString()}
                  </p>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
