import React from 'react';
import {
  Award,
  Bell,
  Compass,
  ExternalLink,
  Flame,
  Globe,
  Home,
  LogOut,
  Monitor,
  Moon,
  PlusCircle,
  Search,
  Shield,
  Sparkles,
  Sun,
  User,
  Users,
} from 'lucide-react';
import { getCountryByCode } from './data/countries';
import { getTranslations, WORLD_LANGUAGES } from './i18n/translations';
import { api, getAuthToken, setAuthToken } from './lib/api';
import type {
  AdSlotItem,
  CollectionItem,
  CommentItem,
  DietaryTag,
  LanguageCode,
  NotificationItem,
  RecipeItem,
  ThemeMode,
  TimeWindow,
  TrendingMetric,
  UserPrivate,
  UserPublic,
} from './types';
import { AdminView } from './components/AdminView';
import { AuthModal } from './components/AuthModal';
import { Avatar } from './components/Avatar';
import { DiscoverView } from './components/DiscoverView';
import { NotificationsPanel } from './components/NotificationsPanel';
import { ProfileView } from './components/ProfileView';
import { RecipeCard } from './components/RecipeCard';
import { RecipeDetailView } from './components/RecipeDetailView';
import { RecipeEditorView } from './components/RecipeEditorView';
import { ReportModal } from './components/ReportModal';
import { TrendingView } from './components/TrendingView';
import { WorldMap } from './components/WorldMap';

const LANG_STORAGE_KEY = 'ttw_lang';
const THEME_STORAGE_KEY = 'ttw_theme_mode';

function readStoredLang(): LanguageCode {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY) as LanguageCode | null;
      if (saved && WORLD_LANGUAGES.some((l) => l.code === saved)) {
        return saved;
      }
    }
  } catch {
    // ignore storage errors
  }
  return 'de';
}

function readStoredThemeMode(): ThemeMode {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark' || saved === 'system') {
        return saved;
      }
    }
  } catch {
    // ignore storage errors
  }
  return 'system';
}

type AppPage =
  | 'home'
  | 'discover'
  | 'trending'
  | 'timeline'
  | 'publish'
  | 'edit'
  | 'recipe'
  | 'profile'
  | 'admin';

export default function App() {
  const [lang, setLang] = React.useState<LanguageCode>(() => readStoredLang());
  const [themeMode, setThemeMode] = React.useState<ThemeMode>(() => readStoredThemeMode());
  const [systemPrefersDark, setSystemPrefersDark] = React.useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false
  );
  const [page, setPage] = React.useState<AppPage>('home');

  const [currentUser, setCurrentUser] = React.useState<UserPrivate | null>(null);
  const [authModalOpen, setAuthModalOpen] = React.useState(false);
  const [authModalMode, setAuthModalMode] = React.useState<'login' | 'register'>('login');

  // Home & Discover datasets
  const [allRecipes, setAllRecipes] = React.useState<RecipeItem[]>([]);
  const [recommendedRecipes, setRecommendedRecipes] = React.useState<RecipeItem[]>([]);
  const [timelineRecipes, setTimelineRecipes] = React.useState<RecipeItem[]>([]);
  const [countryStats, setCountryStats] = React.useState<Record<string, number>>({});
  const [timelineSort, setTimelineSort] = React.useState<'newest' | 'relevance'>('newest');
  const [loadingRecipes, setLoadingRecipes] = React.useState(true);

  // Spotlights & technical ad slots
  const [spotlights, setSpotlights] = React.useState<{
    recipeOfTheDay: { recipe: RecipeItem; source: 'editorial' | 'community'; note: string } | null;
    chefOfTheWeek: {
      chef: UserPublic;
      score: number;
      source: 'editorial' | 'community';
      note: string;
    } | null;
    adSlots: AdSlotItem[];
  }>({
    recipeOfTheDay: null,
    chefOfTheWeek: null,
    adSlots: [],
  });

  // Discover filters
  const [query, setQuery] = React.useState('');
  const [searchMode, setSearchMode] = React.useState<'all' | 'dish' | 'ingredient' | 'chef'>('all');
  const [selectedCountry, setSelectedCountry] = React.useState('');
  const [selectedCategory, setSelectedCategory] = React.useState('');
  const [selectedDietary, setSelectedDietary] = React.useState<DietaryTag | ''>('');
  const [selectedDifficulty, setSelectedDifficulty] = React.useState('');

  // Trending state
  const [trendingRecipes, setTrendingRecipes] = React.useState<RecipeItem[]>([]);
  const [topChefs, setTopChefs] = React.useState<UserPublic[]>([]);
  const [risingChefs, setRisingChefs] = React.useState<UserPublic[]>([]);
  const [topByCountry, setTopByCountry] = React.useState<
    Array<{ countryCode: string; recipeCount: number; topRecipe: RecipeItem }>
  >([]);
  const [timeWindow, setTimeWindow] = React.useState<TimeWindow>('all');
  const [trendingMetric, setTrendingMetric] = React.useState<TrendingMetric>('trending');
  const [loadingTrending, setLoadingTrending] = React.useState(false);

  // Detail & Editor state
  const [activeRecipe, setActiveRecipe] = React.useState<RecipeItem | null>(null);
  const [activeComments, setActiveComments] = React.useState<CommentItem[]>([]);
  const [editingRecipe, setEditingRecipe] = React.useState<RecipeItem | null>(null);

  // Profile view state
  const [viewedProfile, setViewedProfile] = React.useState<{
    user: UserPublic;
    recipes: RecipeItem[];
    drafts: RecipeItem[];
    savedRecipes: RecipeItem[];
    collections: CollectionItem[];
  } | null>(null);

  // Notifications & Reporting
  const [notifications, setNotifications] = React.useState<NotificationItem[]>([]);
  const [notificationsOpen, setNotificationsOpen] = React.useState(false);
  const [reportTarget, setReportTarget] = React.useState<{
    type: 'recipe' | 'comment' | 'user';
    id: number;
    label: string;
  } | null>(null);

  const [homeHeroQuery, setHomeHeroQuery] = React.useState('');

  const t = React.useMemo(() => getTranslations(lang), [lang]);

  // Listen to OS system color scheme changes
  React.useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const effectiveDark =
    themeMode === 'dark' || (themeMode === 'system' && systemPrefersDark);

  // Sync Tailwind dark class & HTML lang attribute
  React.useEffect(() => {
    document.documentElement.classList.toggle('dark', effectiveDark);
    document.documentElement.lang = lang;
  }, [effectiveDark, lang]);

  // Dynamic SEO page title
  React.useEffect(() => {
    if (page === 'recipe' && activeRecipe) {
      document.title = `${activeRecipe.title} — Taste the World`;
    } else if (page === 'profile' && viewedProfile) {
      document.title = `${viewedProfile.user.displayName} (@${viewedProfile.user.username}) — Taste the World`;
    } else {
      document.title = `Taste the World — ${t.slogan}`;
    }
  }, [page, activeRecipe, viewedProfile, t.slogan]);

  const handleApplyThemeMode = React.useCallback(
    async (nextMode: ThemeMode) => {
      setThemeMode(nextMode);
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, nextMode);
      } catch {
        // ignore storage errors
      }
      if (currentUser) {
        try {
          const res = await api.updateProfile({ themeMode: nextMode });
          setCurrentUser(res.user);
        } catch {
          // ignore network errors during theme switch
        }
      }
    },
    [currentUser]
  );

  const handleChangeLang = React.useCallback(
    async (nextLang: LanguageCode) => {
      setLang(nextLang);
      try {
        window.localStorage.setItem(LANG_STORAGE_KEY, nextLang);
      } catch {
        // ignore storage errors
      }
      if (currentUser) {
        try {
          const res = await api.updateProfile({ preferredLanguage: nextLang });
          setCurrentUser(res.user);
        } catch {
          // ignore network errors
        }
      }
    },
    [currentUser]
  );

  const handleCycleThemeMode = React.useCallback(() => {
    const order: ThemeMode[] = ['light', 'dark', 'system'];
    const idx = order.indexOf(themeMode);
    const next = order[(idx + 1) % order.length];
    handleApplyThemeMode(next);
  }, [themeMode, handleApplyThemeMode]);

  const loadFeedData = React.useCallback(async () => {
    setLoadingRecipes(true);
    try {
      const [discoverRes, recRes] = await Promise.all([
        api.listRecipes({
          q: query,
          searchMode,
          country: selectedCountry,
          category: selectedCategory,
          dietary: selectedDietary,
          difficulty: selectedDifficulty,
          feed: 'discover',
        }),
        api.listRecipes({ feed: 'recommended' }),
      ]);
      setAllRecipes(discoverRes.recipes);
      setRecommendedRecipes(recRes.recipes);
    } finally {
      setLoadingRecipes(false);
    }
  }, [query, searchMode, selectedCountry, selectedCategory, selectedDietary, selectedDifficulty]);

  const loadSpotlights = React.useCallback(async () => {
    try {
      const res = await api.getSpotlights();
      setSpotlights(res);
    } catch {
      // ignore
    }
  }, []);

  const loadCountryStats = React.useCallback(async () => {
    try {
      const res = await api.getCountryStats();
      const map: Record<string, number> = {};
      for (const item of res.countries) {
        map[item.countryCode] = item.recipeCount;
      }
      setCountryStats(map);
    } catch {
      // ignore
    }
  }, []);

  const loadTrendingData = React.useCallback(async () => {
    setLoadingTrending(true);
    try {
      const res = await api.getTrending(timeWindow, trendingMetric);
      setTrendingRecipes(res.recipes);
      setTopChefs(res.topChefs);
      setRisingChefs(res.risingChefs);
      setTopByCountry(res.topByCountry);
    } finally {
      setLoadingTrending(false);
    }
  }, [timeWindow, trendingMetric]);

  const loadTimelineData = React.useCallback(async () => {
    if (!currentUser) {
      setTimelineRecipes([]);
      return;
    }
    const res = await api.listRecipes({ feed: 'following', sort: timelineSort });
    setTimelineRecipes(res.recipes);
  }, [currentUser, timelineSort]);

  const loadNotifications = React.useCallback(async () => {
    if (!currentUser) {
      setNotifications([]);
      return;
    }
    try {
      const res = await api.getNotifications();
      setNotifications(res.notifications);
    } catch {
      // ignore
    }
  }, [currentUser]);

  // Hydrate persisted user session on reload
  React.useEffect(() => {
    const token = getAuthToken();
    if (!token) return;
    let cancelled = false;
    api
      .getMe()
      .then((res) => {
        if (cancelled) return;
        setCurrentUser(res.user);
        if (res.user.themeMode) {
          setThemeMode(res.user.themeMode);
          try {
            window.localStorage.setItem(THEME_STORAGE_KEY, res.user.themeMode);
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCurrentUser(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  React.useEffect(() => {
    loadFeedData();
  }, [loadFeedData, currentUser?.id]);

  React.useEffect(() => {
    loadSpotlights();
    loadCountryStats();
  }, [loadSpotlights, loadCountryStats, currentUser?.id]);

  React.useEffect(() => {
    loadTrendingData();
  }, [loadTrendingData, currentUser?.id]);

  React.useEffect(() => {
    if (page === 'timeline') {
      loadTimelineData();
    }
  }, [page, loadTimelineData]);

  React.useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  // Support direct recipe link /?recipe=1
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const rid = Number(params.get('recipe'));
    if (Number.isInteger(rid) && rid > 0) {
      openRecipeDetail(rid);
    }
  }, []);

  async function openRecipeDetail(id: number) {
    try {
      const res = await api.getRecipe(id);
      setActiveRecipe(res.recipe);
      setActiveComments(res.comments);
      setPage('recipe');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      // ignore
    }
  }

  async function openUserProfile(username: string) {
    try {
      const res = await api.getUserProfile(username);
      setViewedProfile(res);
      setPage('profile');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      // ignore
    }
  }

  function requireAuthModal(mode: 'login' | 'register' = 'login') {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }

  async function handleToggleLike(recipeId: number) {
    if (!currentUser) {
      requireAuthModal('login');
      return;
    }
    const res = await api.toggleLike(recipeId);
    const patchList = (list: RecipeItem[]) =>
      list.map((r) =>
        r.id === recipeId ? { ...r, isLiked: res.liked, likesCount: res.likesCount } : r
      );
    setAllRecipes(patchList);
    setRecommendedRecipes(patchList);
    setTrendingRecipes(patchList);
    setTimelineRecipes(patchList);
    if (activeRecipe?.id === recipeId) {
      setActiveRecipe((prev) =>
        prev ? { ...prev, isLiked: res.liked, likesCount: res.likesCount } : prev
      );
    }
    if (viewedProfile) {
      setViewedProfile((prev) =>
        prev
          ? {
              ...prev,
              recipes: patchList(prev.recipes),
              drafts: patchList(prev.drafts),
              savedRecipes: patchList(prev.savedRecipes),
            }
          : prev
      );
    }
  }

  async function handleToggleSave(recipeId: number) {
    if (!currentUser) {
      requireAuthModal('login');
      return;
    }
    const res = await api.toggleSave(recipeId);
    const patchList = (list: RecipeItem[]) =>
      list.map((r) =>
        r.id === recipeId ? { ...r, isSaved: res.saved, savesCount: res.savesCount } : r
      );
    setAllRecipes(patchList);
    setRecommendedRecipes(patchList);
    setTrendingRecipes(patchList);
    setTimelineRecipes(patchList);
    if (activeRecipe?.id === recipeId) {
      setActiveRecipe((prev) =>
        prev ? { ...prev, isSaved: res.saved, savesCount: res.savesCount } : prev
      );
    }
  }

  async function handleToggleFollow(userId: number) {
    if (!currentUser) {
      requireAuthModal('login');
      return;
    }
    const res = await api.toggleFollow(userId);
    const patchChefs = (list: UserPublic[]) =>
      list.map((c) =>
        c.id === userId
          ? {
              ...c,
              isFollowing: res.following,
              followersCount: c.followersCount + (res.following ? 1 : -1),
            }
          : c
      );
    setTopChefs(patchChefs);
    setRisingChefs(patchChefs);
    setSpotlights((prev) =>
      prev.chefOfTheWeek && prev.chefOfTheWeek.chef.id === userId
        ? {
            ...prev,
            chefOfTheWeek: {
              ...prev.chefOfTheWeek,
              chef: {
                ...prev.chefOfTheWeek.chef,
                isFollowing: res.following,
                followersCount:
                  prev.chefOfTheWeek.chef.followersCount + (res.following ? 1 : -1),
              },
            },
          }
        : prev
    );
    if (viewedProfile && viewedProfile.user.id === userId) {
      const fresh = await api.getUserProfile(viewedProfile.user.username);
      setViewedProfile(fresh);
    }
    if (page === 'timeline') {
      loadTimelineData();
    }
  }

  function handleNavigateMyProfile() {
    if (!currentUser) {
      requireAuthModal('login');
      return;
    }
    openUserProfile(currentUser.username);
  }

  function handleNavigatePublish() {
    if (!currentUser) {
      requireAuthModal('register');
      return;
    }
    setEditingRecipe(null);
    setPage('publish');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleSignOut() {
    setAuthToken(null);
    setCurrentUser(null);
    setNotifications([]);
    if (page === 'publish' || page === 'edit' || page === 'timeline' || page === 'admin') {
      setPage('home');
    }
  }

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const themeLabel =
    themeMode === 'light' ? t.lightMode : themeMode === 'dark' ? t.darkMode : t.systemMode;
  const renderThemeIcon = (cls: string) =>
    themeMode === 'light' ? (
      <Sun className={cls} />
    ) : themeMode === 'dark' ? (
      <Moon className={cls} />
    ) : (
      <Monitor className={cls} />
    );

  return (
    <div className="min-h-screen flex flex-col bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 pb-20 md:pb-0">
      {/* Desktop Top Navigation: Strictly 3-Zone Contract */}
      <header className="hidden md:block sticky top-0 z-30 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md border-b border-zinc-200 dark:border-zinc-800">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setPage('home')}
            className="font-display text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
          >
            {t.brand}
          </button>

          {/* Zone 2: 5 Concise Single-Line Navigation Links */}
          <nav className="flex items-center gap-7 text-sm font-medium" aria-label="Main navigation">
            {(
              [
                ['home', t.navHome],
                ['discover', t.navDiscover],
                ['trending', t.navTrending],
                ['timeline', t.navTimeline],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  if (id === 'timeline' && !currentUser) {
                    requireAuthModal('login');
                    return;
                  }
                  setPage(id);
                }}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  page === id
                    ? 'border-emerald-700 text-zinc-900 dark:text-zinc-100 dark:border-emerald-400'
                    : 'border-transparent text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={handleNavigateMyProfile}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                page === 'profile'
                  ? 'border-emerald-700 text-zinc-900 dark:text-zinc-100 dark:border-emerald-400'
                  : 'border-transparent text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              {t.navProfile}
            </button>
          </nav>

          {/* Zone 3: Single Primary Action CTA */}
          <div className="shrink-0">
            {currentUser ? (
              <button
                type="button"
                onClick={handleNavigatePublish}
                className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
              >
                + {t.publishCta}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => requireAuthModal('login')}
                className="px-4 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 text-xs font-semibold whitespace-nowrap shrink-0 transition-opacity"
              >
                {t.signIn}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Compact Sticky Top Bar (<= 52px) */}
      <header className="md:hidden sticky top-0 z-30 h-[52px] px-4 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setPage('home')}
          className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-100 whitespace-nowrap truncate"
        >
          {t.brand}
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <select
            aria-label="Select language"
            value={lang}
            onChange={(e) => handleChangeLang(e.target.value as LanguageCode)}
            className="px-2 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium"
          >
            {WORLD_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.flag} {l.code.toUpperCase()}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleCycleThemeMode}
            aria-label={`${t.themeModeLabel}: ${themeLabel}`}
            title={`${t.themeModeLabel}: ${themeLabel}`}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-zinc-600 dark:text-zinc-300"
          >
            {renderThemeIcon('w-4 h-4')}
          </button>

          {currentUser ? (
            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              aria-label={t.notificationsTitle}
              className="relative min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-zinc-600 dark:text-zinc-300"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-600" />
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => requireAuthModal('login')}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium"
            >
              {t.signIn}
            </button>
          )}
        </div>
      </header>

      {/* Desktop Contextual Utility Strip (Language, Theme, Notifications, Account Switch) */}
      <div className="hidden md:block border-b border-zinc-200/70 dark:border-zinc-800/70 bg-zinc-50 dark:bg-zinc-950">
        <div className="max-w-7xl mx-auto px-6 py-2 flex items-center justify-between gap-4 text-xs text-zinc-600 dark:text-zinc-400">
          <span>{t.slogan}</span>

          <div className="flex items-center gap-4">
            <label className="inline-flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
              <select
                aria-label="Language switcher"
                value={lang}
                onChange={(e) => handleChangeLang(e.target.value as LanguageCode)}
                className="bg-transparent font-medium text-zinc-800 dark:text-zinc-200 focus:outline-none cursor-pointer"
              >
                {WORLD_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code} className="bg-white dark:bg-zinc-900">
                    {l.flag} {l.nativeName}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={handleCycleThemeMode}
              aria-label={`${t.themeModeLabel}: ${themeLabel}`}
              className="inline-flex items-center gap-1.5 hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              {renderThemeIcon('w-3.5 h-3.5')}
              <span>{themeLabel}</span>
            </button>

            {currentUser ? (
              <>
                <button
                  type="button"
                  onClick={() => setNotificationsOpen(true)}
                  className="inline-flex items-center gap-1.5 hover:text-zinc-900 dark:hover:text-zinc-100 tabular-nums"
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>
                    {t.notificationsTitle} ({unreadCount})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => openUserProfile(currentUser.username)}
                  className="inline-flex items-center gap-1.5 font-medium text-zinc-800 dark:text-zinc-200 hover:underline"
                >
                  <Avatar
                    src={currentUser.avatarUrl}
                    name={currentUser.displayName}
                    size="sm"
                    accentColor={currentUser.profileColor}
                  />
                  <span>{currentUser.displayName}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  aria-label={t.signOut}
                  className="inline-flex items-center gap-1 text-zinc-500 hover:text-rose-600"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{t.signOut}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => requireAuthModal('register')}
                className="font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                {t.register}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10">
        {page === 'home' && (
          <div className="space-y-12">
            {/* Editorial Split Hero */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center space-y-6 py-2">
                <p className="text-xs font-semibold tracking-wide text-emerald-700 dark:text-emerald-400">
                  {t.brand} · {t.slogan}
                </p>
                <h1 className="font-display text-4xl sm:text-5xl font-semibold leading-[1.1] text-zinc-900 dark:text-zinc-100 text-balance">
                  {t.heroHeadline}
                </h1>
                <p className="text-base text-zinc-600 dark:text-zinc-300 max-w-xl leading-relaxed">
                  {t.heroSubline}
                </p>

                {/* Hero Global Search */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setQuery(homeHeroQuery);
                    setPage('discover');
                  }}
                  className="flex flex-col sm:flex-row gap-2 max-w-xl"
                >
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={homeHeroQuery}
                      onChange={(e) => setHomeHeroQuery(e.target.value)}
                      placeholder={t.searchPlaceholder}
                      aria-label={t.searchPlaceholder}
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-6 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
                  >
                    {t.searchBtn}
                  </button>
                </form>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {!currentUser ? (
                    <>
                      <button
                        type="button"
                        onClick={() => requireAuthModal('register')}
                        className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      >
                        {t.register}
                      </button>
                      <button
                        type="button"
                        onClick={() => requireAuthModal('login')}
                        className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:underline"
                      >
                        {t.signIn}
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={handleNavigatePublish}
                        className="px-4 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold"
                      >
                        + {t.publishCta}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPage('timeline')}
                        className="md:hidden px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-semibold text-zinc-800 dark:text-zinc-200"
                      >
                        {t.navTimeline}
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="h-64 sm:h-80 lg:h-full min-h-[320px] rounded-3xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-200 dark:bg-zinc-800">
                  <img
                    src="/src/assets/images/hero_world_table_1796151484482.jpg"
                    alt="Taste the World international table"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </section>

            {/* Interactive World Map & Country Explorer */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
                  {t.exploreCountries}
                </h2>
                <button
                  type="button"
                  onClick={() => setPage('discover')}
                  className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  {t.seeAll}
                </button>
              </div>
              <WorldMap
                lang={lang}
                t={t}
                selectedCountry={selectedCountry}
                countryStats={countryStats}
                onSelectCountry={(code) => {
                  setSelectedCountry(code);
                  setPage('discover');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            </section>

            {/* Recipe of the Day & Chef of the Week Spotlights */}
            {(spotlights.recipeOfTheDay || spotlights.chefOfTheWeek) && (
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {spotlights.recipeOfTheDay && (
                  <article className="lg:col-span-7 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden grid grid-cols-1 sm:grid-cols-12">
                    <button
                      type="button"
                      onClick={() => openRecipeDetail(spotlights.recipeOfTheDay!.recipe.id)}
                      className="sm:col-span-5 h-52 sm:h-full overflow-hidden bg-zinc-100 dark:bg-zinc-800"
                    >
                      <img
                        src={spotlights.recipeOfTheDay.recipe.coverImageUrl}
                        alt={spotlights.recipeOfTheDay.recipe.title}
                        className="w-full h-full object-cover"
                      />
                    </button>
                    <div className="sm:col-span-7 p-6 flex flex-col justify-between space-y-4">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                            <Sparkles className="w-3.5 h-3.5" />
                            {t.recipeOfTheDayTitle}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 font-medium">
                            {spotlights.recipeOfTheDay.source === 'editorial'
                              ? t.editorialPick
                              : t.communityPick}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => openRecipeDetail(spotlights.recipeOfTheDay!.recipe.id)}
                          className="text-left font-display text-2xl font-semibold text-zinc-900 dark:text-zinc-100 hover:underline"
                        >
                          {spotlights.recipeOfTheDay.recipe.title}
                        </button>
                        <p className="text-xs text-zinc-600 dark:text-zinc-300 line-clamp-2">
                          {spotlights.recipeOfTheDay.note ||
                            spotlights.recipeOfTheDay.recipe.summary}
                        </p>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-zinc-100 dark:border-zinc-800 text-xs">
                        <button
                          type="button"
                          onClick={() =>
                            openUserProfile(spotlights.recipeOfTheDay!.recipe.author.username)
                          }
                          className="inline-flex items-center gap-2 text-zinc-700 dark:text-zinc-300 hover:underline"
                        >
                          <Avatar
                            src={spotlights.recipeOfTheDay.recipe.author.avatarUrl}
                            name={spotlights.recipeOfTheDay.recipe.author.displayName}
                            size="sm"
                            accentColor={spotlights.recipeOfTheDay.recipe.author.profileColor}
                          />
                          <span className="font-medium">
                            {spotlights.recipeOfTheDay.recipe.author.displayName}
                          </span>
                        </button>
                        <span className="font-mono text-zinc-500">
                          {getCountryByCode(spotlights.recipeOfTheDay.recipe.countryCode)?.flag}{' '}
                          {spotlights.recipeOfTheDay.recipe.likesCount} {t.likesLabel}
                        </span>
                      </div>
                    </div>
                  </article>
                )}

                {spotlights.chefOfTheWeek && (
                  <article className="lg:col-span-5 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 flex flex-col justify-between space-y-4">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-400">
                          <Award className="w-3.5 h-3.5" />
                          {t.chefOfTheWeekTitle}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 font-medium">
                          {spotlights.chefOfTheWeek.source === 'editorial'
                            ? t.editorialPick
                            : t.communityPick}
                        </span>
                      </div>

                      <div className="flex items-center gap-3.5">
                        <button
                          type="button"
                          onClick={() => openUserProfile(spotlights.chefOfTheWeek!.chef.username)}
                        >
                          <Avatar
                            src={spotlights.chefOfTheWeek.chef.avatarUrl}
                            name={spotlights.chefOfTheWeek.chef.displayName}
                            size="lg"
                            accentColor={spotlights.chefOfTheWeek.chef.profileColor}
                          />
                        </button>
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() =>
                              openUserProfile(spotlights.chefOfTheWeek!.chef.username)
                            }
                            className="font-display text-xl font-semibold text-zinc-900 dark:text-zinc-100 hover:underline truncate block"
                          >
                            {spotlights.chefOfTheWeek.chef.displayName}
                          </button>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400">
                            @{spotlights.chefOfTheWeek.chef.username} ·{' '}
                            {getCountryByCode(spotlights.chefOfTheWeek.chef.countryCode)?.flag}{' '}
                            {spotlights.chefOfTheWeek.chef.city ||
                              getCountryByCode(spotlights.chefOfTheWeek.chef.countryCode)?.nameEn}
                          </p>
                        </div>
                      </div>

                      <p className="text-xs text-zinc-600 dark:text-zinc-300 line-clamp-2">
                        {spotlights.chefOfTheWeek.note || spotlights.chefOfTheWeek.chef.bio}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-zinc-100 dark:border-zinc-800 text-xs">
                      <span className="font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                        {spotlights.chefOfTheWeek.chef.recipesCount} {t.recipesLabel} ·{' '}
                        {spotlights.chefOfTheWeek.chef.followersCount} {t.followersLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleFollow(spotlights.chefOfTheWeek!.chef.id)}
                        className={`px-3.5 py-1.5 rounded-lg font-semibold ${
                          spotlights.chefOfTheWeek.chef.isFollowing
                            ? 'bg-zinc-200 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200'
                            : 'bg-emerald-700 text-white hover:bg-emerald-800'
                        }`}
                      >
                        {spotlights.chefOfTheWeek.chef.isFollowing ? t.unfollow : t.follow}
                      </button>
                    </div>
                  </article>
                )}
              </section>
            )}

            {/* Active Admin-Configured Partner/Ad Slots (rendered ONLY when real DB slots exist) */}
            {spotlights.adSlots.length > 0 && (
              <section className="space-y-3">
                {spotlights.adSlots.map((slot) => (
                  <a
                    key={slot.id}
                    href={slot.targetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-3.5 rounded-2xl border border-amber-200 dark:border-amber-900 bg-amber-50/60 dark:bg-amber-950/20 text-xs hover:border-amber-400 transition-colors"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 font-semibold">
                        Partner · {slot.partnerName}
                      </span>
                      <span className="text-zinc-800 dark:text-zinc-200 font-medium">
                        {slot.headline}
                      </span>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300 shrink-0" />
                  </a>
                ))}
              </section>
            )}

            {/* Trending Worldwide */}
            <section className="space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-zinc-900 dark:text-zinc-100">
                  {t.trendingNow}
                </h2>
                <button
                  type="button"
                  onClick={() => setPage('trending')}
                  className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  {t.seeAll}
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {trendingRecipes.slice(0, 3).map((r, i) => (
                  <RecipeCard
                    key={`trend-${r.id}`}
                    recipe={r}
                    lang={lang}
                    t={t}
                    rankIndex={i}
                    onOpenRecipe={openRecipeDetail}
                    onOpenProfile={openUserProfile}
                    onToggleLike={handleToggleLike}
                    onToggleSave={handleToggleSave}
                  />
                ))}
              </div>
            </section>

            {/* Recommended for You */}
            <section className="space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-zinc-900 dark:text-zinc-100">
                  {t.recommendedForYou}
                </h2>
                <button
                  type="button"
                  onClick={() => setPage('discover')}
                  className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  {t.seeAll}
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {recommendedRecipes.slice(0, 3).map((r) => (
                  <RecipeCard
                    key={`home-rec-${r.id}`}
                    recipe={r}
                    lang={lang}
                    t={t}
                    onOpenRecipe={openRecipeDetail}
                    onOpenProfile={openUserProfile}
                    onToggleLike={handleToggleLike}
                    onToggleSave={handleToggleSave}
                  />
                ))}
              </div>
            </section>

            {/* Newly Published */}
            <section className="space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-zinc-900 dark:text-zinc-100">
                  {t.latestRecipes}
                </h2>
                <button
                  type="button"
                  onClick={() => setPage('discover')}
                  className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  {t.seeAll}
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {allRecipes.slice(0, 6).map((r) => (
                  <RecipeCard
                    key={`latest-${r.id}`}
                    recipe={r}
                    lang={lang}
                    t={t}
                    onOpenRecipe={openRecipeDetail}
                    onOpenProfile={openUserProfile}
                    onToggleLike={handleToggleLike}
                    onToggleSave={handleToggleSave}
                  />
                ))}
              </div>
            </section>
          </div>
        )}

        {page === 'discover' && (
          <DiscoverView
            recipes={allRecipes}
            recommendedRecipes={recommendedRecipes}
            countryStats={countryStats}
            loading={loadingRecipes}
            lang={lang}
            t={t}
            query={query}
            searchMode={searchMode}
            selectedCountry={selectedCountry}
            selectedCategory={selectedCategory}
            selectedDietary={selectedDietary}
            selectedDifficulty={selectedDifficulty}
            onQueryChange={setQuery}
            onSearchModeChange={setSearchMode}
            onCountryChange={setSelectedCountry}
            onCategoryChange={setSelectedCategory}
            onDietaryChange={setSelectedDietary}
            onDifficultyChange={setSelectedDifficulty}
            onOpenRecipe={openRecipeDetail}
            onOpenProfile={openUserProfile}
            onToggleLike={handleToggleLike}
            onToggleSave={handleToggleSave}
          />
        )}

        {page === 'trending' && (
          <TrendingView
            recipes={trendingRecipes}
            topChefs={topChefs}
            risingChefs={risingChefs}
            topByCountry={topByCountry}
            loading={loadingTrending}
            lang={lang}
            t={t}
            timeWindow={timeWindow}
            metric={trendingMetric}
            onTimeWindowChange={setTimeWindow}
            onMetricChange={setTrendingMetric}
            onOpenRecipe={openRecipeDetail}
            onOpenProfile={openUserProfile}
            onToggleLike={handleToggleLike}
            onToggleSave={handleToggleSave}
            onToggleFollow={handleToggleFollow}
          />
        )}

        {page === 'timeline' && (
          <div className="space-y-6">
            <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-4">
              <div>
                <h1 className="font-display text-3xl font-semibold">{t.navTimeline}</h1>
                <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                  {lang === 'de'
                    ? 'Neue Rezepte der Köche, denen du folgst.'
                    : 'Fresh recipes from the chefs you follow.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-1 text-xs">
                  <button
                    type="button"
                    onClick={() => setTimelineSort('newest')}
                    className={`px-3 py-1.5 rounded-lg font-medium ${
                      timelineSort === 'newest'
                        ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {t.sortNewest}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTimelineSort('relevance')}
                    className={`px-3 py-1.5 rounded-lg font-medium ${
                      timelineSort === 'relevance'
                        ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {t.sortRelevance}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleNavigatePublish}
                  className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold"
                >
                  + {t.publishCta}
                </button>
              </div>
            </header>

            {timelineRecipes.length === 0 ? (
              <div className="space-y-6">
                <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-10 text-center space-y-3">
                  <Users className="w-8 h-8 mx-auto text-zinc-400" />
                  <h2 className="font-display text-xl font-semibold">{t.timelineEmptyTitle}</h2>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-md mx-auto">
                    {t.timelineEmptyDesc}
                  </p>
                  <button
                    type="button"
                    onClick={() => setPage('discover')}
                    className="px-5 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-semibold"
                  >
                    {t.navDiscover}
                  </button>
                </div>

                {topChefs.length > 0 && (
                  <section className="space-y-3">
                    <h3 className="font-display text-xl font-semibold">
                      {t.recommendedChefsTitle}
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {topChefs
                        .filter((c) => c.id !== currentUser?.id)
                        .slice(0, 3)
                        .map((chef) => (
                          <div
                            key={chef.id}
                            className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4 flex items-center justify-between gap-3"
                          >
                            <button
                              type="button"
                              onClick={() => openUserProfile(chef.username)}
                              className="flex items-center gap-3 min-w-0 text-left"
                            >
                              <Avatar
                                src={chef.avatarUrl}
                                name={chef.displayName}
                                size="md"
                                accentColor={chef.profileColor}
                              />
                              <div className="min-w-0">
                                <p className="font-semibold text-sm truncate">
                                  {chef.displayName}
                                </p>
                                <p className="text-xs text-zinc-500 truncate">
                                  @{chef.username} · {chef.recipesCount} {t.recipesLabel}
                                </p>
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleFollow(chef.id)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold shrink-0"
                            >
                              {chef.isFollowing ? t.unfollow : t.follow}
                            </button>
                          </div>
                        ))}
                    </div>
                  </section>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {timelineRecipes.map((r) => (
                  <RecipeCard
                    key={`tl-${r.id}`}
                    recipe={r}
                    lang={lang}
                    t={t}
                    onOpenRecipe={openRecipeDetail}
                    onOpenProfile={openUserProfile}
                    onToggleLike={handleToggleLike}
                    onToggleSave={handleToggleSave}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {page === 'recipe' && activeRecipe && (
          <RecipeDetailView
            recipe={activeRecipe}
            comments={activeComments}
            currentUser={currentUser}
            lang={lang}
            t={t}
            onBack={() => setPage('home')}
            onOpenProfile={openUserProfile}
            onEditRecipe={(rec) => {
              setEditingRecipe(rec);
              setPage('edit');
            }}
            onDeleteRecipe={async (id) => {
              await api.deleteRecipe(id);
              await Promise.all([
                loadFeedData(),
                loadTrendingData(),
                loadSpotlights(),
                loadCountryStats(),
              ]);
              setPage('home');
            }}
            onToggleLike={handleToggleLike}
            onToggleSave={handleToggleSave}
            onReport={setReportTarget}
            onCommentsUpdated={setActiveComments}
            onSearchHashtag={(tag) => {
              setQuery(tag.replace(/^#/, ''));
              setPage('discover');
            }}
            onRequireAuth={() => requireAuthModal('login')}
          />
        )}

        {(page === 'publish' || page === 'edit') && (
          <RecipeEditorView
            existingRecipe={page === 'edit' ? editingRecipe : null}
            lang={lang}
            t={t}
            onCancel={() =>
              page === 'edit' && editingRecipe
                ? openRecipeDetail(editingRecipe.id)
                : setPage('home')
            }
            onSaved={async (saved) => {
              await Promise.all([
                loadFeedData(),
                loadTrendingData(),
                loadSpotlights(),
                loadCountryStats(),
              ]);
              if (saved.status === 'draft' && currentUser) {
                await openUserProfile(currentUser.username);
              } else {
                await openRecipeDetail(saved.id);
              }
            }}
          />
        )}

        {page === 'profile' && viewedProfile && (
          <ProfileView
            profile={viewedProfile.user}
            recipes={viewedProfile.recipes}
            drafts={viewedProfile.drafts}
            savedRecipes={viewedProfile.savedRecipes}
            collections={viewedProfile.collections}
            currentUser={currentUser}
            lang={lang}
            themeMode={themeMode}
            t={t}
            onThemeModeChange={handleApplyThemeMode}
            onProfileUpdated={(updated) => setCurrentUser(updated)}
            onRefreshProfile={() => openUserProfile(viewedProfile.user.username)}
            onOpenRecipe={openRecipeDetail}
            onEditRecipe={(rec) => {
              setEditingRecipe(rec);
              setPage('edit');
            }}
            onOpenProfile={openUserProfile}
            onToggleLike={handleToggleLike}
            onToggleSave={handleToggleSave}
            onToggleFollow={handleToggleFollow}
            onReport={setReportTarget}
            onAccountDeleted={() => {
              setAuthToken(null);
              setCurrentUser(null);
              setViewedProfile(null);
              loadFeedData();
              loadCountryStats();
              setPage('home');
            }}
          />
        )}

        {page === 'admin' && (
          <AdminView
            currentUser={currentUser}
            lang={lang}
            t={t}
            onUserUpdated={(u) => setCurrentUser(u)}
            onSpotlightsChanged={() => {
              loadSpotlights();
              loadFeedData();
              loadCountryStats();
            }}
            onRequireAuth={() => requireAuthModal('login')}
            onOpenRecipe={openRecipeDetail}
          />
        )}
      </main>

      {/* Clean Editorial Footer */}
      <footer className="border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-zinc-500 dark:text-zinc-400">
          <div className="space-y-1">
            <p className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {t.brand} — {t.slogan}
            </p>
            <p>{t.copyrightNote}</p>
            <p>{t.footerPartners}</p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setPage('discover')}
              className="hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              {t.navDiscover}
            </button>
            <button
              type="button"
              onClick={() => setPage('trending')}
              className="hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              {t.navTrending}
            </button>
            {currentUser && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setPage('timeline');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="hover:text-zinc-900 dark:hover:text-zinc-100"
                >
                  {t.navTimeline}
                </button>
                <button
                  type="button"
                  onClick={handleNavigateMyProfile}
                  className="hover:text-zinc-900 dark:hover:text-zinc-100"
                >
                  {t.privacyTitle}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                setPage('admin');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>{t.adminPanelTitle}</span>
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Thumb Navigation Bar (60px height) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-[60px] bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md border-t border-zinc-200 dark:border-zinc-800 grid grid-cols-5 items-center"
      >
        <button
          type="button"
          onClick={() => setPage('home')}
          className={`flex flex-col items-center justify-center h-full text-[10px] font-medium ${
            page === 'home'
              ? 'text-emerald-700 dark:text-emerald-400'
              : 'text-zinc-500 dark:text-zinc-400'
          }`}
        >
          <Home className="w-5 h-5 mb-0.5" />
          <span>{t.navHome}</span>
        </button>

        <button
          type="button"
          onClick={() => setPage('discover')}
          className={`flex flex-col items-center justify-center h-full text-[10px] font-medium ${
            page === 'discover'
              ? 'text-emerald-700 dark:text-emerald-400'
              : 'text-zinc-500 dark:text-zinc-400'
          }`}
        >
          <Compass className="w-5 h-5 mb-0.5" />
          <span>{t.navDiscover}</span>
        </button>

        <button
          type="button"
          onClick={handleNavigatePublish}
          aria-label={t.publishCta}
          className="flex flex-col items-center justify-center h-full text-[10px] font-semibold text-emerald-700 dark:text-emerald-400"
        >
          <PlusCircle className="w-6 h-6 mb-0.5" />
          <span>+</span>
        </button>

        <button
          type="button"
          onClick={() => setPage('trending')}
          className={`flex flex-col items-center justify-center h-full text-[10px] font-medium ${
            page === 'trending'
              ? 'text-emerald-700 dark:text-emerald-400'
              : 'text-zinc-500 dark:text-zinc-400'
          }`}
        >
          <Flame className="w-5 h-5 mb-0.5" />
          <span>{t.navTrending}</span>
        </button>

        <button
          type="button"
          onClick={handleNavigateMyProfile}
          className={`flex flex-col items-center justify-center h-full text-[10px] font-medium ${
            page === 'profile'
              ? 'text-emerald-700 dark:text-emerald-400'
              : 'text-zinc-500 dark:text-zinc-400'
          }`}
        >
          <User className="w-5 h-5 mb-0.5" />
          <span>{t.navProfile}</span>
        </button>
      </nav>

      {/* Modals & Drawers */}
      <AuthModal
        isOpen={authModalOpen}
        initialMode={authModalMode}
        lang={lang}
        themeMode={themeMode}
        t={t}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={(user) => {
          setCurrentUser(user);
          if (user.themeMode) {
            setThemeMode(user.themeMode);
            try {
              window.localStorage.setItem(THEME_STORAGE_KEY, user.themeMode);
            } catch {
              // ignore
            }
          }
        }}
      />

      <NotificationsPanel
        isOpen={notificationsOpen}
        notifications={notifications}
        t={t}
        onClose={() => setNotificationsOpen(false)}
        onMarkAllRead={async () => {
          await api.markNotificationsRead();
          setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        }}
        onOpenRecipe={openRecipeDetail}
        onOpenProfile={openUserProfile}
      />

      <ReportModal
        target={reportTarget}
        lang={lang}
        isSignedIn={Boolean(currentUser)}
        onRequireAuth={() => {
          setReportTarget(null);
          requireAuthModal('login');
        }}
        onClose={() => setReportTarget(null)}
      />
    </div>
  );
}
