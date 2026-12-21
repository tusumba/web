import type { components } from '../api/generated/ticketing';
import { ticketingApi } from '../registrations/api';
import type { Attempt } from './attempts';

export type Purchase = components['schemas']['Purchase'];
export type Ticket = components['schemas']['Ticket'];
export type Settings = components['schemas']['TicketSettings'];

export async function sale(id: string, signal: AbortSignal) {
  const { data, response, error } = await ticketingApi.GET('/v1/events/{id}/ticket-settings', {
    params: { path: { id } }, signal, cache: 'no-store',
  });
  if (response.status === 404 && error?.error?.code === 'ticket_settings_not_found') return null;
  if (!data || data.event_id !== id) throw new Error();
  return data;
}

export function reserve(attempt: Attempt, signal: AbortSignal) {
  return ticketingApi.POST('/v1/events/{id}/purchases', {
    params: { path: { id: attempt.eventId }, header: { 'Idempotency-Key': attempt.key } },
    body: { quantity: attempt.quantity }, signal,
  });
}

export async function getPurchase(id: string, signal: AbortSignal) {
  const { data, response } = await ticketingApi.GET('/v1/purchases/{id}', {
    params: { path: { id } }, signal, cache: 'no-store',
  });
  if (response.status === 404) return null;
  if (!data || data.id !== id) throw new Error();
  return data;
}

export async function myTickets(page: number, signal: AbortSignal) {
  const { data } = await ticketingApi.GET('/v1/me/tickets', {
    params: { query: { page, size: 10 } }, signal, cache: 'no-store',
  });
  if (!data) throw new Error();
  return data;
}

export async function ticketInfo(id: string, signal: AbortSignal) {
  const { data } = await ticketingApi.GET('/v1/tickets/{id}', {
    params: { path: { id } }, signal, cache: 'no-store',
  });
  if (!data) throw new Error();
  return data;
}
