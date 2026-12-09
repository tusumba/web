import createClient from 'openapi-fetch';
import type { paths, components } from '../api/generated/ticketing';
import { apiBaseUrl, session } from '../api/client';
import { apiError, CANCEL_ERROR, findRegistration, LIST_ERROR, SAVE_ERROR } from './model';
export type Registration = components['schemas']['Registration'];
export type RegistrationPage = components['schemas']['RegistrationPage'];
export type RegistrationRequest = components['schemas']['RegistrationRequest'];

// Один менеджер сессии с Identity и Moderation: общий single-flight refresh.
export const ticketingApi = createClient<paths>({ baseUrl: apiBaseUrl, fetch: (input, init) => session.authenticatedFetch(input, init) });
export async function listRegistrations(page: number, size: number, signal?: AbortSignal): Promise<RegistrationPage> {
  const {data, error, response} = await ticketingApi.GET('/v1/me/registrations', {params: {query: {page, size}}, signal, cache: 'no-store'});
  if (!response.ok || !data) throw apiError(response.status, error, LIST_ERROR);
  return data;
}
export function getMyRegistration(id: string, signal?: AbortSignal): Promise<Registration | null> {
  return findRegistration(id, listRegistrations, signal);
}
export async function saveRegistration(id: string, body: RegistrationRequest): Promise<Registration> {
  const {data, error, response} = await ticketingApi.PUT('/v1/events/{id}/registration', {params: {path: {id}}, body});
  if (!response.ok || !data) throw apiError(response.status, error, SAVE_ERROR);
  return data;
}
export async function cancelRegistration(id: string): Promise<void> {
  const {error, response} = await ticketingApi.DELETE('/v1/events/{id}/registration', {params: {path: {id}}});
  if (response.status !== 204) throw apiError(response.status, error, CANCEL_ERROR);
}
