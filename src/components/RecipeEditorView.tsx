import React from 'react';
import { ImagePlus, Plus, Trash2 } from 'lucide-react';
import { COUNTRIES } from '../data/countries';
import { WORLD_LANGUAGES, type TranslationDict } from '../i18n/translations';
import { api } from '../lib/api';
import type {
  DietaryTag,
  DifficultyLevel,
  Ingredient,
  LanguageCode,
  PrepStep,
  RecipeCategory,
  RecipeItem,
} from '../types';

interface RecipeEditorViewProps {
  existingRecipe?: RecipeItem | null;
  lang: LanguageCode;
  t: TranslationDict;
  onCancel: () => void;
  onSaved: (recipe: RecipeItem) => void;
}

export const RecipeEditorView: React.FC<RecipeEditorViewProps> = ({
  existingRecipe,
  lang,
  t,
  onCancel,
  onSaved,
}) => {
  const [title, setTitle] = React.useState(existingRecipe?.title || '');
  const [summary, setSummary] = React.useState(existingRecipe?.summary || '');
  const [originalLanguage, setOriginalLanguage] = React.useState<LanguageCode>(
    existingRecipe?.originalLanguage || lang
  );
  const [countryCode, setCountryCode] = React.useState(existingRecipe?.countryCode || 'DE');
  const [category, setCategory] = React.useState<RecipeCategory>(
    existingRecipe?.category || 'main'
  );
  const [difficulty, setDifficulty] = React.useState<DifficultyLevel>(
    existingRecipe?.difficulty || 'medium'
  );
  const [prepMinutes, setPrepMinutes] = React.useState(existingRecipe?.prepMinutes ?? 15);
  const [cookMinutes, setCookMinutes] = React.useState(existingRecipe?.cookMinutes ?? 25);
  const [servings, setServings] = React.useState(existingRecipe?.servings ?? 4);
  const [coverImageUrl, setCoverImageUrl] = React.useState(existingRecipe?.coverImageUrl || '');
  const [galleryImages, setGalleryImages] = React.useState<string[]>(
    existingRecipe?.galleryImages || []
  );
  const [videoUrl, setVideoUrl] = React.useState(existingRecipe?.videoUrl || '');
  const [ingredients, setIngredients] = React.useState<Ingredient[]>(
    existingRecipe?.ingredients.length
      ? existingRecipe.ingredients
      : [{ name: '', amount: '', unit: 'g' }]
  );
  const [steps, setSteps] = React.useState<PrepStep[]>(
    existingRecipe?.steps.length
      ? existingRecipe.steps
      : [{ stepNumber: 1, instruction: '', durationMinutes: 10 }]
  );
  const [dietary, setDietary] = React.useState<DietaryTag[]>(existingRecipe?.dietary || []);
  const [allergensText, setAllergensText] = React.useState(
    existingRecipe?.allergens.join(', ') || ''
  );
  const [hashtagsText, setHashtagsText] = React.useState(
    existingRecipe?.hashtags.join(' ') || ''
  );
  const [copyrightConfirmed, setCopyrightConfirmed] = React.useState(
    Boolean(existingRecipe)
  );

  const [uploadingPhoto, setUploadingPhoto] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState('');

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setError('');
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      });
      const res = await api.uploadImage(dataUrl);
      if (!coverImageUrl) {
        setCoverImageUrl(res.url);
      }
      setGalleryImages((prev) => [...prev, res.url]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingPhoto(false);
    }
  }

  function toggleDietary(tag: DietaryTag) {
    setDietary((prev) =>
      prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]
    );
  }

  async function submitRecipe(targetStatus: 'published' | 'draft') {
    setError('');
    setSubmitting(true);
    try {
      const cleanIngredients = ingredients.filter((i) => i.name.trim().length > 0);
      const cleanSteps = steps
        .filter((s) => s.instruction.trim().length > 0)
        .map((s, idx) => ({ ...s, stepNumber: idx + 1 }));
      const allergens = allergensText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const hashtags = hashtagsText
        .split(/[\s,]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => (s.startsWith('#') ? s : `#${s}`));

      const payload = {
        title,
        summary,
        originalLanguage,
        countryCode,
        category,
        difficulty,
        status: targetStatus,
        prepMinutes: Number(prepMinutes),
        cookMinutes: Number(cookMinutes),
        servings: Number(servings),
        coverImageUrl: coverImageUrl || galleryImages[0] || '',
        galleryImages: galleryImages.length
          ? galleryImages
          : coverImageUrl
          ? [coverImageUrl]
          : [],
        videoUrl,
        ingredients: cleanIngredients,
        steps: cleanSteps,
        dietary,
        allergens,
        hashtags,
        copyrightConfirmed,
      };

      const res = existingRecipe
        ? await api.updateRecipe(existingRecipe.id, payload)
        : await api.createRecipe(payload);
      onSaved(res.recipe);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save recipe.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    submitRecipe('published');
  }

  const dietaryList: Array<{ id: DietaryTag; label: string }> = [
    { id: 'vegetarian', label: t.dietVegetarian },
    { id: 'vegan', label: t.dietVegan },
    { id: 'halal', label: t.dietHalal },
    { id: 'gluten_free', label: t.dietGlutenFree },
    { id: 'dairy_free', label: t.dietDairyFree },
    { id: 'nut_free', label: t.dietNutFree },
  ];

  return (
    <form onSubmit={handleSubmit} className="max-w-4xl mx-auto space-y-8">
      <div className="flex items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-5">
        <div>
          <h1 className="font-display text-3xl font-semibold text-zinc-900 dark:text-zinc-100">
            {existingRecipe ? t.editRecipe : t.publishCta}
          </h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {t.copyrightNote}
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-sm"
        >
          {lang === 'de' ? 'Abbrechen' : 'Cancel'}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200"
        >
          {error}
        </div>
      )}

      {/* Core Metadata */}
      <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 space-y-5">
        <div>
          <label
            htmlFor="recipe-title"
            className="block text-sm font-medium mb-1.5 text-zinc-800 dark:text-zinc-200"
          >
            {lang === 'de' ? 'Rezepttitel' : 'Recipe Title'} *
          </label>
          <input
            id="recipe-title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              lang === 'de'
                ? 'z.B. Großmutters Käsespätzle mit Röstzwiebeln'
                : 'e.g., Authentic Pad Thai with Tamarind'
            }
            className="w-full px-4 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
          />
        </div>

        <div>
          <label
            htmlFor="recipe-summary"
            className="block text-sm font-medium mb-1.5 text-zinc-800 dark:text-zinc-200"
          >
            {lang === 'de' ? 'Kurzbeschreibung & Geschichte' : 'Short Story & Description'}
          </label>
          <textarea
            id="recipe-summary"
            rows={3}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label
              htmlFor="recipe-country"
              className="block text-xs font-medium mb-1 text-zinc-600 dark:text-zinc-400"
            >
              {lang === 'de' ? 'Herkunftsland' : 'Origin Country'}
            </label>
            <select
              id="recipe-country"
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

          <div>
            <label
              htmlFor="recipe-lang"
              className="block text-xs font-medium mb-1 text-zinc-600 dark:text-zinc-400"
            >
              {t.originalLanguage}
            </label>
            <select
              id="recipe-lang"
              value={originalLanguage}
              onChange={(e) => setOriginalLanguage(e.target.value as LanguageCode)}
              className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
            >
              {WORLD_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.flag} {l.nativeName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="recipe-category"
              className="block text-xs font-medium mb-1 text-zinc-600 dark:text-zinc-400"
            >
              {lang === 'de' ? 'Kategorie' : 'Category'}
            </label>
            <select
              id="recipe-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as RecipeCategory)}
              className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
            >
              <option value="main">{t.catMain}</option>
              <option value="breakfast">{t.catBreakfast}</option>
              <option value="lunch">{t.catLunch}</option>
              <option value="dinner">{t.catDinner}</option>
              <option value="appetizer">{t.catAppetizer}</option>
              <option value="soup">{t.catSoup}</option>
              <option value="street_food">{t.catStreetFood}</option>
              <option value="traditional">{t.catTraditional}</option>
              <option value="vegetarian">{t.catVegetarian}</option>
              <option value="vegan">{t.catVegan}</option>
              <option value="meat">{t.catMeat}</option>
              <option value="fish">{t.catFish}</option>
              <option value="bakery">{t.catBakery}</option>
              <option value="dessert">{t.catDessert}</option>
              <option value="snacks">{t.catSnacks}</option>
              <option value="beverage">{t.catBeverage}</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="recipe-difficulty"
              className="block text-xs font-medium mb-1 text-zinc-600 dark:text-zinc-400"
            >
              {lang === 'de' ? 'Schwierigkeit' : 'Difficulty'}
            </label>
            <select
              id="recipe-difficulty"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
              className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
            >
              <option value="easy">{t.difficultyEasy}</option>
              <option value="medium">{t.difficultyMedium}</option>
              <option value="hard">{t.difficultyHard}</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="recipe-prep"
              className="block text-xs font-medium mb-1 text-zinc-600 dark:text-zinc-400"
            >
              {t.prepLabel} ({t.minutesShort})
            </label>
            <input
              id="recipe-prep"
              type="number"
              min={0}
              value={prepMinutes}
              onChange={(e) => setPrepMinutes(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm tabular-nums"
            />
          </div>
          <div>
            <label
              htmlFor="recipe-cook"
              className="block text-xs font-medium mb-1 text-zinc-600 dark:text-zinc-400"
            >
              {t.cookLabel} ({t.minutesShort})
            </label>
            <input
              id="recipe-cook"
              type="number"
              min={0}
              value={cookMinutes}
              onChange={(e) => setCookMinutes(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm tabular-nums"
            />
          </div>
          <div>
            <label
              htmlFor="recipe-servings"
              className="block text-xs font-medium mb-1 text-zinc-600 dark:text-zinc-400"
            >
              {t.servingsLabel}
            </label>
            <input
              id="recipe-servings"
              type="number"
              min={1}
              max={100}
              value={servings}
              onChange={(e) => setServings(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm tabular-nums"
            />
          </div>
        </div>
      </section>

      {/* Media Upload & Video */}
      <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 space-y-4">
        <h2 className="font-display text-xl font-semibold text-zinc-900 dark:text-zinc-100">
          {lang === 'de' ? 'Fotos & optionales Kochvideo' : 'Photos & Optional Cooking Video'}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1.5 text-zinc-600 dark:text-zinc-400">
              {lang === 'de' ? 'Foto hochladen (PNG/JPG/WEBP)' : 'Upload Photo (PNG/JPG/WEBP)'}
            </label>
            <label className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 hover:border-emerald-600 cursor-pointer text-sm text-zinc-600 dark:text-zinc-300">
              <ImagePlus className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <span>
                {uploadingPhoto
                  ? '...'
                  : lang === 'de'
                  ? 'Bilddatei auswählen'
                  : 'Choose image file'}
              </span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handleFileUpload}
              />
            </label>
          </div>

          <div>
            <label
              htmlFor="recipe-cover-url"
              className="block text-xs font-medium mb-1.5 text-zinc-600 dark:text-zinc-400"
            >
              {lang === 'de' ? 'Oder Foto-URL' : 'Or Photo URL'}
            </label>
            <input
              id="recipe-cover-url"
              type="text"
              value={coverImageUrl}
              onChange={(e) => setCoverImageUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
            />
          </div>
        </div>

        {galleryImages.length > 0 && (
          <div className="flex flex-wrap gap-3">
            {galleryImages.map((url, idx) => (
              <div key={url + idx} className="relative w-24 h-18 rounded-lg overflow-hidden border border-zinc-200 dark:border-zinc-700">
                <img src={url} alt="" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => {
                    const next = galleryImages.filter((_, i) => i !== idx);
                    setGalleryImages(next);
                    if (coverImageUrl === url) setCoverImageUrl(next[0] || '');
                  }}
                  aria-label="Remove photo"
                  className="absolute top-1 right-1 p-1 rounded bg-black/70 text-white"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div>
          <label
            htmlFor="recipe-video-url"
            className="block text-xs font-medium mb-1 text-zinc-600 dark:text-zinc-400"
          >
            {lang === 'de' ? 'Optionales Kochvideo (Link)' : 'Optional Cooking Video URL'}
          </label>
          <input
            id="recipe-video-url"
            type="url"
            value={videoUrl}
            onChange={(e) => setVideoUrl(e.target.value)}
            placeholder="https://..."
            className="w-full px-3.5 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
          />
        </div>
      </section>

      {/* Ingredients Builder */}
      <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold">{t.ingredientsTitle} *</h2>
          <button
            type="button"
            onClick={() =>
              setIngredients((prev) => [...prev, { name: '', amount: '', unit: 'g' }])
            }
            className="px-3 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-xs font-medium inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            {lang === 'de' ? 'Zutat' : 'Add Ingredient'}
          </button>
        </div>

        <div className="space-y-2.5">
          {ingredients.map((ing, idx) => (
            <div key={idx} className="grid grid-cols-12 gap-2 items-center">
              <input
                type="text"
                placeholder={lang === 'de' ? 'Menge (z.B. 250)' : 'Amount'}
                aria-label={`Ingredient ${idx + 1} amount`}
                value={ing.amount}
                onChange={(e) =>
                  setIngredients((prev) =>
                    prev.map((row, i) => (i === idx ? { ...row, amount: e.target.value } : row))
                  )
                }
                className="col-span-3 sm:col-span-2 px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
              />
              <input
                type="text"
                placeholder={lang === 'de' ? 'Einheit' : 'Unit'}
                aria-label={`Ingredient ${idx + 1} unit`}
                value={ing.unit}
                onChange={(e) =>
                  setIngredients((prev) =>
                    prev.map((row, i) => (i === idx ? { ...row, unit: e.target.value } : row))
                  )
                }
                className="col-span-3 sm:col-span-2 px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
              />
              <input
                type="text"
                placeholder={lang === 'de' ? 'Zutat (z.B. Mehl)' : 'Ingredient name'}
                aria-label={`Ingredient ${idx + 1} name`}
                value={ing.name}
                onChange={(e) =>
                  setIngredients((prev) =>
                    prev.map((row, i) => (i === idx ? { ...row, name: e.target.value } : row))
                  )
                }
                className="col-span-5 sm:col-span-7 px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
              />
              <button
                type="button"
                aria-label={`Remove ingredient ${idx + 1}`}
                onClick={() =>
                  setIngredients((prev) =>
                    prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev
                  )
                }
                className="col-span-1 p-2 text-zinc-400 hover:text-rose-600"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Steps Builder */}
      <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold">{t.stepsTitle} *</h2>
          <button
            type="button"
            onClick={() =>
              setSteps((prev) => [
                ...prev,
                { stepNumber: prev.length + 1, instruction: '', durationMinutes: 10 },
              ])
            }
            className="px-3 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-xs font-medium inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            {lang === 'de' ? 'Schritt' : 'Add Step'}
          </button>
        </div>

        <div className="space-y-3">
          {steps.map((step, idx) => (
            <div key={idx} className="flex gap-3 items-start">
              <span className="w-7 h-7 rounded-full bg-zinc-100 dark:bg-zinc-800 text-xs font-mono font-semibold flex items-center justify-center shrink-0 mt-1">
                {idx + 1}
              </span>
              <textarea
                rows={2}
                placeholder={lang === 'de' ? 'Zubereitungsschritt beschreiben...' : 'Describe this step...'}
                aria-label={`Step ${idx + 1} instruction`}
                value={step.instruction}
                onChange={(e) =>
                  setSteps((prev) =>
                    prev.map((row, i) =>
                      i === idx ? { ...row, instruction: e.target.value } : row
                    )
                  )
                }
                className="flex-1 px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
              />
              <button
                type="button"
                aria-label={`Remove step ${idx + 1}`}
                onClick={() =>
                  setSteps((prev) =>
                    prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev
                  )
                }
                className="p-2 text-zinc-400 hover:text-rose-600 mt-1"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Dietary, Allergens, Hashtags & Copyright */}
      <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 space-y-5">
        <div>
          <p className="text-sm font-medium mb-2 text-zinc-800 dark:text-zinc-200">
            {t.allergensTitle}
          </p>
          <div className="flex flex-wrap gap-2">
            {dietaryList.map((d) => {
              const active = dietary.includes(d.id);
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => toggleDietary(d.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    active
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  {d.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="recipe-allergens"
              className="block text-xs font-medium mb-1 text-zinc-600 dark:text-zinc-400"
            >
              {lang === 'de' ? 'Allergene (kommagetrennt)' : 'Allergens (comma-separated)'}
            </label>
            <input
              id="recipe-allergens"
              type="text"
              value={allergensText}
              onChange={(e) => setAllergensText(e.target.value)}
              placeholder="Gluten, Nuts, Dairy"
              className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="recipe-hashtags"
              className="block text-xs font-medium mb-1 text-zinc-600 dark:text-zinc-400"
            >
              {t.hashtagsTitle}
            </label>
            <input
              id="recipe-hashtags"
              type="text"
              value={hashtagsText}
              onChange={(e) => setHashtagsText(e.target.value)}
              placeholder="#Homemade #ComfortFood"
              className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm"
            />
          </div>
        </div>

        <label className="flex items-start gap-3 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer pt-2">
          <input
            type="checkbox"
            checked={copyrightConfirmed}
            onChange={(e) => setCopyrightConfirmed(e.target.checked)}
            className="mt-0.5 rounded border-zinc-300"
          />
          <span>
            {lang === 'de'
              ? 'Ich bestätige, dass ich dieses Rezept selbst verfasst habe und die Nutzungsrechte an allen hochgeladenen Fotos und Videos besitze.'
              : 'I confirm that this recipe is my original work and I hold the rights to all uploaded photos and videos.'}
          </span>
        </label>

        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-5 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 text-sm font-medium"
          >
            {lang === 'de' ? 'Abbrechen' : 'Cancel'}
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => submitRecipe('draft')}
            className="px-5 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-sm font-medium disabled:opacity-50"
          >
            {t.saveDraft}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium disabled:opacity-50"
          >
            {submitting
              ? '...'
              : existingRecipe && existingRecipe.status !== 'draft'
              ? t.editRecipe
              : t.publishCta}
          </button>
        </div>
      </section>
    </form>
  );
};
