import React from 'react';
import {
  Ban,
  CheckCircle2,
  Download,
  Edit3,
  ExternalLink,
  Flag,
  FolderPlus,
  ImagePlus,
  Lock,
  Monitor,
  Moon,
  Palette,
  Sun,
  Trash2,
} from 'lucide-react';
import { COUNTRIES, getCountryByCode } from '../data/countries';
import type { TranslationDict } from '../i18n/translations';
import { api } from '../lib/api';
import type {
  CollectionItem,
  LanguageCode,
  ProfileThemeStyle,
  RecipeItem,
  ThemeMode,
  UserPrivate,
  UserPublic,
} from '../types';
import { Avatar } from './Avatar';
import { RecipeCard } from './RecipeCard';

interface ProfileViewProps {
  profile: UserPublic;
  recipes: RecipeItem[];
  drafts: RecipeItem[];
  savedRecipes: RecipeItem[];
  collections: CollectionItem[];
  currentUser: UserPrivate | null;
  lang: LanguageCode;
  themeMode: ThemeMode;
  t: TranslationDict;
  onThemeModeChange: (mode: ThemeMode) => void;
  onProfileUpdated: (user: UserPrivate) => void;
  onRefreshProfile: () => void;
  onOpenRecipe: (id: number) => void;
  onEditRecipe: (recipe: RecipeItem) => void;
  onOpenProfile: (username: string) => void;
  onToggleLike: (id: number) => void;
  onToggleSave: (id: number) => void;
  onToggleFollow: (userId: number) => void;
  onReport: (target: { type: 'recipe' | 'comment' | 'user'; id: number; label: string }) => void;
  onAccountDeleted: () => void;
}

const PRESET_COLORS = [
  '#15803D',
  '#B91C1C',
  '#B45309',
  '#1D4ED8',
  '#0F766E',
  '#7C2D12',
  '#4338CA',
  '#18181B',
];

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  recipes,
  drafts,
  savedRecipes,
  collections,
  currentUser,
  lang,
  themeMode,
  t,
  onThemeModeChange,
  onProfileUpdated,
  onRefreshProfile,
  onOpenRecipe,
  onEditRecipe,
  onOpenProfile,
  onToggleLike,
  onToggleSave,
  onToggleFollow,
  onReport,
  onAccountDeleted,
}) => {
  const isOwner = currentUser?.id === profile.id;
  const [activeTab, setActiveTab] = React.useState<
    'recipes' | 'drafts' | 'saved' | 'collections' | 'settings'
  >('recipes');

  // Collections detail state
  const [selectedCollection, setSelectedCollection] = React.useState<{
    collection: CollectionItem;
    recipes: RecipeItem[];
  } | null>(null);
  const [newColTitle, setNewColTitle] = React.useState('');
  const [newColPrivate, setNewColPrivate] = React.useState(false);

  // Verification preview state
  const [verifyPreviewToken, setVerifyPreviewToken] = React.useState('');

  // Edit profile state
  const [displayName, setDisplayName] = React.useState(profile.displayName);
  const [bio, setBio] = React.useState(profile.bio);
  const [countryCode, setCountryCode] = React.useState(profile.countryCode);
  const [city, setCity] = React.useState(profile.city);
  const [avatarUrl, setAvatarUrl] = React.useState(profile.avatarUrl);
  const [coverUrl, setCoverUrl] = React.useState(profile.coverUrl);
  const [instagram, setInstagram] = React.useState(profile.instagram);
  const [tiktok, setTiktok] = React.useState(profile.tiktok);
  const [youtube, setYoutube] = React.useState(profile.youtube);
  const [website, setWebsite] = React.useState(profile.website);
  const [profileColor, setProfileColor] = React.useState(profile.profileColor || '#15803D');
  const [profileTheme, setProfileTheme] = React.useState<ProfileThemeStyle>(
    profile.profileTheme || 'editorial'
  );
  const [selectedThemeMode, setSelectedThemeMode] = React.useState<ThemeMode>(
    profile.themeMode || themeMode
  );
  const [isPrivate, setIsPrivate] = React.useState(profile.isPrivate);
  const [saveMessage, setSaveMessage] = React.useState('');
  const [saveError, setSaveError] = React.useState('');
  const [deleteConfirm, setDeleteConfirm] = React.useState('');

  React.useEffect(() => {
    setDisplayName(profile.displayName);
    setBio(profile.bio);
    setCountryCode(profile.countryCode);
    setCity(profile.city);
    setAvatarUrl(profile.avatarUrl);
    setCoverUrl(profile.coverUrl);
    setInstagram(profile.instagram);
    setTiktok(profile.tiktok);
    setYoutube(profile.youtube);
    setWebsite(profile.website);
    setProfileColor(profile.profileColor || '#15803D');
    setProfileTheme(profile.profileTheme || 'editorial');
    setSelectedThemeMode(profile.themeMode || themeMode);
    setIsPrivate(profile.isPrivate);
    setSelectedCollection(null);
    setActiveTab('recipes');
  }, [profile.id]);

  const country = getCountryByCode(profile.countryCode);
  const countryName = lang === 'de' ? country.nameDe : country.nameEn;

  const activeColor = isOwner ? profileColor : profile.profileColor || '#15803D';
  const activeTheme = isOwner ? profileTheme : profile.profileTheme || 'editorial';

  const themeSurfaceClass =
    activeTheme === 'midnight'
      ? 'bg-zinc-900 text-zinc-100 border-zinc-800'
      : activeTheme === 'warm-stone'
      ? 'bg-stone-100 dark:bg-stone-900/80 text-zinc-900 dark:text-stone-100 border-stone-200 dark:border-stone-800'
      : activeTheme === 'botanical'
      ? 'bg-emerald-50/60 dark:bg-emerald-950/30 text-zinc-900 dark:text-zinc-100 border-emerald-200/80 dark:border-emerald-900'
      : 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 border-zinc-200 dark:border-zinc-800';

  async function handleUploadMedia(
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'avatar' | 'cover'
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Read failed'));
      reader.readAsDataURL(file);
    });
    const res = await api.uploadImage(dataUrl);
    if (target === 'avatar') setAvatarUrl(res.url);
    else setCoverUrl(res.url);
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaveMessage('');
    setSaveError('');
    try {
      const res = await api.updateProfile({
        displayName,
        bio,
        countryCode,
        city,
        avatarUrl,
        coverUrl,
        instagram,
        tiktok,
        youtube,
        website,
        profileColor,
        profileTheme,
        themeMode: selectedThemeMode,
        isPrivate,
      });
      onThemeModeChange(res.user.themeMode);
      onProfileUpdated(res.user);
      onRefreshProfile();
      setSaveMessage(lang === 'de' ? 'Profil gespeichert.' : 'Profile updated.');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save.');
    }
  }

  async function handleCreateCollection(e: React.FormEvent) {
    e.preventDefault();
    if (newColTitle.trim().length < 2) return;
    await api.createCollection({
      title: newColTitle.trim(),
      isPrivate: newColPrivate,
    });
    setNewColTitle('');
    setNewColPrivate(false);
    onRefreshProfile();
  }

  async function handleOpenCollection(colId: number) {
    const res = await api.getCollection(colId);
    setSelectedCollection(res);
  }

  async function handleExportData() {
    const data = await api.exportMyData();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `taste-the-world-${profile.username}-gdpr-export.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleDeleteAccount() {
    try {
      await api.deleteAccount(deleteConfirm);
      onAccountDeleted();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Deletion failed.');
    }
  }

  async function handleBlockUser() {
    await api.toggleBlock(profile.id);
    onRefreshProfile();
  }

  return (
    <div className="space-y-8">
      {/* Custom Styled Profile Card */}
      <section className={`rounded-3xl border overflow-hidden ${themeSurfaceClass}`}>
        <div
          className="h-44 sm:h-56 w-full relative overflow-hidden"
          style={{
            backgroundColor: activeColor,
          }}
        >
          {profile.coverUrl && profile.canViewFullProfile ? (
            <img
              src={isOwner ? coverUrl || profile.coverUrl : profile.coverUrl}
              alt={profile.displayName}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-85"
            />
          ) : (
            <div
              className="w-full h-full"
              style={{
                background: `linear-gradient(135deg, ${activeColor} 0%, #09090b 100%)`,
              }}
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
        </div>

        <div className="px-6 pb-6 sm:px-8 sm:pb-8 -mt-10 relative">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex items-end gap-4">
              <div
                className="rounded-full p-1 bg-white dark:bg-zinc-950"
                style={{ boxShadow: `0 0 0 3px ${activeColor}` }}
              >
                <Avatar
                  src={isOwner ? avatarUrl || profile.avatarUrl : profile.avatarUrl}
                  name={profile.displayName}
                  size="xl"
                  accentColor={activeColor}
                />
              </div>

              <div className="pb-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-2xl sm:text-3xl font-semibold">
                    {profile.displayName}
                  </h1>
                  {profile.isPrivate && (
                    <Lock className="w-4 h-4 opacity-70" aria-label={t.privateProfileBadge} />
                  )}
                  {profile.emailVerified ? (
                    <CheckCircle2
                      className="w-4 h-4 text-emerald-600 dark:text-emerald-400"
                      aria-label={t.emailVerifiedBadge}
                    />
                  ) : (
                    isOwner && (
                      <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
                        {t.emailUnverifiedBadge}
                      </span>
                    )
                  )}
                </div>
                <p className="text-xs opacity-75">
                  @{profile.username} · {country.flag} {countryName}
                  {profile.city ? `, ${profile.city}` : ''}
                </p>
              </div>
            </div>

            {!isOwner && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleFollow(profile.id)}
                  style={
                    !profile.isFollowing ? { backgroundColor: activeColor, color: '#fff' } : undefined
                  }
                  className={`px-5 py-2 rounded-xl text-xs font-semibold transition-opacity hover:opacity-90 ${
                    profile.isFollowing
                      ? 'bg-zinc-200 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100'
                      : ''
                  }`}
                >
                  {profile.isFollowing ? t.unfollow : t.follow}
                </button>
                <button
                  type="button"
                  onClick={handleBlockUser}
                  className="px-3 py-2 rounded-xl border border-current/20 text-xs inline-flex items-center gap-1 opacity-80 hover:opacity-100"
                >
                  <Ban className="w-3.5 h-3.5" />
                  {profile.isBlocked ? t.unblockUser : t.blockUser}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onReport({
                      type: 'user',
                      id: profile.id,
                      label: `@${profile.username}`,
                    })
                  }
                  className="px-3 py-2 rounded-xl border border-current/20 text-xs inline-flex items-center gap-1 opacity-80 hover:opacity-100"
                >
                  <Flag className="w-3.5 h-3.5" />
                  {t.report}
                </button>
              </div>
            )}
          </div>

          {profile.canViewFullProfile && profile.bio && (
            <p className="mt-4 text-sm opacity-90 max-w-2xl leading-relaxed">{profile.bio}</p>
          )}

          {/* Social Links */}
          {profile.canViewFullProfile &&
            (profile.instagram || profile.tiktok || profile.youtube || profile.website) && (
              <div className="mt-4 flex flex-wrap gap-4 text-xs font-medium">
                {profile.instagram && (
                  <a
                    href={profile.instagram}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 hover:underline"
                    style={{ color: activeTheme === 'midnight' ? '#86efac' : activeColor }}
                  >
                    Instagram <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {profile.tiktok && (
                  <a
                    href={profile.tiktok}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 hover:underline"
                    style={{ color: activeTheme === 'midnight' ? '#86efac' : activeColor }}
                  >
                    TikTok <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {profile.youtube && (
                  <a
                    href={profile.youtube}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 hover:underline"
                    style={{ color: activeTheme === 'midnight' ? '#86efac' : activeColor }}
                  >
                    YouTube <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {profile.website && (
                  <a
                    href={profile.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 hover:underline"
                    style={{ color: activeTheme === 'midnight' ? '#86efac' : activeColor }}
                  >
                    Website <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            )}

          {/* Profile Stats */}
          <div className="mt-6 pt-5 border-t border-current/10 grid grid-cols-2 sm:grid-cols-5 gap-4">
            {[
              [profile.recipesCount, t.recipesLabel],
              [profile.followersCount, t.followersLabel],
              [profile.followingCount, t.followingLabel],
              [profile.totalLikesReceived, t.likesLabel],
              [profile.profileViewsCount, t.profileViewsLabel],
            ].map(([val, label]) => (
              <div key={String(label)}>
                <p className="font-mono text-xl font-semibold tabular-nums">{val}</p>
                <p className="text-xs opacity-70">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {!profile.canViewFullProfile ? (
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-10 text-center space-y-2">
          <Lock className="w-6 h-6 mx-auto text-zinc-400" />
          <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
            {t.privateProfileHidden}
          </p>
        </div>
      ) : (
        <>
          {/* Profile Tabs */}
          <div className="flex items-center gap-2 border-b border-zinc-200 dark:border-zinc-800 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => {
                setSelectedCollection(null);
                setActiveTab('recipes');
              }}
              className={`px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                activeTab === 'recipes'
                  ? 'border-emerald-700 text-emerald-700 dark:text-emerald-400'
                  : 'border-transparent text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              {t.profileRecipesTab} ({recipes.length})
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedCollection(null);
                setActiveTab('collections');
              }}
              className={`px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                activeTab === 'collections'
                  ? 'border-emerald-700 text-emerald-700 dark:text-emerald-400'
                  : 'border-transparent text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              {t.profileCollectionsTab} ({collections.length})
            </button>

            {isOwner && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveTab('drafts')}
                  className={`px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                    activeTab === 'drafts'
                      ? 'border-emerald-700 text-emerald-700 dark:text-emerald-400'
                      : 'border-transparent text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  {t.profileDraftsTab} ({drafts.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('saved')}
                  className={`px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                    activeTab === 'saved'
                      ? 'border-emerald-700 text-emerald-700 dark:text-emerald-400'
                      : 'border-transparent text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  {t.profileSavedTab} ({savedRecipes.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  className={`px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors inline-flex items-center gap-1.5 ${
                    activeTab === 'settings'
                      ? 'border-emerald-700 text-emerald-700 dark:text-emerald-400'
                      : 'border-transparent text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  <Palette className="w-4 h-4" />
                  {t.profileSettingsTab}
                </button>
              </>
            )}
          </div>

          {activeTab === 'recipes' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {recipes.length === 0 ? (
                <p className="col-span-full py-10 text-center text-sm text-zinc-500">
                  {lang === 'de' ? 'Noch keine veröffentlichten Rezepte.' : 'No published recipes yet.'}
                </p>
              ) : (
                recipes.map((r) => (
                  <RecipeCard
                    key={r.id}
                    recipe={r}
                    lang={lang}
                    t={t}
                    onOpenRecipe={onOpenRecipe}
                    onOpenProfile={onOpenProfile}
                    onToggleLike={onToggleLike}
                    onToggleSave={onToggleSave}
                  />
                ))
              )}
            </div>
          )}

          {activeTab === 'drafts' && isOwner && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {drafts.length === 0 ? (
                <p className="col-span-full py-10 text-center text-sm text-zinc-500">
                  {lang === 'de' ? 'Keine gespeicherten Entwürfe.' : 'No recipe drafts saved.'}
                </p>
              ) : (
                drafts.map((d) => (
                  <div
                    key={d.id}
                    className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                        {t.draftBadge}
                      </span>
                      <h3 className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                        {d.title}
                      </h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2">
                        {d.summary || `${d.ingredients.length} ${t.ingredientsTitle}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                      <button
                        type="button"
                        onClick={() => onEditRecipe(d)}
                        className="flex-1 py-2 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        {t.editRecipe}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenRecipe(d.id)}
                        className="py-2 px-3 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium"
                      >
                        {t.seeAll}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'collections' && (
            <div className="space-y-6">
              {isOwner && !selectedCollection && (
                <form
                  onSubmit={handleCreateCollection}
                  className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
                >
                  <input
                    type="text"
                    value={newColTitle}
                    onChange={(e) => setNewColTitle(e.target.value)}
                    placeholder={t.collectionTitlePlaceholder}
                    aria-label={t.createCollection}
                    className="flex-1 px-3.5 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
                  />
                  <label className="inline-flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newColPrivate}
                      onChange={(e) => setNewColPrivate(e.target.checked)}
                      className="rounded border-zinc-300"
                    />
                    <span>{t.privateCollection}</span>
                  </label>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <FolderPlus className="w-4 h-4" />
                    {t.createCollection}
                  </button>
                </form>
              )}

              {selectedCollection ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <button
                        type="button"
                        onClick={() => setSelectedCollection(null)}
                        className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline mb-1"
                      >
                        ← {t.profileCollectionsTab}
                      </button>
                      <h2 className="font-display text-2xl font-semibold">
                        {selectedCollection.collection.title}
                      </h2>
                    </div>
                    {isOwner && (
                      <button
                        type="button"
                        onClick={async () => {
                          await api.deleteCollection(selectedCollection.collection.id);
                          setSelectedCollection(null);
                          onRefreshProfile();
                        }}
                        className="px-3 py-1.5 rounded-lg border border-rose-300 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-400 inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        {lang === 'de' ? 'Sammlung löschen' : 'Delete Collection'}
                      </button>
                    )}
                  </div>

                  {selectedCollection.recipes.length === 0 ? (
                    <p className="py-10 text-center text-sm text-zinc-500">
                      {lang === 'de'
                        ? 'Diese Sammlung enthält noch keine Rezepte.'
                        : 'No recipes in this collection yet.'}
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {selectedCollection.recipes.map((r) => (
                        <RecipeCard
                          key={`col-${r.id}`}
                          recipe={r}
                          lang={lang}
                          t={t}
                          onOpenRecipe={onOpenRecipe}
                          onOpenProfile={onOpenProfile}
                          onToggleLike={onToggleLike}
                          onToggleSave={onToggleSave}
                        />
                      ))}
                    </div>
                  )}
                </div>
              ) : collections.length === 0 ? (
                <p className="py-10 text-center text-sm text-zinc-500">
                  {lang === 'de' ? 'Noch keine Sammlungen.' : 'No collections yet.'}
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {collections.map((col) => (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() => handleOpenCollection(col.id)}
                      className="text-left bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5 hover:border-emerald-600 transition-colors space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                        <span className="font-mono tabular-nums">
                          {col.recipeCount} {t.recipesLabel}
                        </span>
                        {col.isPrivate && <Lock className="w-3.5 h-3.5" />}
                      </div>
                      <h3 className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                        {col.title}
                      </h3>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'saved' && isOwner && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {savedRecipes.length === 0 ? (
                <p className="col-span-full py-10 text-center text-sm text-zinc-500">
                  {lang === 'de' ? 'Noch keine gespeicherten Rezepte.' : 'No saved recipes yet.'}
                </p>
              ) : (
                savedRecipes.map((r) => (
                  <RecipeCard
                    key={r.id}
                    recipe={r}
                    lang={lang}
                    t={t}
                    onOpenRecipe={onOpenRecipe}
                    onOpenProfile={onOpenProfile}
                    onToggleLike={onToggleLike}
                    onToggleSave={onToggleSave}
                  />
                ))
              )}
            </div>
          )}

          {activeTab === 'settings' && isOwner && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <form
                onSubmit={handleSaveSettings}
                className="lg:col-span-8 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 space-y-5"
              >
                <h2 className="font-display text-2xl font-semibold">{t.customizeProfileTitle}</h2>

                {saveMessage && (
                  <p className="text-sm text-emerald-700 dark:text-emerald-400 font-medium">
                    {saveMessage}
                  </p>
                )}
                {saveError && <p className="text-sm text-rose-600">{saveError}</p>}

                {/* 3-Way Theme Mode Preference (persisted in user profile) */}
                <div className="space-y-2 pb-2 border-b border-zinc-100 dark:border-zinc-800">
                  <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    {t.themeModeLabel}
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ['light', t.lightMode, Sun],
                        ['dark', t.darkMode, Moon],
                        ['system', t.systemMode, Monitor],
                      ] as const
                    ).map(([id, label, Icon]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setSelectedThemeMode(id);
                          onThemeModeChange(id);
                        }}
                        className={`px-3 py-2 rounded-xl text-xs font-medium border inline-flex items-center justify-center gap-1.5 transition-colors ${
                          selectedThemeMode === id
                            ? 'border-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                            : 'border-zinc-200 dark:border-zinc-700'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {!profile.emailVerified && (
                  <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                        {t.emailUnverifiedBadge}
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await api.resendVerification();
                          if (res.verificationTokenPreview) {
                            setVerifyPreviewToken(res.verificationTokenPreview);
                          }
                        }}
                        className="text-xs font-semibold underline text-amber-900 dark:text-amber-200"
                      >
                        {t.verifyEmail}
                      </button>
                    </div>
                    {verifyPreviewToken && (
                      <div className="flex items-center gap-2">
                        <code className="text-[11px] font-mono bg-white dark:bg-zinc-900 px-2 py-1 rounded border border-zinc-200 dark:border-zinc-700">
                          {verifyPreviewToken}
                        </code>
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await api.verifyEmail(verifyPreviewToken);
                            onProfileUpdated(res.user);
                            onRefreshProfile();
                            setVerifyPreviewToken('');
                          }}
                          className="px-3 py-1 rounded-lg bg-emerald-700 text-white text-xs font-medium"
                        >
                          {lang === 'de' ? 'Jetzt bestätigen' : 'Confirm Now'}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="prof-display" className="block text-xs font-medium mb-1">
                      {lang === 'de' ? 'Anzeigename' : 'Display Name'}
                    </label>
                    <input
                      id="prof-display"
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-country" className="block text-xs font-medium mb-1">
                      {lang === 'de' ? 'Land' : 'Country'}
                    </label>
                    <select
                      id="prof-country"
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
                    >
                      {COUNTRIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.flag} {lang === 'de' ? c.nameDe : c.nameEn}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="prof-city" className="block text-xs font-medium mb-1">
                    {lang === 'de' ? 'Stadt (optional)' : 'City (optional)'}
                  </label>
                  <input
                    id="prof-city"
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="prof-bio" className="block text-xs font-medium mb-1">
                    Bio
                  </label>
                  <textarea
                    id="prof-bio"
                    rows={3}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 cursor-pointer text-xs">
                    <ImagePlus className="w-4 h-4 text-emerald-700" />
                    <span>{lang === 'de' ? 'Profilbild hochladen' : 'Upload Avatar'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => handleUploadMedia(e, 'avatar')}
                    />
                  </label>
                  <label className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 cursor-pointer text-xs">
                    <ImagePlus className="w-4 h-4 text-emerald-700" />
                    <span>{lang === 'de' ? 'Titelbild hochladen' : 'Upload Cover Image'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => handleUploadMedia(e, 'cover')}
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="prof-ig" className="block text-xs font-medium mb-1">
                      Instagram URL
                    </label>
                    <input
                      id="prof-ig"
                      type="url"
                      value={instagram}
                      onChange={(e) => setInstagram(e.target.value)}
                      placeholder="https://instagram.com/..."
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-tt" className="block text-xs font-medium mb-1">
                      TikTok URL
                    </label>
                    <input
                      id="prof-tt"
                      type="url"
                      value={tiktok}
                      onChange={(e) => setTiktok(e.target.value)}
                      placeholder="https://tiktok.com/@..."
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-yt" className="block text-xs font-medium mb-1">
                      YouTube URL
                    </label>
                    <input
                      id="prof-yt"
                      type="url"
                      value={youtube}
                      onChange={(e) => setYoutube(e.target.value)}
                      placeholder="https://youtube.com/@..."
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-web" className="block text-xs font-medium mb-1">
                      Website URL
                    </label>
                    <input
                      id="prof-web"
                      type="url"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      placeholder="https://..."
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
                    />
                  </div>
                </div>

                {/* Personal Profile Color & Design */}
                <div className="pt-2 space-y-3">
                  <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    {t.profileColorLabel}
                  </p>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {PRESET_COLORS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`Color ${hex}`}
                        onClick={() => setProfileColor(hex)}
                        style={{ backgroundColor: hex }}
                        className={`w-8 h-8 rounded-full transition-transform ${
                          profileColor.toUpperCase() === hex.toUpperCase()
                            ? 'ring-2 ring-offset-2 ring-zinc-900 dark:ring-white scale-110'
                            : ''
                        }`}
                      />
                    ))}
                    <input
                      type="color"
                      aria-label="Custom color picker"
                      value={profileColor}
                      onChange={(e) => setProfileColor(e.target.value)}
                      className="w-9 h-9 rounded cursor-pointer border-0 bg-transparent"
                    />
                  </div>

                  <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 pt-2">
                    {t.profileThemeLabel}
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(
                      [
                        ['editorial', 'Editorial Crisp'],
                        ['botanical', 'Botanical Sage'],
                        ['warm-stone', 'Warm Stone'],
                        ['midnight', 'Midnight Ink'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setProfileTheme(id)}
                        className={`px-3 py-2 rounded-xl text-xs font-medium border transition-colors ${
                          profileTheme === id
                            ? 'border-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                            : 'border-zinc-200 dark:border-zinc-700'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center gap-2.5 text-sm cursor-pointer pt-2">
                  <input
                    type="checkbox"
                    checked={isPrivate}
                    onChange={(e) => setIsPrivate(e.target.checked)}
                    className="rounded border-zinc-300"
                  />
                  <span>{t.makePrivateLabel}</span>
                </label>

                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium"
                >
                  {lang === 'de' ? 'Änderungen speichern' : 'Save Profile Design'}
                </button>
              </form>

              {/* GDPR & Account Deletion */}
              <aside className="lg:col-span-4 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 space-y-5">
                <h2 className="font-display text-xl font-semibold">{t.privacyTitle}</h2>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={handleExportData}
                    className="w-full py-2.5 px-4 rounded-xl border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium inline-flex items-center justify-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    {t.exportDataBtn}
                  </button>
                </div>

                <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">
                    {t.deleteAccountHint}
                  </p>
                  <input
                    type="text"
                    value={deleteConfirm}
                    onChange={(e) => setDeleteConfirm(e.target.value)}
                    placeholder="DELETE"
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={handleDeleteAccount}
                    className="w-full py-2.5 px-4 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-medium inline-flex items-center justify-center gap-2"
                  >
                    <Trash2 className="w-4 h-4" />
                    {t.deleteAccountBtn}
                  </button>
                </div>
              </aside>
            </div>
          )}
        </>
      )}
    </div>
  );
};
