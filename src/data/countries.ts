import type { CountryInfo } from '../types';

export const COUNTRIES: CountryInfo[] = [
  { code: 'DE', flag: '🇩🇪', nameEn: 'Germany', nameDe: 'Deutschland', region: 'europe' },
  { code: 'AT', flag: '🇦🇹', nameEn: 'Austria', nameDe: 'Österreich', region: 'europe' },
  { code: 'CH', flag: '🇨🇭', nameEn: 'Switzerland', nameDe: 'Schweiz', region: 'europe' },
  { code: 'IT', flag: '🇮🇹', nameEn: 'Italy', nameDe: 'Italien', region: 'europe' },
  { code: 'FR', flag: '🇫🇷', nameEn: 'France', nameDe: 'Frankreich', region: 'europe' },
  { code: 'ES', flag: '🇪🇸', nameEn: 'Spain', nameDe: 'Spanien', region: 'europe' },
  { code: 'GR', flag: '🇬🇷', nameEn: 'Greece', nameDe: 'Griechenland', region: 'europe' },
  { code: 'PT', flag: '🇵🇹', nameEn: 'Portugal', nameDe: 'Portugal', region: 'europe' },
  { code: 'GB', flag: '🇬🇧', nameEn: 'United Kingdom', nameDe: 'Großbritannien', region: 'europe' },
  { code: 'SE', flag: '🇸🇪', nameEn: 'Sweden', nameDe: 'Schweden', region: 'europe' },
  { code: 'PL', flag: '🇵🇱', nameEn: 'Poland', nameDe: 'Polen', region: 'europe' },
  { code: 'TR', flag: '🇹🇷', nameEn: 'Türkiye', nameDe: 'Türkei', region: 'middle_east' },
  { code: 'LB', flag: '🇱🇧', nameEn: 'Lebanon', nameDe: 'Libanon', region: 'middle_east' },
  { code: 'MA', flag: '🇲🇦', nameEn: 'Morocco', nameDe: 'Marokko', region: 'africa' },
  { code: 'ET', flag: '🇪🇹', nameEn: 'Ethiopia', nameDe: 'Äthiopien', region: 'africa' },
  { code: 'NG', flag: '🇳🇬', nameEn: 'Nigeria', nameDe: 'Nigeria', region: 'africa' },
  { code: 'EG', flag: '🇪🇬', nameEn: 'Egypt', nameDe: 'Ägypten', region: 'africa' },
  { code: 'JP', flag: '🇯🇵', nameEn: 'Japan', nameDe: 'Japan', region: 'asia' },
  { code: 'KR', flag: '🇰🇷', nameEn: 'South Korea', nameDe: 'Südkorea', region: 'asia' },
  { code: 'TH', flag: '🇹🇭', nameEn: 'Thailand', nameDe: 'Thailand', region: 'asia' },
  { code: 'VN', flag: '🇻🇳', nameEn: 'Vietnam', nameDe: 'Vietnam', region: 'asia' },
  { code: 'IN', flag: '🇮🇳', nameEn: 'India', nameDe: 'Indien', region: 'asia' },
  { code: 'CN', flag: '🇨🇳', nameEn: 'China', nameDe: 'China', region: 'asia' },
  { code: 'ID', flag: '🇮🇩', nameEn: 'Indonesia', nameDe: 'Indonesien', region: 'asia' },
  { code: 'MX', flag: '🇲🇽', nameEn: 'Mexico', nameDe: 'Mexiko', region: 'americas' },
  { code: 'PE', flag: '🇵🇪', nameEn: 'Peru', nameDe: 'Peru', region: 'americas' },
  { code: 'BR', flag: '🇧🇷', nameEn: 'Brazil', nameDe: 'Brasilien', region: 'americas' },
  { code: 'AR', flag: '🇦🇷', nameEn: 'Argentina', nameDe: 'Argentinien', region: 'americas' },
  { code: 'US', flag: '🇺🇸', nameEn: 'United States', nameDe: 'USA', region: 'americas' },
  { code: 'AU', flag: '🇦🇺', nameEn: 'Australia', nameDe: 'Australien', region: 'oceania' },
];

export function getCountryByCode(code: string): CountryInfo {
  return (
    COUNTRIES.find((c) => c.code === code.toUpperCase()) || {
      code: code.toUpperCase() || 'INT',
      flag: '🌍',
      nameEn: code || 'International',
      nameDe: code || 'International',
      region: 'europe',
    }
  );
}
