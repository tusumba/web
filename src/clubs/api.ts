import createClient from 'openapi-fetch';
import type { paths, components } from '../api/generated/events';
import { apiBaseUrl, session } from '../api/client';
import { catalogParams, ClubsApiError } from './model';

// Публичные операции: не отправляем access/refresh, даже если пользователь вошёл.
// Для администрирования секции потребуется отдельный защищённый клиент.
export const eventsApi = createClient<paths>({ baseUrl: apiBaseUrl });
// Только карточка для авторизованного пользователя получает my_role для управления продажами.
export const memberEventsApi = createClient<paths>({
  baseUrl: apiBaseUrl, fetch: request => session.authenticatedFetch(request),
});
export type ClubCard = components['schemas']['ClubCard'];
export type ClubDetail = components['schemas']['ClubDetail'];
export type ClubCardPage = components['schemas']['ClubCardPage'];
export type EventCardPage = components['schemas']['EventCardPage'];

export async function listClubs(query: string, page: number, signal?: AbortSignal): Promise<ClubCardPage> {
  const { data, response } = await eventsApi.GET('/v1/clubs', { params: { query: catalogParams(query, page) }, signal, cache: 'no-store' });
  if (!data || !response.ok) throw new ClubsApiError(response.status);
  return data;
}

export async function getClub(id: string, signal?: AbortSignal, signedIn = false): Promise<ClubDetail> {
  const { data, response } = await (signedIn ? memberEventsApi : eventsApi).GET('/v1/clubs/{id}', { params: { path: { id } }, signal, cache: 'no-store' });
  if (!data || !response.ok) throw new ClubsApiError(response.status);
  return data;
}

// На стенде API может возвращать общий каталог, игнорируя club_id.
// total относится ко всей выдаче сервера, а не к числу событий секции.
export async function listClubEvents(id: string, page: number, signal?: AbortSignal) {
  const { data, response } = await eventsApi.GET('/v1/events', {
    params: { query: { club_id: id, page, size: 100 } }, signal, cache: 'no-store',
  });
  if (!data || !response.ok) throw new ClubsApiError(response.status);
  if (data.page !== page || data.size < 1) throw new ClubsApiError(502);
  return {
    items: data.items.filter(event => event.club_id?.toLowerCase() === id.toLowerCase()),
    hasMore: page * data.size < data.total,
  };
}
