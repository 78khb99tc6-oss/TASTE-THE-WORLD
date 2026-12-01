import React from 'react';
import { Award, Globe, ShieldCheck, Sparkles, TrendingUp } from 'lucide-react';
import { getCountryByCode } from '../data/countries';
import type { TranslationDict } from '../i18n/translations';
import type {
  LanguageCode,
  RecipeItem,
  TimeWindow,
  TrendingMetric,
  UserPublic,
} from '../types';
import { Avatar } from './Avatar';
import { RecipeCard } from './RecipeCard';

interface TrendingViewProps {
  recipes: RecipeItem[];
  topChefs: UserPublic[];
  risingChefs: UserPublic[];
  topByCountry: Array<{ countryCode: string; recipeCount: number; topRecipe: RecipeItem }>;
  loading: boolean;
  lang: LanguageCode;
  t: TranslationDict;
  timeWindow: TimeWindow;
  metric: TrendingMetric;
  onTimeWindowChange: (w: TimeWindow) => void;
  onMetricChange: (m: TrendingMetric) => void;
  onOpenRecipe: (id: number) => void;
  onOpenProfile: (username: string) => void;
  onToggleLike: (id: number) => void;
  onToggleSave: (id: number) => void;
  onToggleFollow: (userId: number) => void;
}

export const TrendingView: React.FC<TrendingViewProps> = ({
  recipes,
  topChefs,
  risingChefs,
  topByCountry,
  loading,
  lang,
  t,
  timeWindow,
  metric,
  onTimeWindowChange,
  onMetricChange,
  onOpenRecipe,
  onOpenProfile,
  onToggleLike,
  onToggleSave,
  onToggleFollow,
}) => {
  const timeWindows: Array<{ id: TimeWindow; label: string }> = [
    { id: 'today', label: t.timeToday },
    { id: 'week', label: t.timeWeek },
    { id: 'month', label: t.timeMonth },
    { id: 'year', label: t.timeYear },
    { id: 'all', label: t.timeAll },
  ];

  const metrics: Array<{ id: TrendingMetric; label: string }> = [
    { id: 'trending', label: t.metricTrending },
    { id: 'likes', label: t.metricLikes },
    { id: 'views', label: t.metricViews },
    { id: 'saves', label: t.metricSaves },
    { id: 'comments', label: t.metricComments },
  ];

  return (
    <div className="space-y-10">
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-6">
        <div>
          <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 text-xs font-medium mb-2">
            <TrendingUp className="w-4 h-4" aria-hidden="true" />
            <span>{t.slogan}</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-zinc-900 dark:text-zinc-100">
            {t.trendingNow}
          </h1>
          <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <span>{t.antiSpamNotice}</span>
          </p>
        </div>

        {/* Time Window Filter */}
        <div
          className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800 self-start lg:self-auto overflow-x-auto max-w-full"
          role="group"
          aria-label="Time window"
        >
          {timeWindows.map((tw) => (
            <button
              key={tw.id}
              type="button"
              onClick={() => onTimeWindowChange(tw.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                timeWindow === tw.id
                  ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              {tw.label}
            </button>
          ))}
        </div>
      </header>

      {/* Ranking Metric Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar" role="tablist">
        {metrics.map((m) => (
          <button
            key={m.id}
            type="button"
            role="tab"
            aria-selected={metric === m.id}
            onClick={() => onMetricChange(m.id)}
            className={`px-4 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
              metric === m.id
                ? 'bg-emerald-700 text-white border-emerald-700'
                : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-zinc-400'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Ranked Recipes Grid or Transparent Insufficient Data Notice */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-80 rounded-2xl bg-zinc-200/70 dark:bg-zinc-800/60 animate-pulse"
            />
          ))}
        </div>
      ) : recipes.length === 0 ? (
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-10 text-center space-y-2">
          <p className="font-display text-xl font-semibold text-zinc-900 dark:text-zinc-100">
            {t.insufficientTrendingData}
          </p>
          <button
            type="button"
            onClick={() => onTimeWindowChange('all')}
            className="mt-2 px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold"
          >
            {t.timeAll}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {recipes.map((recipe, index) => (
            <RecipeCard
              key={recipe.id}
              recipe={recipe}
              lang={lang}
              t={t}
              rankIndex={index}
              onOpenRecipe={onOpenRecipe}
              onOpenProfile={onOpenProfile}
              onToggleLike={onToggleLike}
              onToggleSave={onToggleSave}
            />
          ))}
        </div>
      )}

      {/* Top Recipes by Country */}
      {topByCountry.length > 0 && (
        <section className="space-y-4 pt-4 border-t border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
            <h2 className="font-display text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
              {t.topByCountryTitle}
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {topByCountry.map((entry) => {
              const c = getCountryByCode(entry.countryCode);
              return (
                <button
                  key={entry.countryCode}
                  type="button"
                  onClick={() => onOpenRecipe(entry.topRecipe.id)}
                  className="text-left bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4 hover:border-emerald-600 transition-colors space-y-2"
                >
                  <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                    <span className="font-medium text-zinc-800 dark:text-zinc-200">
                      {c.flag} {lang === 'de' ? c.nameDe : c.nameEn}
                    </span>
                    <span className="tabular-nums">
                      {entry.recipeCount} {t.recipesLabel}
                    </span>
                  </div>
                  <p className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100 line-clamp-2">
                    {entry.topRecipe.translations[lang]?.title || entry.topRecipe.title}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                    {entry.topRecipe.likesCount} {t.likesLabel} · {entry.topRecipe.viewsCount}{' '}
                    {t.viewsLabel}
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Most Popular Chefs Leaderboard */}
      <section className="space-y-4 pt-4 border-t border-zinc-200 dark:border-zinc-800">
        <div className="flex items-center gap-2">
          <Award className="w-5 h-5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <h2 className="font-display text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
            {t.topChefsTitle}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {topChefs.map((chef, idx) => {
            const c = getCountryByCode(chef.countryCode);
            return (
              <div
                key={chef.id}
                className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start gap-3">
                  <Avatar
                    src={chef.avatarUrl}
                    name={chef.displayName}
                    size="lg"
                    accentColor={chef.profileColor}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                      #{idx + 1} · {c.flag} {lang === 'de' ? c.nameDe : c.nameEn}
                    </p>
                    <button
                      type="button"
                      onClick={() => onOpenProfile(chef.username)}
                      className="text-left font-display text-base font-semibold text-zinc-900 dark:text-zinc-100 hover:text-emerald-700 dark:hover:text-emerald-400 truncate block w-full"
                    >
                      {chef.displayName}
                    </button>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                      @{chef.username}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-400 tabular-nums">
                  <span>
                    {chef.followersCount} {t.followersLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {chef.totalLikesReceived} {t.likesLabel}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleFollow(chef.id)}
                  className={`w-full py-2 px-3 rounded-lg text-xs font-medium transition-colors ${
                    chef.isFollowing
                      ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200'
                      : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                  }`}
                >
                  {chef.isFollowing ? t.unfollow : t.follow}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Rising New Chefs */}
      {risingChefs.length > 0 && (
        <section className="space-y-4 pt-4 border-t border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <Sparkles
              className="w-5 h-5 text-emerald-700 dark:text-emerald-400"
              aria-hidden="true"
            />
            <h2 className="font-display text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
              {t.risingChefsTitle}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {risingChefs.map((chef) => {
              const c = getCountryByCode(chef.countryCode);
              return (
                <div
                  key={`rising-${chef.id}`}
                  className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4 flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => onOpenProfile(chef.username)}
                    className="flex items-center gap-3 min-w-0 text-left"
                  >
                    <Avatar
                      src={chef.avatarUrl}
                      name={chef.displayName}
                      size="md"
                      accentColor={chef.profileColor}
                    />
                    <div className="min-w-0">
                      <p className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                        {chef.displayName}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate tabular-nums">
                        {c.flag} · {chef.recipesCount} {t.recipesLabel} · {chef.totalLikesReceived}{' '}
                        {t.likesLabel}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFollow(chef.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium shrink-0 ${
                      chef.isFollowing
                        ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200'
                        : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                    }`}
                  >
                    {chef.isFollowing ? t.unfollow : t.follow}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
