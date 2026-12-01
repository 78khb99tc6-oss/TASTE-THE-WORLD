import React from 'react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  Clock,
  Edit3,
  ExternalLink,
  Eye,
  Flag,
  FolderPlus,
  Heart,
  Languages,
  MessageCircle,
  Minus,
  Plus,
  Share2,
  Trash2,
} from 'lucide-react';
import { getCountryByCode } from '../data/countries';
import { WORLD_LANGUAGES, type TranslationDict } from '../i18n/translations';
import { api } from '../lib/api';
import { scaleIngredientAmount } from '../lib/cookingLogic';
import type {
  CollectionItem,
  CommentItem,
  LanguageCode,
  RecipeItem,
  RecipeTranslation,
  UserPrivate,
} from '../types';
import { Avatar } from './Avatar';

interface RecipeDetailViewProps {
  recipe: RecipeItem;
  comments: CommentItem[];
  currentUser: UserPrivate | null;
  lang: LanguageCode;
  t: TranslationDict;
  onBack: () => void;
  onOpenProfile: (username: string) => void;
  onEditRecipe: (recipe: RecipeItem) => void;
  onDeleteRecipe: (id: number) => void;
  onToggleLike: (id: number) => void;
  onToggleSave: (id: number) => void;
  onReport: (target: { type: 'recipe' | 'comment' | 'user'; id: number; label: string }) => void;
  onCommentsUpdated: (comments: CommentItem[]) => void;
  onSearchHashtag: (tag: string) => void;
  onRequireAuth: () => void;
}

export const RecipeDetailView: React.FC<RecipeDetailViewProps> = ({
  recipe,
  comments,
  currentUser,
  lang,
  t,
  onBack,
  onOpenProfile,
  onEditRecipe,
  onDeleteRecipe,
  onToggleLike,
  onToggleSave,
  onReport,
  onCommentsUpdated,
  onSearchHashtag,
  onRequireAuth,
}) => {
  const [servings, setServings] = React.useState(recipe.servings);
  const [checkedSteps, setCheckedSteps] = React.useState<number[]>([]);
  const [activePhotoIndex, setActivePhotoIndex] = React.useState(0);
  const [showTranslated, setShowTranslated] = React.useState<boolean>(
    Boolean(recipe.translations[lang])
  );
  const [targetLang, setTargetLang] = React.useState<string>(lang);
  const [translationData, setTranslationData] = React.useState<RecipeTranslation | null>(
    recipe.translations[lang] || null
  );
  const [translating, setTranslating] = React.useState(false);
  const [translateError, setTranslateError] = React.useState('');

  const [commentBody, setCommentBody] = React.useState('');
  const [replyingTo, setReplyingTo] = React.useState<number | null>(null);
  const [replyBody, setReplyBody] = React.useState('');
  const [commentError, setCommentError] = React.useState('');
  const [copiedShare, setCopiedShare] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [collectionsOpen, setCollectionsOpen] = React.useState(false);
  const [myCollections, setMyCollections] = React.useState<CollectionItem[]>([]);
  const [newCollectionTitle, setNewCollectionTitle] = React.useState('');

  React.useEffect(() => {
    if (collectionsOpen && currentUser) {
      api.listCollections().then((res) => setMyCollections(res.collections)).catch(() => {});
    }
  }, [collectionsOpen, currentUser]);

  React.useEffect(() => {
    setServings(recipe.servings);
    setCheckedSteps([]);
    setActivePhotoIndex(0);
    setTargetLang(lang);
    if (recipe.translations[lang]) {
      setTranslationData(recipe.translations[lang]);
      setShowTranslated(true);
    } else {
      setTranslationData(null);
      setShowTranslated(false);
    }
    setTranslateError('');
  }, [recipe.id, lang, recipe.servings, recipe.translations]);

  const country = getCountryByCode(recipe.countryCode);
  const countryName = lang === 'de' ? country.nameDe : country.nameEn;
  const photos =
    recipe.galleryImages.length > 0
      ? recipe.galleryImages
      : recipe.coverImageUrl
      ? [recipe.coverImageUrl]
      : [];

  const activeContent =
    showTranslated && translationData
      ? translationData
      : {
          title: recipe.title,
          summary: recipe.summary,
          ingredients: recipe.ingredients,
          steps: recipe.steps,
        };

  async function handleTranslate(nextLang: string) {
    setTargetLang(nextLang);
    if (nextLang === recipe.originalLanguage) {
      setShowTranslated(false);
      setTranslateError('');
      return;
    }
    if (recipe.translations[nextLang]) {
      setTranslationData(recipe.translations[nextLang]);
      setShowTranslated(true);
      setTranslateError('');
      return;
    }
    setTranslating(true);
    setTranslateError('');
    try {
      const res = await api.translateRecipe(recipe.id, nextLang);
      setTranslationData(res.translation);
      setShowTranslated(true);
    } catch (err) {
      setTranslateError(err instanceof Error ? err.message : 'Translation failed.');
    } finally {
      setTranslating(false);
    }
  }

  async function handleShare() {
    const shareUrl = `${window.location.origin}/?recipe=${recipe.id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: activeContent.title, url: shareUrl });
      } else {
        await navigator.clipboard.writeText(shareUrl);
      }
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      // clipboard blocked fallback
    }
  }

  async function handleSubmitComment(e: React.FormEvent, parentId: number | null = null) {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    const text = (parentId ? replyBody : commentBody).trim();
    if (!text) return;
    setCommentError('');
    try {
      await api.addComment(recipe.id, text, parentId);
      const fresh = await api.getRecipe(recipe.id);
      onCommentsUpdated(fresh.comments);
      if (parentId) {
        setReplyBody('');
        setReplyingTo(null);
      } else {
        setCommentBody('');
      }
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : 'Failed to post comment');
    }
  }

  async function handleDeleteComment(commentId: number) {
    try {
      await api.deleteComment(commentId);
      const fresh = await api.getRecipe(recipe.id);
      onCommentsUpdated(fresh.comments);
    } catch {
      // ignore
    }
  }

  const isOwner = currentUser?.id === recipe.authorId;

  const renderComment = (comment: CommentItem, isReply = false) => (
    <div
      key={comment.id}
      className={`${
        isReply ? 'ml-8 pl-4 border-l border-zinc-200 dark:border-zinc-800' : ''
      } py-3 space-y-2`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Avatar
            src={comment.author.avatarUrl}
            name={comment.author.displayName}
            size="sm"
          />
          <div>
            <button
              type="button"
              onClick={() => onOpenProfile(comment.author.username)}
              className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 hover:underline"
            >
              {comment.author.displayName}
            </button>
            <span className="ml-2 text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
              {new Date(comment.createdAt).toLocaleDateString()}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!isReply && (
            <button
              type="button"
              onClick={() => {
                setReplyingTo(replyingTo === comment.id ? null : comment.id);
                setReplyBody('');
              }}
              className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              {t.replyBtn}
            </button>
          )}
          {(currentUser?.id === comment.userId || isOwner) && (
            <button
              type="button"
              onClick={() => handleDeleteComment(comment.id)}
              aria-label="Delete comment"
              className="text-xs text-rose-600 hover:underline"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              onReport({
                type: 'comment',
                id: comment.id,
                label: `${comment.author.displayName}: ${comment.body.slice(0, 40)}`,
              })
            }
            aria-label={t.report}
            className="text-xs text-zinc-400 hover:text-rose-600"
          >
            <Flag className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed pl-9">
        {comment.body}
      </p>

      {replyingTo === comment.id && (
        <form
          onSubmit={(e) => handleSubmitComment(e, comment.id)}
          className="pl-9 pt-2 flex gap-2"
        >
          <input
            type="text"
            value={replyBody}
            onChange={(e) => setReplyBody(e.target.value)}
            placeholder={t.writeComment}
            className="flex-1 px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs"
          />
          <button
            type="submit"
            className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-medium"
          >
            {t.replyBtn}
          </button>
        </form>
      )}

      {comment.replies && comment.replies.length > 0 && (
        <div className="space-y-1">
          {comment.replies.map((reply) => renderComment(reply, true))}
        </div>
      )}
    </div>
  );

  return (
    <article className="max-w-5xl mx-auto space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t.navHome}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {isOwner && (
            <>
              <button
                type="button"
                onClick={() => onEditRecipe(recipe)}
                className="px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <Edit3 className="w-3.5 h-3.5" />
                {t.editRecipe}
              </button>
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="px-3 py-1.5 rounded-lg border border-rose-300 dark:border-rose-800 text-xs font-medium text-rose-700 dark:text-rose-400 inline-flex items-center gap-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {t.deleteRecipe}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onDeleteRecipe(recipe.id)}
                  className="px-3 py-1.5 rounded-lg bg-rose-700 text-white text-xs font-medium"
                >
                  {t.confirmDeleteRecipe}
                </button>
              )}
            </>
          )}

          <button
            type="button"
            onClick={() =>
              onReport({ type: 'recipe', id: recipe.id, label: recipe.title })
            }
            className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-500 hover:text-rose-600 inline-flex items-center gap-1.5"
          >
            <Flag className="w-3.5 h-3.5" />
            {t.report}
          </button>
        </div>
      </div>

      {/* Header & Translation Controls */}
      <header className="space-y-4">
        {recipe.status === 'draft' && (
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
            <span className="font-semibold">
              {t.draftBadge}: {lang === 'de' ? 'Dieses Rezept ist noch ein Entwurf und nur für dich sichtbar.' : 'This recipe is saved as a draft and is only visible to you.'}
            </span>
            {isOwner && (
              <button
                type="button"
                onClick={() => onEditRecipe(recipe)}
                className="underline font-semibold"
              >
                {t.editRecipe}
              </button>
            )}
          </div>
        )}
        {recipe.isSponsored && (
          <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
            {t.sponsoredLabel} {recipe.sponsorName ? `· ${recipe.sponsorName}` : ''}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
          <span>
            {country.flag} {countryName}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {t.prepLabel}: {recipe.prepMinutes} {t.minutesShort}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {t.cookLabel}: {recipe.cookMinutes} {t.minutesShort}
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Eye className="w-3.5 h-3.5" />
            {recipe.viewsCount} {t.viewsLabel}
          </span>
        </div>

        <h1 className="font-display text-3xl sm:text-5xl font-semibold text-zinc-900 dark:text-zinc-100 leading-tight text-balance">
          {activeContent.title}
        </h1>

        {activeContent.summary && (
          <p className="text-base sm:text-lg text-zinc-600 dark:text-zinc-300 max-w-3xl leading-relaxed">
            {activeContent.summary}
          </p>
        )}

        {/* Original Language + On-Demand AI Translation Bar */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2">
          <span className="text-xs text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1.5">
            <Languages className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            {t.originalLanguage}: <strong className="uppercase">{recipe.originalLanguage}</strong>
          </span>

          <select
            aria-label="Translate recipe language"
            value={targetLang}
            onChange={(e) => handleTranslate(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium"
          >
            {WORLD_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.flag} {l.nativeName}
              </option>
            ))}
          </select>

          {targetLang !== recipe.originalLanguage && (
            <button
              type="button"
              disabled={translating}
              onClick={() =>
                showTranslated ? setShowTranslated(false) : handleTranslate(targetLang)
              }
              className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium transition-colors disabled:opacity-50"
            >
              {translating
                ? t.translating
                : showTranslated
                ? t.showOriginal
                : t.translateRecipe}
            </button>
          )}

          {translateError && (
            <span className="text-xs text-amber-700 dark:text-amber-400">{translateError}</span>
          )}
        </div>

        {/* Author & Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-zinc-200 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => onOpenProfile(recipe.author.username)}
            className="flex items-center gap-3 text-left hover:opacity-85 transition-opacity"
          >
            <Avatar
              src={recipe.author.avatarUrl}
              name={recipe.author.displayName}
              size="lg"
              accentColor={recipe.author.profileColor}
            />
            <div>
              <p className="font-semibold text-sm text-zinc-900 dark:text-zinc-100">
                {recipe.author.displayName}
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                @{recipe.author.username} · {getCountryByCode(recipe.author.countryCode).flag}
              </p>
            </div>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleLike(recipe.id)}
              className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 border transition-colors tabular-nums ${
                recipe.isLiked
                  ? 'bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-950/60 dark:border-rose-800 dark:text-rose-300'
                  : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800'
              }`}
            >
              <Heart className={`w-4 h-4 ${recipe.isLiked ? 'fill-current' : ''}`} />
              <span>{t.likeRecipe}</span>
              <span>({recipe.likesCount})</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSave(recipe.id)}
              className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 border transition-colors tabular-nums ${
                recipe.isSaved
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/60 dark:border-emerald-800 dark:text-emerald-300'
                  : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${recipe.isSaved ? 'fill-current' : ''}`} />
              <span>{recipe.isSaved ? t.savedRecipe : t.saveRecipe}</span>
              <span>({recipe.savesCount})</span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800"
            >
              {copiedShare ? <Check className="w-4 h-4 text-emerald-600" /> : <Share2 className="w-4 h-4" />}
              <span>{copiedShare ? t.linkCopied : t.share}</span>
            </button>

            {recipe.status === 'published' && (
              <button
                type="button"
                onClick={() => {
                  if (!currentUser) {
                    onRequireAuth();
                    return;
                  }
                  setCollectionsOpen((o) => !o);
                }}
                className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800"
              >
                <FolderPlus className="w-4 h-4" />
                <span>{t.addToCollection}</span>
              </button>
            )}
          </div>
        </div>

        {collectionsOpen && currentUser && (
          <div className="p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-3">
            <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
              {t.profileCollectionsTab}
            </p>
            <div className="flex flex-wrap gap-2">
              {myCollections.map((col) => {
                const contains = col.recipeIds.includes(recipe.id);
                return (
                  <button
                    key={col.id}
                    type="button"
                    onClick={async () => {
                      const res = await api.toggleCollectionItem(col.id, recipe.id);
                      setMyCollections((prev) =>
                        prev.map((c) => (c.id === col.id ? res.collection : c))
                      );
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border inline-flex items-center gap-1.5 ${
                      contains
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    {contains && <Check className="w-3.5 h-3.5" />}
                    <span>{col.title}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2 pt-1">
              <input
                type="text"
                value={newCollectionTitle}
                onChange={(e) => setNewCollectionTitle(e.target.value)}
                placeholder={t.collectionTitlePlaceholder}
                className="flex-1 px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs"
              />
              <button
                type="button"
                onClick={async () => {
                  if (newCollectionTitle.trim().length < 2) return;
                  const created = await api.createCollection({
                    title: newCollectionTitle.trim(),
                  });
                  const toggled = await api.toggleCollectionItem(
                    created.collection.id,
                    recipe.id
                  );
                  setMyCollections((prev) => [toggled.collection, ...prev]);
                  setNewCollectionTitle('');
                }}
                className="px-3.5 py-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium"
              >
                + {t.createCollection}
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Media Gallery & Optional Cooking Video */}
      {photos.length > 0 && (
        <div className="space-y-3">
          <div className="aspect-[16/9] w-full rounded-2xl overflow-hidden bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
            <img
              src={photos[activePhotoIndex]}
              alt={activeContent.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          {photos.length > 1 && (
            <div className="flex gap-2 overflow-x-auto">
              {photos.map((url, i) => (
                <button
                  key={url + i}
                  type="button"
                  onClick={() => setActivePhotoIndex(i)}
                  className={`w-20 h-14 rounded-lg overflow-hidden border-2 shrink-0 ${
                    i === activePhotoIndex ? 'border-emerald-600' : 'border-transparent opacity-70'
                  }`}
                >
                  <img src={url} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {recipe.videoUrl && (
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 flex items-center justify-between gap-4">
          <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
            {lang === 'de' ? 'Kochvideo ansehen' : 'Watch Cooking Video'}
          </span>
          <a
            href={recipe.videoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
          >
            <span>Open Video</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}

      {/* Main Content Split: Ingredients Left + Steps Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <aside className="lg:col-span-5 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
              {t.ingredientsTitle}
            </h2>
            <div className="inline-flex items-center gap-2 border border-zinc-200 dark:border-zinc-700 rounded-lg px-2 py-1">
              <button
                type="button"
                aria-label="Decrease servings"
                onClick={() => setServings((s) => Math.max(1, s - 1))}
                className="p-1 text-zinc-600 dark:text-zinc-300 hover:text-zinc-900"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs font-mono font-medium tabular-nums">
                {servings} {t.servingsLabel}
              </span>
              <button
                type="button"
                aria-label="Increase servings"
                onClick={() => setServings((s) => Math.min(50, s + 1))}
                className="p-1 text-zinc-600 dark:text-zinc-300 hover:text-zinc-900"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {activeContent.ingredients.map((ing, idx) => (
              <li key={idx} className="py-2.5 flex items-baseline justify-between gap-3 text-sm">
                <span className="text-zinc-800 dark:text-zinc-200">{ing.name}</span>
                <span className="font-mono text-xs text-zinc-600 dark:text-zinc-400 whitespace-nowrap tabular-nums">
                  {scaleIngredientAmount(ing.amount, recipe.servings, servings)} {ing.unit}
                </span>
              </li>
            ))}
          </ul>

          {(recipe.dietary.length > 0 || recipe.allergens.length > 0) && (
            <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800 space-y-2">
              <h3 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                {t.allergensTitle}
              </h3>
              {recipe.dietary.length > 0 && (
                <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                  {recipe.dietary.join(' · ')}
                </p>
              )}
              {recipe.allergens.length > 0 && (
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  {recipe.allergens.join(' · ')}
                </p>
              )}
            </div>
          )}

          {recipe.hashtags.length > 0 && (
            <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800 flex flex-wrap gap-2">
              {recipe.hashtags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onSearchHashtag(tag)}
                  className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  {tag.startsWith('#') ? tag : `#${tag}`}
                </button>
              ))}
            </div>
          )}

          {/* Clearly Labeled Partner / Affiliate Kitchen Gear */}
          {recipe.affiliateGear.length > 0 && (
            <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800 space-y-2">
              <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                {t.affiliateLabel}
              </p>
              {recipe.affiliateGear.map((gear, idx) => (
                <a
                  key={idx}
                  href={gear.url}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  className="block p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:border-emerald-600 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-medium text-zinc-900 dark:text-zinc-100">
                    <span>{gear.name}</span>
                    {gear.priceHint && <span className="font-mono">{gear.priceHint}</span>}
                  </div>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {gear.partner}
                  </p>
                </a>
              ))}
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {t.affiliateDisclosure}
              </p>
            </div>
          )}
        </aside>

        {/* Step-by-Step Preparation */}
        <section className="lg:col-span-7 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
            {t.stepsTitle}
          </h2>
          <ol className="space-y-4">
            {activeContent.steps.map((step) => {
              const checked = checkedSteps.includes(step.stepNumber);
              return (
                <li
                  key={step.stepNumber}
                  className={`rounded-2xl border p-5 transition-colors ${
                    checked
                      ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900'
                      : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800'
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <button
                      type="button"
                      onClick={() =>
                        setCheckedSteps((prev) =>
                          prev.includes(step.stepNumber)
                            ? prev.filter((n) => n !== step.stepNumber)
                            : [...prev, step.stepNumber]
                        )
                      }
                      aria-label={`Mark step ${step.stepNumber} complete`}
                      className={`w-8 h-8 rounded-full font-mono text-xs font-semibold shrink-0 flex items-center justify-center transition-colors ${
                        checked
                          ? 'bg-emerald-700 text-white'
                          : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200'
                      }`}
                    >
                      {checked ? <Check className="w-4 h-4" /> : step.stepNumber}
                    </button>
                    <div className="flex-1 space-y-1.5">
                      <p
                        className={`text-sm sm:text-base leading-relaxed ${
                          checked
                            ? 'line-through text-zinc-500 dark:text-zinc-400'
                            : 'text-zinc-800 dark:text-zinc-200'
                        }`}
                      >
                        {step.instruction}
                      </p>
                      {step.durationMinutes ? (
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1 tabular-nums">
                          <Clock className="w-3.5 h-3.5" />
                          {step.durationMinutes} {t.minutesShort}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>

          <div className="pt-2 space-y-1 text-xs text-zinc-500 dark:text-zinc-400">
            <p className="font-medium text-zinc-700 dark:text-zinc-300">
              © {recipe.author.displayName} (@{recipe.author.username})
            </p>
            <p>{t.copyrightNote}</p>
          </div>
        </section>
      </div>

      {/* Comments & Replies */}
      <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 space-y-5">
        <div className="flex items-center gap-2">
          <MessageCircle className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
          <h2 className="font-display text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
            {t.commentsTitle}
          </h2>
        </div>

        <form onSubmit={(e) => handleSubmitComment(e, null)} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={commentBody}
            onChange={(e) => setCommentBody(e.target.value)}
            placeholder={t.writeComment}
            aria-label={t.writeComment}
            className="flex-1 px-4 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium shrink-0"
          >
            {t.postComment}
          </button>
        </form>
        {commentError && <p className="text-xs text-rose-600">{commentError}</p>}

        <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {comments.length === 0 ? (
            <p className="py-6 text-sm text-zinc-500 dark:text-zinc-400 text-center">
              {lang === 'de' ? 'Noch keine Kommentare — starte die Unterhaltung!' : 'No comments yet — start the conversation!'}
            </p>
          ) : (
            comments.map((c) => renderComment(c))
          )}
        </div>
      </section>
    </article>
  );
};
