import type { DietaryTag, Ingredient, PrepStep, RecipeItem } from '../types';

export interface TrendingMetrics {
  likes: number;
  views: number;
  saves: number;
  comments: number;
  ageHours: number;
}

/**
 * Computes a fair, anti-spam trending score combining engagement signals
 * with gentle gravity decay over time.
 */
export function calculateTrendingScore(metrics: TrendingMetrics): number {
  const likes = Math.max(0, metrics.likes);
  const views = Math.max(0, metrics.views);
  const saves = Math.max(0, metrics.saves);
  const comments = Math.max(0, metrics.comments);
  const ageHours = Math.max(0, metrics.ageHours);

  const weightedEngagement =
    likes * 3.0 + saves * 4.0 + comments * 2.5 + Math.sqrt(views) * 1.2;

  const decay = Math.pow(ageHours + 2, 0.75);
  return Number(((weightedEngagement + 1) / decay).toFixed(4));
}

/**
 * Scales an ingredient amount string (supports decimals, integers, and simple fractions like "1/2")
 * from baseServings to targetServings.
 */
export function scaleIngredientAmount(
  amountRaw: string,
  baseServings: number,
  targetServings: number
): string {
  const trimmed = amountRaw.trim();
  if (!trimmed || baseServings <= 0 || targetServings <= 0) {
    return amountRaw;
  }
  if (baseServings === targetServings) {
    return trimmed;
  }

  let numeric: number | null = null;

  if (/^\d+\s+\d+\/\d+$/.test(trimmed)) {
    const [wholeStr, fracStr] = trimmed.split(/\s+/);
    const [numStr, denStr] = fracStr.split('/');
    const den = Number(denStr);
    if (den > 0) {
      numeric = Number(wholeStr) + Number(numStr) / den;
    }
  } else if (/^\d+\/\d+$/.test(trimmed)) {
    const [numStr, denStr] = trimmed.split('/');
    const den = Number(denStr);
    if (den > 0) {
      numeric = Number(numStr) / den;
    }
  } else {
    const normalized = trimmed.replace(',', '.');
    if (/^\d+(\.\d+)?$/.test(normalized)) {
      numeric = Number(normalized);
    }
  }

  if (numeric === null || !Number.isFinite(numeric)) {
    return trimmed;
  }

  const scaled = (numeric * targetServings) / baseServings;
  if (Number.isInteger(scaled)) {
    return String(scaled);
  }
  const rounded = Math.round(scaled * 100) / 100;
  return String(Number(rounded.toFixed(1)));
}

/**
 * Checks whether a new view should increment the unique counter,
 * enforcing a deduplication window (default 6 hours) per viewer key.
 */
export function shouldCountUniqueView(
  lastRecordedAtMs: number | null | undefined,
  nowMs: number,
  windowMs: number = 6 * 60 * 60 * 1000
): boolean {
  if (lastRecordedAtMs == null || !Number.isFinite(lastRecordedAtMs)) {
    return true;
  }
  return nowMs - lastRecordedAtMs >= windowMs;
}

export interface UserInterestSignals {
  preferredCountries: string[];
  preferredDietary: DietaryTag[];
  preferredCategories: string[];
  followedAuthorIds: number[];
}

/**
 * Scores a recipe for personalized discovery recommendations.
 */
export function scoreRecipeRecommendation(
  recipe: Pick<
    RecipeItem,
    'authorId' | 'countryCode' | 'dietary' | 'category' | 'likesCount' | 'savesCount'
  >,
  signals: UserInterestSignals
): number {
  let score = 0;
  if (signals.followedAuthorIds.includes(recipe.authorId)) {
    score += 25;
  }
  if (signals.preferredCountries.includes(recipe.countryCode)) {
    score += 18;
  }
  if (signals.preferredCategories.includes(recipe.category)) {
    score += 12;
  }
  for (const tag of recipe.dietary) {
    if (signals.preferredDietary.includes(tag)) {
      score += 15;
    }
  }
  score += Math.min(20, recipe.likesCount * 0.4 + recipe.savesCount * 0.6);
  return Number(score.toFixed(2));
}

export function isSafeMediaUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/uploads/')) {
    return !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafeExternalUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function detectSpamContent(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  const urlMatches = trimmed.match(/https?:\/\//gi) || [];
  if (urlMatches.length > 3) return true;
  if (/(.)\1{14,}/.test(trimmed)) return true;
  return false;
}

export interface RecipeInputValidation {
  title: string;
  countryCode: string;
  prepMinutes: number;
  cookMinutes: number;
  servings: number;
  status?: 'published' | 'draft';
  coverImageUrl?: string;
  videoUrl?: string;
  ingredients: Ingredient[];
  steps: PrepStep[];
  copyrightConfirmed: boolean;
}

export function validateRecipeInput(input: RecipeInputValidation): {
  valid: boolean;
  error?: string;
} {
  const isDraft = input.status === 'draft';
  if (!input.title || input.title.trim().length < 3) {
    return { valid: false, error: 'Title must be at least 3 characters.' };
  }
  if (!input.countryCode || input.countryCode.trim().length < 2) {
    return { valid: false, error: 'Origin country is required.' };
  }
  if (!isDraft) {
    if (
      input.prepMinutes < 0 ||
      input.cookMinutes < 0 ||
      input.prepMinutes + input.cookMinutes <= 0
    ) {
      return { valid: false, error: 'Cooking or prep time must be greater than 0 minutes.' };
    }
    if (!Number.isInteger(input.servings) || input.servings < 1 || input.servings > 100) {
      return { valid: false, error: 'Servings must be between 1 and 100.' };
    }
    const validIngredients = (input.ingredients || []).filter((i) => i.name.trim().length > 0);
    if (validIngredients.length === 0) {
      return { valid: false, error: 'At least one ingredient is required.' };
    }
    const validSteps = (input.steps || []).filter((s) => s.instruction.trim().length > 0);
    if (validSteps.length === 0) {
      return { valid: false, error: 'At least one preparation step is required.' };
    }
    if (!input.copyrightConfirmed) {
      return {
        valid: false,
        error: 'You must confirm copyright ownership for your recipe and media.',
      };
    }
  }
  if (input.coverImageUrl && !isSafeMediaUrl(input.coverImageUrl)) {
    return { valid: false, error: 'Cover image URL must use https://, http://, or uploaded media.' };
  }
  if (input.videoUrl && !isSafeMediaUrl(input.videoUrl)) {
    return { valid: false, error: 'Video URL must use https://, http://, or uploaded media.' };
  }
  if (detectSpamContent(input.title)) {
    return { valid: false, error: 'Content rejected by anti-spam filter.' };
  }
  return { valid: true };
}

/**
 * Evaluates Chef of the Week quality & community activity without pure like-spam bias.
 * Rewards consistent recipe quality (engagement per recipe) + real followers + activity.
 */
export function calculateChefSpotlightScore(stats: {
  recipesCount: number;
  followersCount: number;
  totalLikesReceived: number;
  totalCommentsReceived: number;
  totalSavesReceived: number;
}): number {
  if (stats.recipesCount <= 0) return 0;
  const engagementPerRecipe =
    (stats.totalLikesReceived * 2 +
      stats.totalSavesReceived * 3 +
      stats.totalCommentsReceived * 2.5) /
    stats.recipesCount;
  const consistencyBonus = Math.min(4, stats.recipesCount) * 3;
  const followerTrust = Math.sqrt(Math.max(0, stats.followersCount)) * 4;
  return Number((engagementPerRecipe + consistencyBonus + followerTrust).toFixed(2));
}

/**
 * Projects geographic coordinates (lat, lng) into SVG WorldMap viewport coordinates (1000x460).
 */
export function projectGeoPoint(lat: number, lng: number): { x: number; y: number } {
  const x = ((lng + 180) / 360) * 1000;
  const y = ((82 - lat) / 140) * 460;
  return {
    x: Math.max(18, Math.min(982, Math.round(x * 10) / 10)),
    y: Math.max(18, Math.min(442, Math.round(y * 10) / 10)),
  };
}

