import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getClub, listClubs, listClubEvents } from './api';
import { NOT_FOUND } from './model';

// Tests use the real API wrapper and mock only the generated transport.
const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('openapi-fetch', () => ({ default: () => ({ GET: get }) }));
vi.mock('../api/client', () => ({ apiBaseUrl: '' }));
const id = '11111111-1111-4111-8111-111111111111';
const page = { items: [], total: 0, page: 1, size: 12 };
const ok = (data: unknown) => ({ data, response: new Response(null, {status: 200}) });

beforeEach(() => { get.mockReset(); });
describe('public Events API', () => {
  it('uses server-side query and pagination; empty results are normal', async () => {
    get.mockResolvedValue(ok(page)); const signal = new AbortController().signal;
    await expect(listClubs('  Музыка ', 1, signal)).resolves.toEqual(page);
    expect(get).toHaveBeenCalledWith('/v1/clubs', { params: { query: { query: 'Музыка', page: 1, size: 12 } }, signal, cache: 'no-store' });
  });
  it('omits blank query', async () => {
    get.mockResolvedValue(ok(page)); await listClubs('', 2);
    expect(get).toHaveBeenCalledWith('/v1/clubs', expect.objectContaining({params:{query:{page:2,size:12}}}));
  });
  it('loads the current club separately by its id', async () => {
    const club = { id, name:'Клуб', description:'Текущая версия', current_version_id:id, version_no:2, is_admin:false };
    get.mockResolvedValue(ok(club)); await expect(getClub(id)).resolves.toEqual(club);
    expect(get).toHaveBeenCalledWith('/v1/clubs/{id}', expect.objectContaining({params:{path:{id}},cache:'no-store'}));
  });
  it('maps HTTP 404 to unavailable club', async () => {
    get.mockResolvedValue({response:new Response(null,{status:404})}); await expect(getClub(id)).rejects.toThrow(NOT_FOUND);
  });
  it('does not turn a server failure into an empty catalog', async () => {
    get.mockResolvedValue({response:new Response(null,{status:503})}); await expect(listClubs('',1)).rejects.toMatchObject({status:503});
  });
  it('queries events of only the selected club', async () => {
    get.mockResolvedValue(ok({...page, page:2, size:100})); await listClubEvents(id,2);
    expect(get).toHaveBeenCalledWith('/v1/events',expect.objectContaining({params:{query:{club_id:id,page:2,size:100}}}));
  });
  it('исключает чужие мероприятия, если сервер проигнорировал club_id', async () => {
    const own = { id: 'own', club_id: id };
    get.mockResolvedValue(ok({ ...page, total: 3, items: [own, { club_id: null }, { club_id: 'other' }] }));
    await expect(listClubEvents(id, 1)).resolves.toEqual({ items: [own], hasMore: false });
  });
  it('позволяет продолжить поиск, если на первой странице нет событий секции', async () => {
    get.mockResolvedValue(ok({ ...page, size: 1, total: 2, items: [{ club_id: null }] }));
    await expect(listClubEvents(id, 1)).resolves.toEqual({ items: [], hasMore: true });
  });
});
