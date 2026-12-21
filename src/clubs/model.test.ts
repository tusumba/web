import { describe, expect, it } from 'vitest';
import { catalogParams, catalogSearch, ClubsApiError, errorMessage, eventPrice, isClubId, isUnavailable, LOAD_ERROR, normalizeQuery, NOT_FOUND, pageCount, parsePage, safePhotoUrl } from './model';

describe('catalog query and navigation', () => {
  it('omits empty query when listing all clubs', () => expect(catalogParams('   ', 1)).toEqual({ page: 1, size: 12 }));
  it('keeps Cyrillic search and sends it to the API', () => expect(catalogParams('  Настольные игры  ', 2)).toEqual({ query: 'Настольные игры', page: 2, size: 12 }));
  it('limits the query to 100 characters', () => expect(normalizeQuery('a'.repeat(101))).toHaveLength(100));
  it('round-trips the query and page through URL encoding', () => {
    const p = new URLSearchParams(catalogSearch('Музыка & игры', 3));
    expect(p.get('query')).toBe('Музыка & игры'); expect(p.get('page')).toBe('3');
  });
  it('clears search and returns to the first page', () => expect(catalogSearch('')).toBe(''));
  it('rejects invalid page numbers', () => { for (const v of [null, '', '0', '-1', '1.5', 'Infinity', '1e3', '99999999999999999']) expect(parsePage(v)).toBe(1); });
  it('accepts a positive page number', () => expect(parsePage('3')).toBe(3));
  it('calculates empty and multi-page results', () => { expect(pageCount(0, 12)).toBe(1); expect(pageCount(25, 12)).toBe(3); });
});
describe('club detail and failures', () => {
  it('validates a UUID without making a network request', () => { expect(isClubId('11111111-1111-4111-8111-111111111111')).toBe(true); expect(isClubId('not-id')).toBe(false); });
  it('distinguishes unavailable club from server failure', () => { expect(isUnavailable(new ClubsApiError(404))).toBe(true); expect(errorMessage(new ClubsApiError(404))).toBe(NOT_FOUND); expect(isUnavailable(new ClubsApiError(503))).toBe(false); });
  it('uses a friendly error for server or network failures', () => { expect(errorMessage(new ClubsApiError(500))).toBe(LOAD_ERROR); expect(errorMessage(new TypeError('network'))).toBe(LOAD_ERROR); });
  it('rejects unsafe photo URLs', () => { expect(safePhotoUrl('javascript:alert(1)', 'https://example.test/')).toBeUndefined(); expect(safePhotoUrl('https://user:pass@example.test/a', 'https://example.test/')).toBeUndefined(); });
  it('uses an HTTP photo and a fallback for missing photos', () => { expect(safePhotoUrl('/media/a.png', 'https://example.test/')).toBe('https://example.test/media/a.png'); expect(safePhotoUrl(null, 'https://example.test/')).toBeUndefined(); });
  it('formats free and missing prices', () => { expect(eventPrice({ is_free: true })).toBe('Бесплатно'); expect(eventPrice({ is_free: false })).toBe('Цена не указана'); });
  it('converts kopecks to rubles', () => expect(eventPrice({ is_free: false, price: {amount: 30000, currency: 'RUB'} })).toBe(new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB' }).format(300)));
});
