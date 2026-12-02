import createClient from 'openapi-fetch';
import type { paths, components } from '../api/generated/events';
import { apiBaseUrl } from '../api/client';
import { catalogParams, ClubsApiError } from './model';

// Публичные операции: не отправляем access/refresh, даже если пользователь вошёл.
// Для администрирования секции потребуется отдельный защищённый клиент.
export const eventsApi = createClient<paths>({ baseUrl: apiBaseUrl });
export type ClubCard = components['schemas']['ClubCard'];
export type ClubDetail = components['schemas']['ClubDetail'];
export type ClubCardPage = components['schemas']['ClubCardPage'];
export type EventCardPage = components['schemas']['EventCardPage'];

export async function listClubs(query: string, page: number, signal?: AbortSignal): Promise<ClubCardPage> {
  const { data, response } = await eventsApi.GET('/v1/clubs', { params: { query: catalogParams(query, page) }, signal, cache: 'no-store' });
  if (!data || !response.ok) throw new ClubsApiError(response.status);
  return data;
}

export async function getClub(id: string, signal?: AbortSignal): Promise<ClubDetail> {
  const { data, response } = await eventsApi.GET('/v1/clubs/{id}', { params: { path: { id } }, signal, cache: 'no-store' });
  if (!data || !response.ok) throw new ClubsApiError(response.status);
  return data;
}

export async function listClubEvents(id: string, page: number, signal?: AbortSignal): Promise<EventCardPage> {
  const { data, response } = await eventsApi.GET('/v1/events', { params: { query: { club_id: id, page, size: 6 } }, signal, cache: 'no-store' });
  if (!data || !response.ok) throw new ClubsApiError(response.status);
  return data;
}
