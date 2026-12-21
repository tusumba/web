import type { components } from '../api/generated/events';
import { eventsApi, memberEventsApi } from '../clubs/api';
import { eventParams, EventsApiError } from './model';
import type { Filters } from './model';
export type EventCard = components['schemas']['EventCard'];
export type EventCardPage = components['schemas']['EventCardPage'];
export type EventDetail = components['schemas']['EventDetail'];
export async function listEvents(filters: Filters, page: number, signal?: AbortSignal): Promise<EventCardPage> {
  const { data, response } = await eventsApi.GET('/v1/events', {
    params: { query: eventParams(filters, page) }, signal, cache: 'no-store',
    querySerializer: { array: { style: 'form', explode: true } },
  });
  if (!data || !response.ok) throw new EventsApiError(response.status);
  return data;
}
export async function getEvent(id: string, signal?: AbortSignal, signedIn = false): Promise<EventDetail> {
  const client = signedIn ? memberEventsApi : eventsApi;
  const { data, response } = await client.GET('/v1/events/{id}', { params: {path: {id}}, signal, cache: 'no-store' });
  if (!data || !response.ok) throw new EventsApiError(response.status);
  return data;
}
