import React from 'react';
import { Globe, MapPin, Search, Sparkles, X } from 'lucide-react';
import { COUNTRIES, getCountryByCode } from '../data/countries';
import type { TranslationDict } from '../i18n/translations';
import type { DietaryTag, LanguageCode, RecipeCategory, RecipeItem } from '../types';
import { RecipeCard } from './RecipeCard';
import { WorldMap } from './WorldMap';

interface DiscoverViewProps {
  recipes: RecipeItem[];
  recommendedRecipes: RecipeItem[];
  countryStats: Record<string, number>;
  loading: boolean;
  lang: LanguageCode;
  t: TranslationDict;
  query: string;
  searchMode: 'all' | 'dish' | 'ingredient' | 'chef';
  selectedCountry: string;
  selectedCategory: string;
  selectedDietary: DietaryTag | '';
  selectedDifficulty: string;
  onQueryChange: (q: string) => void;
  onSearchModeChange: (m: 'all' | 'dish' | 'ingredient' | 'chef') => void;
  onCountryChange: (code: string) => void;
  onCategoryChange: (cat: string) => void;
  onDietaryChange: (diet: DietaryTag | '') => void;
  onDifficultyChange: (diff: string) => void;
  onOpenRecipe: (id: number) => void;
  onOpenProfile: (username: string) => void;
  onToggleLike: (id: number) => void;
  onToggleSave: (id: number) => void;
}

export const DiscoverView: React.FC<DiscoverViewProps> = ({
  recipes,
  recommendedRecipes,
  countryStats,
  loading,
  lang,
  t,
  query,
  searchMode,
  selectedCountry,
  selectedCategory,
  selectedDietary,
  selectedDifficulty,
  onQueryChange,
  onSearchModeChange,
  onCountryChange,
  onCategoryChange,
  onDietaryChange,
  onDifficultyChange,
  onOpenRecipe,
  onOpenProfile,
  onToggleLike,
  onToggleSave,
}) => {
  const [showMap, setShowMap] = React.useState(false);

  const categories: Array<{ id: RecipeCategory; label: string }> = [
    { id: 'main', label: t.catMain },
    { id: 'breakfast', label: t.catBreakfast },
    { id: 'lunch', label: t.catLunch },
    { id: 'dinner', label: t.catDinner },
    { id: 'appetizer', label: t.catAppetizer },
    { id: 'soup', label: t.catSoup },
    { id: 'street_food', label: t.catStreetFood },
    { id: 'traditional', label: t.catTraditional },
    { id: 'vegetarian', label: t.catVegetarian },
    { id: 'vegan', label: t.catVegan },
    { id: 'meat', label: t.catMeat },
    { id: 'fish', label: t.catFish },
    { id: 'bakery', label: t.catBakery },
    { id: 'dessert', label: t.catDessert },
    { id: 'snacks', label: t.catSnacks },
    { id: 'beverage', label: t.catBeverage },
  ];

  const dietaryOptions: Array<{ id: DietaryTag; label: string }> = [
    { id: 'vegetarian', label: t.dietVegetarian },
    { id: 'vegan', label: t.dietVegan },
    { id: 'halal', label: t.dietHalal },
    { id: 'gluten_free', label: t.dietGlutenFree },
    { id: 'dairy_free', label: t.dietDairyFree },
    { id: 'nut_free', label: t.dietNutFree },
  ];

  const hasFilters = Boolean(
    query || selectedCountry || selectedCategory || selectedDietary || selectedDifficulty
  );

  const resetAllFilters = () => {
    onQueryChange('');
    onCountryChange('');
    onCategoryChange('');
    onDietaryChange('');
    onDifficultyChange('');
  };

  const activeCountryInfo = selectedCountry ? getCountryByCode(selectedCountry) : null;
  const activeCountryRegionLabel = activeCountryInfo
    ? activeCountryInfo.region === 'europe'
      ? t.regionEurope
      : activeCountryInfo.region === 'asia'
      ? t.regionAsia
      : activeCountryInfo.region === 'americas'
      ? t.regionAmericas
      : activeCountryInfo.region === 'middle_east'
      ? t.regionMiddleEast
      : activeCountryInfo.region === 'africa'
      ? t.regionAfrica
      : t.regionOceania
    : '';
  const activeCountryChefCount = React.useMemo(
    () => new Set(recipes.map((r) => r.author.id)).size,
    [recipes]
  );

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-zinc-900 dark:text-zinc-100 text-balance">
              {t.navDiscover}
            </h1>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              {t.exploreCountries}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2 w-full lg:max-w-2xl">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                placeholder={t.searchPlaceholder}
                aria-label={t.searchPlaceholder}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div
              className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800 shrink-0 overflow-x-auto"
              role="group"
              aria-label="Search target"
            >
              {(
                [
                  ['all', t.searchModeAll],
                  ['dish', t.searchModeDish],
                  ['ingredient', t.searchModeIngredient],
                  ['chef', t.searchModeChef],
                ] as const
              ).map(([modeId, label]) => (
                <button
                  key={modeId}
                  type="button"
                  onClick={() => onSearchModeChange(modeId)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    searchMode === modeId
                      ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* World Country Flag Selector + Interactive Map Toggle */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowMap((prev) => !prev)}
            aria-expanded={showMap}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border inline-flex items-center gap-1.5 transition-colors ${
              showMap
                ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-600 text-emerald-800 dark:text-emerald-300'
                : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-emerald-600'
            }`}
          >
            <Globe className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{showMap ? t.hideWorldMap : t.showWorldMap}</span>
          </button>

          <div
            className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1 flex-1"
            role="group"
            aria-label={t.exploreCountries}
          >
            <button
              type="button"
              onClick={() => onCountryChange('')}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                selectedCountry === ''
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-zinc-400'
              }`}
            >
              🌍 {t.allCountries}
            </button>
            {COUNTRIES.map((c) => {
              const active = selectedCountry === c.code;
              const count = countryStats[c.code] || 0;
              return (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => onCountryChange(active ? '' : c.code)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 border inline-flex items-center gap-1.5 transition-colors ${
                    active
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-zinc-400'
                  }`}
                >
                  <span>
                    {c.flag} {lang === 'de' ? c.nameDe : c.nameEn}
                  </span>
                  {count > 0 && (
                    <span
                      className={`text-[11px] font-mono tabular-nums ${
                        active ? 'text-emerald-100' : 'text-zinc-400 dark:text-zinc-500'
                      }`}
                    >
                      ({count})
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Dedicated Country Recipe Overview Card when a country is selected */}
        {activeCountryInfo && (
          <section
            aria-label={lang === 'de' ? activeCountryInfo.nameDe : activeCountryInfo.nameEn}
            className="rounded-2xl border border-emerald-200/80 dark:border-emerald-900/70 bg-emerald-50/60 dark:bg-emerald-950/25 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start sm:items-center gap-3.5">
              <span className="text-3xl sm:text-4xl leading-none" aria-hidden="true">
                {activeCountryInfo.flag}
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-xl sm:text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
                    {lang === 'de' ? activeCountryInfo.nameDe : activeCountryInfo.nameEn}
                  </h2>
                  <span className="text-xs font-medium text-emerald-800 dark:text-emerald-300 inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                    {activeCountryRegionLabel}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 mt-0.5 tabular-nums">
                  {(countryStats[activeCountryInfo.code] || 0) > 0
                    ? `${countryStats[activeCountryInfo.code]} ${t.countryOverviewRecipes} · ${activeCountryChefCount} ${t.chefsCountLabel}`
                    : t.countryOverviewEmpty}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onCountryChange('')}
              className="px-3.5 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:border-zinc-400 self-start sm:self-auto shrink-0"
            >
              {t.allCountries}
            </button>
          </section>
        )}

        {showMap && (
          <WorldMap
            lang={lang}
            t={t}
            selectedCountry={selectedCountry}
            countryStats={countryStats}
            onSelectCountry={onCountryChange}
          />
        )}

        {/* Dietary, Category & Difficulty Filters */}
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {dietaryOptions.map((d) => {
              const active = selectedDietary === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onDietaryChange(active ? '' : d.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                    active
                      ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100'
                      : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                  }`}
                >
                  {d.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
            <select
              aria-label="Category filter"
              value={selectedCategory}
              onChange={(e) => onCategoryChange(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              <option value="">{t.filterAll} · Category</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Difficulty filter"
              value={selectedDifficulty}
              onChange={(e) => onDifficultyChange(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              <option value="">{t.filterAll}</option>
              <option value="easy">{t.difficultyEasy}</option>
              <option value="medium">{t.difficultyMedium}</option>
              <option value="hard">{t.difficultyHard}</option>
            </select>

            {hasFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 inline-flex items-center gap-1 whitespace-nowrap"
              >
                <X className="w-3.5 h-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Personalized Recommendations when no restrictive query is active */}
      {!hasFilters && recommendedRecipes.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
            <h2 className="font-display text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
              {t.recommendedForYou}
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {recommendedRecipes.slice(0, 3).map((recipe) => (
              <RecipeCard
                key={`rec-${recipe.id}`}
                recipe={recipe}
                lang={lang}
                t={t}
                onOpenRecipe={onOpenRecipe}
                onOpenProfile={onOpenProfile}
                onToggleLike={onToggleLike}
                onToggleSave={onToggleSave}
              />
            ))}
          </div>
        </section>
      )}

      {/* Results Grid */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
            {t.recipesLabel}
          </h2>
          <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
            {recipes.length}
          </span>
        </div>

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
          <div className="space-y-8">
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 sm:p-10 text-center space-y-3">
              <p className="font-display text-xl font-semibold text-zinc-900 dark:text-zinc-100">
                {t.discoverEmptyTitle}
              </p>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-md mx-auto">
                {t.discoverEmptyDesc}
              </p>
              {hasFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors"
                >
                  {t.clearFiltersBtn}
                </button>
              )}
            </div>

            {recommendedRecipes.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                  <h3 className="font-display text-xl font-semibold text-zinc-900 dark:text-zinc-100">
                    {t.recommendedForYou}
                  </h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {recommendedRecipes.slice(0, 3).map((recipe) => (
                    <RecipeCard
                      key={`empty-rec-${recipe.id}`}
                      recipe={recipe}
                      lang={lang}
                      t={t}
                      onOpenRecipe={onOpenRecipe}
                      onOpenProfile={onOpenProfile}
                      onToggleLike={onToggleLike}
                      onToggleSave={onToggleSave}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {recipes.map((recipe) => (
              <RecipeCard
                key={recipe.id}
                recipe={recipe}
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
      </section>
    </div>
  );
};

