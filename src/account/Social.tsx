import { useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useResource } from '../clubs/useResource';
import { Pagination } from '../clubs/components';
import { formatDateTime } from '../moderation/model';
import { Data, Feedback, Section } from './Shared';
import { allPages, ApiFailure, request, useAction, type Page } from './api';

type Settings = { email_enabled: boolean; push_enabled: boolean };
const settingsPath = 'me/notification-settings';
function Email({ initial }: { initial: boolean }) {
  const [enabled, setEnabled] = useState(initial);
  const { run, busy, error } = useAction();
  return (
    <section className="club-panel workspace">
      <label className="work-row">
        Уведомления на электронную почту
        <input
          type="checkbox"
          checked={enabled}
          disabled={busy}
          onChange={() =>
            void run(async () => {
              const current = await request<Settings>(settingsPath);
              const saved = await request<Settings>(settingsPath, 'PUT', {
                ...current,
                email_enabled: !enabled,
              });
              setEnabled(saved.email_enabled);
            }, 'Не удалось обновить настройки уведомлений. Попробуйте позже.')
          }
        />
      </label>
      <Feedback error={error} />
    </section>
  );
}
export function Notifications() {
  return (
    <Section title="Уведомления">
      <Data<Settings> path={settingsPath}>{(s) => <Email initial={s.email_enabled} />}</Data>
    </Section>
  );
}

type Friend = { user: { id: string; nickname: string } };
type Going = { user_id: string; status: 'going' | 'interested' };
export function EventFriends({ id }: { id: string }) {
  const { run, busy, error } = useAction();
  const [sent, setSent] = useState<string[]>([]);
  const [selected, setSelected] = useState('');
  const load = useCallback(
    async (signal: AbortSignal) => {
      const [friends, going] = await Promise.all([
        allPages<Friend>('me/friends', signal),
        allPages<Going>('events/' + id + '/friends-going', signal),
      ]);
      const names = new Map(friends.map((f) => [f.user.id, f.user.nickname]));
      return { friends, going: going.filter((g) => names.has(g.user_id)), names };
    },
    [id],
  );
  const { resource, retry } = useResource(id, load);
  if (resource.status === 'loading') return null;
  if (resource.status === 'error')
    return (
      <section className="club-panel work-row">
        <span role="status">Не удалось загрузить друзей</span>
        <button className="clubs-outline" onClick={retry}>
          Повторить
        </button>
      </section>
    );
  const { friends, going, names } = resource.data;
  return (
    <section className="club-panel workspace">
      <h2>Друзья на мероприятии</h2>
      {!friends.length ? (
        <Link className="event-link" to="/account/friends">
          Добавить друзей
        </Link>
      ) : (
        <>
          {!going.length && <p>Никто из друзей пока не идёт на это мероприятие.</p>}
          {going.map((g) => (
            <div className="work-row" key={g.user_id}>
              {names.get(g.user_id)}
              <span className="club-chip">{g.status === 'going' ? 'Пойду' : 'Интересно'}</span>
            </div>
          ))}
          <div className="reg-actions">
            <select
              aria-label="Выберите друга"
              value={selected}
              disabled={busy}
              onChange={(e) => setSelected(e.target.value)}
            >
              <option value="">Выберите друга</option>
              {friends.map(({ user }) => (
                <option key={user.id} value={user.id}>
                  {user.nickname}
                </option>
              ))}
            </select>
            {sent.includes(selected) ? (
              <span role="status">Приглашение уже отправлено.</span>
            ) : (
              <button
                className="clubs-button"
                disabled={!selected || busy}
                onClick={() =>
                  void run(async () => {
                    try {
                      await request('events/' + id + '/invitations', 'POST', { to_user_id: selected });
                    } catch (e) {
                      if (!(e instanceof ApiFailure && e.code === 'invitation_already_exists')) throw e;
                    }
                    setSent((old) => [...old, selected]);
                  }, 'Не удалось отправить приглашение. Попробуйте позже.')
                }
              >
                Пригласить друга
              </button>
            )}
          </div>
          <Feedback error={error} />
        </>
      )}
    </section>
  );
}

export const roles = { owner: 'Владелец', admin: 'Администратор', editor: 'Редактор', scanner: 'Контролёр' };
export type Invite = {
  id: string;
  event_id: string;
  event_title: string;
  role: keyof typeof roles;
  status: string;
  invitee_email?: string;
  invitee_user_id?: string;
};
type Incoming = { id: string; from_user: { nickname: string }; event_id: string; created_at: string };

export function Invitations() {
  const [page, setPage] = useState(1);
  const [team, setTeam] = useState(1);
  const [notice, setNotice] = useState('');
  const { run, busy, error } = useAction();
  return (
    <Section title="Приглашения">
      <section className="club-panel workspace">
        <h2>В команду</h2>
        <Feedback error={error} />
        {notice && <p role="status">{notice}</p>}
        <Data<Page<Invite>> path={'team-invitations?size=20&page=' + team}>
          {(data, retry) => (
            <>
              {!data.items.length && <p>Новых приглашений нет.</p>}
              {data.items.map((i) => (
                <div key={i.id} className="work-row">
                  <Link className="event-link" to={'/events/' + i.event_id}>
                    {i.event_title} · {roles[i.role]}
                  </Link>
                  {i.status === 'pending' ? (
                    <div className="reg-actions">
                      {['accept', 'decline'].map((action) => (
                        <button
                          key={action}
                          disabled={busy}
                          className={action === 'accept' ? 'clubs-button' : 'clubs-outline'}
                          onClick={() =>
                            void run(async () => {
                              await request('team-invitations/' + i.id + '/' + action, 'POST');
                              setNotice(
                                action === 'accept'
                                  ? 'Вы в команде · ' + i.event_title
                                  : 'Приглашение отклонено.',
                              );
                              retry();
                            })
                          }
                        >
                          {action === 'accept' ? 'Принять' : 'Отклонить'}
                        </button>
                      ))}
                    </div>
                  ) : i.status === 'accepted' ? (
                    'Принято'
                  ) : (
                    'Отклонено'
                  )}
                </div>
              ))}
              <Pagination page={team} pages={Math.ceil(data.total / data.size)} onChange={setTeam} />
            </>
          )}
        </Data>
      </section>
      <section className="club-panel workspace">
        <h2>От друзей</h2>
        <Data<Page<Incoming>> path={'me/invitations?size=20&page=' + page}>
          {(data) => (
            <>
              {!data.items.length && <p>Приглашений пока нет.</p>}
              {data.items.map((i) => (
                <div key={i.id} className="work-row">
                  {i.from_user.nickname} · {formatDateTime(i.created_at)}
                  <Link className="clubs-outline" to={'/events/' + i.event_id}>
                    Открыть мероприятие
                  </Link>
                </div>
              ))}
              <Pagination page={page} pages={Math.ceil(data.total / data.size)} onChange={setPage} />
            </>
          )}
        </Data>
      </section>
    </Section>
  );
}
