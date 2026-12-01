export type LanguageCode =
  | 'de'
  | 'en'
  | 'fr'
  | 'es'
  | 'it'
  | 'ja'
  | 'ar'
  | 'tr'
  | 'pt'
  | 'ko'
  | 'zh'
  | 'hi';

export type ThemeMode = 'light' | 'dark' | 'system';

export type ProfileThemeStyle = 'editorial' | 'botanical' | 'midnight' | 'warm-stone';

export type DifficultyLevel = 'easy' | 'medium' | 'hard';

export type RecipeStatus = 'published' | 'draft';

export type RecipeCategory =
  | 'main'
  | 'breakfast'
  | 'lunch'
  | 'dinner'
  | 'appetizer'
  | 'dessert'
  | 'bakery'
  | 'vegetarian'
  | 'vegan'
  | 'meat'
  | 'fish'
  | 'beverage'
  | 'snacks'
  | 'traditional'
  | 'soup'
  | 'street_food';

export type DietaryTag =
  | 'vegetarian'
  | 'vegan'
  | 'halal'
  | 'gluten_free'
  | 'dairy_free'
  | 'nut_free';

export type TimeWindow = 'today' | 'week' | 'month' | 'year' | 'all';

export type TrendingMetric =
  | 'trending'
  | 'likes'
  | 'views'
  | 'saves'
  | 'comments';

export interface Ingredient {
  name: string;
  amount: string;
  unit: string;
}

export interface PrepStep {
  stepNumber: number;
  instruction: string;
  durationMinutes?: number;
}

export interface AffiliateGearItem {
  name: string;
  partner: string;
  url: string;
  priceHint?: string;
}

export interface RecipeTranslation {
  language: string;
  title: string;
  summary: string;
  ingredients: Ingredient[];
  steps: PrepStep[];
}

export interface UserPublic {
  id: number;
  username: string;
  displayName: string;
  bio: string;
  countryCode: string;
  city: string;
  avatarUrl: string;
  coverUrl: string;
  instagram: string;
  tiktok: string;
  youtube: string;
  website: string;
  profileColor: string;
  profileTheme: ProfileThemeStyle;
  isPrivate: boolean;
  preferredLanguage: LanguageCode;
  themeMode: ThemeMode;
  role: 'user' | 'admin';
  isSuspended: boolean;
  emailVerified: boolean;
  profileViewsCount: number;
  followersCount: number;
  followingCount: number;
  recipesCount: number;
  totalLikesReceived: number;
  isFollowing?: boolean;
  isBlocked?: boolean;
  canViewFullProfile?: boolean;
  createdAt: string;
}

export interface UserPrivate extends UserPublic {
  email: string;
}

export interface RecipeItem {
  id: number;
  authorId: number;
  author: {
    id: number;
    username: string;
    displayName: string;
    avatarUrl: string;
    countryCode: string;
    profileColor: string;
  };
  title: string;
  summary: string;
  originalLanguage: LanguageCode;
  countryCode: string;
  category: RecipeCategory;
  difficulty: DifficultyLevel;
  status: RecipeStatus;
  prepMinutes: number;
  cookMinutes: number;
  servings: number;
  coverImageUrl: string;
  galleryImages: string[];
  videoUrl: string;
  ingredients: Ingredient[];
  steps: PrepStep[];
  dietary: DietaryTag[];
  allergens: string[];
  hashtags: string[];
  translations: Record<string, RecipeTranslation>;
  isSponsored: boolean;
  sponsorName: string;
  affiliateGear: AffiliateGearItem[];
  copyrightConfirmed: boolean;
  viewsCount: number;
  likesCount: number;
  savesCount: number;
  commentsCount: number;
  isLiked?: boolean;
  isSaved?: boolean;
  trendingScore?: number;
  createdAt: string;
  updatedAt: string;
}

export interface CommentItem {
  id: number;
  recipeId: number;
  userId: number;
  parentId: number | null;
  body: string;
  createdAt: string;
  author: {
    id: number;
    username: string;
    displayName: string;
    avatarUrl: string;
    countryCode: string;
  };
  replies?: CommentItem[];
}

export interface CollectionItem {
  id: number;
  userId: number;
  title: string;
  description: string;
  isPrivate: boolean;
  recipeCount: number;
  recipeIds: number[];
  createdAt: string;
}

export interface NotificationItem {
  id: number;
  type: 'follow' | 'like' | 'comment' | 'reply' | 'new_recipe';
  actorId: number;
  actorName: string;
  actorUsername: string;
  actorAvatar: string;
  recipeId: number | null;
  recipeTitle: string | null;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface CountryInfo {
  code: string;
  flag: string;
  nameEn: string;
  nameDe: string;
  region: 'europe' | 'asia' | 'americas' | 'africa' | 'middle_east' | 'oceania';
}

export interface AdminReportItem {
  id: number;
  reporterId: number;
  reporterUsername: string;
  targetType: 'recipe' | 'comment' | 'user';
  targetId: number;
  reason: string;
  details: string;
  status: 'open' | 'resolved' | 'dismissed';
  createdAt: string;
}

export interface AdSlotItem {
  id: number;
  slotName: string;
  partnerName: string;
  headline: string;
  targetUrl: string;
  isActive: boolean;
  createdAt: string;
}
