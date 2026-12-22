import { api } from '../api/client';
import type { components } from '../api/generated/identity';
import { PAGE_SIZE } from '../clubs/model';

type User = components['schemas']['UserPublic'];
type RequestStatus = components['schemas']['FriendRequest']['status'];
export type View = 'friends' | 'incoming' | 'outgoing' | 'search';
export type Action = 'send' | 'accept' | 'decline';
export type Person = {
  key: string;
  user: User;
  caption: string;
  sentAt?: string;
  action?: 'send' | 'decide';
  requestId?: string;
};

const outgoing: Record<RequestStatus, string> = {
  pending: 'Заявка отправлена', accepted: 'Заявка принята', declined: 'Заявка отклонена',
};

function searchResult(item: components['schemas']['UserSearchItem']): Person {
  const base = { key: item.id, user: item };
  switch (item.friendship_status) {
    case 'friends': return { ...base, caption: 'Уже в друзьях' };
    case 'request_sent': return { ...base, caption: outgoing.pending };
    case 'request_received': return {
      ...base, caption: 'Входящая заявка',
      action: item.friend_request_id ? 'decide' : undefined,
      requestId: item.friend_request_id ?? undefined,
    };
    case 'none': return { ...base, caption: '', action: 'send' };
  }
}

export async function getPeople(view: View, query: string, page: number, signal: AbortSignal) {
  const options = { signal, cache: 'no-store' as const };
  const pagination = { page, size: PAGE_SIZE };
  if (view === 'search') {
    const { data } = await api.GET('/v1/users', { ...options, params: { query: { ...pagination, query } } });
    if (!data) throw new Error('Поиск недоступен');
    return { ...data, items: data.items.map(searchResult) };
  }
  if (view === 'friends') {
    const { data } = await api.GET('/v1/me/friends', { ...options, params: { query: pagination } });
    if (!data) throw new Error('Список друзей недоступен');
    return { ...data, items: data.items.map(({ user, since }): Person => ({
      key: user.id, user, caption: 'В друзьях с ' + new Date(since).toLocaleDateString('ru-RU'),
    })) };
  }
  const { data } = await api.GET('/v1/friend-requests', {
    ...options, params: { query: { ...pagination, direction: view } },
  });
  if (!data) throw new Error('Заявки недоступны');
  return { ...data, items: data.items.map((item): Person => ({
    key: item.id, sentAt: item.created_at, requestId: item.id, user: view === 'incoming' ? item.from_user : item.to_user,
    caption: view === 'incoming' ? 'Хочет добавить вас в друзья' : outgoing[item.status],
    action: view === 'incoming' && item.status === 'pending' ? 'decide' : undefined,
  })) };
}

export async function updateFriendship(person: Person, action: Action) {
  if (action === 'send') {
    return api.POST('/v1/friend-requests', { body: { to_user_id: person.user.id } });
  }
  if (!person.requestId) throw new Error('Нет номера заявки');
  const params = { path: { id: person.requestId } };
  return action === 'accept'
    ? api.POST('/v1/friend-requests/{id}/accept', { params })
    : api.POST('/v1/friend-requests/{id}/decline', { params });
}
