import React from 'react';
import { Bookmark, Clock, Eye, Heart, UtensilsCrossed } from 'lucide-react';
import type { TranslationDict } from '../i18n/translations';
import type { LanguageCode, RecipeItem } from '../types';
import { getCountryByCode } from '../data/countries';
import { Avatar } from './Avatar';

interface RecipeCardProps {
  recipe: RecipeItem;
  lang: LanguageCode;
  t: TranslationDict;
  onOpenRecipe: (id: number) => void;
  onOpenProfile: (username: string) => void;
  onToggleLike: (id: number) => void;
  onToggleSave: (id: number) => void;
  rankIndex?: number;
}

export const RecipeCard: React.FC<RecipeCardProps> = ({
  recipe,
  lang,
  t,
  onOpenRecipe,
  onOpenProfile,
  onToggleLike,
  onToggleSave,
  rankIndex,
}) => {
  const [imgFailed, setImgFailed] = React.useState(false);
  const country = getCountryByCode(recipe.countryCode);
  const countryName = lang === 'de' ? country.nameDe : country.nameEn;

  const localized = recipe.translations[lang];
  const displayTitle = localized?.title || recipe.title;
  const totalMinutes = recipe.prepMinutes + recipe.cookMinutes;

  const difficultyLabel =
    recipe.difficulty === 'easy'
      ? t.difficultyEasy
      : recipe.difficulty === 'hard'
      ? t.difficultyHard
      : t.difficultyMedium;

  return (
    <article className="group flex flex-col bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 shadow-xs hover:shadow-md overflow-hidden transition-all duration-200 hover:-translate-y-0.5">
      <button
        type="button"
        onClick={() => onOpenRecipe(recipe.id)}
        className="relative aspect-[4/3] w-full overflow-hidden bg-zinc-100 dark:bg-zinc-800 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
        aria-label={displayTitle}
      >
        {recipe.coverImageUrl && !imgFailed ? (
          <img
            src={recipe.coverImageUrl}
            alt={displayTitle}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex flex-col justify-between p-5 bg-gradient-to-br from-zinc-100 via-zinc-50 to-emerald-50 dark:from-zinc-800 dark:via-zinc-900 dark:to-emerald-950/40">
            <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
              <span>
                {country.flag} {countryName}
              </span>
              <UtensilsCrossed className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            </div>
            <div>
              <p className="font-display text-xl font-semibold text-zinc-900 dark:text-zinc-100 line-clamp-2 text-balance">
                {displayTitle}
              </p>
              <p className="mt-1.5 text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2">
                {recipe.ingredients
                  .slice(0, 3)
                  .map((i) => i.name)
                  .join(' · ')}
              </p>
            </div>
          </div>
        )}

        {rankIndex !== undefined && (
          <span className="absolute top-3 left-3 w-8 h-8 rounded-full bg-zinc-950/85 text-white text-xs font-mono font-semibold flex items-center justify-center tabular-nums">
            #{rankIndex + 1}
          </span>
        )}
      </button>

      <div className="flex flex-col flex-1 p-4 sm:p-5 gap-3">
        {recipe.isSponsored && (
          <p className="text-[11px] font-medium text-amber-700 dark:text-amber-400 tracking-tight">
            {t.sponsoredLabel}
            {recipe.sponsorName ? ` · ${recipe.sponsorName}` : ''}
          </p>
        )}

        <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 truncate">
          <span>
            {country.flag} {countryName}
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            {totalMinutes} {t.minutesShort}
          </span>
          <span aria-hidden="true">·</span>
          <span>{difficultyLabel}</span>
        </div>

        <button
          type="button"
          onClick={() => onOpenRecipe(recipe.id)}
          className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
        >
          <h3 className="font-display text-lg font-semibold leading-snug text-zinc-900 dark:text-zinc-100 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors line-clamp-2">
            {displayTitle}
          </h3>
        </button>

        {recipe.dietary.length > 0 && (
          <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium truncate">
            {recipe.dietary
              .map((d) => {
                if (d === 'vegan') return t.dietVegan;
                if (d === 'vegetarian') return t.dietVegetarian;
                if (d === 'halal') return t.dietHalal;
                if (d === 'gluten_free') return t.dietGlutenFree;
                if (d === 'dairy_free') return t.dietDairyFree;
                return t.dietNutFree;
              })
              .join(' · ')}
          </p>
        )}

        <div className="mt-auto pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onOpenProfile(recipe.author.username)}
            className="flex items-center gap-2 min-w-0 text-left hover:opacity-80 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
          >
            <Avatar
              src={recipe.author.avatarUrl}
              name={recipe.author.displayName}
              size="sm"
              accentColor={recipe.author.profileColor}
            />
            <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300 truncate">
              {recipe.author.displayName}
            </span>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <span
              className="hidden sm:inline-flex items-center gap-1 text-xs text-zinc-500 dark:text-zinc-400 mr-1.5 tabular-nums"
              title={t.viewsLabel}
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              {recipe.viewsCount}
            </span>

            <button
              type="button"
              onClick={() => onToggleLike(recipe.id)}
              aria-label={`${t.likeRecipe}: ${displayTitle}`}
              aria-pressed={Boolean(recipe.isLiked)}
              className={`min-h-[36px] px-2.5 rounded-lg inline-flex items-center gap-1 text-xs font-medium tabular-nums transition-colors ${
                recipe.isLiked
                  ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              }`}
            >
              <Heart
                className={`w-3.5 h-3.5 ${recipe.isLiked ? 'fill-current' : ''}`}
                aria-hidden="true"
              />
              {recipe.likesCount}
            </button>

            <button
              type="button"
              onClick={() => onToggleSave(recipe.id)}
              aria-label={`${t.saveRecipe}: ${displayTitle}`}
              aria-pressed={Boolean(recipe.isSaved)}
              className={`min-h-[36px] min-w-[36px] rounded-lg inline-flex items-center justify-center transition-colors ${
                recipe.isSaved
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              }`}
            >
              <Bookmark
                className={`w-3.5 h-3.5 ${recipe.isSaved ? 'fill-current' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
