import React from 'react';
import { Globe, MapPin } from 'lucide-react';
import { COUNTRIES, getCountryByCode } from '../data/countries';
import type { TranslationDict } from '../i18n/translations';
import { projectGeoPoint } from '../lib/cookingLogic';
import type { CountryInfo, LanguageCode } from '../types';

export type WorldRegionFilter = 'all' | CountryInfo['region'];

export const COUNTRY_COORDINATES: Record<string, { lat: number; lng: number }> = {
  DE: { lat: 51.2, lng: 10.4 },
  AT: { lat: 47.5, lng: 14.5 },
  CH: { lat: 46.8, lng: 8.2 },
  IT: { lat: 41.9, lng: 12.6 },
  FR: { lat: 46.2, lng: 2.2 },
  ES: { lat: 40.4, lng: -3.7 },
  GR: { lat: 39.1, lng: 21.8 },
  PT: { lat: 39.4, lng: -8.2 },
  GB: { lat: 52.5, lng: -1.5 },
  SE: { lat: 60.1, lng: 18.6 },
  PL: { lat: 51.9, lng: 19.1 },
  TR: { lat: 39.0, lng: 35.2 },
  LB: { lat: 33.9, lng: 35.9 },
  MA: { lat: 31.8, lng: -7.1 },
  ET: { lat: 9.1, lng: 40.5 },
  NG: { lat: 9.1, lng: 8.7 },
  EG: { lat: 26.8, lng: 30.8 },
  JP: { lat: 36.2, lng: 138.3 },
  KR: { lat: 35.9, lng: 127.8 },
  TH: { lat: 15.9, lng: 101.0 },
  VN: { lat: 14.1, lng: 108.3 },
  IN: { lat: 20.6, lng: 79.0 },
  CN: { lat: 35.9, lng: 104.2 },
  ID: { lat: -1.5, lng: 113.9 },
  MX: { lat: 23.6, lng: -102.6 },
  PE: { lat: -9.2, lng: -75.0 },
  BR: { lat: -14.2, lng: -51.9 },
  AR: { lat: -38.4, lng: -63.6 },
  US: { lat: 39.8, lng: -98.6 },
  AU: { lat: -25.3, lng: 133.8 },
};

interface WorldMapProps {
  lang: LanguageCode;
  t: TranslationDict;
  selectedCountry: string;
  countryStats: Record<string, number>;
  onSelectCountry: (code: string) => void;
}

export const WorldMap: React.FC<WorldMapProps> = ({
  lang,
  t,
  selectedCountry,
  countryStats,
  onSelectCountry,
}) => {
  const [regionFilter, setRegionFilter] = React.useState<WorldRegionFilter>('all');
  const [hoveredCode, setHoveredCode] = React.useState<string>('');

  const regionTabs: Array<{ id: WorldRegionFilter; label: string }> = [
    { id: 'all', label: t.allRegions },
    { id: 'europe', label: t.regionEurope },
    { id: 'asia', label: t.regionAsia },
    { id: 'americas', label: t.regionAmericas },
    { id: 'middle_east', label: t.regionMiddleEast },
    { id: 'africa', label: t.regionAfrica },
    { id: 'oceania', label: t.regionOceania },
  ];

  const visibleCountries = React.useMemo(
    () =>
      COUNTRIES.filter((c) => regionFilter === 'all' || c.region === regionFilter).sort((a, b) => {
        const diff = (countryStats[b.code] || 0) - (countryStats[a.code] || 0);
        if (diff !== 0) return diff;
        return (lang === 'de' ? a.nameDe : a.nameEn).localeCompare(
          lang === 'de' ? b.nameDe : b.nameEn
        );
      }),
    [regionFilter, countryStats, lang]
  );

  const spotlightCode = hoveredCode || selectedCountry;
  const spotlightCountry = spotlightCode ? getCountryByCode(spotlightCode) : null;
  const spotlightCount = spotlightCode ? countryStats[spotlightCode] || 0 : 0;

  return (
    <section
      aria-label={t.worldMapTitle}
      className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 sm:p-6 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-zinc-900 dark:text-zinc-100 inline-flex items-center gap-2">
            <Globe className="w-5 h-5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
            <span>{t.worldMapTitle}</span>
          </h2>
          <p className="mt-0.5 text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">
            {t.worldMapSubtitle}
          </p>
        </div>

        <div
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1"
          role="group"
          aria-label={t.allRegions}
        >
          {regionTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRegionFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                regionFilter === tab.id
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-zinc-50 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-zinc-400'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive SVG Geographic Map */}
      <div className="relative rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-gradient-to-b from-sky-50/75 via-sky-50/35 to-emerald-50/40 dark:from-zinc-950 dark:via-zinc-950 dark:to-zinc-900 overflow-hidden">
        <svg
          viewBox="0 0 1000 460"
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label={t.worldMapTitle}
          className="w-full h-[210px] sm:h-[290px] lg:h-[320px] block select-none"
        >
          {/* Subtle coordinate grid */}
          <g className="stroke-zinc-300/45 dark:stroke-zinc-700/35" strokeWidth="0.75">
            <line x1="0" y1="115" x2="1000" y2="115" strokeDasharray="4 6" />
            <line x1="0" y1="269" x2="1000" y2="269" strokeDasharray="4 6" />
            <line x1="0" y1="360" x2="1000" y2="360" strokeDasharray="4 6" />
            <line x1="500" y1="0" x2="500" y2="460" strokeDasharray="4 6" />
          </g>

          {/* Smooth Natural Continent Silhouettes */}
          <g
            className="fill-emerald-100/90 dark:fill-emerald-950/75 stroke-emerald-300/90 dark:stroke-emerald-800/80"
            strokeWidth="1.15"
            strokeLinejoin="round"
          >
            {/* North & Central America */}
            <path d="M 38,94 C 70,56 125,38 190,34 C 248,30 302,42 332,68 C 350,86 348,108 322,122 C 298,134 276,154 256,178 C 242,196 226,204 238,224 C 250,238 264,244 268,248 C 248,252 222,238 204,218 C 186,196 176,176 146,154 C 118,134 78,120 46,112 Z" />
            {/* Greenland */}
            <path d="M 342,22 C 378,12 426,18 442,38 C 448,54 416,74 380,68 C 352,64 334,40 342,22 Z" />
            {/* South America */}
            <path d="M 272,248 C 296,230 338,236 370,256 C 398,274 408,304 394,334 C 376,368 352,398 332,428 C 322,438 308,434 308,412 C 306,382 292,346 276,310 C 266,284 264,262 272,248 Z" />
            {/* Europe (with Iberia, Italy & Scandinavia) */}
            <path d="M 468,144 C 468,126 482,112 498,104 C 514,94 522,70 538,48 C 556,34 588,36 612,50 C 620,68 614,96 602,112 C 584,126 572,138 564,148 C 556,144 550,136 544,132 C 538,144 532,148 526,138 C 514,132 500,138 488,147 C 478,150 470,148 468,144 Z" />
            {/* UK & Ireland */}
            <path d="M 476,86 C 486,78 498,82 500,96 C 500,106 484,108 476,102 C 472,96 474,90 476,86 Z" />
            {/* Africa */}
            <path d="M 470,160 C 498,148 548,150 582,158 C 598,166 606,188 618,214 C 630,226 644,234 636,254 C 624,282 606,318 588,354 C 574,378 552,386 538,370 C 526,350 526,316 514,284 C 502,258 480,252 462,240 C 446,226 446,184 470,160 Z" />
            {/* Madagascar */}
            <path d="M 622,318 C 630,312 638,318 634,338 C 630,352 620,352 618,340 C 616,330 618,322 622,318 Z" />
            {/* Asia & Middle East */}
            <path d="M 594,142 C 608,124 612,96 614,56 C 658,34 756,30 854,44 C 896,50 920,64 908,90 C 892,110 864,120 856,144 C 852,162 828,176 814,196 C 808,214 806,234 794,240 C 780,236 772,216 756,208 C 742,218 730,242 718,242 C 708,236 702,208 684,192 C 668,184 652,196 636,196 C 618,194 602,182 590,164 C 586,154 588,148 594,142 Z" />
            {/* Japan */}
            <path d="M 874,132 C 884,122 898,128 896,146 C 894,162 882,172 874,168 C 868,160 870,142 874,132 Z" />
            {/* Indonesia & Maritime SE Asia */}
            <path d="M 784,264 C 806,258 836,260 846,272 C 844,284 808,286 786,278 C 780,274 780,268 784,264 Z" />
            {/* Australia */}
            <path d="M 818,332 C 844,314 888,310 916,328 C 932,344 928,376 904,394 C 876,406 838,396 820,374 C 810,360 810,344 818,332 Z" />
            {/* New Zealand */}
            <path d="M 952,386 C 962,378 972,382 968,402 C 964,414 952,418 946,410 C 944,400 946,392 952,386 Z" />
          </g>

          {/* Interactive Country Pins */}
          {COUNTRIES.map((country) => {
            const coords = COUNTRY_COORDINATES[country.code];
            if (!coords) return null;
            const { x, y } = projectGeoPoint(coords.lat, coords.lng);
            const count = countryStats[country.code] || 0;
            const isSelected = selectedCountry === country.code;
            const inRegion = regionFilter === 'all' || country.region === regionFilter;
            const label = lang === 'de' ? country.nameDe : country.nameEn;

            return (
              <g
                key={country.code}
                transform={`translate(${x}, ${y})`}
                role="button"
                tabIndex={0}
                aria-label={`${label}: ${count} ${t.recipesLabel}`}
                aria-pressed={isSelected}
                onClick={() => onSelectCountry(isSelected ? '' : country.code)}
                onMouseEnter={() => setHoveredCode(country.code)}
                onMouseLeave={() => setHoveredCode('')}
                onFocus={() => setHoveredCode(country.code)}
                onBlur={() => setHoveredCode('')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectCountry(isSelected ? '' : country.code);
                  }
                }}
                className={`cursor-pointer focus:outline-none transition-opacity ${
                  inRegion ? 'opacity-100' : 'opacity-25'
                }`}
              >
                {isSelected && (
                  <circle
                    r="13"
                    className="fill-emerald-500/25 stroke-emerald-600 dark:stroke-emerald-400"
                    strokeWidth="1.5"
                  />
                )}
                <circle
                  r={isSelected ? 7.5 : count > 0 ? 6 : 4.5}
                  className={
                    isSelected
                      ? 'fill-emerald-700 dark:fill-emerald-400 stroke-white dark:stroke-zinc-950'
                      : count > 0
                      ? 'fill-emerald-600 dark:fill-emerald-500 stroke-white dark:stroke-zinc-900'
                      : 'fill-zinc-400 dark:fill-zinc-600 stroke-white dark:stroke-zinc-900'
                  }
                  strokeWidth="1.5"
                />
              </g>
            );
          })}
        </svg>

        {/* Live Selected / Hovered Country Status Overlay Bar */}
        <div className="px-4 py-2.5 border-t border-zinc-200/80 dark:border-zinc-800 bg-white/90 dark:bg-zinc-900/90 flex flex-wrap items-center justify-between gap-2 text-xs">
          {spotlightCountry ? (
            <div className="flex items-center gap-2 text-zinc-800 dark:text-zinc-200">
              <MapPin className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
              <span className="font-semibold">
                {spotlightCountry.flag}{' '}
                {lang === 'de' ? spotlightCountry.nameDe : spotlightCountry.nameEn}
              </span>
              <span className="text-zinc-400">·</span>
              <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-medium">
                {spotlightCount} {t.recipesLabel}
              </span>
            </div>
          ) : (
            <span className="text-zinc-500 dark:text-zinc-400">{t.worldMapSubtitle}</span>
          )}
          {selectedCountry && (
            <button
              type="button"
              onClick={() => onSelectCountry('')}
              className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
            >
              {t.allCountries}
            </button>
          )}
        </div>
      </div>

      {/* Touch-friendly Country Quick Chips for Region (works smoothly on 390px screens) */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {visibleCountries.map((country) => {
          const count = countryStats[country.code] || 0;
          const active = selectedCountry === country.code;
          return (
            <button
              key={`map-chip-${country.code}`}
              type="button"
              onClick={() => onSelectCountry(active ? '' : country.code)}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 border inline-flex items-center gap-1.5 transition-colors ${
                active
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-zinc-50 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-emerald-600'
              }`}
            >
              <span>{country.flag}</span>
              <span>{lang === 'de' ? country.nameDe : country.nameEn}</span>
              <span
                className={`font-mono text-[11px] px-1.5 py-0.5 rounded-md tabular-nums ${
                  active
                    ? 'bg-emerald-800 text-emerald-100'
                    : 'bg-zinc-200/80 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};
