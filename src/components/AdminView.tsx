import React from 'react';
import {
  Check,
  Shield,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import type { TranslationDict } from '../i18n/translations';
import { api } from '../lib/api';
import type {
  AdSlotItem,
  AdminReportItem,
  LanguageCode,
  RecipeItem,
  UserPrivate,
  UserPublic,
} from '../types';

interface AdminViewProps {
  currentUser: UserPrivate | null;
  lang: LanguageCode;
  t: TranslationDict;
  onUserUpdated: (u: UserPrivate) => void;
  onSpotlightsChanged: () => void;
  onRequireAuth: () => void;
  onOpenRecipe: (id: number) => void;
}

export const AdminView: React.FC<AdminViewProps> = ({
  currentUser,
  lang,
  t,
  onUserUpdated,
  onSpotlightsChanged,
  onRequireAuth,
  onOpenRecipe,
}) => {
  const [status, setStatus] = React.useState<{
    hasAdmin: boolean;
    isAdmin: boolean;
    requiresPasscode: boolean;
  } | null>(null);
  const [passcode, setPasscode] = React.useState('');
  const [claimError, setClaimError] = React.useState('');

  const [overview, setOverview] = React.useState<{
    stats: {
      users: number;
      publishedRecipes: number;
      draftRecipes: number;
      openReports: number;
      activeAdSlots: number;
    };
    users: Array<UserPublic & { email: string }>;
    reports: AdminReportItem[];
    recipes: RecipeItem[];
    curations: Record<string, { targetId: number; note: string }>;
    adSlots: AdSlotItem[];
  } | null>(null);

  const [rotdId, setRotdId] = React.useState<number>(0);
  const [rotdNote, setRotdNote] = React.useState('');
  const [cotwId, setCotwId] = React.useState<number>(0);
  const [cotwNote, setCotwNote] = React.useState('');

  const [adPartner, setAdPartner] = React.useState('');
  const [adHeadline, setAdHeadline] = React.useState('');
  const [adUrl, setAdUrl] = React.useState('');
  const [adError, setAdError] = React.useState('');

  const loadAdmin = React.useCallback(async () => {
    const st = await api.getAdminStatus();
    setStatus(st);
    if (st.isAdmin) {
      const ov = await api.getAdminOverview();
      setOverview(ov);
      setRotdId(ov.curations.recipe_of_the_day?.targetId || 0);
      setRotdNote(ov.curations.recipe_of_the_day?.note || '');
      setCotwId(ov.curations.chef_of_the_week?.targetId || 0);
      setCotwNote(ov.curations.chef_of_the_week?.note || '');
    } else {
      setOverview(null);
    }
  }, []);

  React.useEffect(() => {
    loadAdmin().catch(() => {});
  }, [loadAdmin, currentUser?.id, currentUser?.role]);

  if (!status) {
    return (
      <div className="h-48 rounded-2xl bg-zinc-200/70 dark:bg-zinc-800/60 animate-pulse" />
    );
  }

  if (!currentUser) {
    return (
      <div className="max-w-lg mx-auto bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-8 text-center space-y-4">
        <Shield className="w-8 h-8 mx-auto text-emerald-700 dark:text-emerald-400" />
        <h1 className="font-display text-2xl font-semibold">{t.adminPanelTitle}</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {lang === 'de'
            ? 'Bitte melde dich zuerst an, um auf den geschützten Verwaltungsbereich zuzugreifen.'
            : 'Please sign in first to access the protected administration area.'}
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="px-5 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-semibold"
        >
          {t.signIn}
        </button>
      </div>
    );
  }

  if (!status.isAdmin) {
    if (!status.hasAdmin) {
      return (
        <div className="max-w-lg mx-auto bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-8 space-y-4">
          <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
            <Shield className="w-5 h-5" />
            <h1 className="font-display text-2xl font-semibold">{t.claimAdminTitle}</h1>
          </div>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {lang === 'de'
              ? 'Es wurde noch kein Plattform-Administrator festgelegt. Übernimm einmalig die Admin-Rolle mit deinem Konto (@' +
                currentUser.username +
                ').'
              : 'No platform administrator has been assigned yet. Claim the initial admin role for your account (@' +
                currentUser.username +
                ').'}
          </p>
          {claimError && <p className="text-xs text-rose-600">{claimError}</p>}
          {status.requiresPasscode && (
            <input
              type="password"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="ADMIN_PASSCODE"
              className="w-full px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
            />
          )}
          <button
            type="button"
            onClick={async () => {
              setClaimError('');
              try {
                const res = await api.claimAdmin(passcode || undefined);
                onUserUpdated(res.user);
                await loadAdmin();
              } catch (err) {
                setClaimError(err instanceof Error ? err.message : 'Claim failed.');
              }
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold"
          >
            {t.claimAdminBtn}
          </button>
        </div>
      );
    }

    return (
      <div className="max-w-lg mx-auto bg-white dark:bg-zinc-900 rounded-2xl border border-rose-200 dark:border-rose-900 p-8 text-center space-y-3">
        <ShieldAlert className="w-8 h-8 mx-auto text-rose-600" />
        <h1 className="font-display text-2xl font-semibold">{t.adminPanelTitle}</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {lang === 'de'
            ? 'Zugriff verweigert (403). Dieser Bereich ist nur für Administratoren freigegeben.'
            : 'Access restricted (403). Administrator privileges are required for this area.'}
        </p>
      </div>
    );
  }

  if (!overview) return null;

  return (
    <div className="space-y-8">
      <header className="border-b border-zinc-200 dark:border-zinc-800 pb-5">
        <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 text-xs font-semibold mb-1">
          <Shield className="w-4 h-4" />
          <span>@{currentUser.username} · ADMIN</span>
        </div>
        <h1 className="font-display text-3xl font-semibold text-zinc-900 dark:text-zinc-100">
          {t.adminPanelTitle}
        </h1>
      </header>

      {/* Real Database Counts */}
      <section className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        {[
          [overview.stats.users, t.usersManagementTitle],
          [overview.stats.publishedRecipes, t.profileRecipesTab],
          [overview.stats.draftRecipes, t.profileDraftsTab],
          [overview.stats.openReports, t.reportsQueueTitle],
          [overview.stats.activeAdSlots, t.adSlotsTitle],
        ].map(([val, label]) => (
          <div
            key={String(label)}
            className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4"
          >
            <p className="font-mono text-2xl font-semibold tabular-nums">{val}</p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{label}</p>
          </div>
        ))}
      </section>

      {/* Spotlight Curations */}
      <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 space-y-5">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
          <h2 className="font-display text-xl font-semibold">{t.curationsTitle}</h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-2.5">
            <label htmlFor="admin-rotd" className="block text-xs font-semibold">
              {t.recipeOfTheDayTitle}
            </label>
            <select
              id="admin-rotd"
              value={rotdId}
              onChange={(e) => setRotdId(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
            >
              <option value={0}>Auto ({t.communityPick})</option>
              {overview.recipes.map((r) => (
                <option key={r.id} value={r.id}>
                  #{r.id} · {r.title}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={rotdNote}
              onChange={(e) => setRotdNote(e.target.value)}
              placeholder={lang === 'de' ? 'Kurze Begründung (optional)' : 'Editorial note (optional)'}
              className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs"
            />
            <button
              type="button"
              onClick={async () => {
                await api.saveCuration('recipe_of_the_day', rotdId, rotdNote);
                onSpotlightsChanged();
                await loadAdmin();
              }}
              className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold"
            >
              {lang === 'de' ? 'Rezept des Tages speichern' : 'Save Recipe of the Day'}
            </button>
          </div>

          <div className="space-y-2.5">
            <label htmlFor="admin-cotw" className="block text-xs font-semibold">
              {t.chefOfTheWeekTitle}
            </label>
            <select
              id="admin-cotw"
              value={cotwId}
              onChange={(e) => setCotwId(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
            >
              <option value={0}>Auto ({t.communityPick})</option>
              {overview.users
                .filter((u) => !u.isSuspended)
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.displayName} (@{u.username})
                  </option>
                ))}
            </select>
            <input
              type="text"
              value={cotwNote}
              onChange={(e) => setCotwNote(e.target.value)}
              placeholder={lang === 'de' ? 'Kurze Begründung (optional)' : 'Editorial note (optional)'}
              className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs"
            />
            <button
              type="button"
              onClick={async () => {
                await api.saveCuration('chef_of_the_week', cotwId, cotwNote);
                onSpotlightsChanged();
                await loadAdmin();
              }}
              className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold"
            >
              {lang === 'de' ? 'Koch der Woche speichern' : 'Save Chef of the Week'}
            </button>
          </div>
        </div>
      </section>

      {/* Reports Queue */}
      <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 space-y-4">
        <h2 className="font-display text-xl font-semibold">{t.reportsQueueTitle}</h2>
        {overview.reports.length === 0 ? (
          <p className="text-sm text-zinc-500">
            {lang === 'de' ? 'Keine Meldungen vorhanden.' : 'No reports in queue.'}
          </p>
        ) : (
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {overview.reports.map((rp) => (
              <div
                key={rp.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                    [{rp.targetType.toUpperCase()} #{rp.targetId}] · {rp.reason}
                  </p>
                  <p className="text-zinc-500 dark:text-zinc-400">
                    @{rp.reporterUsername} · {rp.status}
                    {rp.details ? ` · "${rp.details}"` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {rp.targetType === 'recipe' && (
                    <>
                      <button
                        type="button"
                        onClick={() => onOpenRecipe(rp.targetId)}
                        className="px-2.5 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700"
                      >
                        {t.seeAll}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.adminDeleteRecipe(rp.targetId);
                          await api.updateReportStatus(rp.id, 'resolved');
                          await loadAdmin();
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-700 text-white inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" />
                        {t.deleteRecipe}
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      await api.updateReportStatus(rp.id, 'resolved');
                      await loadAdmin();
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-700 text-white inline-flex items-center gap-1"
                  >
                    <Check className="w-3 h-3" />
                    Resolve
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await api.updateReportStatus(rp.id, 'dismissed');
                      await loadAdmin();
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 inline-flex items-center gap-1"
                  >
                    <X className="w-3 h-3" />
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Users Management */}
      <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 space-y-4">
        <h2 className="font-display text-xl font-semibold">{t.usersManagementTitle}</h2>
        <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {overview.users.map((u) => (
            <div
              key={u.id}
              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
            >
              <div>
                <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {u.displayName} (@{u.username}) ·{' '}
                  <span className="uppercase font-mono">{u.role}</span>
                </p>
                <p className="text-zinc-500 dark:text-zinc-400">
                  {u.email} · {u.emailVerified ? t.emailVerifiedBadge : t.emailUnverifiedBadge} ·{' '}
                  {u.recipesCount} {t.recipesLabel}
                </p>
              </div>
              {u.id !== currentUser.id && (
                <button
                  type="button"
                  onClick={async () => {
                    await api.toggleUserSuspend(u.id);
                    await loadAdmin();
                  }}
                  className={`px-3 py-1.5 rounded-lg font-medium inline-flex items-center gap-1.5 self-start sm:self-auto ${
                    u.isSuspended
                      ? 'bg-emerald-700 text-white'
                      : 'border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-400'
                  }`}
                >
                  {u.isSuspended ? (
                    <>
                      <UserCheck className="w-3.5 h-3.5" />
                      {lang === 'de' ? 'Entsperren' : 'Unsuspend'}
                    </>
                  ) : (
                    <>
                      <UserX className="w-3.5 h-3.5" />
                      {lang === 'de' ? 'Sperren' : 'Suspend'}
                    </>
                  )}
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Technical Ad / Partner Slots (starts empty — no fabricated ads or fake revenue) */}
      <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 space-y-4">
        <h2 className="font-display text-xl font-semibold">{t.adSlotsTitle}</h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setAdError('');
            try {
              await api.createAdSlot({
                slotName: 'home_feed',
                partnerName: adPartner,
                headline: adHeadline,
                targetUrl: adUrl,
                isActive: true,
              });
              setAdPartner('');
              setAdHeadline('');
              setAdUrl('');
              onSpotlightsChanged();
              await loadAdmin();
            } catch (err) {
              setAdError(err instanceof Error ? err.message : 'Failed to create slot.');
            }
          }}
          className="grid grid-cols-1 sm:grid-cols-4 gap-2"
        >
          <input
            type="text"
            required
            value={adPartner}
            onChange={(e) => setAdPartner(e.target.value)}
            placeholder={lang === 'de' ? 'Partnername' : 'Partner Name'}
            className="px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs"
          />
          <input
            type="text"
            required
            value={adHeadline}
            onChange={(e) => setAdHeadline(e.target.value)}
            placeholder={lang === 'de' ? 'Hinweistext' : 'Headline'}
            className="px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs"
          />
          <input
            type="url"
            required
            value={adUrl}
            onChange={(e) => setAdUrl(e.target.value)}
            placeholder="https://..."
            className="px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold"
          >
            + Add Slot
          </button>
        </form>
        {adError && <p className="text-xs text-rose-600">{adError}</p>}

        {overview.adSlots.length === 0 ? (
          <p className="text-xs text-zinc-500 dark:text-zinc-400">{t.noAdSlots}</p>
        ) : (
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {overview.adSlots.map((slot) => (
              <div key={slot.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-semibold">
                    {slot.partnerName} — {slot.headline}
                  </p>
                  <p className="text-zinc-500">{slot.targetUrl}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await api.toggleAdSlot(slot.id, !slot.isActive);
                      onSpotlightsChanged();
                      await loadAdmin();
                    }}
                    className={`px-3 py-1 rounded-lg font-medium ${
                      slot.isActive
                        ? 'bg-emerald-700 text-white'
                        : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    {slot.isActive ? 'Active' : 'Paused'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await api.deleteAdSlot(slot.id);
                      onSpotlightsChanged();
                      await loadAdmin();
                    }}
                    className="p-1.5 text-rose-600"
                    aria-label="Delete slot"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
