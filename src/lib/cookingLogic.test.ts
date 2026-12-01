import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateChefSpotlightScore,
  calculateTrendingScore,
  detectSpamContent,
  isSafeExternalUrl,
  isSafeMediaUrl,
  projectGeoPoint,
  scaleIngredientAmount,
  scoreRecipeRecommendation,
  shouldCountUniqueView,
  validateRecipeInput,
} from './cookingLogic';

test('calculateTrendingScore prioritizes higher engagement and fresher recipes', () => {
  const freshPopular = calculateTrendingScore({
    likes: 45,
    views: 500,
    saves: 25,
    comments: 12,
    ageHours: 6,
  });
  const staleModerate = calculateTrendingScore({
    likes: 45,
    views: 500,
    saves: 25,
    comments: 12,
    ageHours: 240,
  });
  assert.ok(freshPopular > staleModerate);
});

test('scaleIngredientAmount handles integers, decimals, and fractions', () => {
  assert.equal(scaleIngredientAmount('200', 4, 2), '100');
  assert.equal(scaleIngredientAmount('1.5', 2, 4), '3');
  assert.equal(scaleIngredientAmount('1/2', 2, 4), '1');
  assert.equal(scaleIngredientAmount('1 1/2', 2, 4), '3');
  assert.equal(scaleIngredientAmount('a pinch', 2, 6), 'a pinch');
});

test('shouldCountUniqueView enforces deduplication window', () => {
  const now = 1_000_000_000;
  const sixHours = 6 * 60 * 60 * 1000;
  assert.equal(shouldCountUniqueView(null, now, sixHours), true);
  assert.equal(shouldCountUniqueView(now - 60_000, now, sixHours), false);
  assert.equal(shouldCountUniqueView(now - sixHours - 1, now, sixHours), true);
});

test('scoreRecipeRecommendation ranks matching country, diet, and followed chef higher', () => {
  const match = scoreRecipeRecommendation(
    {
      authorId: 2,
      countryCode: 'JP',
      dietary: ['vegan'],
      category: 'soup',
      likesCount: 20,
      savesCount: 10,
    },
    {
      preferredCountries: ['JP'],
      preferredDietary: ['vegan'],
      preferredCategories: ['soup'],
      followedAuthorIds: [2],
    }
  );
  const unrelated = scoreRecipeRecommendation(
    {
      authorId: 99,
      countryCode: 'DE',
      dietary: [],
      category: 'dessert',
      likesCount: 20,
      savesCount: 10,
    },
    {
      preferredCountries: ['JP'],
      preferredDietary: ['vegan'],
      preferredCategories: ['soup'],
      followedAuthorIds: [2],
    }
  );
  assert.ok(match > unrelated);
});

test('isSafeMediaUrl and isSafeExternalUrl block javascript and data scripts', () => {
  assert.equal(isSafeMediaUrl('https://example.com/photo.jpg'), true);
  assert.equal(isSafeMediaUrl('/uploads/img.jpg'), true);
  assert.equal(isSafeMediaUrl('/uploads/../secret.txt'), false);
  assert.equal(isSafeMediaUrl('javascript:alert(1)'), false);
  assert.equal(isSafeExternalUrl('https://instagram.com/chef'), true);
  assert.equal(isSafeExternalUrl('javascript:void(0)'), false);
});

test('detectSpamContent flags excessive links and repeated chars', () => {
  assert.equal(detectSpamContent('Delicious homemade pasta with fresh basil'), false);
  assert.equal(
    detectSpamContent('http://a.com http://b.com http://c.com http://d.com buy now'),
    true
  );
  assert.equal(detectSpamContent('aaaaaaaaaaaaaaaaaaa'), true);
});

test('validateRecipeInput enforces required fields for published and allows drafts', () => {
  const valid = validateRecipeInput({
    title: 'Tonkotsu Ramen',
    countryCode: 'JP',
    prepMinutes: 20,
    cookMinutes: 180,
    servings: 4,
    status: 'published',
    ingredients: [{ name: 'Pork bones', amount: '1', unit: 'kg' }],
    steps: [{ stepNumber: 1, instruction: 'Simmer slowly.' }],
    copyrightConfirmed: true,
  });
  assert.equal(valid.valid, true);

  const validDraft = validateRecipeInput({
    title: 'Work in Progress Broth',
    countryCode: 'JP',
    prepMinutes: 0,
    cookMinutes: 0,
    servings: 4,
    status: 'draft',
    ingredients: [],
    steps: [],
    copyrightConfirmed: false,
  });
  assert.equal(validDraft.valid, true);

  const missingCopyright = validateRecipeInput({
    title: 'Tonkotsu Ramen',
    countryCode: 'JP',
    prepMinutes: 20,
    cookMinutes: 180,
    servings: 4,
    status: 'published',
    ingredients: [{ name: 'Pork bones', amount: '1', unit: 'kg' }],
    steps: [{ stepNumber: 1, instruction: 'Simmer slowly.' }],
    copyrightConfirmed: false,
  });
  assert.equal(missingCopyright.valid, false);
});

test('calculateChefSpotlightScore rewards quality engagement and saves over raw spam', () => {
  const qualityChef = calculateChefSpotlightScore({
    recipesCount: 3,
    followersCount: 15,
    totalLikesReceived: 45,
    totalCommentsReceived: 18,
    totalSavesReceived: 30,
  });
  const inactiveUser = calculateChefSpotlightScore({
    recipesCount: 0,
    followersCount: 100,
    totalLikesReceived: 0,
    totalCommentsReceived: 0,
    totalSavesReceived: 0,
  });
  assert.ok(qualityChef > 0);
  assert.equal(inactiveUser, 0);
});

test('projectGeoPoint maps Americas left, Europe center, Japan right within SVG bounds', () => {
  const us = projectGeoPoint(39.8, -98.6);
  const de = projectGeoPoint(51.2, 10.4);
  const jp = projectGeoPoint(36.2, 138.3);
  const ar = projectGeoPoint(-38.4, -63.6);
  assert.ok(us.x < de.x && de.x < jp.x);
  assert.ok(de.y < ar.y);
  assert.ok(us.x >= 18 && jp.x <= 982);
});
