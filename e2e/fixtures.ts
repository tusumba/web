import type { Page } from '@playwright/test';

export const id = '11111111-1111-4111-8111-111111111111';
const userId = '22222222-2222-4222-8222-222222222222';
const version = '33333333-3333-4333-8333-333333333333';
const now = '2026-12-01T04:00:00Z';
const title = 'Мастерская' + 'Ц'.repeat(84);
const event = {
  id, title, description: 'Открытая встреча для всех желающих.', date: '2099-12-31',
  place_address: 'Новосибирск, ул. Пирогова, 1', is_free: true, status: 'confirmed',
  organizer: { type: 'user', user_id: userId }, version_no: 1, current_version_id: version,
};
const club = {
  id, name: title, description: 'Встречаемся в Академгородке.', is_admin: false,
  contacts: { website: 'https://example.test/' + 'a'.repeat(100) },
  current_version_id: version, version_no: 1,
};
const application = { id, author_user_id: userId, type: 'event', created_at: now, status: 'on_review', event };
const complaint = {
  id, target_type: 'event', target_id: id, target_version_id: version, reason: 'prohibited_content',
  author_user_id: userId, status: 'new', created_at: now, comment: 'Уточните описание.',
  target_snapshot: { title, version_no: 1, version_id: version, description: 'Исходный текст' },
};
const entry = { id, moderator_id: userId, action_type: 'complaint', decision: 'extra_check', created_at: now, object_id: id, complaint };
const user = { id: userId, nickname: 'test_user', email: 'test@example.test', created_at: now };
const friend = { user: { id, nickname: 'friend_' + 'a'.repeat(25) }, since: now };

export async function mockApi(page: Page, role = 'moderator') {
  const tokens = {
    access_token: 'test.' + btoa(JSON.stringify({ roles: [role] })) + '.test',
    refresh_token: 'test-refresh', expires_in: 3600,
  };
  const profile = { ...user, global_role: role };
  let registration: Record<string, unknown> | null = null;
  let processed = false;
  const person = (n: string, nickname: string) => ({ id: id.replace(/^./, n), nickname });
  const people = [friend.user, person('4', 'friend_new'), person('5', 'friend_incoming'),
    person('6', 'friend_sent'), person('7', 'friend_second')];
  const friends = [friend];
  const invitations = [people[2], people[4]].map((from_user, i) => ({
    from_user, to_user: user, status: 'pending', id: version.replace(/^./, String(i + 8)), created_at: now,
  }));
  const outgoing = [{ from_user: user, to_user: people[3], status: 'pending', id: version, created_at: now }];
  await page.route('**/v1/**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.slice(3);
    const send = (json: unknown, status = 200) => route.fulfill({ json, status });
    const list = (items: unknown[]) => send({
      items, total: items.length, page: Number(url.searchParams.get('page')), size: Number(url.searchParams.get('size')),
    });
    if (path === '/auth/refresh') return send(tokens);
    if (path === '/auth/login') return send({ ...tokens, user: profile });
    if (path === '/auth/register') return send({ ...tokens, user: profile }, 201);
    if (path === '/auth/logout') return route.fulfill({ status: 204 });
    if (path === '/events' && url.searchParams.has('club_id')) {
      return list([event, { ...event, id: version, club_id: id, title: 'Встреча секции' }]);
    }
    if (path === '/events') return list([event]);
    if (path === '/events/' + id) return send(event);
    if (path === '/clubs') return list([club]);
    if (path === '/clubs/' + id) return send(club);
    if (request.headers().authorization !== 'Bearer ' + tokens.access_token) return send({}, 401);
    if (path === '/me') return send(profile);
    if (path === '/me/friends') return list(friends);
    if (path === '/users') {
      const q = url.searchParams.get('query')?.toLowerCase();
      if (!q || q.length < 2) return send({}, 422);
      return list(people.filter(p => p.nickname.includes(q)).map(p => {
        const incoming = invitations.find(r => r.from_user.id === p.id);
        const sent = outgoing.find(r => r.to_user.id === p.id);
        return {
          ...p, friend_request_id: incoming?.id ?? sent?.id ?? null,
          friendship_status: incoming ? 'request_received' : sent ? 'request_sent' :
            friends.some(f => f.user.id === p.id) ? 'friends' : 'none',
        };
      }));
    }
    if (path === '/friend-requests' && request.method() === 'GET') {
      const direction = url.searchParams.get('direction');
      if (direction === 'incoming') return list(invitations);
      if (direction === 'outgoing') return list(outgoing);
      return send({}, 422);
    }
    if (path === '/friend-requests' && request.method() === 'POST') {
      const recipient = people.find(p => p.id === request.postDataJSON().to_user_id);
      if (!recipient) return send({}, 404);
      if (outgoing.some(r => r.to_user.id === recipient.id)) return send({}, 409);
      const invite = { from_user: user, to_user: recipient, status: 'pending', id: crypto.randomUUID(), created_at: now };
      outgoing.push(invite);
      return send(invite, 201);
    }
    if (path.startsWith('/friend-requests/') && request.method() === 'POST') {
      const [, , requestId, action] = path.split('/');
      const index = invitations.findIndex(r => r.id === requestId);
      if (index < 0 || !['accept', 'decline'].includes(action)) return send({}, 404);
      const [invite] = invitations.splice(index, 1);
      if (action === 'accept') friends.push({ user: invite.from_user, since: now });
      return send({ ...invite, status: action === 'accept' ? 'accepted' : 'declined' });
    }
    if (path === '/me/registrations') return list(registration ? [registration] : []);
    if (path === '/events/' + id + '/registration') {
      if (request.method() === 'DELETE') {
        registration = null;
        return route.fulfill({ status: 204 });
      }
      const code = registration ? 200 : 201;
      registration = { id, event_id: id, created_at: now, source: 'free_signup', ...request.postDataJSON() };
      return send(registration, code);
    }
    if (path === '/moderation/applications') return list([application]);
    if (path === '/moderation/applications/' + id) return send(application);
    if (path === '/moderation/complaints') return list(processed ? [] : [complaint]);
    if (path === '/moderation/complaints/' + id) return send(complaint);
    if (path === '/moderation/complaints/' + id + '/decision') {
      processed = true;
      return send({ ...complaint, status: request.postDataJSON().decision === 'confirm' ? 'true' : 'false' });
    }
    if (path === '/moderation/log') return list([entry]);
    if (path === '/moderation/log/' + id) return send(entry);
    return send({}, 404);
  });
}

export async function restoreSession(page: Page) {
  await page.addInitScript(() => sessionStorage.setItem('tusumba.refresh_token', 'test-refresh'));
}
